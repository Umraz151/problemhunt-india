// Submit all sitemap URLs to IndexNow (Bing, Yandex, Seznam, etc.)
// Usage: node scripts/indexnow.js
const fs = require('fs');
const path = require('path');
const KEY = 'ca1c92645bf9f5581c4bff8f482981f9';
const HOST = 'problemhunt-in.web.app';
(async () => {
  const sitemap = fs.readFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'), 'utf8');
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const body = { host: HOST, key: KEY, keyLocation: 'https://' + HOST + '/' + KEY + '.txt', urlList: urls };
  for (const endpoint of ['https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow']) {
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
      console.log(endpoint, r.status, (await r.text()).slice(0, 300));
    } catch (e) { console.log(endpoint, 'ERR', e.message); }
  }
  console.log('urls submitted:', urls.length);
})();
