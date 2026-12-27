// The whole website in one script, no packages needed (Node 20 or newer).
//   node site.mjs                                build the pages into public/
//   node site.mjs add "Test release 7" <files>   put a new version on the list (size and checksum are read from your files)
//   node site.mjs fetch                          look for the files on Rootz and GitHub, then build
//   node site.mjs test                           check this script itself
import { createHash } from 'node:crypto';
import { copyFileSync, createReadStream, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const here = import.meta.dirname, LIST = join(here, 'releases.json');
const read = (...p) => readFileSync(join(here, ...p), 'utf8');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const size = (n) => `${(n / 1e6).toFixed(1)} MB`;
const day = (d) => new Date(d.slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const kindOf = (name) => (/setup.*\.exe$/i.test(name) ? 'setup' : /\.zip$/i.test(name) ? 'portable' : 'other');
const newestFirst = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/* ---------- the hosts ---------- */

async function json(url, headers = {}) {
  const r = await fetch(url, { headers: { 'user-agent': 'site-builder', ...headers }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}
// Each one lists what lies there: [{ name, size, url, sha256? }]. null = not set up.
const LOOK = {
  async rootz() {
    const key = process.env.ROOTZ_KEY;
    if (!key) return null;
    const found = [];
    for (let page = 1, pages = 1; page <= pages; page++) {
      const a = await json(`https://rootz.so/api/files/list?limit=200&includeFolders=false&page=${page}`, { authorization: `Bearer ${key}` });
      found.push(...a.data.map((f) => ({ name: f.name, size: Number(f.size), url: `https://rootz.so/d/${f.short_id}` })));
      pages = a.pagination?.totalPages ?? 1;
    }
    return found;
  },
  // no repo given: the one this folder lies in (GitHub sets the variable)
  github: ({ repo = process.env.GITHUB_REPOSITORY }) => releasesOf(repo && `https://api.github.com/repos/${repo}/releases?per_page=100`, process.env.GITHUB_TOKEN),
};
async function releasesOf(url, token) {
  if (!url) return null;
  const all = await json(url, token ? { authorization: `Bearer ${token}` } : {});
  // With a token GitHub also lists drafts, which nobody else can open.
  return all.filter((r) => !r.draft).flatMap((r) => r.assets).map((f) => ({ name: f.name, size: f.size, url: f.browser_download_url, sha256: f.digest?.replace('sha256:', '') }));
}

// A file on a host counts only when name and size (and the checksum, where the host tells it) are those of your own file.
export function match(releases, host, found) {
  const notes = [];
  for (const f of releases.flatMap((r) => r.files)) {
    const same = found.filter((x) => x.name === f.name);
    const right = same.find((x) => x.size === f.size && (!x.sha256 || x.sha256 === f.sha256) && x.url.startsWith('https://'));
    if (right) f.links[host] = right.url;
    else delete f.links[host];
    if (same.length && !right) notes.push(`${host}: ${f.name} is NOT the file you added, so it is left out`);
  }
  const known = new Set(releases.flatMap((r) => r.files.map((f) => f.name)));
  for (const x of found) if (/^firesend.*\.(exe|zip|deb|rpm|appimage)$/i.test(x.name) && !known.has(x.name)) notes.push(`${host}: ${x.name} is there but not on the list yet (node site.mjs add ...)`);
  return notes;
}

async function look(data) {
  await Promise.all(data.hosts.map(async (h) => {
    try {
      const found = await LOOK[h.id]?.(h);
      if (!found) return console.log(`${h.name}: not set up, links stay as they are`);
      console.log(`${h.name}: ${found.length} files`);
      match(data.releases, h.id, found).forEach((n) => console.log(`  ${n}`));
    } catch (e) { console.log(`${h.name}: ${e.message}. Links stay as they are.`); }
  }));
  // A link that is certainly dead (404 or 410) is hidden until it works again.
  const files = data.releases.flatMap((r) => r.files);
  for (const f of files) f.gone = [];
  await Promise.all(files.flatMap((f) => Object.entries(f.links).map(async ([host, url]) => {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (r?.status === 404 || r?.status === 410) { f.gone.push(host); console.log(`  gone: ${f.name} on ${host}`); }
  })));
}

/* ---------- a new version ---------- */

async function add(data, title, paths) {
  if (!title || !paths.length) throw new Error('usage: node site.mjs add "Test release 7" <file> [<file> ...]');
  const files = [];
  for (const p of paths) {
    const hash = createHash('sha256');
    for await (const part of createReadStream(p)) hash.update(part);
    files.push({ name: basename(p), size: statSync(p).size, sha256: hash.digest('hex'), links: {} });
  }
  const date = new Date(Math.max(...paths.map((p) => statSync(p).mtimeMs))).toISOString().slice(0, 16);
  const old = data.releases.find((r) => r.title === title);
  data.releases = newestFirst([{ title, version: old?.version ?? data.releases[0]?.version ?? '0.0.0', date, notes: old?.notes ?? [], files }, ...data.releases.filter((r) => r !== old)]);
  console.log(`${title}: ${files.length} files added. Write what is new under "notes" in releases.json.`);
}

/* ---------- the pages ---------- */

const linksOf = (f, hosts) => hosts.filter((h) => f.links[h.id] && !f.gone?.includes(h.id)).map((h) => ({ name: h.name, url: f.links[h.id] }));
const KIND = {
  setup: ['Setup', 'For most people. Installs in a few seconds, adds a Start menu entry and comes with an uninstaller.'],
  portable: ['Portable copy', 'A ZIP file to unpack where you like, also on a USB stick. Servers and settings stay in its own folder. Passwords stay in Windows on that PC.'],
  other: ['File', ''],
};
const button = (links, text) => (links.length
  ? `<a class="btn" href="${esc(links[0].url)}" rel="noopener">${text}</a>` : '<span class="btn" aria-disabled="true">Not online yet</span>');
const mirrors = (links) => (links.length
  ? `<small>From ${esc(links[0].name)}.${links.length > 1 ? ` Backup: ${links.slice(1).map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.name)}</a>`).join(', ')}` : ''}</small>` : '');
const sum = (f) => `<div class="sum"><code>${esc(f.sha256)}</code><button class="copy" type="button">Copy</button></div>`;

function latestHtml(r, hosts) {
  return r.files.map((f) => {
    const [name, text] = KIND[kindOf(f.name)], links = linksOf(f, hosts);
    return `<div class="card file"><h2>${name}</h2><p>${text}</p><div class="get">${button(links, `Download, ${size(f.size)}`)}${mirrors(links)}</div><details><summary>Checksum</summary><small>SHA-256 of ${esc(f.name)}</small>${sum(f)}</details></div>`;
  }).join('\n');
}
function olderHtml(list, hosts) {
  if (!list.length) return '<p>There is no older version yet.</p>';
  return list.map((r) => `<details class="old"><summary><b>${esc(r.title)}</b><span>${esc(r.notes[0] ?? '')}</span><time>${day(r.date)}</time></summary><div class="inside">
${r.notes.length > 1 ? `<ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<div class="two">${r.files.map((f) => { const links = linksOf(f, hosts); return `<div class="item"><h3>${KIND[kindOf(f.name)][0]}, ${size(f.size)}</h3><div class="get">${button(links, 'Download')}${mirrors(links)}</div><small>SHA-256 of ${esc(f.name)}</small>${sum(f)}</div>`; }).join('\n')}</div>
</div></details>`).join('\n');
}

const MENU = [['features.html', 'Features'], ['help.html', 'Help'], ['download.html', 'Download']];
function build(data) {
  const [latest, ...older] = newestFirst(data.releases), setup = latest.files.find((f) => kindOf(f.name) === 'setup') ?? latest.files[0];
  const fill = {
    latest: () => latestHtml(latest, data.hosts), older: () => olderHtml(older, data.hosts), title: () => esc(latest.title), version: () => esc(latest.version), date: () => day(latest.date),
    notes: () => latest.notes.map((n) => `<li>${esc(n)}</li>`).join(''), setupName: () => esc(setup.name), setupSize: () => size(setup.size),
  };
  fill.fire = () => '<div class="fire" aria-hidden="true"><i></i><i></i><i></i></div>';
  const put = (s) => s.replace(/\{\{(\w+)\}\}/g, (all, k) => { if (!fill[k]) throw new Error(`unknown word ${all}`); return fill[k](); });
  const css = read('src', 'style.css').replace(/\/\*.*?\*\//gs, '').replace(/\s*\n\s*/g, ''), js = read('src', 'site.js');
  const nav = (here) => MENU.map(([h, t]) => `<a href="${h}"${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  mkdirSync(join(here, 'public', 'img'), { recursive: true });
  // Cloudflare serves how.html as /how and answers anything else with a detour. A missing page can be in any folder, so its links start at the top.
  const cloud = process.env.WORKERS_CI || process.env.CF_PAGES;
  const tidy = (html, file) => { if (!cloud) return html; const h = html.replaceAll('href="index.html"', 'href="./"').replace(/href="(\w+)\.html/g, 'href="$1'); return file === '404.html' ? h.replace(/(href|src)="(?=[\w.])(?!https:)(\.\/)?/g, '$1="/').replaceAll('url(img/', 'url(/img/') : h; };
  for (const file of readdirSync(join(here, 'src', 'pages'))) {
    // first line of a page: title | description
    const text = read('src', 'pages', file), cut = text.indexOf('\n'), [title, about] = text.slice(0, cut).split('|').map((s) => s.trim());
    const brand = '<a class="brand" href="index.html"><img src="img/logo.webp" alt="" width="34" height="34">FireSend</a>';
    writeFileSync(join(here, 'public', file), tidy(put(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${about}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${about}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#f0592a">
<link rel="icon" href="img/icon.png">
<script>if(!localStorage.getItem('still')&&matchMedia('not all and (max-height:479px) and (orientation:landscape)').matches&&!matchMedia('(prefers-reduced-motion:reduce)').matches)document.documentElement.classList.add('play')</script>
<style>${css}</style>
<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"./*"},"eagerness":"moderate"}]}</script>
</head>
<body>
<a class="skip" href="#main">Skip to the content</a>
<header class="bar hot"><nav class="in" aria-label="Main">${brand}${nav(file)}</nav></header>
<main id="main">
${text.slice(cut + 1).trim()}
</main>
<footer class="coal"><div class="in">${brand}${nav(file)}<button class="copy" id="still" type="button">Stop animations</button><small>Free software under the GPL, version 3 or later. Version {{version}}.</small></div></footer>
<script>${js}</script>
</body>
</html>
`), file));
  }
  for (const f of readdirSync(join(here, 'src', 'img'))) copyFileSync(join(here, 'src', 'img', f), join(here, 'public', 'img', f));
  // Pictures may stay in the browser for a week (Cloudflare reads this file).
  writeFileSync(join(here, 'public', '_headers'), '/img/*\n  Cache-Control: public, max-age=604800\n');
  writeFileSync(join(here, 'public', '_redirects'), '/how /features 301\n');
  console.log(`built: public/ (${data.releases.length} versions, newest: ${latest.title})`);
}

async function test() {
  const ok = (what, yes) => { if (!yes) { console.error(`FAILED: ${what}`); process.exitCode = 1; } else console.log(`ok: ${what}`); };
  const one = () => [{ title: 'A', date: '2026-01-01T10:00', notes: [], files: [{ name: 'FireSend-a-setup.exe', size: 5, sha256: 'aa', links: { github: 'https://old' } }] }];
  const at = (x) => [{ name: 'FireSend-a-setup.exe', size: 5, url: 'https://new', ...x }];
  let r = one(); match(r, 'github', at({ sha256: 'aa' })); ok('the same file gets its link', r[0].files[0].links.github === 'https://new');
  r = one(); ok('another size is refused and said', match(r, 'github', at({ size: 6 })).length === 1 && !r[0].files[0].links.github);
  r = one(); match(r, 'github', at({ sha256: 'bb' })); ok('another checksum is refused', !r[0].files[0].links.github);
  r = one(); match(r, 'github', at({ url: 'javascript:x' })); ok('only https links', !r[0].files[0].links.github);
  r = one(); match(r, 'github', []); ok('a file that is no longer there loses its link', !r[0].files[0].links.github);
  r = one(); match(r, 'rootz', at()); ok('the other hosts keep theirs', r[0].files[0].links.github === 'https://old');
  const hosts = [{ id: 'rootz', name: 'Rootz' }, { id: 'github', name: 'GitHub' }], f = { links: { rootz: 'https://r', github: 'https://g' }, gone: ['rootz'] };
  ok('a backup steps in when the first host lost the file', linksOf(f, hosts)[0].url === 'https://g');
  ok('the day is the same in every time zone', day('2026-12-26T02:20') === '26 December 2026');
  ok('drafts stay out', (await releasesOf(`data:application/json,${encodeURIComponent(JSON.stringify([{ draft: true, assets: [{ name: 'd' }] }, { assets: [{ name: 'p' }] }]))}`)).map((x) => x.name).join() === 'p');
  ok('newest first', newestFirst([{ date: '2026-01-01T10:00' }, { date: '2026-01-01T11:00' }])[0].date.endsWith('11:00'));
  ok('names cannot bring code into the page', !olderHtml([{ title: '<script>', date: '2026-01-01', notes: ['<b>'], files: [] }], hosts).includes('<script>'));
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'test') await test();
else {
  const data = JSON.parse(read('releases.json'));
  if (cmd === 'add') await add(data, args[0], args.slice(1));
  else if (cmd === 'fetch') await look(data);
  else if (cmd) throw new Error(`unknown: ${cmd}. Use add, fetch, test or nothing.`);
  if (cmd) writeFileSync(LIST, JSON.stringify(data, null, 2) + '\n');
  build(data);
}
