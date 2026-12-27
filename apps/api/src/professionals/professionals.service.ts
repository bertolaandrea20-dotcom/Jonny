import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfessionalProfileDto } from './dto/update-profile.dto';
import { ACTIVE_STATUSES } from '../bookings/booking-rules';
import { romeToUtc, toMinutes, toTime } from '../common/rome-time';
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

    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    const [windows, bookings] = await Promise.all([
      this.prisma.availability.findMany({ where: { professionalId: profileId, dayOfWeek }, orderBy: { startTime: 'asc' } }),
      this.prisma.booking.findMany({
        where: {
          professionalId: profileId,
          status: { in: ACTIVE_STATUSES },
          scheduledAt: { gte: new Date(romeToUtc(date, '00:00').getTime() - 86_400_000), lt: new Date(romeToUtc(date, '00:00').getTime() + 90_000_000) },
        },
        select: { scheduledAt: true, duration: true },
      }),
    ]);

    const minStart = Date.now() + 60 * 60_000; // almeno un'ora di preavviso
    const out = new Set<string>();
    for (const w of windows) {
      for (let m = toMinutes(w.startTime); m + duration <= toMinutes(w.endTime); m += 30) {
        const time = toTime(m);
        const start = romeToUtc(date, time).getTime();
        const end = start + duration * 60_000;
        const busy = bookings.some((b) => start < b.scheduledAt.getTime() + b.duration * 60_000 && end > b.scheduledAt.getTime());
        if (start >= minStart && !busy) out.add(time);
      }
    }
    return [...out].sort();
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
