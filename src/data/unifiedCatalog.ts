import type { CelestialBody } from '@/types/astronomy';
import { parseHygCatalog, type HygCatalogFile } from '@/data/hygCatalog';
import { FAMOUS_GALACTIC_STARS, generateMilkyWaySectorStars } from '@/data/galacticStars';
import { withMessierMetadata } from '@/data/messier';
import { loadGalaxyCatalog } from '@/data/galaxies';
import { buildExoplanetBodies } from '@/data/exoplanets';

export interface UnifiedCatalog {
  hygStars: CelestialBody[];
  exoplanetBodies: CelestialBody[];
  galaxies: CelestialBody[];
  hostPool: CelestialBody[];
}

export type CatalogProgress = (pct: number, message: string) => void;

/**
 * Single entry point for every catalog layer the map needs:
 * HYG stars + famous galactic stars + generated Milky Way stars +
 * exoplanets/fiction bodies + deep-space galaxies.
 */
export async function loadUnifiedCatalog(opts: {
  solarBodies: CelestialBody[];
  deepSpaceBodies: CelestialBody[];
  epoch: Date;
  onProgress?: CatalogProgress;
}): Promise<UnifiedCatalog> {
  const progress = opts.onProgress ?? (() => {});
  const galaxiesRequest = loadGalaxyCatalog(opts.deepSpaceBodies);

  progress(22, '正在加载 54,000+ 真实 HYG 星表数据...');
  const res = await fetch('/data/stars-hyg.json');
  let rawText = '';
  const totalBytes = Number(res.headers.get('content-length') || 0);
  if (res.body && totalBytes > 0) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        rawText += decoder.decode(value, { stream: true });
        const ratio = Math.min(1, received / totalBytes);
        progress(22 + ratio * 52, `正在下载星表数据 (${(received / 1_048_576).toFixed(1)} / ${(totalBytes / 1_048_576).toFixed(1)} MB)...`);
      }
    }
    rawText += decoder.decode();
  } else {
    rawText = await res.text();
  }

  progress(78, '正在解析星表与构建银河系 / 科幻星系模型...');
  const parsed = parseHygCatalog(JSON.parse(rawText) as HygCatalogFile);
  const hygStars = [...parsed, ...FAMOUS_GALACTIC_STARS.map(withMessierMetadata), ...generateMilkyWaySectorStars(2500)];
  const hostPool = [...opts.solarBodies, ...hygStars, ...opts.deepSpaceBodies];
  const exoplanetBodies = buildExoplanetBodies(hostPool, opts.epoch);
  const galaxies = await galaxiesRequest;
  return { hygStars, exoplanetBodies, galaxies, hostPool };
}
