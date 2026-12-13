import type { PropulsionMode } from '@/types/astronomy';

export const PROPULSION_MODES: Array<{ id: PropulsionMode; label: string }> = [
  { id: 'hohmann', label: '霍曼' },
  { id: 'nbody_maneuver', label: '变轨N体' },
  { id: 'constant_accel', label: '恒加速' },
  { id: 'accel_coast_decel', label: '三段巡航' },
  { id: 'warp', label: '曲速' },
  { id: 'jump', label: '跃迁' },
  { id: 'hyperspace', label: '超空间' },
  { id: 'wormhole', label: '科幻航道' },
];
