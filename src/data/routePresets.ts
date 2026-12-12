import { C_KM_S, HAIL_MARY_CONSTANT_ACCEL, RELATIVITY_DEMO_SHIP } from '@/data/ships';
import type { PropulsionMode, ReferenceFrameId } from '@/types/astronomy';

export interface RoutePreset {  label: string;
  originMatch: string;
  destMatch: string;
  shipId: string;
  mode: PropulsionMode;
  frame?: ReferenceFrameId;
  waypoints?: { bodyId: string; refuelTons: number }[];
  coastSpeedKmS?: number;
}

export const ROUTE_PRESETS: RoutePreset[] = [
  {
    label: '地月 · 阿波罗',
    originMatch: 'earth',
    destMatch: 'moon',
    shipId: 'apollo-csm',
    mode: 'hohmann',
    frame: 'geocentric_equatorial',
  },
  {
    label: '火星 · 星舰V3',
    originMatch: 'earth',
    destMatch: 'mars',
    shipId: 'starship-v3',
    mode: 'hohmann',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '土星 · 木星引力弹弓',
    originMatch: 'earth',
    destMatch: 'saturn',
    shipId: 'starship-v4',
    mode: 'hohmann',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '挽救计划 · 阿德里安',
    originMatch: 'earth',
    destMatch: 'adrian-hailmary',
    shipId: HAIL_MARY_CONSTANT_ACCEL.id,
    mode: 'constant_accel',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '挽救计划 · 洛基母星',
    originMatch: 'earth',
    destMatch: 'erid-hailmary',
    shipId: 'hail-mary',
    mode: 'accel_coast_decel',
    frame: 'heliocentric_ecliptic',
    waypoints: [{ bodyId: 'adrian-hailmary', refuelTons: 2000 }],
    coastSpeedKmS: 0.89 * C_KM_S,
  },
  {
    label: '相对论演示 · 开普勒 186f',
    originMatch: 'earth',
    destMatch: 'kepler-186f',
    shipId: RELATIVITY_DEMO_SHIP.id,
    mode: 'constant_accel',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '三体 · 第一舰队',
    originMatch: 'trisolaris',
    destMatch: 'earth',
    shipId: 'trisolaris-first-fleet',
    mode: 'accel_coast_decel',
    coastSpeedKmS: 0.011 * C_KM_S,
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '三体 · 第二舰队',
    originMatch: 'trisolaris',
    destMatch: 'earth',
    shipId: 'trisolaris-second-fleet',
    mode: 'warp',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '星际穿越 · 米勒星球',
    originMatch: 'earth',
    destMatch: 'miller-planet',
    shipId: 'endurance',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
  {
    label: '瓦肯星 · 企业号',
    originMatch: 'earth',
    destMatch: 'vulcan-startrek',
    shipId: 'enterprise-d',
    mode: 'warp',
    frame: 'galactocentric',
  },
  {
    label: '群星 · L-星门终末出口',
    originMatch: 'earth',
    destMatch: 'terminal-egress',
    shipId: 'stellaris-titan',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
  {
    label: '仙女座M31 · 虫洞',
    originMatch: 'earth',
    destMatch: 'andromeda',
    shipId: 'endurance',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
];


