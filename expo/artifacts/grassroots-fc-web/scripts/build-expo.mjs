import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const expoDir = path.resolve(packageDir, '../grassroots-fc');
const outputDir = path.resolve(packageDir, 'public/game');

function normalizeBasePath(value) {
  const base = value?.trim();
  if (!base) {
    throw new Error('BASE_PATH is required to export the game at the artifact route.');
  }

  const withLeadingSlash = base.startsWith('/') ? base : `/${base}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
}

const basePath = normalizeBasePath(process.env.BASE_PATH);
const gameBaseUrl = `${basePath}game`.replace(/\/$/, '');
const tempProjectDir = await mkdtemp(path.join(os.tmpdir(), 'grassroots-fc-web-export-'));

try {
  await cp(expoDir, tempProjectDir, {
    recursive: true,
    filter(source) {
      const name = path.basename(source);
      return !['node_modules', '.expo', '.git', 'dist', 'web-build', 'coverage'].includes(name);
    },
  });

  await symlink(path.join(expoDir, 'node_modules'), path.join(tempProjectDir, 'node_modules'), 'dir');
  await writeFile(
    path.join(tempProjectDir, 'app.config.js'),
    `module.exports = ({ config }) => ({\n` +
      `  ...config,\n` +
      `  web: {\n` +
      `    ...(config.web || {}),\n` +
       `    output: 'static',\n` +
      `  },\n` +
      `  experiments: {\n` +
      `    ...(config.experiments || {}),\n` +
      `    baseUrl: ${JSON.stringify(gameBaseUrl)},\n` +
      `  },\n` +
      `});\n`,
  );

  await rm(outputDir, { recursive: true, force: true });
  await mkdir(path.dirname(outputDir), { recursive: true });

  console.log(`Exporting Grassroots FC for web at ${basePath}game/`);
  execFileSync(
    path.join(expoDir, 'node_modules/.bin/expo'),
    ['export', '--platform', 'web', '--output-dir', outputDir],
    {
      cwd: tempProjectDir,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'production' },
    },
  );
  console.log(`Web export ready in ${outputDir}`);
} finally {
  await rm(tempProjectDir, { recursive: true, force: true });
}
