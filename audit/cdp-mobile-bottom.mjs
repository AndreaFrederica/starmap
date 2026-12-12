import fs from 'node:fs';
const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/B0BDB1F1BC6D4D5698BFF08802F0EEB9');
let id = 0;
function send(method, params = {}) {
  return new Promise((resolve) => {
    const my = ++id;
    const handler = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === my) { ws.removeEventListener('message', handler); resolve(msg); }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: my, method, params }));
  });
}
ws.onopen = async () => {
  await send('Runtime.evaluate', { expression: `(() => { const p=document.querySelector('.planner-card'); if(p) p.scrollTop=p.scrollHeight; })()` });
  await new Promise((r) => setTimeout(r, 500));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('C:/Users/qwe17/AppData/Local/Temp/starmap-mobile-planner-bottom.png', Buffer.from(shot.result.data, 'base64'));
  console.log('saved');
  ws.close();
};
