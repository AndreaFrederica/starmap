const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/B0BDB1F1BC6D4D5698BFF08802F0EEB9');
const expr = `JSON.stringify((()=>{const e=document.querySelector('.inspector-card'); if(!e)return null; const r=e.getBoundingClientRect(); const t=document.querySelector('.right-map-tools')?.getBoundingClientRect(); return {card:[r.left,r.right],tool:[t?.left,t?.right],win:innerWidth};})())`;
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id === 1) { console.log(msg.result?.result?.value); ws.close(); }
};
