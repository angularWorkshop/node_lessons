import type { JobQueue } from './jobs.ts';

export const REMINDER_JOB = 'booking.reminder';
/** За сколько до начала брони напоминать. */
export const REMINDER_BEFORE_MS = 15 * 60 * 1000;

export interface Reminder {
  bookingId: number;
  roomId: number;
  title: string;
  startsAt: string;
}

export type Notify = (reminder: Reminder) => void | Promise<void>;

export const reminderKey = (bookingId: number) => `booking:${bookingId}`;

export function scheduleReminder(jobs: JobQueue, reminder: Reminder): void {
  const runAt = new Date(Date.parse(reminder.startsAt) - REMINDER_BEFORE_MS);
  jobs.schedule(REMINDER_JOB, reminder, runAt, reminderKey(reminder.bookingId));
}
