import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { ProfessionalsService } from '../professionals/professionals.service';
import { utcToRome } from '../common/rome-time';
import { ACTIVE_STATUSES, canMove } from './booking-rules';
import { CreateBookingDto } from './dto/create-booking.dto';
import { CreateReviewDto } from './dto/create-review.dto';

const PERSON = { id: true, firstName: true, lastName: true, avatarUrl: true };

@Injectable()
export class BookingsService {
  constructor(
    private prisma: PrismaService,
    private payments: PaymentsService,
    private professionals: ProfessionalsService,
  ) {}

  /** Crea la richiesta e blocca l'importo. Se il professionista rifiuta, l'importo torna al cliente. */
  async create(clientId: string, dto: CreateBookingDto) {
    const pro = await this.prisma.professionalProfile.findUnique({
      where: { id: dto.professionalId },
      include: { services: { where: { serviceId: dto.serviceId } } },
    });
    if (!pro) throw new NotFoundException('Professionista non trovato');
    if (pro.userId === clientId) throw new BadRequestException('Non puoi prenotare te stesso');
    if (!pro.services.length) throw new BadRequestException('Questo professionista non offre il servizio scelto');

    const rate = pro.services[0].customRate ?? pro.hourlyRate;
    if (!rate) throw new BadRequestException('Il professionista non ha ancora impostato il prezzo');

    const start = new Date(dto.scheduledAt);
    const duration = dto.duration ?? 60;
    const { date, time } = utcToRome(start);
    const free = await this.professionals.getFreeSlots(pro.id, date, duration);
    if (!free.includes(time)) throw new ConflictException('Orario non più disponibile, scegline un altro');

    const totalPrice = Math.round((rate / 60) * duration * 100) / 100;

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Ricontrollo dentro la transazione: due clienti possono premere insieme
          const near = await tx.booking.findMany({
            where: {
              professionalId: pro.id,
              status: { in: ACTIVE_STATUSES },
              scheduledAt: { gt: new Date(start.getTime() - 86_400_000), lt: new Date(start.getTime() + duration * 60_000) },
            },
          });
          if (near.some((b) => b.scheduledAt.getTime() + b.duration * 60_000 > start.getTime())) {
            throw new ConflictException('Orario non più disponibile, scegline un altro');
          }
          return tx.booking.create({
            data: {
              clientId, professionalId: pro.id, serviceId: dto.serviceId,
              scheduledAt: start, duration, totalPrice, notes: dto.notes, address: dto.address,
              ...(this.payments.isSimulated() ? { payment: { create: this.payments.simulatedHold(totalPrice) } } : {}),
            },
            include: { professional: { include: { user: { select: PERSON } } }, service: true, payment: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      // Due clienti sullo stesso orario: a volte il conflitto emerge al commit, senza il codice P2034
      if ((e as { code?: string }).code === 'P2034' || (e as Error).message === 'TransactionWriteConflict') {
        throw new ConflictException('Orario non più disponibile, scegline un altro');
      }
      throw e;
    }
  }

  findClientBookings(clientId: string) {
    return this.prisma.booking.findMany({
      where: { clientId },
      include: {
        professional: { select: { id: true, user: { select: PERSON } } },
        service: true, payment: true, review: true,
      },
      orderBy: { scheduledAt: 'desc' },
    });
  }

  async findProfessionalBookings(userId: string) {
    const profile = await this.prisma.professionalProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Profilo professionista non trovato');

    const rows = await this.prisma.booking.findMany({
      where: { professionalId: profile.id },
      include: { client: { select: { ...PERSON, phone: true } }, service: true, payment: true, review: true },
      orderBy: { scheduledAt: 'desc' },
    });
    // Indirizzo e telefono si vedono solo dopo aver accettato
    return rows.map((b) =>
      ['PENDING', 'CANCELLED'].includes(b.status)
        ? { ...b, address: null, client: { ...b.client, phone: null, lastName: `${b.client.lastName.charAt(0)}.` } }
        : b,
    );
  }

  async updateStatus(bookingId: string, userId: string, status: BookingStatus) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId }, include: { professional: true, payment: true } });
    if (!booking) throw new NotFoundException('Prenotazione non trovata');

    const by = booking.clientId === userId ? 'client' : booking.professional.userId === userId ? 'pro' : null;
    if (!by) throw new ForbiddenException('Non è una tua prenotazione');
    if (!canMove(booking.status, status, by)) throw new BadRequestException('Operazione non consentita in questo momento');
    if (status === 'COMPLETED' && booking.scheduledAt > new Date()) {
      throw new BadRequestException("Puoi concludere il lavoro solo dopo l'orario di inizio");
    }
    if (status === 'DISPUTED' && booking.payment?.status === 'RELEASED') {
      throw new BadRequestException('I soldi sono già stati sbloccati');
    }

    // La condizione sullo stato evita che due richieste contemporanee passino entrambe
    const { count } = await this.prisma.booking.updateMany({ where: { id: bookingId, status: booking.status }, data: { status } });
    if (!count) throw new ConflictException('La prenotazione è appena cambiata, ricarica la pagina');
    if (status === 'CANCELLED' && booking.payment) await this.payments.refundForCancellation(bookingId);

    return this.prisma.booking.findUnique({ where: { id: bookingId }, include: { service: true, payment: true, review: true } });
  }

  async review(bookingId: string, userId: string, dto: CreateReviewDto) {
    const booking = await this.prisma.booking.findUnique({ where: { id: bookingId }, include: { review: true } });
    if (!booking) throw new NotFoundException('Prenotazione non trovata');
    if (booking.clientId !== userId) throw new ForbiddenException('Può recensire solo il cliente');
    if (booking.status !== 'COMPLETED') throw new BadRequestException('Puoi recensire solo un lavoro concluso');
    if (booking.review) throw new ConflictException('Hai già lasciato una recensione');

    return this.prisma.review.create({
      data: { bookingId, reviewerId: userId, professionalId: booking.professionalId, rating: dto.rating, comment: dto.comment },
    });
  }
}
