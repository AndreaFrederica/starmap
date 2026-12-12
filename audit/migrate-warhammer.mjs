import fs from 'node:fs';
const wh = JSON.parse(fs.readFileSync('audit/findings/warhammer-40k.json', 'utf8'));
const REAL = {
  'mercury-40k': 'mercury', 'venus-40k': 'venus', 'terra-40k': 'earth', 'earth-40k': 'earth',
  'luna-40k': 'moon', 'mars-40k': 'mars', 'phobos-40k': 'phobos', 'deimos-40k': 'deimos',
  'ceres-40k': 'ceres', 'jupiter-40k': 'jupiter', 'io-40k': 'io', 'europa-40k': 'europa',
  'ganymede-40k': 'ganymede', 'callisto-40k': 'callisto', 'saturn-40k': 'saturn',
  'titan-40k': 'titan', 'mimas-40k': 'mimas', 'iapetus-40k': 'iapetus',
  'uranus-40k': 'uranus', 'ariel-40k': 'ariel', 'umbriel-40k': 'umbriel', 'oberon-40k': 'oberon',
  'neptune-40k': 'neptune', 'triton-40k': 'triton', 'pluto-40k': 'pluto',
};
function hashSky(id) {
  let h = 0; for (const c of id) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return [h % 36000 / 100, (h >>> 8) % 140 - 70, 50 + (h >>> 15) % 400];
}
function pos([ra, dec, ly]) {
  const r = ra * Math.PI / 180, d = dec * Math.PI / 180;
  return [ly * Math.cos(d) * Math.cos(r), ly * Math.cos(d) * Math.sin(r), ly * Math.sin(d)];
}
const systems = [], bodies = [], calibrations = {}, starCalibrations = {};
for (const s of wh.systems) {
  const sky = s.id === 'sol-system-40k' ? undefined : hashSky(s.id);
  systems.push({
    id: s.id, name: s.name, zh: s.zh, note: s.note ?? '', color: '#ffd8a6',
    sky, posLy: sky ? pos(sky) : undefined, distLy: sky ? sky[2] : undefined,
    spect: s.star?.spect, massSolar: s.star?.mass_solar, radiusKm: s.star?.radius_km,
    realHost: s.id === 'sol-system-40k' ? { id: 'sol', source: s.star?.source_url ?? 'https://warhammer40k.fandom.com/wiki/Sol_System' } : undefined,
  });
  if (s.star?.mass_solar) starCalibrations[s.id] = { spect: s.star.spect, massSolar: s.star.mass_solar, radiusKm: s.star.radius_km };
  for (const w of s.worlds) {
    if (REAL[w.id]) {
      bodies.push({ id: w.id, system: s.id, name: w.name, zh: w.zh, realBodyId: REAL[w.id], parent: s.id, kind: 'reference', aliases: [], fictionParameters: [] });
      continue;
    }
    const parent = !w.parent_id || /-star$/.test(w.parent_id) ? s.id : w.parent_id;
    bodies.push({
      id: w.id, system: s.id, name: w.name, zh: w.zh, parent, worldParent: undefined,
      aAU: w.a_au, radiusKm: w.radius_km, mu: (4 / 3) * Math.PI * 6.6743e-11 * (w.type === 'gas giant' ? 1326 : 5514) * w.radius_km ** 3,
      e: w.e, iDeg: w.i_deg, periodYears: w.period_days / 365.25, fixed: false,
      parkingAltKm: Math.max(1, w.radius_km * 0.04),
      omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 0,
      aliases: [], color: '#b8a98f', note: `${w.type}（40K 提案；${w.basis}）。${w.note ?? ''}`.slice(0, 180),
      kind: w.type, massSource: 'fictional-parameter',
      fictionParameters: [{ parameter: '成员、半径、轨道', level: ['official', 'game', 'community'].includes(w.basis) ? w.basis : 'estimate', source: w.source_url, detail: (w.source_locator ?? '').slice(0, 200) }],
    });
    calibrations[w.id] = {
      radiusKm: w.radius_km, axisAU: w.a_au, eccentricity: w.e,
      orbitPlane: { iDeg: w.i_deg, omegaNodeDeg: 0, argPeriDeg: 0, meanAnomalyJ2000Deg: 0 },
      sources: [{ parameter: '成员、半径、轨道', level: ['official', 'game', 'community'].includes(w.basis) ? w.basis : 'estimate', source: w.source_url, detail: (w.source_locator ?? '').slice(0, 200) }],
    };
  }
}
fs.writeFileSync('src/data/fiction/warhammer-40k.json', JSON.stringify({
  work: '战锤 40K', aliases: ['Warhammer 40,000', '40K'], source: 'https://warhammer40k.fandom.com/',
  systems, bodies, calibrations, starCalibrations,
}));
console.log('systems', systems.length, 'bodies', bodies.length, 'real refs', bodies.filter((b) => b.realBodyId).length);
