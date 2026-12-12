import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const head = execFileSync('git', ['show', 'HEAD:src/data/exoplanets.ts'], { encoding: 'utf8' });
const ids = ['k2-18b', 'lhs-1140b', 'kepler-22b'];
const blocks = [];
for (const id of ids) {
  const marker = `id: '${id}'`;
  const at = head.indexOf(marker);
  if (at < 0) throw new Error(`missing ${id}`);
  let start = head.lastIndexOf('{', at);
  let depth = 0;
  let end = start;
  for (; end < head.length; end++) {
    if (head[end] === '{') depth++;
    else if (head[end] === '}') { depth--; if (depth === 0) break; }
  }
  let block = head.slice(start, end + 1).trimEnd();
  if (!block.endsWith(',')) block += ',';
  blocks.push(block);
}
const p = 'src/data/exoplanets.ts';
const lines = fs.readFileSync(p, 'utf8').split('\n');
const close = lines.findIndex((l, i) => i > 50 && l.trim() === '];');
if (close < 0) throw new Error('seed array end not found');
lines.splice(close, 0, ...blocks.join('\n').split('\n'));
fs.writeFileSync(p, lines.join('\n'));
console.log('restored', ids.join(', '), 'at line', close + 1);

