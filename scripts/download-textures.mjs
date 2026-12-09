import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://www.solarsystemscope.com/textures/download';

const FILES = [
  ['sol.jpg', '2k_sun.jpg'],
  ['mercury.jpg', '2k_mercury.jpg'],
  ['venus.jpg', '2k_venus_atmosphere.jpg'],
  ['earth.jpg', '2k_earth_daymap.jpg'],
  ['earth_clouds.jpg', '2k_earth_clouds.jpg'],
  ['moon.jpg', '2k_moon.jpg'],
  ['mars.jpg', '2k_mars.jpg'],
  ['jupiter.jpg', '2k_jupiter.jpg'],
  ['saturn.jpg', '2k_saturn.jpg'],
  ['saturn_ring.png', '2k_saturn_ring_alpha.png'],
  ['uranus.jpg', '2k_uranus.jpg'],
  ['neptune.jpg', '2k_neptune.jpg'],
  ['milkyway.jpg', '2k_stars_milky_way.jpg'],
];

const outDir = path.resolve('public/textures');
fs.mkdirSync(outDir, { recursive: true });

async function downloadOne(localName, remoteName) {
  const dest = path.join(outDir, localName);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 5000) {
    console.log(`[skip] ${localName} already exists`);
    return true;
  }
  const url = `${BASE}/${remoteName}`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://www.solarsystemscope.com/textures/',
      },
    });
    if (!res.ok) {
      console.log(`[fail] ${localName} -> HTTP ${res.status}`);
      return false;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000) {
      console.log(`[fail] ${localName} -> too small (${buf.length} bytes)`);
      return false;
    }
    fs.writeFileSync(dest, buf);
    console.log(`[ok]   ${localName} (${(buf.length / 1024).toFixed(1)} KB)`);
    return true;
  } catch (err) {
    console.log(`[err]  ${localName} -> ${err.message}`);
    return false;
  }
}

async function main() {
  const results = await Promise.all(FILES.map(([local, remote]) => downloadOne(local, remote)));
  const okCount = results.filter(Boolean).length;
  console.log(`Downloaded ${okCount}/${FILES.length} real textures to ${outDir}`);
}

main();
