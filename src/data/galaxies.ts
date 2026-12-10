import { raDecDistToIcrs } from '@/data/solarSystem';
import type { CelestialBody } from '@/types/astronomy';

type GalaxyRow = [designation: string, raDeg: number, decDeg: number, redshift: number, constellation: string];

export async function loadGalaxyCatalog(): Promise<CelestialBody[]> {
  const response = await fetch('/data/galaxies-openngc.json');
  if (!response.ok) throw new Error(`OpenNGC HTTP ${response.status}`);
  const { galaxies } = await response.json() as { galaxies: GalaxyRow[] };
  return galaxies.map(([designation, ra, dec, redshift, con]) => {
    const name = designation.replace(/^(NGC|IC)0*(\d+)$/, '$1 $2');
    // Nearby-universe Hubble relation, with H₀ = 70 km/s/Mpc.
    const distLy = (299_792.458 * redshift / 70) * 3_261_563.777;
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
  });
}
