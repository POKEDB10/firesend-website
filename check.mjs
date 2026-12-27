// Opens the live site in a real browser and looks at each page. Used by .github/workflows/check.yml.
//   node check.mjs <name> <address of the WebDriver> '<capabilities as JSON>'
import { mkdirSync, writeFileSync } from 'node:fs';

const [name, driver, caps] = process.argv.slice(2), SITE = process.env.SITE || 'https://firesend.pokedb.site';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function wd(method, path, body) {
  const r = await fetch(driver + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(240_000) });
  const { value } = await r.json();
  if (value?.error) throw new Error(`${path}: ${value.error} ${value.message}`);
  return value;
}
mkdirSync('shots', { recursive: true });
let bad = 0;
// a simulated iPhone that has just started often opens Safari too late the first time
const start = () => wd('POST', '/session', { capabilities: { alwaysMatch: JSON.parse(caps) } });
const { sessionId, capabilities } = await start().catch((e) => { console.log(e.message); return start(); }).catch((e) => { console.log(e.message); return start(); });
const s = `/session/${sessionId}`, run = (script) => wd('POST', `${s}/execute/sync`, { script, args: [] });
const shot = async (file) => writeFileSync(`shots/${name}-${file}.png`, Buffer.from(await wd('GET', `${s}/screenshot`), 'base64'));
console.log(name, capabilities.browserName, capabilities.browserVersion, capabilities.platformName);
try {
  if (capabilities.platformName !== 'iOS') await wd('POST', `${s}/window/rect`, { width: 1366, height: 860 });
  for (const page of ['', 'features', 'cli', 'mcp', 'help', 'download']) {
    await wd('POST', `${s}/url`, { url: `${SITE}/${page}` });
    await wait(1500);
    const file = page || 'start', long = await run('return document.documentElement.scrollHeight - innerHeight'), steps = page ? 8 : 16, wide = new Set();
    await shot(`${file}-00`);
    for (let i = 1; i <= steps; i++) {
      await run(`scrollTo({ top: ${Math.round((long * i) / steps)}, behavior: 'instant' })`);
      await wait(page ? 250 : 900);
      if (await run('return document.documentElement.scrollWidth > innerWidth + 1')) wide.add(i);
      if (!page || i === 3) await shot(`${file}-${String(i).padStart(2, '0')}`);
    }
    // Safari once gave the box of the two pictures twice its height
    const box = page ? 1 : await run('const b = document.getElementById("shots"), [w, h] = getComputedStyle(b).aspectRatio.split("/").map(Number); return document.documentElement.classList.contains("play") ? b.offsetHeight * w / h / b.offsetWidth : 1');
    await wait(1200);
    let pictures, tries = 0;
    do { if (tries) await wait(1000); pictures = await run('return [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.currentSrc || i.src)'); } while (pictures.length && ++tries < 15);
    const [width, height, copy] = await run('return [innerWidth, innerHeight, document.querySelectorAll("button.copy").length]');
    if (!page) console.log(`     story ${await run('return document.documentElement.classList.contains("play")')}`);
    if (pictures.length || wide.size || Math.abs(box - 1) > .03) bad++;
    console.log(`${pictures.length || wide.size || Math.abs(box - 1) > .03 ? 'BAD' : 'ok '} /${page} ${width}x${height}, length ${long}, buttons ${copy}, broken pictures ${JSON.stringify(pictures)}, too wide at ${[...wide]}, picture box ${box}`);
  }
} finally { await wd('DELETE', s).catch(() => {}); }
process.exitCode = bad ? 1 : 0;
