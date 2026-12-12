// Merge per-work cross references into the single public CROSS-WORK.md.
import fs from 'node:fs';
import path from 'node:path';

const dir = path.join(process.cwd(), 'audit/findings');
const crossDir = path.join(dir, 'cross');
const header = fs.readFileSync(path.join(dir, 'CROSS-WORK.md'), 'utf8').split('## 已合并条目')[0];
const files = fs.readdirSync(crossDir).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
const parts = files.map((f) => {
  const body = fs.readFileSync(path.join(crossDir, f), 'utf8').trim();
  return `### ${f.replace(/\.md$/, '')}\n\n${body}`;
});
fs.writeFileSync(path.join(dir, 'CROSS-WORK.md'), header + '## 已合并条目\n\n' + parts.join('\n\n---\n\n') + '\n');
console.log('merged', files.length, 'cross files');
