import { BookingStatus } from '@prisma/client';
import { romeToUtc, toMinutes, toTime, utcToRome } from '../common/rome-time';

/** Stati che occupano il calendario del professionista. */
export const ACTIVE_STATUSES: BookingStatus[] = ['PENDING', 'ACCEPTED', 'IN_PROGRESS'];

/** Chi può passare da uno stato all'altro. */
const TRANSITIONS: Partial<Record<BookingStatus, Partial<Record<BookingStatus, ('client' | 'pro')[]>>>> = {
  PENDING: { ACCEPTED: ['pro'], CANCELLED: ['client', 'pro'] },
  ACCEPTED: { COMPLETED: ['pro'], IN_PROGRESS: ['pro'], CANCELLED: ['client', 'pro'] },
  IN_PROGRESS: { COMPLETED: ['pro'], DISPUTED: ['client'] },
  COMPLETED: { DISPUTED: ['client'] },
};

export function canMove(from: BookingStatus, to: BookingStatus, by: 'client' | 'pro'): boolean {
  return TRANSITIONS[from]?.[to]?.includes(by) ?? false;
}

/** Per quanti giorni avanti si può prenotare. */
export const BOOKABLE_DAYS = 14;

/** Le prossime date prenotabili a Roma, da oggi. */
export function bookableDates(): string[] {
  const noon = new Date(`${utcToRome(new Date()).date}T12:00:00Z`).getTime();
  return Array.from({ length: BOOKABLE_DAYS }, (_, i) => new Date(noon + i * 86_400_000).toISOString().slice(0, 10));
}

/** Orari di inizio ancora prenotabili in una data, ogni 30 minuti, con almeno un'ora di preavviso. */
export function freeSlots(
  windows: { dayOfWeek: number; startTime: string; endTime: string }[],
  bookings: { scheduledAt: Date; duration: number }[],
  date: string,
  duration: number,
): string[] {
  const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
  const minStart = Date.now() + 60 * 60_000;
  const out = new Set<string>();
  for (const w of windows) {
    if (w.dayOfWeek !== dayOfWeek) continue;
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
