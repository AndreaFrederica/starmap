const ws = new WebSocket('ws://127.0.0.1:9222/devtools/page/B0BDB1F1BC6D4D5698BFF08802F0EEB9');
const expr = `JSON.stringify(Array.from(document.querySelectorAll('*')).filter(e=>e.children.length===0&&e.textContent.trim()==='火星').slice(0,8).map(e=>({tag:e.tagName,cls:e.className,parent:e.parentElement?.className})))`;
ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
ws.onmessage = (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id === 1) {
    console.log(msg.result?.result?.value ?? msg.result?.exceptionDetails?.text);
    ws.close();
  }
};
