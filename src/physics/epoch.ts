import Decimal from 'decimal.js';

/** Exact route-time arithmetic backed by Decimal.js. */
export type EpochMsBigInt = bigint;
const MAX_DATE_EPOCH_MS = new Decimal('8640000000000000');

export function toEpochMsBigInt(value: number | bigint | undefined): EpochMsBigInt | undefined {
  if (typeof value === 'bigint') return value;
  return value !== undefined && Number.isFinite(value)
    ? BigInt(new Decimal(value).trunc().toFixed(0))
    : undefined;
}

/** Convert a duration to integer milliseconds through Decimal.js. */
export function secondsToMillisecondsBigInt(seconds: number | undefined): bigint | undefined {
  if (seconds === undefined || !Number.isFinite(seconds)) return undefined;
  return BigInt(new Decimal(seconds).mul(1000).trunc().toFixed(0));
}

export function requireEpochMsBigInt(value: number | bigint): bigint {
  const result = toEpochMsBigInt(value);
  if (result === undefined) throw new RangeError('Epoch is not a finite number.');
  return result;
}

export function requireSecondsToMillisecondsBigInt(seconds: number): bigint {
  const result = secondsToMillisecondsBigInt(seconds);
  if (result === undefined) throw new RangeError('Duration is not a finite number.');
  return result;
}

export function addSecondsToEpochMsBigInt(baseMs: number | bigint | undefined, seconds: number | undefined): bigint | undefined {
  const base = toEpochMsBigInt(baseMs);
  const duration = secondsToMillisecondsBigInt(seconds);
  if (base === undefined || duration === undefined) return undefined;
  return BigInt(new Decimal(base.toString()).plus(duration.toString()).toFixed(0));
}

/** Convert an exact epoch to Number only when native Date can represent it safely. */
export function addSecondsWithinDateRange(baseMs: number, seconds: number): number | undefined {
  const exact = addSecondsToEpochMsBigInt(baseMs, seconds);
  if (exact === undefined) return undefined;
  const decimalEpoch = new Decimal(exact.toString());
  if (decimalEpoch.abs().gt(MAX_DATE_EPOCH_MS)) return undefined;
  const numeric = Number(exact);
  return Number.isSafeInteger(numeric) ? numeric : undefined;
}
