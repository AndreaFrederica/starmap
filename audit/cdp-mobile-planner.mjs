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
  await send('Emulation.setDeviceMetricsOverride', { width: 522, height: 1258, deviceScaleFactor: 1, mobile: true });
  await new Promise((r) => setTimeout(r, 600));
  await send('Runtime.evaluate', { expression: `(() => {
    const buttons = [...document.querySelectorAll('.search-card .collapse-btn')];
    buttons.at(-1)?.click();
  })()` });
  await new Promise((r) => setTimeout(r, 900));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('C:/Users/qwe17/AppData/Local/Temp/starmap-mobile-planner.png', Buffer.from(shot.result.data, 'base64'));
  console.log('saved');
  ws.close();
};
