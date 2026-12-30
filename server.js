// 阿晢在淡水網站 - 永久版（零依賴 Node.js，node server.js 直接跑）
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const PASSWORD = process.env.ADMIN_PASSWORD || 'change-me-please';
const DATA = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const PUB = path.join(__dirname, 'public');
const token = crypto.createHash('sha256').update('azhe:' + PASSWORD).digest('hex');
const readData = () => JSON.parse(fs.readFileSync(DATA, 'utf8'));
const writeData = d => fs.writeFileSync(DATA, JSON.stringify(d, null, 2));
const isAdmin = req => (req.headers.cookie || '').includes('azhe_admin=' + token);
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };
const body = req => new Promise(r => { let s = ''; req.on('data', c => s += c); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } }); });

// 貼永慶短網址自動匯入：抓公開頁面，解析標題/總價/坪數/格局/樓層/路段/照片
async function importListing(url) {
  if (!/^https?:\/\/(x\.ychouse\.tw|www\.yungching\.com\.tw|ychouse\.tw|www\.ycut\.com\.tw|ycut\.com\.tw)/.test(url)) throw new Error('目前只支援永慶網址（x.ychouse.tw 或 www.ycut.com.tw）');
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, redirect: 'follow' });
  if (!r.ok) throw new Error('抓取失敗，HTTP ' + r.status);
  const html = await r.text();
  const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const pick = re => { const m = text.match(re) || html.match(re); return m ? m[1].trim() : ''; };
  const og = p => { const m = html.match(new RegExp(`property="og:${p}" content="([^"]+)"`)); return m ? m[1] : ''; };
  let title = og('title') || pick(/<title>([^<]+)<\/title>/);
  title = title.replace(/[-|｜].*永慶.*$/, '').replace(/^\d+-/, '').trim();
  const price = parseFloat(pick(/([\d,]+(?:\.\d+)?)\s*萬/) || '0') || '';
  const area = parseFloat(pick(/建坪[^0-9]*([\d.]+)\s*坪/) || pick(/([\d.]+)\s*坪/) || '0') || '';
  const layout = pick(/(\d+)\s*房(?:\(室\))?\s*(\d+)\s*廳\s*(\d+)\s*衛/) ? text.match(/(\d+)\s*房(?:\(室\))?\s*(\d+)\s*廳\s*(\d+)\s*衛/).slice(1).join('房') + '' : '';
  const layoutFmt = layout ? layout.replace(/^(\d+)房(\d+)房(\d+)$/, '$1房$2廳$3衛') : '';
  let floor = pick(/樓層<\/span><span[^>]*>\s*([\d\s~\/]+)/);
  floor = floor ? floor.replace(/\s/g, '').replace(/^\d+~\d+\//, m => m.split('~')[0] + '樓/') + '樓' : pick(/(\d+)\s*樓\s*\/\s*(\d+)\s*樓/) ? text.match(/(\d+)\s*樓\s*\/\s*(\d+)\s*樓/).slice(1).join('樓/') + '樓' : '';
  const road = pick(/(淡水區[^\s，,]{2,12}(?:路|街|大道)(?:[一二三四五六七八九十]段)?)/);
  const imgs = [...html.matchAll(/https?:\/\/[^"'\s]+\.(?:jpg|jpeg|png|webp)(?:\?[^"'\s]*)?/gi)].map(m => m[0])
    .concat([...html.matchAll(/https?:\/\/cloudfps\.[^"'\s]+/gi)].map(m => m[0].replace(/&amp;/g, '&')))
    .filter(u => !/logo|icon|sprite|staticmap/i.test(u));
  const photos = [...new Set(imgs)].slice(0, 12);
  if (og('image')) photos.unshift(og('image').replace(/&amp;/g, '&'));
  // 不抓不顯示車位編號：備註只放特色敘述並移除車位編號字樣
  let note = (og('description') || '').replace(/車位編號[:：]?\s*[A-Za-z0-9\-]+/g, '').slice(0, 200);
  return { title, price, area, layout: layoutFmt, floor, road, note, photo: photos[0] || '', photos: [...new Set(photos)].slice(0, 12), sourceUrl: url, status: '草稿' };
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/views' && req.method === 'GET') {
      const vf = path.join(__dirname, 'views.json');
      let v = { date: '', count: 0 };
      try { v = JSON.parse(fs.readFileSync(vf, 'utf8')); } catch {}
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
      if (v.date !== today) v = { date: today, count: 0 };
      v.count++; try { fs.writeFileSync(vf, JSON.stringify(v)); } catch {}
      return send(res, 200, JSON.stringify(v));
    }
    if (u.pathname === '/api/site' && req.method === 'GET') return send(res, 200, JSON.stringify(readData()));
    if (u.pathname === '/api/login' && req.method === 'POST') {
      const b = await body(req);
      if (b.password === PASSWORD) { res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': `azhe_admin=${token}; HttpOnly; Path=/; Max-Age=2592000; SameSite=Lax` }); return res.end('{"ok":true}'); }
      return send(res, 401, '{"error":"密碼錯誤"}');
    }
    if (u.pathname === '/api/me') return send(res, 200, JSON.stringify({ admin: isAdmin(req) }));
    if (u.pathname === '/api/site' && req.method === 'PUT') {
      if (!isAdmin(req)) return send(res, 401, '{"error":"請先登入管理員"}');
      const b = await body(req); if (!b.brand || !Array.isArray(b.listings)) return send(res, 400, '{"error":"資料格式不對"}');
      writeData(b); return send(res, 200, '{"ok":true}');
    }
    if (u.pathname === '/api/import' && req.method === 'POST') {
      if (!isAdmin(req)) return send(res, 401, '{"error":"請先登入管理員"}');
      const b = await body(req);
      try { return send(res, 200, JSON.stringify(await importListing(b.url || ''))); }
      catch (e) { return send(res, 400, JSON.stringify({ error: e.message })); }
    }
    // 靜態檔案
    let file = u.pathname === '/' ? 'index.html' : u.pathname === '/admin' ? 'admin.html' : u.pathname.slice(1);
    const fp = path.join(PUB, file);
    if (!fp.startsWith(PUB) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) return send(res, 404, 'Not Found', 'text/plain');
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    return send(res, 200, fs.readFileSync(fp), types[path.extname(fp)] || 'application/octet-stream');
  } catch (e) { return send(res, 500, JSON.stringify({ error: e.message })); }
});
server.listen(PORT, () => console.log(`阿晢在淡水網站啟動：http://localhost:${PORT}（管理員版 /admin）`));
