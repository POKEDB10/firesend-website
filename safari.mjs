import { writeFileSync, mkdirSync } from 'node:fs'; import { execSync } from 'node:child_process';
mkdirSync('shots', { recursive: true }); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wd = async (m, p, b) => { const r = await fetch('http://127.0.0.1:4444' + p, { method: m, body: b && JSON.stringify(b), signal: AbortSignal.timeout(60000) }); return (await r.json()).value; };
const v = await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }); const s = `/session/${v.sessionId}`; console.log(v.capabilities.browserVersion);
await wd('POST', `${s}/window/rect`, { x: 0, y: 30, width: 1200, height: 800 });
const run = (script) => wd('POST', `${s}/execute/sync`, { script, args: [] });
const look = async (n) => { await wait(1500); writeFileSync(`shots/${n}-wd.png`, Buffer.from(await wd('GET', `${s}/screenshot`), 'base64')); try { execSync(`screencapture -x shots/${n}-screen.png`); } catch (e) { console.log('no screencapture', e.message); }
  console.log(n, JSON.stringify(await run(`const h = document.querySelector('h1'), c = h && getComputedStyle(h), r = h && h.getBoundingClientRect(); let up = [], e = h; while (e) { const k = getComputedStyle(e); up.push(e.tagName + ' o=' + k.opacity + ' v=' + k.visibility + ' d=' + k.display); e = e.parentElement; } return { vis: document.visibilityState, h: h && h.textContent, r: r && [r.x, r.y, r.width, r.height], up, play: document.documentElement.className }`))); };
await wd('POST', `${s}/url`, { url: 'https://example.com/' }); await look('example');
await wd('POST', `${s}/url`, { url: 'https://firesend.pokedb.site/help' }); await look('help');
const css = { noblip: '*{clip-path:none!important}', nosticky: '.bar{position:static!important}', noclip: 'body{overflow:visible!important}', nofire: '.fire{display:none!important}', nofont: '*{font-family:Helvetica!important;text-wrap:wrap!important}', noscheme: ':root{color-scheme:light!important}' };
for (const [n, c] of Object.entries(css)) { await run(`const t = document.createElement('style'); t.textContent = ${JSON.stringify(c)}; document.head.append(t)`); await look('help-' + n); }
await run(`document.querySelectorAll('style').forEach((x) => x.remove())`); await look('help-nostyle');
await wd('DELETE', s);
