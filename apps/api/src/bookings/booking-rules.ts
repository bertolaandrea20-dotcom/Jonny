import { BookingStatus } from '@prisma/client';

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
