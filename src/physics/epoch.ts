/** Exact millisecond epoch arithmetic for routes whose duration exceeds Number-safe ranges. */
export type EpochMsBigInt = bigint;

export function toEpochMsBigInt(value: number | bigint | undefined): EpochMsBigInt | undefined {
  if (typeof value === 'bigint') return value;
  return value !== undefined && Number.isFinite(value) ? BigInt(Math.trunc(value)) : undefined;
}

/** Convert a floating-point duration to integer milliseconds without overflowing a JS number. */
export function secondsToMillisecondsBigInt(seconds: number | undefined): bigint | undefined {
  if (seconds === undefined || !Number.isFinite(seconds)) return undefined;
  return BigInt(Math.trunc(seconds * 1000));
}

export function addSecondsToEpochMsBigInt(baseMs: number | bigint | undefined, seconds: number | undefined): bigint | undefined {
  const base = toEpochMsBigInt(baseMs);
  const duration = secondsToMillisecondsBigInt(seconds);
  return base === undefined || duration === undefined ? undefined : base + duration;
}
