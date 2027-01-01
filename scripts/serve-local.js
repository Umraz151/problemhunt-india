const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const port = Number(process.argv[2] || 4174);

function resolveFile(urlPath) {
  const candidates = [];
  if (urlPath === '/') candidates.push('/index.html');
  else {
    candidates.push(urlPath);
    // Firebase Hosting cleanUrls: /problems -> /problems.html, /problems/<id> -> /problems/<id>.html
    if (!path.extname(urlPath)) candidates.push(urlPath + '.html');
    candidates.push(path.join(urlPath, 'index.html'));
  }
  for (const c of candidates) {
    const file = path.join(root, c);
    if (!file.startsWith(root)) continue;
    try {
      if (fs.statSync(file).isFile()) return file;
    } catch (e) {}
  }
  return null;
}

http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end('bad request'); }
  const file = resolveFile(urlPath);
  if (!file) {
    // mimic Firebase SPA fallback for unknown paths
    const fallback = path.join(root, 'index.html');
    fs.readFile(fallback, (err, data) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': types['.html'] });
      res.end(data);
    });
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('listening ' + port));
