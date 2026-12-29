import { dayBounds, todayInZone, zonedTimeToUtc } from './timezone'

export type FollowupBucket = 'overdue' | 'today' | 'upcoming' | 'completed' | 'snoozed' | 'cancelled'

export function followupBucket(status: string, dueAt: string, operatorZone: string, now = new Date()): FollowupBucket {
  if (status === 'completed') return 'completed'
  if (status === 'cancelled') return 'cancelled'
  if (status === 'snoozed') return 'snoozed'
  const due = Date.parse(dueAt)
  const today = dayBounds(todayInZone(operatorZone, now), operatorZone)
  if (due < now.getTime() && due < today.end.getTime() && due < today.start.getTime()) return 'overdue'
  if (due < now.getTime()) return 'overdue'
  if (due < today.end.getTime()) return 'today'
  return 'upcoming'
}

export function quickFollowup(kind: string, operatorZone: string, prospectZone: string | null, now = new Date()): Date {
  if (kind === '30m') return new Date(now.getTime() + 30 * 60_000)
  if (kind === '1h') return new Date(now.getTime() + 60 * 60_000)
  if (kind === 'later_today') return new Date(now.getTime() + 3 * 60 * 60_000)
  if (kind === 'tomorrow') return new Date(now.getTime() + 24 * 60 * 60_000)
  if (kind === '2d') return new Date(now.getTime() + 2 * 86_400_000)
  if (kind === '3d') return new Date(now.getTime() + 3 * 86_400_000)
  if (kind === 'next_week') return new Date(now.getTime() + 7 * 86_400_000)
  if (kind === 'tomorrow_morning') {
    const zone = prospectZone || operatorZone
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60_000)
    const day = todayInZone(zone, tomorrow)
    return zonedTimeToUtc(day, '09:00', zone)
  }
  return new Date(now.getTime() + 24 * 60 * 60_000)
}
