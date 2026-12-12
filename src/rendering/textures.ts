import * as THREE from 'three';

// Deterministic fast hash & 2D value noise for repeatable realistic planetary textures
function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 31);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

const textureCache = new Map<string, THREE.Texture>();
const imageLoader = new THREE.TextureLoader();

const REAL_TEXTURE_MAP: Record<string, string> = {
  sol: '/textures/sol.jpg',
  mercury: '/textures/mercury.jpg',
  venus: '/textures/venus.jpg',
  earth: '/textures/earth.jpg',
  earth_clouds: '/textures/earth_clouds.jpg',
  moon: '/textures/moon.jpg',
  mars: '/textures/mars.jpg',
  jupiter: '/textures/jupiter.jpg',
  saturn: '/textures/saturn.jpg',
  saturn_ring: '/textures/saturn_ring.png',
  uranus: '/textures/uranus.jpg',
  neptune: '/textures/neptune.jpg',
  milkyway: '/textures/milkyway.jpg',
};

const MOON_SURFACE_MAPS = new Set([
  'ariel', 'deimos', 'europa', 'ganymede', 'io', 'miranda', 'oberon',
  'phobos', 'titan', 'titania', 'triton', 'umbriel',
]);

/**
 * Load a real 2K NASA / Solar System Scope equirectangular texture from /textures/,
 * falling back cleanly to procedural generation for minor bodies (Ceres/Pluto).
 */
export function loadRealTexture(
  key: string,
  fallbackFn?: () => THREE.CanvasTexture,
): THREE.Texture {
  const cacheKey = `real-${key}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey)!;

  const url = MOON_SURFACE_MAPS.has(key) ? `/textures/moons/${key}.webp` : REAL_TEXTURE_MAP[key];
  if (!url && fallbackFn) {
    const fb = fallbackFn();
    textureCache.set(cacheKey, fb);
    return fb;
  }

  const tex = imageLoader.load(
    url ?? '',
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 4;
      loaded.needsUpdate = true;
    },
    undefined,
    () => {
      // Silent fallback if file missing
      if (fallbackFn) {
        const fb = fallbackFn();
        (tex as THREE.Texture).image = fb.image;
        tex.needsUpdate = true;
      }
    },
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Crisp Astronomical Point-Spread-Function (PSF) Star Texture:
 * Razor-sharp white core + natural exponential airy halo (no blurry cotton-ball blobs).
 */
export function getCrispStarTexture(): THREE.CanvasTexture {
  const key = 'psf-star';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      if (r >= 1) continue;

      // Sharp Gaussian core + subtle exponential scatter wing
      const core = Math.exp(-r * r * 42.0);
      const wing = 0.28 * Math.exp(-r * 6.5) * (1 - r);
      const intensity = Math.min(1, core + wing);

      const idx = (y * size + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.round(intensity * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Natural Solar Corona Texture (subtle radial glow + delicate 4-point diffraction spikes).
 */
export function getSolarCoronaTexture(): THREE.CanvasTexture {
  const key = 'solar-corona';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 252, 235, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 224, 130, 0.78)');
  grad.addColorStop(0.35, 'rgba(255, 175, 64, 0.24)');
  grad.addColorStop(0.7, 'rgba(255, 120, 30, 0.05)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle diffraction rays
  ctx.save();
  ctx.translate(half, half);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    const ray = ctx.createLinearGradient(-half, 0, half, 0);
    ray.addColorStop(0, 'rgba(255, 230, 170, 0)');
    ray.addColorStop(0.42, 'rgba(255, 240, 200, 0.16)');
    ray.addColorStop(0.5, 'rgba(255, 255, 240, 0.35)');
    ray.addColorStop(0.58, 'rgba(255, 240, 200, 0.16)');
    ray.addColorStop(1, 'rgba(255, 230, 170, 0)');
    ctx.fillStyle = ray;
    ctx.fillRect(-half, -1.2, size, 2.4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Deep-Space Panoramic Skybox Texture:
 * Realistic subtle Milky Way dust band, faint deep-field star clouds, and dark cosmic gradient.
 */
export function getDeepSpaceSkyboxTexture(): THREE.CanvasTexture {
  const key = 'deep-space-skybox';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = (v - 0.5) * Math.PI; // -pi/2 .. +pi/2
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const lon = u * Math.PI * 2;

      // Tilted Galactic band across the sky dome (~62 deg inclination to equatorial)
      const tiltBand = Math.sin(lat) * Math.cos(1.08) + Math.cos(lat) * Math.sin(1.08) * Math.sin(lon - 1.2);
      const bandProfile = Math.exp(-tiltBand * tiltBand * 16.0);

      const n1 = fbm(u * 10, v * 5, 17, 5);
      const n2 = fbm(u * 22 + 4, v * 11 + 2, 93, 4);
      const dustRift = Math.max(0, 1 - Math.abs(tiltBand) * 9.5) * smoothNoise(u * 18, v * 9, 41);

      const mwGlow = Math.max(0, bandProfile * (0.45 + 0.85 * n1) - dustRift * 0.55);

      // Subtle deep cosmic palette (rich dark slate-indigo, warm bulge, faint blue dust)
      const bulge = Math.exp(-Math.pow((lon - 4.65), 2) * 2.2) * bandProfile;
      const r = 4 + mwGlow * 22 + bulge * 26 + n2 * 4;
      const g = 7 + mwGlow * 28 + bulge * 20 + n2 * 5;
      const b = 15 + mwGlow * 42 + bulge * 14 + n2 * 8;

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.min(255, Math.round(r));
      img.data[idx + 1] = Math.min(255, Math.round(g));
      img.data[idx + 2] = Math.min(255, Math.round(b));
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  // Sprinkle ~1,800 faint unresolved background field stars
  let seed = 88123;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1800; i++) {
    const sx = rand() * w;
    const sy = rand() * h;
    const alpha = 0.12 + rand() * 0.42;
    const sz = rand() > 0.9 ? 1.4 : 0.85;
    ctx.fillStyle = `rgba(215, 228, 255, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, sz, sz);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Procedural Equirectangular Planet / Moon Surface Texture
 */
export function getPlanetTexture(bodyId: string): THREE.CanvasTexture {
  const key = `planet-${bodyId}`;
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const seedMap: Record<string, number> = {
    sol: 11,
    mercury: 22,
    venus: 33,
    earth: 44,
    moon: 55,
    mars: 66,
    ceres: 77,
    jupiter: 88,
    saturn: 99,
    uranus: 111,
    neptune: 122,
    pluto: 133,
  };
  const seed = seedMap[bodyId] ?? 50;

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2; // 0 equator -> 1 pole
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let r: number;
      let g: number;
      let b: number;

      if (bodyId === 'sol') {
        const gran = fbm(u * 18, v * 9, seed, 5);
        const flare = fbm(u * 6 + 3, v * 3, seed + 5, 3);
        r = 255;
        g = Math.round(175 + gran * 75);
        b = Math.round(45 + gran * 95 + flare * 35);
      } else if (bodyId === 'earth') {
        const cont = fbm(u * 7.5, v * 3.8, seed, 5);
        const detail = fbm(u * 20, v * 10, seed + 7, 3);
        const clouds = fbm(u * 10 + 1.5, v * 5 + 0.8, seed + 21, 4);
        if (lat > 0.84 - cont * 0.08) {
          // Polar ice caps
          r = 232;
          g = 240;
          b = 248;
        } else if (cont > 0.51) {
          // Continents (forest green -> desert ochre -> mountain gray)
          const elev = (cont - 0.51) / 0.49;
          r = Math.round(58 + elev * 115 + detail * 28);
          g = Math.round(112 + elev * 58 + detail * 18);
          b = Math.round(52 + elev * 42);
        } else {
          // Deep to shallow ocean
          const depth = cont / 0.51;
          r = Math.round(14 + depth * 24);
          g = Math.round(48 + depth * 64);
          b = Math.round(108 + depth * 82);
        }
        // Soft atmospheric clouds
        if (clouds > 0.54) {
          const cAlpha = Math.min(0.82, (clouds - 0.54) * 2.4);
          r = Math.round(r * (1 - cAlpha) + 245 * cAlpha);
          g = Math.round(g * (1 - cAlpha) + 248 * cAlpha);
          b = Math.round(b * (1 - cAlpha) + 255 * cAlpha);
        }
      } else if (bodyId === 'mars') {
        const n = fbm(u * 8, v * 4, seed, 5);
        const dark = fbm(u * 14 + 2, v * 7, seed + 9, 4);
        if (lat > 0.88 - n * 0.04) {
          r = 235;
          g = 228;
          b = 222;
        } else {
          r = Math.round(148 + n * 78 - dark * 32);
          g = Math.round(68 + n * 48 - dark * 18);
          b = Math.round(40 + n * 24);
        }
      } else if (bodyId === 'jupiter') {
        const turb = fbm(u * 10, v * 12, seed, 4) * 0.06;
        const band = Math.sin((v + turb) * Math.PI * 14);
        const fine = fbm(u * 16, v * 18, seed + 3, 3);
        // Great Red Spot
        const grsDist = Math.hypot((u - 0.62) * 5.2, (v - 0.63) * 11.5);
        if (grsDist < 0.42) {
          const t = 1 - grsDist / 0.42;
          r = Math.round(196 + t * 28);
          g = Math.round(92 + (1 - t) * 40);
          b = Math.round(62 + (1 - t) * 28);
        } else {
          const t = band * 0.5 + 0.5;
          r = Math.round(168 + t * 56 + fine * 18);
          g = Math.round(126 + t * 62 + fine * 14);
          b = Math.round(88 + t * 58 + fine * 12);
        }
      } else if (bodyId === 'saturn') {
        const turb = fbm(u * 8, v * 10, seed, 3) * 0.03;
        const band = Math.sin((v + turb) * Math.PI * 12) * 0.5 + 0.5;
        r = Math.round(196 + band * 34);
        g = Math.round(174 + band * 32);
        b = Math.round(122 + band * 36);
      } else if (bodyId === 'venus') {
        const swirl = fbm(u * 7 + Math.sin(v * 6) * 0.4, v * 4, seed, 5);
        r = Math.round(196 + swirl * 44);
        g = Math.round(158 + swirl * 46);
        b = Math.round(96 + swirl * 32);
      } else if (bodyId === 'uranus') {
        const band = Math.sin(v * Math.PI * 6) * 0.5 + 0.5;
        r = Math.round(116 + band * 26);
        g = Math.round(202 + band * 24);
        b = Math.round(218 + band * 22);
      } else if (bodyId === 'neptune') {
        const turb = fbm(u * 9, v * 8, seed, 4);
        const band = Math.sin((v + turb * 0.04) * Math.PI * 9) * 0.5 + 0.5;
        r = Math.round(44 + band * 28 + turb * 16);
        g = Math.round(88 + band * 42 + turb * 24);
        b = Math.round(188 + band * 48 + turb * 18);
      } else {
        // Moon, Mercury, Ceres, Pluto — rocky cratered regolith
        const base = fbm(u * 10, v * 5, seed, 5);
        const crater = fbm(u * 26, v * 13, seed + 13, 3);
        const shade = Math.round(108 + base * 86 - (crater > 0.68 ? 28 : 0));
        const tint = bodyId === 'pluto' ? [1.08, 0.96, 0.88] : bodyId === 'mercury' ? [1.02, 0.99, 0.95] : [1, 1, 1.02];
        r = Math.min(245, Math.round(shade * tint[0]!));
        g = Math.min(245, Math.round(shade * tint[1]!));
        b = Math.min(245, Math.round(shade * tint[2]!));
      }

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, r));
      img.data[idx + 1] = Math.max(0, Math.min(255, g));
      img.data[idx + 2] = Math.max(0, Math.min(255, b));
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Saturn Multi-Band Ring Texture with Cassini Division
 */
export function getSaturnRingTexture(): THREE.CanvasTexture {
  const key = 'saturn-ring';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 256;
  const h = 16;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  for (let x = 0; x < w; x++) {
    const t = x / w; // 0 inner -> 1 outer
    let alpha = 0;
    let r = 216;
    let g = 196;
    let b = 154;

    if (t > 0.08 && t < 0.25) {
      // C Ring (faint)
      alpha = 0.24;
      r = 160;
      g = 148;
      b = 128;
    } else if (t >= 0.25 && t < 0.62) {
      // B Ring (bright dense)
      alpha = 0.72 + Math.sin(t * 140) * 0.14;
      r = 228;
      g = 208;
      b = 168;
    } else if (t >= 0.62 && t < 0.68) {
      // Cassini Division (dark gap)
      alpha = 0.06;
    } else if (t >= 0.68 && t < 0.94) {
      // A Ring
      alpha = 0.56 + Math.sin(t * 190) * 0.1;
      r = 205;
      g = 188;
      b = 156;
    }

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
    ctx.fillRect(x, 0, 1, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Procedural surface texture generated from any exoplanet / sci-fi planet's base hex color & ID
 */
export function getProceduralExoTexture(bodyId: string, baseHex: string): THREE.CanvasTexture {
  const key = `exo-${bodyId}`;
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const baseCol = new THREE.Color(baseHex || '#7dd3fc');
  let seed = 17;
  for (let i = 0; i < bodyId.length; i++) {
    seed = (seed * 31 + bodyId.charCodeAt(i)) % 9973;
  }

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let r: number;
      let g: number;
      let b: number;

      if (bodyId === 'ksp-kerbin' || bodyId === 'ksp-laythe') {
        const cont = fbm(u * 7.2, v * 3.6, seed, 5);
        const clouds = fbm(u * 10 + 1.2, v * 5 + 0.7, seed + 29, 4);
        const seaThresh = bodyId === 'ksp-laythe' ? 0.62 : 0.5;
        if (lat > 0.85 - cont * 0.06) {
          r = 236;
          g = 244;
          b = 252;
        } else if (cont > seaThresh) {
          const elev = (cont - seaThresh) / (1 - seaThresh);
          r = bodyId === 'ksp-laythe' ? Math.round(168 + elev * 52) : Math.round(48 + elev * 95);
          g = bodyId === 'ksp-laythe' ? Math.round(154 + elev * 42) : Math.round(135 + elev * 55);
          b = bodyId === 'ksp-laythe' ? Math.round(112 + elev * 28) : Math.round(52 + elev * 38);
        } else {
          const d = cont / seaThresh;
          r = Math.round(16 + d * 24);
          g = Math.round(72 + d * 74);
          b = Math.round(145 + d * 88);
        }
        if (clouds > 0.58) {
          const a = Math.min(0.75, (clouds - 0.58) * 2.4);
          r = Math.round(r * (1 - a) + 246 * a);
          g = Math.round(g * (1 - a) + 250 * a);
          b = Math.round(b * (1 - a) + 255 * a);
        }
      } else if (bodyId === 'ksp-eve') {
        // Unmistakable KSP Eve: deep violet oceans + bright purple highlands
        const cont = fbm(u * 7.5, v * 3.8, seed, 5);
        if (cont > 0.5) {
          const elev = (cont - 0.5) * 2;
          r = Math.round(138 + elev * 68);
          g = Math.round(72 + elev * 52);
          b = Math.round(192 + elev * 55);
        } else {
          r = Math.round(68 + cont * 45);
          g = Math.round(28 + cont * 26);
          b = Math.round(118 + cont * 68);
        }
      } else if (bodyId === 'ksp-jool') {
        // Iconic KSP Jool: emerald & lime-green turbulent gas giant bands
        const turb = fbm(u * 9, v * 11, seed, 4) * 0.06;
        const band = Math.sin((v + turb) * Math.PI * 13) * 0.5 + 0.5;
        const fine = fbm(u * 15, v * 15, seed + 5, 3);
        r = Math.round(48 + band * 72 + fine * 22);
        g = Math.round(135 + band * 88 + fine * 20);
        b = Math.round(44 + band * 48 + fine * 14);
      } else if (bodyId === 'ksp-minmus') {
        // Iconic KSP Minmus: mint ice-cream turquoise flats + pale mint highlands
        const n = fbm(u * 8, v * 4, seed, 4);
        const flat = n < 0.44;
        r = flat ? 118 : Math.round(152 + n * 58);
        g = flat ? 218 : Math.round(225 + n * 24);
        b = flat ? 198 : Math.round(212 + n * 28);
      } else if (bodyId === 'ksp-duna') {
        const n = fbm(u * 8, v * 4, seed, 5);
        if (lat > 0.84 - n * 0.05) {
          r = 240;
          g = 235;
          b = 232;
        } else {
          r = Math.round(172 + n * 65);
          g = Math.round(74 + n * 42);
          b = Math.round(44 + n * 24);
        }
      } else {
        const n1 = fbm(u * 8, v * 4, seed, 4);
        const n2 = fbm(u * 16 + 3, v * 8 + 1, seed + 19, 3);
        const band = Math.sin((v + n1 * 0.08) * Math.PI * 8) * 0.14;
        const shade = 0.58 + n1 * 0.52 + (n2 - 0.5) * 0.25 + band;
        const polar = lat > 0.85 ? (lat - 0.85) * 3.5 : 0;

        r = Math.min(255, Math.round((baseCol.r * shade + polar * 0.65) * 255));
        g = Math.min(255, Math.round((baseCol.g * shade + polar * 0.68) * 255));
        b = Math.min(255, Math.round((baseCol.b * shade + polar * 0.72) * 255));
      }

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.max(0, Math.min(255, r));
      img.data[idx + 1] = Math.max(0, Math.min(255, g));
      img.data[idx + 2] = Math.max(0, Math.min(255, b));
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Glowing Black Hole Accretion Disk Texture (Interstellar Gargantua / Sgr A* style)
 */
export function getAccretionDiskTexture(): THREE.CanvasTexture {
  const key = 'accretion-disk';
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 256;
  const h = 16;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  for (let x = 0; x < w; x++) {
    const t = x / w;
    const bright = Math.exp(-t * 2.6);
    const wave = 0.82 + 0.18 * Math.sin(t * 75);
    const alpha = Math.max(0, Math.min(1, bright * wave * (t < 0.05 ? t / 0.05 : 1)));
    const r = 255;
    const g = Math.round(110 + bright * 135);
    const b = Math.round(25 + Math.pow(bright, 2) * 190);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export type StarVisualKind =
  | 'supergiant_red'
  | 'supergiant_yellow'
  | 'supergiant_blue'
  | 'giant_red'
  | 'giant_yellow'
  | 'blue_hot'
  | 'white_hot'
  | 'orange_dwarf'
  | 'red_dwarf'
  | 'white_dwarf'
  | 'neutron_star'
  | 'main_seq';

/**
 * Distinct procedural convective plasma texture by MK Stellar Classification
 */
export function getStarSurfaceTexture(kind: StarVisualKind, baseHex: string): THREE.CanvasTexture {
  const key = `star-surf-${kind}-${baseHex}`;
  if (textureCache.has(key)) return textureCache.get(key) as THREE.CanvasTexture;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const col = new THREE.Color(baseHex || '#ffe4b5');

  const seeds: Record<StarVisualKind, number> = {
    supergiant_red: 301,
    supergiant_yellow: 307,
    supergiant_blue: 311,
    giant_red: 313,
    giant_yellow: 317,
    blue_hot: 521,
    white_hot: 523,
    orange_dwarf: 401,
    red_dwarf: 409,
    white_dwarf: 607,
    neutron_star: 617,
    main_seq: 613,
  };
  const seed = seeds[kind];

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      let r: number;
      let g: number;
      let b: number;

      if (kind === 'supergiant_red' || kind === 'giant_red') {
        const cells = fbm(u * (kind === 'giant_red' ? 8 : 5.5), v * 2.8, seed, 5);
        const hot = Math.pow(cells, 1.35);
        const coolerGiant = kind === 'giant_red';
        r = Math.min(255, Math.round((coolerGiant ? 0.38 : 0.55) * 255 + hot * 145));
        g = Math.min(255, Math.round((coolerGiant ? 0.08 : 0.12) * 255 + hot * 110));
        b = Math.min(255, Math.round(8 + Math.pow(hot, 2.2) * 64));
      } else if (kind === 'supergiant_yellow' || kind === 'giant_yellow') {
        const cells = fbm(u * (kind === 'giant_yellow' ? 10 : 6), v * 3, seed, 5);
        const hot = 0.72 + cells * 0.42;
        r = Math.min(255, Math.round(255 * hot));
        g = Math.min(255, Math.round(206 * hot));
        b = Math.min(255, Math.round(102 * hot));
      } else if (kind === 'supergiant_blue') {
        const cells = fbm(u * 9, v * 4.5, seed, 5);
        const hot = 0.78 + cells * 0.33;
        r = Math.min(255, Math.round(120 * hot));
        g = Math.min(255, Math.round(174 * hot));
        b = Math.min(255, Math.round(255 * hot));
      } else if (kind === 'red_dwarf') {
        const gran = fbm(u * 14, v * 7, seed, 4);
        const spot = fbm(u * 6 + 2, v * 3 + 1, seed + 37, 3);
        const flare = spot > 0.76 ? (spot - 0.76) * 3.5 : 0;
        const darkSpot = spot < 0.26 ? 0.42 : 1.0;
        const lum = (0.55 + gran * 0.55) * darkSpot + flare;
        r = Math.min(255, Math.round(Math.min(1, col.r * lum * 1.15) * 255));
        g = Math.min(255, Math.round(Math.min(1, col.g * lum * 0.95 + flare * 0.5) * 255));
        b = Math.min(255, Math.round(Math.min(1, col.b * lum * 0.8 + flare * 0.4) * 255));
      } else if (kind === 'blue_hot' || kind === 'white_hot') {
        const turb = fbm(u * 12, v * 6, seed, 4);
        const lum = 0.78 + turb * 0.32;
        const white = kind === 'white_hot';
        r = Math.min(255, Math.round(Math.min(1, (white ? 0.94 : 0.72) * lum + turb * 0.16) * 255));
        g = Math.min(255, Math.round(Math.min(1, (white ? 0.97 : 0.86) * lum + turb * 0.1) * 255));
        b = white ? Math.round(255 * lum) : 255;
      } else if (kind === 'orange_dwarf') {
        const gran = fbm(u * 15, v * 7, seed, 5);
        const spots = fbm(u * 7 + 1, v * 4, seed + 19, 3);
        const darkSpot = spots < 0.24 ? 0.48 : 1;
        const lum = (0.66 + gran * 0.42) * darkSpot;
        r = Math.min(255, Math.round(Math.min(1, col.r * lum) * 255));
        g = Math.min(255, Math.round(Math.min(1, col.g * lum * 0.9) * 255));
        b = Math.min(255, Math.round(Math.min(1, col.b * lum * 0.72) * 255));
      } else if (kind === 'white_dwarf') {
        const micro = fbm(u * 18, v * 9, seed, 3);
        const lum = 0.9 + micro * 0.12;
        r = Math.min(255, Math.round(235 * lum));
        g = Math.min(255, Math.round(245 * lum));
        b = 255;
      } else if (kind === 'neutron_star') {
        const field = fbm(u * 22, v * 12, seed, 4);
        const pole = Math.pow(Math.abs(Math.sin(v * Math.PI * 3)), 8);
        r = Math.min(255, Math.round(110 + field * 90 + pole * 55));
        g = Math.min(255, Math.round(185 + field * 55 + pole * 40));
        b = 255;
      } else {
        const gran = fbm(u * 18, v * 9, seed, 5);
        const lum = 0.72 + gran * 0.38;
        r = Math.min(255, Math.round(Math.min(1, col.r * lum) * 255));
        g = Math.min(255, Math.round(Math.min(1, col.g * lum) * 255));
        b = Math.min(255, Math.round(Math.min(1, col.b * lum) * 255));
      }

      const idx = (y * w + x) * 4;
      img.data[idx] = Math.max(0, r);
      img.data[idx + 1] = Math.max(0, g);
      img.data[idx + 2] = Math.max(0, b);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}
