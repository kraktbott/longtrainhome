const SUFFIXES = ['', 'K', 'M', 'B', 'T'];

function suffix(group: number): string {
  const known = SUFFIXES[group];
  if (known !== undefined) return known;
  const n = group - SUFFIXES.length;
  return String.fromCharCode(97 + (Math.floor(n / 26) % 26)) + String.fromCharCode(97 + (n % 26));
}

function threeDigits(value: number): string {
  const digits = value >= 100 ? 0 : value >= 10 ? 1 : 2;
  const scale = 10 ** digits;
  // Round down so a price is never shown as affordable before it is.
  return (Math.floor(value * scale + 1e-9) / scale).toFixed(digits);
}

/** Full numbers below 10,000, then 12.3K, 4.56M, 7.89B, 1.23T, 1.23aa, 1.23ab... */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  if (value < 0) return `-${formatNumber(-value)}`;
  if (value < 10_000) return Math.floor(value + 1e-9).toLocaleString('en-US');
  let group = Math.floor(Math.log10(value) / 3);
  if (value / 1000 ** group >= 1000) group += 1;
  if (value / 1000 ** group < 1) group -= 1;
  return threeDigits(value / 1000 ** group) + suffix(group);
}

/** Prices round up, so "costs 18" is never really 18.4. */
export const formatCost = (value: number): string => formatNumber(value < 10_000 ? Math.ceil(value - 1e-9) : value);

/** Coins per second. Small values keep a decimal because early changes are small. */
export function formatRate(value: number): string {
  const size = Math.abs(value);
  if (size === 0 || size >= 100) return formatNumber(value);
  return (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, '');
}

/** Always signed, such as "+1.2K/s", "−30/s", or "±0". */
export function formatDelta(value: number): string {
  if (Math.abs(value) < 0.05) return '±0';
  return `${value > 0 ? '+' : '−'}${formatRate(Math.abs(value))}/s`;
}

export const formatPercent = (value: number): string =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.round(Math.abs(value) * 100)}%`;

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)} seconds`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}${rest ? ` ${rest} min` : ''}`;
}
