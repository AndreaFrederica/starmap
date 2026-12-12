const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/B0BDB1F1BC6D4D5698BFF08802F0EEB9');
const expr = `JSON.stringify((()=>{
  const pick=(sel)=>{const e=document.querySelector(sel); if(!e)return null; const c=getComputedStyle(e); return {sel, bg:c.backgroundColor, color:c.color, border:c.border, radius:c.borderRadius, h:e.getBoundingClientRect().height};};
  return [pick('.search-row .result-action'), pick('.preset-tag'), pick('.node-add-btn'), pick('.btn-primary.map-btn-compact'), pick('.insp-quick-actions .btn-primary')];
})())`;
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
ws.onmessage = (event) => { const m = JSON.parse(event.data); if (m.id === 1) { console.log(m.result?.result?.value); ws.close(); } };
