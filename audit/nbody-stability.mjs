import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = process.cwd();
const require = createRequire(import.meta.url);
const viteEntry = require.resolve('vite', { paths: [path.join(root, 'node_modules/.pnpm/node_modules')] });
const { createServer } = await import(pathToFileURL(viteEntry).href);
const server = await createServer({
  root, configFile: false, logLevel: 'error',
  resolve: { alias: { '@': path.join(root, 'src') } },
  server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true },
});
try {
  const mod = await server.ssrLoadModule('/src/physics/multiStar.ts');
  const short = mod.getMultiStarStability();
  const long = mod.runLongTermStability(128);
  fs.writeFileSync(path.join(root, 'audit/generated/stability.json'), JSON.stringify({ short, long }, null, 1));
  console.log(JSON.stringify({ short, long }, null, 1));
} finally {
  await server.close();
}
