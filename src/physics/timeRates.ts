export interface TimeRate {
  value: number;
  label: string;
}

export const NAVIGATION_RATES: TimeRate[] = [1, 2, 5, 10, 20, 50, 100, 500, 1000, 5000, 10000]
  .map((value) => ({ value, label: `${value.toLocaleString('zh-CN')}×` }));

const DAY = 86400;
const YEAR = 365.25 * DAY;

export const CLOCK_RATES: TimeRate[] = [
  ...[1, 5, 10, 50, 100, 1000, 10000].map((value) => ({ value, label: `${value.toLocaleString('zh-CN')}×` })),
  { value: DAY, label: '1 天/s' },
  { value: 7 * DAY, label: '7 天/s' },
  { value: 30 * DAY, label: '30 天/s' },
  { value: YEAR, label: '1 年/s' },
  { value: 10 * YEAR, label: '10 年/s' },
  { value: 100 * YEAR, label: '100 年/s' },
];

export function rateIndex(rates: readonly TimeRate[], current: number): number {
  return Math.max(0, rates.findLastIndex(({ value }) => value <= current));
}

export function stepRate(rates: readonly TimeRate[], current: number, direction: -1 | 1): number {
  const index = rateIndex(rates, current);
  return rates[Math.min(rates.length - 1, Math.max(0, index + direction))]!.value;
}
