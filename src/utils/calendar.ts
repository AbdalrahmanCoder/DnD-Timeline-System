import type { CalendarEra, CustomCalendar, TimelineEvent, WorldDate } from '../types';

export function getEraById(calendar: CustomCalendar, eraId: string): CalendarEra {
  return calendar.eras.find((e) => e.id === eraId) ?? calendar.eras[0] ?? {
    id: 'default',
    name: 'Common Era',
    abbreviation: 'CE',
    startTick: 0,
  };
}

/**
 * Converts a custom-calendar WorldDate into a continuous numeric epoch tick
 * (measured in world-years from tick 0) for accurate sorting, duration math,
 * and gap compression across eras.
 */
export function toEpochTick(date: WorldDate, calendar: CustomCalendar): number {
  const era = getEraById(calendar, date.eraId);
  const monthCount = Math.max(1, calendar.months.length);
  const daysPerMonth = Math.max(1, calendar.daysPerMonth);

  const yearPart = era.startTick + (date.year - 1);
  const monthPart = date.month && date.month >= 1 ? (date.month - 1) / monthCount : 0;
  const dayPart =
    date.month && date.day && date.day >= 1
      ? (date.day - 1) / (monthCount * daysPerMonth)
      : 0;

  return yearPart + monthPart + dayPart;
}

export function formatWorldDate(
  date: WorldDate,
  calendar: CustomCalendar,
  style: 'compact' | 'standard' | 'long' = 'standard'
): string {
  const era = getEraById(calendar, date.eraId);
  const approxPrefix = date.isApproximate ? (style === 'long' ? 'Circa ' : '~') : '';
  const monthName =
    date.month && date.month >= 1 && date.month <= calendar.months.length
      ? calendar.months[date.month - 1]
      : undefined;

  if (style === 'compact') {
    const mStr = date.month ? ` · M${date.month}` : '';
    return `${approxPrefix}${era.abbreviation} ${date.year}${mStr}`;
  }

  if (style === 'long') {
    const parts: string[] = [];
    if (monthName && date.day) {
      parts.push(`${date.day} ${monthName},`);
    } else if (monthName) {
      parts.push(`${monthName},`);
    }
    parts.push(`Year ${date.year} ${era.abbreviation} (${era.name})`);
    return `${approxPrefix}${parts.join(' ')}`;
  }

  // standard
  if (monthName && date.day) {
    return `${approxPrefix}${era.abbreviation} ${date.year}, ${monthName} ${date.day}`;
  }
  if (monthName) {
    return `${approxPrefix}${era.abbreviation} ${date.year}, ${monthName}`;
  }
  return `${approxPrefix}${era.abbreviation} ${date.year}`;
}

export function formatDuration(
  startDate: WorldDate,
  endDate: WorldDate,
  calendar: CustomCalendar
): string {
  const diff = toEpochTick(endDate, calendar) - toEpochTick(startDate, calendar);
  if (diff <= 0) return '';
  if (diff >= 1) {
    const rounded = Math.round(diff * 10) / 10;
    return `${rounded} ${rounded === 1 ? 'yr' : 'yrs'}`;
  }
  const months = Math.round(diff * Math.max(1, calendar.months.length));
  if (months >= 1) {
    return `${months} ${months === 1 ? 'mo' : 'mos'}`;
  }
  const days = Math.max(
    1,
    Math.round(diff * Math.max(1, calendar.months.length) * Math.max(1, calendar.daysPerMonth))
  );
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

export function formatDateRange(
  startDate: WorldDate,
  endDate: WorldDate | undefined,
  calendar: CustomCalendar,
  style: 'compact' | 'standard' = 'standard'
): string {
  const startStr = formatWorldDate(startDate, calendar, style);
  if (!endDate) return startStr;
  const endStr = formatWorldDate(endDate, calendar, style);
  const dur = formatDuration(startDate, endDate, calendar);
  return dur ? `${startStr} — ${endStr} (${dur})` : `${startStr} — ${endStr}`;
}

export function formatTimeGap(deltaYears: number, calendar: CustomCalendar): string | null {
  if (deltaYears < 1.5) return null;
  if (deltaYears >= 10) {
    return `${Math.round(deltaYears).toLocaleString()} years elapsed`;
  }
  const rounded = Math.round(deltaYears * 10) / 10;
  if (rounded >= 2) {
    return `${Math.round(rounded)} years elapsed`;
  }
  const months = Math.round(deltaYears * Math.max(1, calendar.months.length));
  return months >= 12 ? `${Math.round(rounded)} years elapsed` : `${months} months elapsed`;
}

export function sortEventsChronologically(
  events: TimelineEvent[],
  calendar: CustomCalendar
): TimelineEvent[] {
  return [...events].sort((a, b) => {
    const diff = toEpochTick(a.startDate, calendar) - toEpochTick(b.startDate, calendar);
    if (Math.abs(diff) > 1e-6) return diff;
    // Put spanning parent events slightly before their immediate sub-events on the same tick
    const aHasEnd = a.endDate ? 0 : 1;
    const bHasEnd = b.endDate ? 0 : 1;
    if (aHasEnd !== bHasEnd) return aHasEnd - bHasEnd;
    return a.title.localeCompare(b.title);
  });
}
