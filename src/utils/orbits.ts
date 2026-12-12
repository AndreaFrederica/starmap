import type { ParkingOrientation } from '@/types/astronomy';

export const PARKING_ANGLE_LABELS = ['倾角 i（°）', '升交点经度 Ω（°）', '近心点幅角 ω（°）', '真近点角 ν（°）'] as const;

export function setParkingAngle(angles: ParkingOrientation, index: number, value: string | number | null) {
  const angle = Number(value);
  if (value !== '' && value !== null && Number.isFinite(angle)) {
    angles[index] = Math.min(index === 0 ? 180 : 360, Math.max(0, angle));
  }
}

export function parkingAltitudeForScale(altitude: number, compactDefault?: number) {
  if (compactDefault) return altitude <= compactDefault * 1.4 ? altitude : compactDefault;
  return altitude;
}
