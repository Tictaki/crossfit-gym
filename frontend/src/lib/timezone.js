const DAY_MS = 86400000;

const dateFormatter = (timeZone) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

const partsFormatter = (timeZone) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

/** Local calendar date (YYYY-MM-DD) for an instant in the given IANA zone. */
export function localDateKey(date, timeZone) {
  return dateFormatter(timeZone).format(date).slice(0, 10);
}

/** The local wall-clock time at `date`, expressed as if it were UTC. */
function localAsUtc(date, timeZone) {
  const parts = partsFormatter(timeZone).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second')
  );
}

/**
 * UTC bounds of the training day that contains `date`, in `timeZone`.
 * Used for the "one entry per training day" rule, which must follow the
 * gym's local calendar rather than the server's (Vercel runs in UTC).
 */
export function dayBoundsInZone(date, timeZone = 'Africa/Maputo') {
  const key = localDateKey(date, timeZone);
  const [year, month, day] = key.split('-').map(Number);

  // Find an instant whose local calendar date is the requested one, then
  // derive the UTC offset in force at that moment (handles DST zones too).
  let probe = new Date(Date.UTC(year, month - 1, day, 12));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const probeKey = localDateKey(probe, timeZone);
    if (probeKey === key) break;
    const drift = Date.parse(`${key}T00:00:00Z`) - Date.parse(`${probeKey}T00:00:00Z`);
    probe = new Date(probe.getTime() + drift);
  }
  const offsetMs = localAsUtc(probe, timeZone) - probe.getTime();
  const start = new Date(Date.UTC(year, month - 1, day) - offsetMs);
  return { start, end: new Date(start.getTime() + DAY_MS), key };
}
