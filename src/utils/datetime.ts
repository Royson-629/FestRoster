/**
 * Formats an ISO 8601 datetime string with timezone offset for readable display.
 */
export function formatEventTimeRange(
  startTime: string | null,
  endTime: string | null,
): string {
  if (!startTime && !endTime) {
    return 'Timing unclear — review required';
  }
  if (startTime && !endTime) {
    return `${formatIsoDateTime(startTime)} (end time unclear)`;
  }
  if (!startTime && endTime) {
    return `Until ${formatIsoDateTime(endTime)} (start time unclear)`;
  }

  const start = new Date(startTime as string);
  const end = new Date(endTime as string);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 'Timing unclear — invalid format';
  }

  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  const dateLabel = start.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const startLabel = start.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const endLabel = end.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  if (sameDay) {
    return `${dateLabel}, ${startLabel} – ${endLabel}`;
  }

  return `${formatIsoDateTime(startTime as string)} – ${formatIsoDateTime(endTime as string)}`;
}

export function formatIsoDateTime(iso: string | null): string {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatIsoDateOnly(iso: string | null): string {
  if (!iso) return 'Not set';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Converts an ISO 8601 string (e.g., 2026-09-18T09:30:00+05:30) to a local
 * `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`).
 */
export function isoToLocalInputValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Converts a `<input type="datetime-local">` value (`YYYY-MM-DDTHH:mm`) to an
 * ISO 8601 string preserving the local timezone offset (e.g. `+05:30`).
 */
export function localInputValueToIsoWithOffset(localValue: string): string | null {
  if (!localValue || !localValue.trim()) return null;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const offsetMinutes = -d.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absOffset = Math.abs(offsetMinutes);
  const offsetHours = pad(Math.floor(absOffset / 60));
  const offsetMins = pad(absOffset % 60);

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${offsetHours}:${offsetMins}`;
}

/**
 * Checks whether two confirmed time windows overlap.
 * Returns null if either event has missing/unclear times (never guesses!).
 */
export function checkTimeOverlap(
  aStart: string | null,
  aEnd: string | null,
  bStart: string | null,
  bEnd: string | null,
): { overlaps: boolean; uncertain: boolean } {
  if (!aStart || !aEnd || !bStart || !bEnd) {
    return { overlaps: false, uncertain: true };
  }
  const aS = new Date(aStart).getTime();
  const aE = new Date(aEnd).getTime();
  const bS = new Date(bStart).getTime();
  const bE = new Date(bEnd).getTime();

  if ([aS, aE, bS, bE].some((t) => Number.isNaN(t))) {
    return { overlaps: false, uncertain: true };
  }

  return {
    overlaps: aS < bE && bS < aE,
    uncertain: false,
  };
}
