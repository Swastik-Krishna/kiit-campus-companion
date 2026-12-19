const { createHash } = require('node:crypto');
const { readdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const output = join(__dirname, '..', 'dist');
const files = readdirSync(output, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== 'service-worker.js')
  .map((entry) => join(entry.parentPath, entry.name).slice(output.length))
  .sort();

// Register the worker only in builds that include the offline cache.
for (const file of files.filter((file) => file.endsWith('.html'))) {
  const path = join(output, file);
  const html = readFileSync(path, 'utf8');
  const registration = '<script src="/register-offline.js" defer></script>';
  if (!html.includes(registration)) {
    writeFileSync(path, html.replace('</head>', registration + '</head>'));
  }
}

// Include file contents so HTML-only changes also invalidate the cache.
const hash = createHash('sha256').update(readFileSync(__filename));
for (const file of files) {
  hash.update(file).update(readFileSync(join(output, file)));
}

writeFileSync(join(output, 'service-worker.js'), `
const prefix = 'kiit-campus-';
const version = prefix + ${JSON.stringify(hash.digest('hex'))};
const assets = ${JSON.stringify(files)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll(assets)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== version)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(version);
    if (event.request.mode === 'navigate') {
      const path = url.pathname.replace(/\\/$/, '');
      const page = path.endsWith('.html') ? path : (path || '/index') + '.html';
      // A route with child pages can be exported as a directory index.
      const cachedPage = (await cache.match(page)) || (await cache.match(path + '/index.html'));
      if (cachedPage?.redirected) {
        // Static hosts can redirect .html requests to their extensionless URLs.
        // Navigations need a fresh Response without the cached redirect flag.
        return new Response(cachedPage.body, {
          status: cachedPage.status,
          statusText: cachedPage.statusText,
          headers: cachedPage.headers,
        });
      }
      if (cachedPage) return cachedPage;
    }
    return (await cache.match(event.request)) || fetch(event.request);
  })());
});
`);
