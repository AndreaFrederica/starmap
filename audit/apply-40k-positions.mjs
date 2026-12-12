import fs from 'node:fs';

// Digitized from the 9th-edition Era Indomitus galaxy map via Cartographia
// Imperialis (https://cartographia40k.com): 0..1000 map space, core at (500,500),
// disk radius ~470 = ~50,000 ly. This is an unofficial approximation, not an
// official coordinate system; Terra is anchored at the Sun.
const MAP = {
  'cadian-system-40k': [194, 323],
  'fenris-system-40k': [332, 380],
  'baal-system-40k': [545, 295],
  'macragge-system-40k': [723, 842],
  'armageddon-system-40k': [312, 411],
  'prospero-system-40k': [356, 405],
  'nostramo-system-40k': [795, 192],
};
const TERRA = [242, 522];
const SCALE_LY = 50_000 / 470;
const CORE = [258, -22];
const phi = Math.atan2(CORE[1], CORE[0]);
// galactic (X to centre, Y to l=90, Z north) -> ICRS equatorial J2000
const GAL_TO_ICRS = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.4448296300, 0.7469822445],
  [-0.8676661490, -0.1980763734, 0.4559837762],
];

const path = 'src/data/fiction/warhammer-40k.json';
const data = JSON.parse(fs.readFileSync(path, 'utf8'));
for (const system of data.systems) {
  const xy = MAP[system.id];
  if (!xy) continue;
  const e = (xy[0] - TERRA[0]) * SCALE_LY;
  const n = (xy[1] - TERRA[1]) * SCALE_LY;
  const a = e * Math.cos(phi) + n * Math.sin(phi);
  const b = -e * Math.sin(phi) + n * Math.cos(phi);
  const pos = [
    GAL_TO_ICRS[0][0] * a + GAL_TO_ICRS[0][1] * b,
    GAL_TO_ICRS[1][0] * a + GAL_TO_ICRS[1][1] * b,
    GAL_TO_ICRS[2][0] * a + GAL_TO_ICRS[2][1] * b,
  ].map((v) => Math.round(v * 10) / 10);
  const dist = Math.hypot(...pos);
  const ra = ((Math.atan2(pos[1], pos[0]) * 180) / Math.PI + 360) % 360;
  const dec = (Math.asin(pos[2] / dist) * 180) / Math.PI;
  system.posLy = pos;
  system.distLy = Math.round(dist);
  system.sky = [Math.round(ra * 10) / 10, Math.round(dec * 10) / 10, system.distLy];
  system.note = `${system.note} 位置按 9th Edition 银河图数字化（Cartographia Imperialis，核心 (500,500)、盘半径约 50,000 ly），为近似坐标，非官方坐标系统。`;
  console.log(system.id, system.distLy, system.posLy, system.sky);
}
fs.writeFileSync(path, JSON.stringify(data));
