import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfessionalProfileDto } from './dto/update-profile.dto';
import { ACTIVE_STATUSES, bookableDates, freeSlots } from '../bookings/booking-rules';
import { romeToUtc } from '../common/rome-time';
import { SetAvailabilityDto } from './dto/set-availability.dto';

@Injectable()
export class ProfessionalsService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { userId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatarUrl: true,
            latitude: true,
            longitude: true,
          },
        },
        services: { include: { service: true } },
        availability: { orderBy: { dayOfWeek: 'asc' } },
      },
    });

    if (!profile) {
      throw new NotFoundException('Professional profile not found');
    }

    return profile;
  }

  async getPublicProfile(profileId: string) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { id: profileId },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        services: { include: { service: true } },
        availability: { orderBy: { dayOfWeek: 'asc' } },
        reviewsReceived: {
          take: 10,
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: {
              select: { firstName: true, lastName: true, avatarUrl: true },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Professional not found');
    }

    const stats = await this.prisma.review.aggregate({
      where: { professionalId: profileId },
      _avg: { rating: true },
      _count: true,
    });
    const { stripeAccountId, ...safe } = profile;
    const short = (u: { firstName: string; lastName: string }) => ({ ...u, lastName: `${u.lastName.charAt(0)}.` });

    return {
      ...safe,
      user: short(profile.user),
      reviewsReceived: profile.reviewsReceived.map((r) => ({ ...r, reviewer: short(r.reviewer) })),
      averageRating: stats._avg.rating,
      reviewCount: stats._count,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfessionalProfileDto) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Professional profile not found');
    }

    return this.prisma.professionalProfile.update({
      where: { userId },
      data: dto,
    });
  }

  async setAvailability(userId: string, dto: SetAvailabilityDto) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Professional profile not found');
    }

    for (const slot of dto.slots) {
      if (slot.startTime >= slot.endTime) throw new BadRequestException("L'orario di fine deve essere dopo l'inizio");
    }

    const [, slots] = await this.prisma.$transaction([
      this.prisma.availability.deleteMany({ where: { professionalId: profile.id } }),
      this.prisma.availability.createMany({
        data: dto.slots.map((slot) => ({ professionalId: profile.id, ...slot })),
        skipDuplicates: true,
      }),
    ]);

    return { updated: slots.count };
  }

  /** Orari di inizio ancora prenotabili in una data (ora di Roma), ogni 30 minuti. */
  async getFreeSlots(profileId: string, date: string, duration: number) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(romeToUtc(date, '12:00').getTime())) {
      throw new BadRequestException('Data non valida');
    }
    if (!Number.isInteger(duration) || duration < 30 || duration > 480) throw new BadRequestException('Durata non valida');

    const [windows, bookings] = await Promise.all([
      this.prisma.availability.findMany({ where: { professionalId: profileId } }),
      this.prisma.booking.findMany({
        where: {
          professionalId: profileId,
          status: { in: ACTIVE_STATUSES },
          scheduledAt: { gte: new Date(romeToUtc(date, '00:00').getTime() - 86_400_000), lt: new Date(romeToUtc(date, '00:00').getTime() + 90_000_000) },
        },
        select: { scheduledAt: true, duration: true },
      }),
    ]);
    return freeSlots(windows, bookings, date, duration);
  }

  /** Tutti gli orari liberi dei prossimi giorni in una sola risposta. */
  async getCalendar(profileId: string, duration: number) {
    if (!Number.isInteger(duration) || duration < 30 || duration > 480) throw new BadRequestException('Durata non valida');
    const [windows, bookings] = await Promise.all([
      this.prisma.availability.findMany({ where: { professionalId: profileId } }),
      this.prisma.booking.findMany({
        where: { professionalId: profileId, status: { in: ACTIVE_STATUSES }, scheduledAt: { gte: new Date(Date.now() - 86_400_000) } },
        select: { scheduledAt: true, duration: true },
      }),
    ]);
    return bookableDates().map((date) => ({ date, slots: freeSlots(windows, bookings, date, duration) }));
  }

  async addService(userId: string, serviceId: string, customRate?: number) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Professional profile not found');
    }

    if (!(await this.prisma.service.findUnique({ where: { id: serviceId } }))) throw new NotFoundException('Servizio non trovato');

    return this.prisma.proService.upsert({
      where: { professionalId_serviceId: { professionalId: profile.id, serviceId } },
      update: { customRate },
      create: { professionalId: profile.id, serviceId, customRate },
      include: { service: true },
    });
  }

  async removeService(userId: string, serviceId: string) {
    const profile = await this.prisma.professionalProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Professional profile not found');
    }

    const removed = await this.prisma.proService.deleteMany({ where: { professionalId: profile.id, serviceId } });
    return { removed: removed.count };
  }
}
