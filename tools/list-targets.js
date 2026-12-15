const http = require('http');
const port = 9333;
const get = path => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path }, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(d)); }).on('error', rej));
(async () => {
  try {
    const v = JSON.parse(await get('/json/version'));
    console.log('Browser:', v.Browser);
    const l = JSON.parse(await get('/json/list'));
    l.forEach(t => console.log(t.type, '|', t.title, '|', t.url.slice(0, 140)));
  } catch (e) { console.log('無法連線', e.message); }
})();
