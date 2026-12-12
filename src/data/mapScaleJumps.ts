import type { ReferenceFrameId } from '@/types/astronomy';

export interface QuickScaleJump {
  id: string;
  label: string;
  distLy?: number;
  bodyId?: string;
  frame?: ReferenceFrameId;
}

export const QUICK_SCALE_JUMPS: QuickScaleJump[] = [
  { id: 'earth', label: '地球近轨', bodyId: 'earth', frame: 'geocentric_equatorial' },
  { id: 'solar', label: '太阳系', distLy: 0.00018, frame: 'heliocentric_ecliptic' },
  { id: 'kerbol', label: '坎巴拉星系', bodyId: 'kerbol', frame: 'heliocentric_ecliptic' },
  { id: 'trappist', label: 'TRAPPIST-1', bodyId: 'trappist-1', frame: 'heliocentric_ecliptic' },
  { id: 'nearby', label: '近邻恒星', distLy: 24, frame: 'heliocentric_ecliptic' },
  { id: 'galaxy', label: '银河系', distLy: 65_000, frame: 'galactocentric' },
  { id: 'local_group', label: '本星系群', distLy: 3_600_000, frame: 'galactocentric' },
  { id: 'extragalactic', label: '河外星系', distLy: 250_000_000, frame: 'galactocentric' },
];
