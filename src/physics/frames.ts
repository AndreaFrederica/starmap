import type { ReferenceFrameId, ReferenceFrameInfo, Vec3 } from '@/types/astronomy';
import {
  getSolarBodyPosAtMs,
  isSolarSystemEphemerisBody,
  OBLIQUITY_J2000_RAD,
} from '@/data/solarSystem';

export const REFERENCE_FRAMES: ReferenceFrameInfo[] = [
  {
    id: 'heliocentric_ecliptic',
    name: 'Heliocentric Ecliptic (J2000)',
    zh: '日心惯性系',
    shortZh: '日心惯性',
    description: '原点位于太阳质心，基准面为黄道面，行星与霍曼转移呈现标准开普勒椭圆。',
    originLabel: '太阳 (Sol)',
    planeLabel: '黄道惯性面 (J2000)',
  },
  {
    id: 'geocentric_equatorial',
    name: 'Geocentric Equatorial (ECI)',
    zh: '地心惯性系 (ECI)',
    shortZh: '地心惯性',
    description: '原点随地球平动但不随地球公转旋转，行星在天球上呈现经典的逆行本轮轨迹。',
    originLabel: '地球 (Earth)',
    planeLabel: '天球赤道惯性面',
  },
  {
    id: 'body_inertial',
    name: 'Body-Centered Inertial (Custom)',
    zh: '任意星体中心惯性系',
    shortZh: '星体惯性',
    description:
      '以任意选定天体（行星/卫星/恒星/黑洞/星系）为坐标原点 (0,0,0) 建立惯性系，轨道与航线实时相对该天体平动展开。',
    originLabel: '自定义天体',
    planeLabel: '黄道惯性面 (J2000)',
  },
  {
    id: 'earth_moon_rotating',
    name: 'Earth–Moon Rotating (Principia)',
    zh: '地月旋转系',
    shortZh: '地月旋转',
    description:
      'KSP Principia 经典双体共动系：地球固定于原点，+X 轴始终锁定向月球，直观观察地月转移与拉格朗日点。',
    originLabel: '地球 (锁定向月球 +X)',
    planeLabel: '地月瞬时轨道面 (旋转)',
  },
  {
    id: 'sun_earth_rotating',
    name: 'Sun–Earth Rotating (Principia)',
    zh: '日地旋转系',
    shortZh: '日地旋转',
    description:
      '太阳固定于原点，+X 轴始终锁定向地球（日地 L1–L5 静止），火星与转移轨道呈现华丽花瓣状回环。',
    originLabel: '太阳 (锁定向地球 +X)',
    planeLabel: '日地共动黄道面 (旋转)',
  },
  {
    id: 'sun_mars_rotating',
    name: 'Sun–Mars Rotating (Principia)',
    zh: '日火旋转系',
    shortZh: '日火旋转',
    description:
      '太阳固定于原点，+X 轴始终锁定向火星，清晰观察地火霍曼转移轨道如何螺旋交会捕获火星。',
    originLabel: '太阳 (锁定向火星 +X)',
    planeLabel: '日火共动轨道面 (旋转)',
  },
  {
    id: 'galactocentric',
    name: 'Galactic / Galactocentric',
    zh: '银道 / 银心系',
    shortZh: '银道系',
    description: '采用 IAU/Hipparcos 银道旋转矩阵将银盘对齐至水平面，+X 指向人马座 A* 银心方向。',
    originLabel: '太阳 (+X 朝向银心)',
    planeLabel: '银河系银道面',
  },
  {
    id: 'lsr',
    name: 'Local Standard of Rest (LSR)',
    zh: '局部静止标准系',
    shortZh: 'LSR',
    description: '扣除太阳相对本星际邻域的本动速度 (U=11.1, V=12.24, W=7.25 km/s)。',
    originLabel: '太阳邻域平均圆轨道',
    planeLabel: '银道面 (LSR 共动)',
  },
  {
    id: 'ship_centered',
    name: 'Ship / Route-Aligned Frame',
    zh: '飞船随动系',
    shortZh: '飞船随动',
    description: '原点随飞船瞬时位置移动，+X 轴沿航线前进方向对齐。',
    originLabel: '当前飞船位置',
    planeLabel: '航线瞬时随动面',
  },
];

// Exact IAU / Hipparcos ICRS Equatorial -> Galactic rotation matrix (J2000)
const EQ_TO_GAL: readonly [Vec3, Vec3, Vec3] = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];

// Solar peculiar velocity in Galactic UVW (km/s) — Schönrich et al. (2010)
export const SOLAR_LSR_UVW_KMS: Vec3 = [11.1, 12.24, 7.25];

export interface FrameContext {
  earthPosLy: Vec3;
  /** Epoch timestamp (ms) at which to evaluate moving/rotating reference frames */
  timeMs?: number | undefined;
  shipPosLy?: Vec3 | undefined;
  routeDirUnit?: Vec3 | undefined;
  /** Custom origin body ID & ICRS position for body_inertial frame */
  customOriginId?: string | undefined;
  customOriginPosLy?: Vec3 | undefined;
  /** Authoritative position of the selected frame origin at timeMs when available. */
  customOriginAtEpochLy?: Vec3 | undefined;
}

/**
 * Helper: convert ICRS Equatorial -> Ecliptic J2000
 */
function icrsToEcliptic(v: Vec3): Vec3 {
  const cosE = Math.cos(OBLIQUITY_J2000_RAD);
  const sinE = Math.sin(OBLIQUITY_J2000_RAD);
  return [v[0], v[1] * cosE + v[2] * sinE, -v[1] * sinE + v[2] * cosE];
}

/**
 * Helper: KSP Principia two-body rotating (synodic) reference frame.
 * Origin at `primaryId`, +X axis locked pointing toward `secondaryId`, +Z aligned with ecliptic/orbital north!
 */
function transformToTwoBodyRotating(
  posIcrsLy: Vec3,
  primaryId: string,
  secondaryId: string,
  timeMs: number,
): Vec3 {
  const p1 = icrsToEcliptic(getSolarBodyPosAtMs(primaryId, timeMs));
  const p2 = icrsToEcliptic(getSolarBodyPosAtMs(secondaryId, timeMs));
  const p = icrsToEcliptic(posIcrsLy);

  const rx = p[0] - p1[0];
  const ry = p[1] - p1[1];
  const rz = p[2] - p1[2];

  // Primary -> Secondary unit vector uX
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const dz = p2[2] - p1[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Orthonormal basis with ecliptic north [0, 0, 1] -> uY = normalize(north x uX), uZ = uX x uY
  let vx = -uy;
  let vy = ux;
  const vz = 0;
  const vLen = Math.hypot(vx, vy, vz) || 1;
  vx /= vLen;
  vy /= vLen;

  const wx = uy * vz - uz * vy;
  const wy = uz * vx - ux * vz;
  const wz = ux * vy - uy * vx;

  return [rx * ux + ry * uy + rz * uz, rx * vx + ry * vy + rz * vz, rx * wx + ry * wy + rz * wz];
}

/**
 * Transform an ICRS J2000 Equatorial position (light-years, Sun-centered)
 * into the selected Reference Frame's 3D Cartesian coordinates (light-years).
 * Convention returned: [X, Y, Z] where XY is the reference fundamental plane
 * and +Z is the reference north pole (Three.js maps Z-up -> Y-up in renderer).
 */
export function transformToFrame(
  posIcrsLy: Vec3,
  frame: ReferenceFrameId,
  ctx: FrameContext,
): Vec3 {
  const [x, y, z] = posIcrsLy;
  const tMs = ctx.timeMs ?? Date.now();

  if (frame === 'geocentric_equatorial') {
    const earth = ctx.timeMs !== undefined ? getSolarBodyPosAtMs('earth', tMs) : ctx.earthPosLy;
    return [x - earth[0], y - earth[1], z - earth[2]];
  }

  if (frame === 'body_inertial') {
    let origin: Vec3;
    if (ctx.customOriginAtEpochLy) {
      origin = ctx.customOriginAtEpochLy;
    } else if (ctx.customOriginId && isSolarSystemEphemerisBody(ctx.customOriginId)) {
      origin = getSolarBodyPosAtMs(ctx.customOriginId, tMs);
    } else {
      origin = ctx.customOriginPosLy ?? ctx.earthPosLy;
    }
    return icrsToEcliptic([x - origin[0], y - origin[1], z - origin[2]]);
  }

  if (frame === 'heliocentric_ecliptic') {
    return icrsToEcliptic(posIcrsLy);
  }

  if (frame === 'earth_moon_rotating') {
    return transformToTwoBodyRotating(posIcrsLy, 'earth', 'moon', tMs);
  }

  if (frame === 'sun_earth_rotating') {
    return transformToTwoBodyRotating(posIcrsLy, 'sol', 'earth', tMs);
  }

  if (frame === 'sun_mars_rotating') {
    return transformToTwoBodyRotating(posIcrsLy, 'sol', 'mars', tMs);
  }

  if (frame === 'galactocentric' || frame === 'lsr') {
    const gx = EQ_TO_GAL[0][0] * x + EQ_TO_GAL[0][1] * y + EQ_TO_GAL[0][2] * z;
    const gy = EQ_TO_GAL[1][0] * x + EQ_TO_GAL[1][1] * y + EQ_TO_GAL[1][2] * z;
    const gz = EQ_TO_GAL[2][0] * x + EQ_TO_GAL[2][1] * y + EQ_TO_GAL[2][2] * z;
    return [gx, gy, gz];
  }

  if (frame === 'ship_centered') {
    const origin = ctx.shipPosLy ?? ctx.earthPosLy;
    const rx = x - origin[0];
    const ry = y - origin[1];
    const rz = z - origin[2];

    // If we have a route direction, align +X along route direction
    if (ctx.routeDirUnit) {
      const [dx, dy, dz] = ctx.routeDirUnit;
      const len = Math.hypot(dx, dy, dz);
      if (len > 1e-9) {
        const ux = dx / len;
        const uy = dy / len;
        const uz = dz / len;
        // Build orthonormal basis (u, v, w)
        const refZ: Vec3 = Math.abs(uz) < 0.9 ? [0, 0, 1] : [0, 1, 0];
        // v = normalize(refZ x u)
        let vx = refZ[1] * uz - refZ[2] * uy;
        let vy = refZ[2] * ux - refZ[0] * uz;
        let vz = refZ[0] * uy - refZ[1] * ux;
        const vLen = Math.hypot(vx, vy, vz) || 1;
        vx /= vLen;
        vy /= vLen;
        vz /= vLen;
        // w = u x v
        const wx = uy * vz - uz * vy;
        const wy = uz * vx - ux * vz;
        const wz = ux * vy - uy * vx;

        return [
          rx * ux + ry * uy + rz * uz,
          rx * vx + ry * vy + rz * vz,
          rx * wx + ry * wy + rz * wz,
        ];
      }
    }
    return [rx, ry, rz];
  }

  return [x, y, z];
}

/**
 * Transform an ICRS velocity vector (km/s) into the selected Reference Frame.
 */
export function transformVelocityToFrame(
  velIcrsKmS: Vec3,
  frame: ReferenceFrameId,
  earthVelKmS: Vec3 = [0, 0, 0],
): Vec3 {
  const [vx, vy, vz] = velIcrsKmS;
  if (frame === 'geocentric_equatorial') {
    return [vx - earthVelKmS[0], vy - earthVelKmS[1], vz - earthVelKmS[2]];
  }
  if (frame === 'heliocentric_ecliptic') {
    const cosE = Math.cos(OBLIQUITY_J2000_RAD);
    const sinE = Math.sin(OBLIQUITY_J2000_RAD);
    return [vx, vy * cosE + vz * sinE, -vy * sinE + vz * cosE];
  }
  if (frame === 'galactocentric' || frame === 'lsr') {
    const gvx = EQ_TO_GAL[0][0] * vx + EQ_TO_GAL[0][1] * vy + EQ_TO_GAL[0][2] * vz;
    const gvy = EQ_TO_GAL[1][0] * vx + EQ_TO_GAL[1][1] * vy + EQ_TO_GAL[1][2] * vz;
    const gvz = EQ_TO_GAL[2][0] * vx + EQ_TO_GAL[2][1] * vy + EQ_TO_GAL[2][2] * vz;
    if (frame === 'lsr') {
      return [gvx + SOLAR_LSR_UVW_KMS[0], gvy + SOLAR_LSR_UVW_KMS[1], gvz + SOLAR_LSR_UVW_KMS[2]];
    }
    return [gvx, gvy, gvz];
  }
  return [vx, vy, vz];
}
