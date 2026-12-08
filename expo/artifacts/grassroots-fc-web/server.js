import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(projectDir, 'dist/public');
const rawPort = process.env.PORT;
const port = Number(rawPort);
const configuredBasePath = process.env.BASE_PATH || '/';
const basePath = configuredBasePath.startsWith('/')
  ? configuredBasePath.endsWith('/')
    ? configuredBasePath
    : `${configuredBasePath}/`
  : `/${configuredBasePath.replace(/\/?$/, '/')}`;

if (!rawPort || !Number.isInteger(port) || port <= 0) {
  throw new Error('A valid PORT environment variable is required.');
}

await access(path.join(publicDir, 'index.html'));

const contentTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.map', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'],
  ['.webp', 'image/webp'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
  ['.wasm', 'application/wasm'],
]);

function routePathForRequest(pathname) {
  if (basePath !== '/' && pathname === basePath.slice(0, -1)) {
    return null;
  }
  if (basePath !== '/' && pathname.startsWith(basePath)) {
    return `/${pathname.slice(basePath.length)}`;
  }
  return pathname;
}

function isWithinPublicDir(candidate) {
  return candidate === publicDir || candidate.startsWith(`${publicDir}${path.sep}`);
}

async function findFile(routePath) {
  const safePath = path.posix.normalize(routePath).replace(/^\/+/, '');
  const candidate = path.resolve(publicDir, safePath);
  if (!isWithinPublicDir(candidate)) return null;

  try {
    const info = await stat(candidate);
    if (info.isDirectory()) {
      const indexPath = path.join(candidate, 'index.html');
      await access(indexPath);
      return indexPath;
    }
    if (info.isFile()) return candidate;
  } catch {
    // Try extensionless static pages and then the client-side application shell.
  }

  if (!path.extname(candidate)) {
    for (const alternate of [`${candidate}.html`, path.join(candidate, 'index.html')]) {
      if (!isWithinPublicDir(alternate)) continue;
      try {
        await access(alternate);
        return alternate;
      } catch {
        // Continue to the next static route candidate.
      }
    }
  }

  if (routePath.startsWith('/game/') || routePath === '/game') {
    const gameIndex = path.join(publicDir, 'game/index.html');
    try {
      await access(gameIndex);
      return gameIndex;
    } catch {
      return null;
    }
  }

  if (routePath === '/' || !path.extname(routePath)) {
    return path.join(publicDir, 'index.html');
  }

  return null;
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
  } catch {
    response.writeHead(400).end('Bad request');
    return;
  }

  const routePath = routePathForRequest(pathname);
  if (routePath === null) {
    response.writeHead(308, { Location: basePath }).end();
    return;
  }

  const filePath = await findFile(routePath);
  if (!filePath) {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }

  try {
    const fileInfo = await stat(filePath);
    const isHtml = path.extname(filePath) === '.html';
    const headers = {
      'Content-Type': contentTypes.get(path.extname(filePath)) || 'application/octet-stream',
      'Content-Length': fileInfo.size,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=3600',
    };

    if (request.method === 'HEAD') {
      response.writeHead(200, headers).end();
      return;
    }

    response.writeHead(200, headers);
    createReadStream(filePath).pipe(response);
  } catch {
    response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Unable to read file');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Grassroots FC web export serving on port ${port} at ${basePath}`);
});
