/* Serves the built site with the routes from nginx.conf, for browser checks only. */
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const root = path.dirname(__dirname);
const { createVoiceHandler } = require('../server/grok-voice/server.js');
/* The two React apps built from niche-masteries/, served the way nginx serves them. */
const NICHE_APPS = { '/agents/rei': 'niche-masteries/dist-rei', '/agents/commerce': 'niche-masteries/dist-commerce' };
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', mp4: 'video/mp4', json: 'application/json', mp3: 'audio/mpeg', webp: 'image/webp' };

/* Reads exact locations and redirects out of nginx.conf, so the two cannot drift apart. */
function routes() {
  const conf = fs.readFileSync(path.join(root, 'nginx.conf'), 'utf8');
  const files = new Map(), moves = new Map();
  for (const [, from, to] of conf.matchAll(/location = (\S+)\s*\{[^}]*try_files (\/\S+) /g)) files.set(from, to);
  for (const [, from, to] of conf.matchAll(/location = (\S+)\s*\{\s*return 30[12] (\S+);/g)) moves.set(from, to);
  return { files, moves };
}

function serve(port = 0) {
  const { files, moves } = routes();
  /* The live voice endpoint, unconfigured here (no XAI_API_KEY), so it answers 503 like an unconfigured server. */
  const voice = createVoiceHandler({ env: {}, rateLimit: { limit: 10000 } });
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/grok-voice/session') { voice(req, res); return; }
    if (moves.has(url.pathname)) { res.writeHead(302, { location: moves.get(url.pathname) }).end(); return; }
    let name = files.get(url.pathname) || decodeURIComponent(url.pathname);
    if (name === '/') name = '/index.html';
    let file = path.join(root, name);
    if (url.pathname.startsWith('/trading-master')) {
      file = path.join(root, 'trading-master/dist', url.pathname.slice('/trading-master'.length));
      if (!path.extname(file)) file = path.join(root, 'trading-master/dist/index.html');
    }
    for (const [prefix, dist] of Object.entries(NICHE_APPS)) {
      if (url.pathname !== prefix && !url.pathname.startsWith(prefix + '/')) continue;
      file = path.join(root, dist, decodeURIComponent(url.pathname.slice(prefix.length)));
      if (!path.extname(file)) file = path.join(root, dist, 'index.html');
    }
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('not found'); return; }
    const size = fs.statSync(file).size, type = types[path.extname(file).slice(1)] || 'application/octet-stream';
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    if (range) {
      const start = +range[1], end = range[2] ? +range[2] : size - 1;
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'content-length': size });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => done({ server, base: 'http://127.0.0.1:' + server.address().port })));
}
module.exports = { root, routes, serve };
if (require.main === module) serve(Number(process.env.PORT) || 8099).then(({ base }) => console.log(base));
