// Static server for the E2E fixture page. Port matches the patched manifest.

import { readFile } from 'fs/promises';
import http from 'http';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = resolve(here, 'fixtures');
const PORT = 3839;

http
  .createServer(async (req, res) => {
    const url = req.url ?? '/';
    const file = url === '/' || url.startsWith('/?') ? '/chat-page.html' : url;
    try {
      const data = await readFile(resolve(fixtures, `.${file}`));
      res.setHeader(
        'Content-Type',
        file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream',
      );
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end('not found');
    }
  })
  .listen(PORT, () => {
    console.log(`fixture server on http://localhost:${PORT}`);
  });
