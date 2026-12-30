import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./dist/client/', import.meta.url));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'], ['.jpg', 'image/jpeg'], ['.png', 'image/png'], ['.webp', 'image/webp'],
  ['.txt', 'text/plain; charset=utf-8'], ['.xml', 'application/xml; charset=utf-8'],
  ['.mp4', 'video/mp4'], ['.glb', 'model/gltf-binary'],
]);

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    let file = resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (file !== resolve(root) && !file.startsWith(`${resolve(root)}${sep}`)) throw new Error('Invalid path');
    if ((await stat(file)).isDirectory()) {
      if (!url.pathname.endsWith('/')) {
        response.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end();
        return;
      }
      file = join(file, 'index.html');
    }
    const info = await stat(file);
    if (!info.isFile()) throw new Error('Not a file');
    const type = types.get(extname(file)) ?? 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Content-Length': info.size };
    if (type === 'video/mp4') {
      headers['Accept-Ranges'] = 'bytes';
      const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
      if (range && (range[1] || range[2])) {
        const start = range[1] ? Number(range[1]) : Math.max(0, info.size - Number(range[2]));
        const end = range[1] && range[2] ? Math.min(info.size - 1, Number(range[2])) : info.size - 1;
        if (start > end || start >= info.size) {
          response.writeHead(416, { 'Content-Range': `bytes */${info.size}` }).end();
          return;
        }
        response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': end - start + 1 });
        if (request.method === 'HEAD') response.end();
        else createReadStream(file, { start, end }).pipe(response);
        return;
      }
    }
    response.writeHead(200, headers);
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Page not found');
  }
});

const port = Number(process.argv[2] ?? 4179);
server.listen(port, '127.0.0.1', () => console.log(`Local preview at http://127.0.0.1:${port}/`));
