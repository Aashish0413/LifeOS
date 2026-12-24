export function parseDateOnly(value: string | Date): Date {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (match) {
    return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date: ${value}`);
  }
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function formatDateOnly(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const d = parseDateOnly(value);
  return d.toISOString().slice(0, 10);
}

export function utcToday(): Date {
  return parseDateOnly(new Date());
}

export function addUtcDays(date: Date | string, days: number): Date {
  const d = parseDateOnly(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function startOfUtcMonth(date: Date | string): Date {
  const d = parseDateOnly(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}

export function endOfUtcMonth(date: Date | string): Date {
  const d = parseDateOnly(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
}

export function addUtcMonths(date: Date | string, months: number): Date {
  const d = parseDateOnly(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, d.getUTCDate()));
}

export function diffUtcDays(a: Date | string, b: Date | string): number {
  const ms = parseDateOnly(a).getTime() - parseDateOnly(b).getTime();
  return Math.round(ms / 86_400_000);
}

export function monthKey(date: Date | string): string {
  return formatDateOnly(date)!.slice(0, 7);
}

export function dateRange(from: Date | string, to: Date | string): Date[] {
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  const days: Date[] = [];
  for (let d = start; d <= end; d = addUtcDays(d, 1)) {
    days.push(d);
  }
  return days;
}

export function startOfUtcWeek(date: Date | string): Date {
  const d = parseDateOnly(date);
  const day = d.getUTCDay();
  return addUtcDays(d, -(day === 0 ? 6 : day - 1));
}

export function dayName(date: Date | string): string {
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][parseDateOnly(date).getUTCDay()];
}

export function formatDateLabel(date: Date | string): string {
  const d = parseDateOnly(date);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatMonthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString('en-US', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
}
