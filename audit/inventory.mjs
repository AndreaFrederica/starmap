// Uses Vite's module runner (same resolver the app uses) so the inventory is
// generated from the real runtime data modules with the `@` alias.
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(process.cwd());
const require = createRequire(import.meta.url);
// vite is a transitive dependency under pnpm; resolve its real dist entry.
const viteEntry = require.resolve('vite', {
  paths: [path.join(root, 'node_modules/.pnpm/node_modules')],
});
const { createServer } = await import(pathToFileURL(viteEntry).href);

const server = await createServer({
  root,
  configFile: false,
  logLevel: 'error',
  resolve: { alias: { '@': path.join(root, 'src') } },
  server: { middlewareMode: true },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true },
});

try {
  const mod = await server.ssrLoadModule('/audit/payload.ts');
  fs.writeFileSync(path.join(root, 'audit/generated/inventory.json'), JSON.stringify(mod.payload));
  console.log('written', Object.keys(mod.payload));
} finally {
  await server.close();
}
