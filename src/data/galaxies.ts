import { raDecDistToIcrs } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';

type GalaxyRow = [designation: string, raDeg: number, decDeg: number, redshift: number, constellation: string];
type LocalGalaxyRow = [designation: string, raDeg: number, decDeg: number, distanceMpc: number, aliases: string[]];

const LYS_PER_MPC = 3_261_563.777;
export const LOCAL_GALAXY_MAX_LY = 11 * LYS_PER_MPC;

function designationKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(ngc|ic)0+(?=\d)/, '$1');
}

function displayName(designation: string): string {
  return designation.replace(/^(NGC|IC|UGC|UGCA)0*(\d+)$/, '$1 $2');
}

async function loadRows<Row>(file: string): Promise<Row[]> {
  try {
    const response = await fetch(`/data/${file}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { galaxies } = await response.json() as { galaxies: Row[] };
    return galaxies;
  } catch (error) {
    console.warn(`星系目录加载失败 ${file}`, error);
    return [];
  }
}

export async function loadGalaxyCatalog(existingBodies: CelestialBody[]): Promise<CelestialBody[]> {
  const [localRows, openNgcRows] = await Promise.all([
    loadRows<LocalGalaxyRow>('galaxies-local-volume.json'),
    loadRows<GalaxyRow>('galaxies-openngc.json'),
  ]);
  const existingGalaxies = existingBodies.filter((body) => body.category === 'local_group' || body.category === 'galaxy');
  const existingKeys = new Set(existingGalaxies.flatMap((body) =>
    [body.id, body.name, ...(body.aliases ?? [])].map(designationKey)));
  const localKeys = new Set<string>();
  const openNgcIds = new Map(openNgcRows.map(([name]) => [designationKey(name), name.toLowerCase()]));

  const local: CelestialBody[] = [];
  const matchingDirection = Math.cos(Math.PI / 7200); // 90 arcseconds.
  for (const [designation, ra, dec, distanceMpc, aliases] of localRows) {
    const key = designationKey(designation);
    const name = displayName(designation);
    const distLy = distanceMpc * LYS_PER_MPC;
    const direction = raDecDistToIcrs(ra, dec, 1);
    const keys = [key, ...aliases.map(designationKey)];
    keys.forEach((alias) => localKeys.add(alias));
    const sameDirection = existingGalaxies.some(({ posLy, distLy: existingDist }) =>
      (direction[0] * posLy[0] + direction[1] * posLy[1] + direction[2] * posLy[2]) / existingDist > matchingDirection);
    if (keys.some((alias) => existingKeys.has(alias)) || sameDirection) continue;
    local.push({
      id: keys.map((alias) => openNgcIds.get(alias)).find(Boolean) ?? `local-galaxy-${key}`,
      name,
      zh: name,
      aliases,
      category: 'galaxy',
      posLy: raDecDistToIcrs(ra, dec, distLy),
      distLy,
      color: '#a5b4fc',
      note: `近邻星系目录（Karachentsev 等，2013）· 目录距离 ${distanceMpc} Mpc。`,
    });
  }

  // Keep nearby entries first so the map can draw the nearby subset from the same buffer.
  const distant = openNgcRows.filter(([designation]) => !localKeys.has(designationKey(designation)));
  return [...local, ...distant.map(([designation, ra, dec, redshift, con]): CelestialBody => {
    const name = displayName(designation);
    // Nearby-universe Hubble relation, with H₀ = 70 km/s/Mpc.
    const distLy = (299_792.458 * redshift / 70) * LYS_PER_MPC;
    return {
      id: designation.toLowerCase(),
      name,
      zh: name,
      category: 'galaxy',
      posLy: raDecDistToIcrs(ra, dec, distLy),
      distLy,
      con,
      color: '#a5b4fc',
      note: `OpenNGC · 红移 z = ${redshift}，距离为哈勃关系估算值。`,
    };
  })];
}
