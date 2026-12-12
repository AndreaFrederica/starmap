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
  await send('Runtime.evaluate', { expression: `(() => {
    const input = document.querySelector('.search-input');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '火星');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('focus', { bubbles: true }));
  })()` });
  await new Promise((r) => setTimeout(r, 800));
  await send('Runtime.evaluate', { expression: "document.querySelector('.search-row .row-main')?.click()" });
  await new Promise((r) => setTimeout(r, 1200));
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync('C:/Users/qwe17/AppData/Local/Temp/starmap-inspector2.png', Buffer.from(shot.result.data, 'base64'));
  console.log('saved');
  ws.close();
};
