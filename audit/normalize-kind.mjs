import fs from 'node:fs';
import path from 'node:path';

const dir = 'src/data/fiction';
const map = {
  giant: 'gas_giant', 'gas giant': 'gas_giant', gas_giant: 'gas_giant',
  terrestrial: 'planet', planet: 'planet', dwarf: 'dwarf_planet', dwarf_planet: 'dwarf_planet',
  moon: 'moon', star: 'star', station: 'station', ring: 'ring', asteroid: 'asteroid',
  'asteroid belt': 'ring', object: 'object', reference: undefined,
};
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
  const p = path.join(dir, file);
  const data = JSON.parse(fs.readFileSync(p, 'utf8'));
  let changed = 0;
  for (const b of data.bodies ?? []) {
    const next = map[b.kind];
    if (next !== b.kind) { if (next === undefined) delete b.kind; else b.kind = next; changed++; }
  }
  fs.writeFileSync(p, JSON.stringify(data));
  if (changed) console.log(file, changed);
}
