// Minimal CSV sanity checker for the audit deliverables.
import fs from 'node:fs';

function parse(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const checks = [
  ['fiction-audit.csv', ['work', 'continuity', 'system_id', 'body_id', 'field', 'current_value', 'proposed_value', 'unit', 'status', 'evidence_level', 'source_url', 'source_locator', 'reasoning', 'confidence'],
    ['status', ['confirmed', 'corrected', 'estimated', 'unresolved', 'conflict']],
    ['evidence_level', ['official', 'game', 'community', 'estimate']]],
  ['fiction-missing-bodies.csv', ['work', 'continuity', 'system_id', 'suggested_id', 'name', 'type', 'parent_id', 'number', 'parameters', 'source_url', 'source_locator', 'note', 'status', 'evidence_level'], null, null],
];

for (const [file, header, statusCheck, evidenceCheck] of checks) {
  const text = fs.readFileSync(`audit/output/${file}`, 'utf8').replace(/^\uFEFF/, '');
  const rows = parse(text);
  const head = rows[0];
  const problems = [];
  if (head.join(',') !== header.join(',')) problems.push('header mismatch: ' + head.join(','));
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length !== header.length) problems.push(`row ${i + 1}: ${r.length} fields`);
    if (!r[0]) problems.push(`row ${i + 1}: empty work`);
    if (statusCheck) {
      const idx = header.indexOf(statusCheck[0]);
      if (!statusCheck[1].includes(r[idx])) problems.push(`row ${i + 1}: bad status ${r[idx]}`);
    }
    if (evidenceCheck) {
      const idx = header.indexOf(evidenceCheck[0]);
      if (!evidenceCheck[1].includes(r[idx])) problems.push(`row ${i + 1}: bad evidence ${r[idx]}`);
    }
  }
  console.log(file, 'rows', rows.length - 1, 'problems', problems.length, problems.slice(0, 5));
}
