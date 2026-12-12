export function updateBootSplash(pct: number, text: string) {
  const bar = document.getElementById('boot-splash-bar');
  const status = document.getElementById('boot-splash-status');
  if (bar) bar.style.width = `${Math.max(8, Math.min(100, pct))}%`;
  if (status) status.textContent = text;
}

export function dismissBootSplash() {
  const el = document.getElementById('astronav-boot-splash');
  if (!el) return;
  updateBootSplash(100, '星图与轨道引擎已就绪');
  el.classList.add('is-ready');
  setTimeout(() => el.remove(), 480);
}

export async function copyTextToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
}
