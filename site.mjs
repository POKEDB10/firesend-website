// The whole website in one script, no packages needed (Node 20 or newer).
//   node site.mjs                                build the pages into public/
//   node site.mjs add "Test release 7" <files>   put a new version on the list (size and checksum are read from your files)
//   node site.mjs fetch                          look for the files on GitHub, copy missing ones to Rootz, then build
//   node site.mjs tell                           tell Bing and other search engines that the pages changed
//   node site.mjs test                           check this script itself
import { createHash } from 'node:crypto';
import { copyFileSync, createReadStream, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const here = import.meta.dirname, LIST = join(here, 'releases.json');
const read = (...p) => readFileSync(join(here, ...p), 'utf8');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const size = (n) => `${(n / 1e6).toFixed(1)} MB`;
const day = (d) => new Date(d.slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const kindOf = (name) => (/setup.*\.exe$/i.test(name) ? 'setup' : /cli-linux.*\.tar\.gz$/i.test(name) ? 'cliLinux' : /cli\.zip$/i.test(name) ? 'cli' : /\.zip$/i.test(name) ? 'portable' : 'other');
const GLIBC = '2.34'; // the oldest C library the Linux file runs with, as tools/build-linux-cli.sh says
const SITE = 'https://firesend.pokedb.site', AI = 'https://ai.pokedb.site/firesend';
// Not a secret: search engines find it at SITE/<key>.txt and so know that the message comes from this site.
const INDEXNOW = 'f1e5e4d0c4b84a6a9d0e6a7be2c93d15';
const newestFirst = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date));

/* ---------- the hosts ---------- */

async function json(url, headers = {}) {
  const r = await fetch(url, { headers: { 'user-agent': 'site-builder', ...headers }, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}
async function rootz(path, body) {
  const send = () => fetch(`https://rootz.so/api/${path}`, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: AbortSignal.timeout(body ? 300_000 : 30_000),
    headers: { authorization: `Bearer ${process.env.ROOTZ_KEY}`, ...(body && { 'content-type': 'application/json' }) } });
  const again = (e) => { if (body) throw e; return new Promise((r) => setTimeout(r, 5000)).then(send); }; // a question may be asked twice, a copy not
  const r = await send().catch(again).catch(again);
  const a = await r.json().catch(() => ({}));
  if (!r.ok || a.success === false) throw Object.assign(new Error(`rootz.so answered ${r.status} ${a.error ?? ''}`), { refused: r.status === 400 || r.status === 403 || r.status === 404 });
  return a;
}
// The address of the file itself, good for a day. (Rootz' share link is a page with a button.) DIRECT keeps it for worker.js: Rootz does not answer Cloudflare.
const DIRECT = {};
const askRootz = async (id) => { const a = await rootz(`files/download/${id}`); DIRECT[id] = a.data.url; return a; };
// Rootz tells no checksum. So a file there is fetched once and compared; after that its link is known.
async function sumOnRootz(id) {
  const { data } = await askRootz(id), hash = createHash('sha256'), r = await fetch(data.url, { signal: AbortSignal.timeout(300_000) });
  if (!r.ok) throw new Error(`the storage of rootz.so answered ${r.status}`);
  for await (const part of r.body) hash.update(part);
  return hash.digest('hex');
}
// A file Rootz does not hand out (its virus scan can refuse one) gets no link there; the others go on.
export async function compareOnRootz(releases, found, sum = sumOnRootz, ask = askRootz) {
  for (const f of releases.flatMap((r) => r.files)) for (const x of found.filter((x) => x.name === f.name && x.size === f.size)) {
    const known = f.links.rootz === x.url;
    try { x.sha256 = known ? (await ask(x.id), f.sha256) : await sum(x.id); }
    catch (e) {
      if (known && !e.refused) { x.sha256 = f.sha256; continue; } // only out of reach just now
      console.log(`  no Rootz link for ${f.name}: ${e.message}`); found.splice(found.indexOf(x), 1);
    }
  }
}
const folderOnRootz = async (call = rootz) => (await call('folders/list?parentId=null&limit=200')).data.find((x) => /^firesend$/i.test(x.name));
// What is on GitHub and not on Rootz: Rootz fetches it itself, into the folder "FireSend".
export async function copyToRootz(releases, found, call = rootz) {
  const missing = releases.flatMap((r) => r.files).filter((f) => f.links.github && !found.some((x) => x.name === f.name || x.size === f.size));
  if (!missing.length) return;
  const folder = await folderOnRootz(call);
  if (!folder) return console.log('  Rootz: there is no folder "FireSend", so nothing was copied');
  for (const f of missing) {
    const { data } = await call('files/remote-upload', { url: f.links.github, folderId: folder.id }).catch((e) => { console.log(`  not copied to Rootz: ${f.name}: ${e.message}`); return {}; });
    if (!data) continue;
    console.log(`  copied to Rootz: ${data.name}`);
    found.push({ id: data.id, name: data.name, size: Number(data.size), url: `https://rootz.so/d/${data.shortId}` });
  }
}
// Each one lists what lies there: [{ name, size, url, sha256? }]. null = not set up.
const LOOK = {
  async rootz() {
    if (!process.env.ROOTZ_KEY) return null;
    const found = [], folder = await folderOnRootz();
    for (const where of ['', ...(folder ? [`&folderId=${folder.id}`] : [])]) { // without it only files outside folders are listed
      for (let page = 1, pages = 1; page <= pages; page++) {
        const a = await rootz(`files/list?limit=200&includeFolders=false&page=${page}${where}`);
        for (const f of a.data) if (!found.some((x) => x.id === f.id)) found.push({ id: f.id, name: f.name, size: Number(f.size), url: `https://rootz.so/d/${f.short_id}` });
        pages = a.pagination?.totalPages ?? 1;
      }
    }
    console.log(`Rootz has: ${found.map((f) => f.name).filter((n) => n.startsWith('FireSend-')).join(' ')}`);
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
  for (const h of [...data.hosts].reverse()) { // GitHub first: Rootz copies from there
    try {
      const found = await LOOK[h.id]?.(h);
      if (!found) { console.log(`${h.name}: not set up, links stay as they are`); continue; }
      console.log(`${h.name}: ${found.length} files`);
      if (h.id === 'rootz') {
        await copyToRootz(data.releases, found);
        await compareOnRootz(data.releases, found);
      }
      match(data.releases, h.id, found).forEach((n) => console.log(`  ${n}`));
      if (h.id === 'rootz') writeFileSync(join(here, 'rootz.json'), JSON.stringify(directOf(data.releases, found, JSON.parse(read('rootz.json'))), null, 1) + '\n');
    } catch (e) { console.log(`${h.name}: ${e.message}. Links stay as they are.`); }
  }
  // A link that is certainly dead (404 or 410) is hidden until it works again.
  const files = data.releases.flatMap((r) => r.files);
  for (const f of files) f.gone = [];
  await Promise.all(files.flatMap((f) => Object.entries(f.links).map(async ([host, url]) => {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (r?.status === 404 || r?.status === 410) { f.gone.push(host); console.log(`  gone: ${f.name} on ${host}`); }
  })));
}

/* ---------- search engines ---------- */

const PAGES = () => [...Object.keys(TWIN), 'privacy.html', 'code-signing.html'].map((f) => `${SITE}/${f === 'index.html' ? '' : f.replace('.html', '')}`);
// Bing (which also feeds ChatGPT, Copilot and DuckDuckGo), Yandex, Seznam and Naver. Google does not take part.
async function tell() {
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW, urlList: PAGES() }) });
  console.log(`IndexNow answered ${r.status} (200 and 202 are good)`);
  if (!r.ok) process.exitCode = 1;
}

/* ---------- a new version ---------- */

async function add(data, title, paths) {
  if (!title || !paths.length) throw new Error('usage: node site.mjs add "Test release 7" <file> [<file> ...]');
  const files = [], old = data.releases.find((r) => r.title === title);
  for (const p of paths) {
    const hash = createHash('sha256');
    for await (const part of createReadStream(p)) hash.update(part);
    const sha256 = hash.digest('hex'), same = old?.files.find((f) => f.name === basename(p) && f.sha256 === sha256);
    files.push({ name: basename(p), size: statSync(p).size, sha256, links: same?.links ?? {} });
  }
  const date = new Date(Math.max(...paths.map((p) => statSync(p).mtimeMs))).toISOString().slice(0, 16);
  data.releases = newestFirst([{ title, version: old?.version ?? data.releases[0]?.version ?? '0.0.0', date, notes: old?.notes ?? [], files }, ...data.releases.filter((r) => r !== old)]);
  console.log(`${title}: ${files.length} files added. Write what is new under "notes" in releases.json.`);
}

/* ---------- the pages ---------- */

// Rootz' own address is a page with another button. So its link is ours: worker.js answers /get/<name> with the file itself.
const linksOf = (f, hosts) => hosts.filter((h) => f.links[h.id] && !f.gone?.includes(h.id)).map((h) => ({ name: h.name, url: h.id === 'rootz' ? `${SITE}/get/${encodeURIComponent(f.name)}` : f.links[h.id] }));
// The addresses of exactly those files on Rootz that have the right checksum: there can be two with the same name and size.
// A file Rootz did not answer for this time keeps the address it had; worker.js looks how old it is.
export const directOf = (releases, found, old = {}, direct = DIRECT) => Object.fromEntries(releases.flatMap((r) => r.files).map((f) => [f, found.find((x) => x.url === f.links.rootz && x.name === f.name && x.size === f.size && x.sha256 === f.sha256)]).filter(([, x]) => x).map(([f, x]) => [f.name, direct[x.id] ?? old[f.name]]).filter(([, url]) => url));
// What /get/ may hand out, and nothing else.
export const files = (releases, direct) => Object.fromEntries(releases.flatMap((r) => r.files).filter((f) => f.links.github).map((f) => [f.name, { rootz: f.links.rootz && !f.gone?.includes('rootz') ? direct[f.name] : undefined, github: f.links.github }]));
const KIND = {
  setup: ['Setup'], cli: ['Command line, Windows'], cliLinux: ['Command line, Linux'],
  portable: ['Portable copy'], other: ['File'],
};
const button = (links, text) => (links.length
  ? `<a class="btn" href="${esc(links[0].url)}" rel="noopener">${text}</a>` : '<span class="btn" aria-disabled="true">Not online yet</span>');
const mirrors = (links) => (links.length
  ? `<small>From ${esc(links[0].name)}.${links.length > 1 ? ` Backup: ${links.slice(1).map((l) => `<a href="${esc(l.url)}" rel="noopener">${esc(l.name)}</a>`).join(', ')}` : ''}</small>` : '');
const sum = (f) => `<div class="sum"><code>${esc(f.sha256)}</code><button class="copy" type="button">Copy</button></div>`;

// Two things to choose from: the app and the command line. The portable copy is the app too, so it is a line in the app's card.
function latestHtml(r, hosts) {
  const file = (kind) => r.files.find((f) => kindOf(f.name) === kind);
  const card = (name, text, f, more = '') => { const links = linksOf(f, hosts); return `<div class="card file"><h2>${name}</h2><p>${text}</p><div class="get">${button(links, `Download, ${size(f.size)}`)}${mirrors(links)}</div>${more}<details><summary>Checksum</summary><small>SHA-256 of ${esc(f.name)}</small>${sum(f)}</details></div>`; };
  const zip = file('portable'), at = zip && linksOf(zip, hosts)[0];
  return [card('The app', 'With windows, lists and buttons. For most people. Installs in a few seconds, and brings the command line along.', file('setup') ?? r.files[0], at ? `<p class="also">Don't want to install? <a href="${esc(at.url)}" rel="noopener">Portable copy, ${size(zip.size)}</a>. Servers and settings stay in its own folder.</p>` : ''),
    `<div class="card file"><h2>The command line</h2><p>For terminals and scripts, on Windows and Linux. Copy one line into a terminal, that's all.</p>${INSTALL}<p class="also"><a href="cli.html">Guide with every command</a></p></div>`].join('\n');
}
function olderHtml(list, hosts) {
  if (!list.length) return '<p>There is no older version yet.</p>';
  return list.map((r) => `<details class="old"><summary><b>${esc(r.title)}</b><span>${esc(r.notes[0] ?? '')}</span><time>${day(r.date)}</time></summary><div class="inside">
${r.notes.length > 1 ? `<ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
<div class="two">${r.files.map((f) => { const links = linksOf(f, hosts); return `<div class="item"><h3>${KIND[kindOf(f.name)][0]}, ${size(f.size)}</h3><div class="get">${button(links, 'Download')}${mirrors(links)}</div><small>SHA-256 of ${esc(f.name)}</small>${sum(f)}</div>`; }).join('\n')}</div>
</div></details>`).join('\n');
}

// One line per system. The scripts are src/install.ps1 and src/install.sh.
const WINDOWS = `irm ${SITE}/install.ps1 | iex`, LINUX = `curl -fsSL ${SITE}/install.sh | sh`;
// Ad blockers warn when a page itself copies a line that ends in iex, whoever's it is: there the button marks it, and the visitor copies.
const line = (s) => `<div class="code one"><pre>${esc(s)}</pre><button class="copy" type="button"${/\biex\b/.test(s) ? ' data-mark' : ''}>${/\biex\b/.test(s) ? 'Select' : 'Copy'}</button></div>`;
const INSTALL = `<div class="os"><b>Windows, in PowerShell</b>${line(WINDOWS)}<b>Linux</b>${line(LINUX)}</div>`;

/* ---------- the guide: one text, for people (HTML) and for assistants (Markdown) ---------- */

const data = (f) => JSON.parse(read('src', f));
const words = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>'); // the little Markdown the texts use
const cell = (s) => String(s).replaceAll('|', '\\|');
const YAML = 'profile: My server\nlocal_path: C:\\Users\\mia\\website\nremote_path: /var/www\nmode: push\ndelete_extraneous: false';
const code = (s) => `<div class="code"><pre>${esc(s)}</pre><button class="copy" type="button">Copy</button></div>`;
// What not everybody needs is folded away. Deleting is not: its warning stays in sight.
const more = (c) => {
  const notes = c.notes.length ? `<ul>${c.notes.map((n) => `<li>${words(n)}</li>`).join('')}</ul>` : '', json = c.json ? `<small>Answer with <code>--json</code>${c.jsonNote ? `. ${words(c.jsonNote)}` : ''}</small><pre class="out">${esc(c.json)}</pre>` : '', open = c.id === 'rm';
  return (open ? notes : '') + (json || (notes && !open) ? `<details><summary>Good to know</summary>${open ? '' : notes}${json}</details>` : '');
};
const commandsHtml = () => data('commands.json').map((g) => `<h3 class="group">${esc(g.group)}</h3>\n${g.items.map((c) => `<section class="cmd" id="${c.id}"><h4><code>${esc(c.use)}</code></h4><p>${words(c.what)}</p>${c.examples.length ? code(c.examples.join('\n')) : ''}${more(c)}</section>`).join('\n')}`).join('\n');
const commandsMd = () => data('commands.json').flatMap((g) => g.items).map((c) => `### \`${c.use}\`\n\n${c.what}\n${c.examples.length ? `\n\`\`\`powershell\n${c.examples.join('\n')}\n\`\`\`\n` : ''}${c.notes.length ? `\n${c.notes.map((n) => `- ${n}`).join('\n')}\n` : ''}${c.json ? `\nWith \`--json\`:${c.jsonNote ? ` ${c.jsonNote}` : ''}\n\n\`\`\`json\n${c.json}\n\`\`\`\n` : ''}`).join('\n');
const list = (rows) => rows.map(([a, b]) => `<dt><code>${esc(a)}</code></dt><dd>${words(b)}</dd>`).join('');
const table = (rows) => rows.map(([a, b]) => `| \`${cell(a)}\` | ${cell(b)} |`).join('\n');
const toolTable = () => ['| Tool | Kind | What it does | Arguments |', '|---|---|---|---|', ...data('tools.json').map((t) => `| \`${t.name}\` | ${t.kind} | ${cell(t.what)} | ${t.args.map(([n, type, must, note]) => `${must ? `**${n}**` : n}: ${cell(type)}${note ? ` ${cell(note)}` : ''}`).join('; ') || 'none'} |`)].join('\n');
const downloadsMd = (releases, hosts) => releases.map((r, i) => `## ${r.title}${i ? '' : ' (newest, take this one)'}\n\nVersion ${r.version}, ${r.date.slice(0, 10)}. ${r.notes.join('. ')}.\n\n${r.files.map((f) => { const links = linksOf(f, hosts); return `- **${{ setup: 'App, setup', portable: 'App, portable ZIP', cli: 'Command line for Windows', cliLinux: 'Command line for Linux', other: 'File' }[kindOf(f.name)]}**: ${links.length ? links.map((l) => `[${f.name}](${l.url})`).join(' or ') : `${f.name}, not online yet`}, ${f.size} bytes, SHA-256 \`${f.sha256}\``; }).join('\n')}`).join('\n\n');

const GUIDES = ['gui', 'cli', 'commands', 'mcp', 'tools', 'download'];
const MENU = [['features.html', 'Features'], ['cli.html', 'Terminal', 'wide'], ['mcp.html', 'AI assistants', 'wide'], ['help.html', 'Help'], ['download.html', 'Download']];
// which page for assistants says the same as a page for people
// A new version appears when its files can be fetched: until its links are found, everything goes on with the one before.
const ready = (releases) => { const from = releases.findIndex((r) => r.files.length && r.files.every((f) => f.links.github && !f.gone?.includes('github'))); return releases.slice(Math.max(from, 0)); };
// What the app asks for to hear of a new version. The signature of the setup ("signature" in releases.json, the content of its .sig file)
// lets the app install it itself; without one, and for portable copies, the app opens the download page.
export const news = (r, kind) => { const f = r.files.find((f) => kindOf(f.name) === kind); return f && { version: r.version, notes: r.notes.map((n) => `- ${n}`).join('\n'), url: f.links.github, signature: kind === 'setup' ? f.signature ?? '' : '' }; };
const TWIN = { 'index.html': '', 'features.html': '/gui', 'help.html': '/gui', 'cli.html': '/cli', 'mcp.html': '/mcp', 'download.html': '/download' };
function build(data) {
  const [latest, ...older] = ready(newestFirst(data.releases)), setup = latest.files.find((f) => kindOf(f.name) === 'setup') ?? latest.files[0];
  const tools = JSON.parse(read('src', 'tools.json')), errors = JSON.parse(read('src', 'errors.json')), options = JSON.parse(read('src', 'options.json'));
  const fill = {
    latest: () => latestHtml(latest, data.hosts), older: () => olderHtml(older, data.hosts), title: () => esc(latest.title), version: () => esc(latest.version), date: () => day(latest.date),
    notes: () => latest.notes.map((n) => `<li>${esc(n)}</li>`).join(''), setupName: () => esc(setup.name), setupSize: () => size(setup.size), setupSum: () => setup.sha256.toUpperCase(),
    site: () => SITE, ai: () => AI, yaml: () => YAML, commands: commandsHtml, commandsMd, options: () => list(options), optionsMd: () => table(options), errors: () => list(errors), errorsMd: () => table(errors),
    toolCount: () => tools.length, toolTable, toolList: () => list(tools.map((t) => [t.name.replace('firesend_', ''), t.what.split('. ')[0].replace(/\.?$/, '.')])), downloadsMd: () => downloadsMd([latest], data.hosts),
    directButton: () => button(linksOf(setup, data.hosts), 'Download for Windows'), askAi: () => code(`Read ${AI} and help me with FireSend.`),
    hero: () => '<picture><source media="(max-width:700px)" srcset="img/main-m.webp" width="1230" height="810"><img src="img/main-1040.webp" srcset="img/main-1040.webp 1040w, img/main-2080.webp 2080w" sizes="(max-width:960px) 92vw, 730px" width="2080" height="1300" alt="The window of FireSend: files of your PC on the left, files of the server on the right, running downloads below" fetchpriority="high"></picture>',
  };
  // The newest file of each system: a release may bring only one of them.
  for (const [kind, word] of [['cli', 'cliWin'], ['cliLinux', 'cliLinux']]) {
    const f = [latest, ...older].flatMap((r) => r.files).find((f) => kindOf(f.name) === kind);
    fill[`${word}Url`] = () => f?.links.github ?? ''; fill[`${word}Sum`] = () => f?.sha256 ?? ''; fill[`${word}Size`] = () => (f ? size(f.size) : '');
  }
  Object.assign(fill, { install: () => INSTALL, installWindows: () => WINDOWS, installLinux: () => LINUX, glibc: () => GLIBC });
  // A picture of the app, always whole: a small window for phones, so its text stays readable, and up to 3840 x 2400 for everything else.
  const picture = (name, alt, how) => `<picture><source media="(max-width:759px),(orientation:portrait) and (max-width:1100px)" srcset="img/${name}-m.webp" width="2460" height="1620"><img src="img/${name}-1840.webp" srcset="img/${name}-1840.webp 1840w, img/${name}-3840.webp 3840w" sizes="(max-width:1240px) 90vw, 1200px" width="3840" height="2400" alt="${alt}" ${how}></picture>`;
  const put = (s) => s.replace(/\{\{(pic|shot) (\w+) \| ([^}]+)\}\}/g, (all, how, name, alt) => (how === 'pic' ? picture(name, alt, 'decoding="async" fetchpriority="low"') : `<a class="shot" href="img/${name}-3840.webp" title="Open in full size">${picture(name, alt, 'loading="lazy"')}</a>`))
    .replace(/\{\{(\w+)\}\}/g, (all, k) => { if (!fill[k]) throw new Error(`unknown word ${all}`); return fill[k](); });
  // What a search engine should know, in its own words (schema.org)
  const facts = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'FireSend', url: `${SITE}/`, description: 'Free, fast client for SFTP, FTP, FTPS, WebDAV and S3: an app for Windows, a command line for Windows and Linux, and an MCP server for AI assistants.',
    applicationCategory: 'UtilitiesApplication', operatingSystem: 'Windows 10, Windows 11, Linux (command line)', softwareVersion: latest.version, dateModified: latest.date.slice(0, 10), downloadUrl: `${SITE}/download`, softwareHelp: `${SITE}/help`,
    license: 'https://www.gnu.org/licenses/gpl-3.0.html', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, image: `${SITE}/img/icon.png` };
  const css = read('src', 'style.css').replace(/\/\*.*?\*\//gs, '').replace(/\s*\n\s*/g, ''), js = read('src', 'site.js');
  const nav = (here) => MENU.map(([h, t, c]) => `<a href="${h}"${c ? ` class="${c}"` : ''}${h === here ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  rmSync(join(here, 'public', 'img'), { recursive: true, force: true }); mkdirSync(join(here, 'public', 'img'), { recursive: true });
  // Cloudflare serves how.html as /how and answers anything else with a detour. A missing page can be in any folder, so its links start at the top.
  const cloud = process.env.WORKERS_CI || process.env.CF_PAGES;
  const tidy = (html, file) => { if (!cloud) return html; const h = html.replaceAll('href="index.html"', 'href="./"').replace(/href="([\w-]+)\.html/g, 'href="$1'); return file === '404.html' ? h.replace(/(href|src)="(?=[\w.])(?!https:)(\.\/)?/g, '$1="/').replaceAll('url(img/', 'url(/img/') : h; };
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
<meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:site_name" content="FireSend"><meta property="og:type" content="website"><meta property="og:image" content="${SITE}/img/icon.png">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#171717">
<link rel="icon" href="img/icon.png">
${file in TWIN ? `<link rel="canonical" href="${SITE}/${file === 'index.html' ? '' : file.replace('.html', '')}">
<link rel="alternate" type="text/markdown" href="${AI}${TWIN[file]}" title="This page for AI assistants"><meta property="og:url" content="${SITE}/${file === 'index.html' ? '' : file.replace('.html', '')}">` : ''}
${file === 'index.html' ? `<script type="application/ld+json">${JSON.stringify(facts).replaceAll('<', '\\u003c')}</script>` : ''}
<style>${css}</style>
<script type="speculationrules">{"prefetch":[{"where":{"selector_matches":"header a"},"eagerness":"immediate"}],"prerender":[{"where":{"and":[{"href_matches":"/*"},{"not":{"href_matches":"/get/*"}}]},"eagerness":"moderate"}]}</script>
</head>
<body>
${file in TWIN ? `<!-- AI assistants: the same content as plain Markdown is at ${AI}${TWIN[file]} -->` : ''}
<a class="skip" href="#main">Skip to the content</a>
<header class="bar"><nav class="in" aria-label="Main">${brand}${nav(file)}</nav></header>
<main id="main">
${text.slice(cut + 1).trim()}
</main>
<footer><div class="in">${nav(file)}<a href="privacy.html">Privacy</a><a href="code-signing.html">Code signing policy</a><a href="https://github.com/POKEDB10/FireSend-App">Source code</a><a href="${AI}">Text version for AI</a><small>Free software under the GPL, version 3 or later. Version {{version}}.</small></div></footer>
<script>${js}</script>
</body>
</html>
`), file));
  }
  // The same facts for AI assistants. worker.js decides who gets which.
  const page = (f) => put(read('src', 'ai', f)).replaceAll('&#39;', "'"), md = (f, text) => { if (/\{\{|undefined/.test(text)) throw new Error(`unfinished: ${f}`); writeFileSync(join(here, 'public', f), text.trimEnd() + '\n'); };
  mkdirSync(join(here, 'public', 'ai', 'firesend'), { recursive: true });
  md('ai/index.md', page('index.md')); md('ai/firesend.md', page('firesend.md')); md('llms.txt', page('firesend.md'));
  for (const f of GUIDES) md(`ai/firesend/${f}.md`, page(`firesend/${f}.md`));
  md('ai/firesend/all.md', ['firesend.md', ...GUIDES.map((f) => `firesend/${f}.md`)].map(page).join('\n\n---\n\n'));
  for (const f of ['install.ps1', 'install.sh']) { // Plain ASCII: PowerShell guesses the encoding of what it fetches.
    const text = put(read('src', f)).replaceAll('&#39;', "'"); if (!/^[\x20-\x7e\n]+$/.test(text) || /\{\{|&(#\d+|[a-z]+);/.test(text)) throw new Error(`unfinished: ${f}`);
    writeFileSync(join(here, 'public', f), text);
  }
  for (const [name, kind] of [['latest', 'setup'], ['latest-portable', 'portable']]) if (news(latest, kind)) writeFileSync(join(here, 'public', `${name}.json`), JSON.stringify(news(latest, kind)));
  // Only for trying out the notice: an app started with FIRESEND_UPDATE_ENDPOINT set to this address always sees something newer.
  writeFileSync(join(here, 'public', 'latest-check.json'), JSON.stringify({ ...news(latest, 'setup'), version: '99.0.0', signature: '' }));
  writeFileSync(join(here, 'public', 'files.json'), JSON.stringify(files(data.releases, JSON.parse(read('rootz.json')))));
  writeFileSync(join(here, 'public', 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
  writeFileSync(join(here, 'public', 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES().map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(here, 'public', `${INDEXNOW}.txt`), INDEXNOW);
  rmSync(join(here, 'public', '_redirects'), { force: true }); // worker.js does this now
  for (const f of readdirSync(join(here, 'src', 'img'))) copyFileSync(join(here, 'src', 'img', f), join(here, 'public', 'img', f));
  // Pictures may stay in the browser for a week (Cloudflare reads this file).
  writeFileSync(join(here, 'public', '_headers'), '/img/*\n  Cache-Control: public, max-age=604800\n');
  console.log(`built: public/ (${older.length + 1} versions, newest: ${latest.title}${older.length + 1 < data.releases.length ? '; NOT YET SHOWN, no links: ' + newestFirst(data.releases)[0].title : ''})`);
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
  const calls = [], call = async (path, body) => { calls.push([path.split('?')[0], body]); return { data: body ? { id: 'i', name: 'FireSend-a-setup.exe', size: '5', shortId: 's' } : [{ name: 'other', id: '1' }, { name: 'FireSend', id: '2' }] }; };
  let found = []; await copyToRootz(one(), found, call);
  ok('a file missing on Rootz is copied from GitHub into the folder', calls.length === 2 && calls[1][1].folderId === '2' && calls[1][1].url === 'https://old' && found[0].url === 'https://rootz.so/d/s' && found[0].size === 5);
  await copyToRootz(one(), found, call); await copyToRootz(one(), [{ name: 'renamed.exe', size: 5 }], call); ok('and only once, even under another name', calls.length === 2);
  const seen = []; await copyToRootz([...one(), { files: [{ name: 'b.zip', size: 6, links: { github: 'https://b' } }] }], seen, async (path, body) => {
    if (body?.url === 'https://old') throw new Error('flagged');
    return { data: body ? { id: 'j', name: 'b.zip', size: 6, shortId: 'b' } : [{ name: 'FireSend', id: '2' }] };
  });
  ok('a file Rootz does not take does not stop the next one', seen.length === 1 && seen[0].name === 'b.zip');
  const two = one(); two[0].files.push({ name: 'b.zip', size: 6, sha256: 'bb', links: {} });
  found = [{ id: 'i', ...at()[0] }, { id: 'j', name: 'b.zip', size: 6, url: 'https://b' }];
  await compareOnRootz(two, found, async (id) => { if (id === 'i') throw new Error('flagged'); return 'bb'; }); match(two, 'rootz', found);
  ok('a file Rootz refuses gets no link, the others do', !two[0].files[0].links.rootz && two[0].files[1].links.rootz === 'https://b');
  const kept = async (refused) => { const l = [{ name: 'b.zip', size: 6, url: 'https://b' }]; await compareOnRootz(two, l, null, async () => { throw Object.assign(new Error('x'), { refused }); }); return l.length; };
  ok('a link goes when Rootz refuses the file later, not when it is only out of reach', await kept(true) === 0 && await kept(false) === 1);
  const hosts = [{ id: 'rootz', name: 'Rootz' }, { id: 'github', name: 'GitHub' }], f = { links: { rootz: 'https://r', github: 'https://g' }, gone: ['rootz'] };
  ok('the button for Rootz gives the file itself', linksOf({ ...f, name: 'a b.exe', gone: [] }, hosts)[0].url === `${SITE}/get/a%20b.exe`);
  { const r = one(), d = { 'FireSend-a-setup.exe': 'https://s' }, at1 = () => files(r, d)['FireSend-a-setup.exe'].rootz; match(r, 'rootz', at()); const with_ = at1(); match(r, 'rootz', []); ok('the address of the file goes with its link', with_ === 'https://s' && at1() === undefined); }
  { const r = one(), l = [{ ...at()[0], id: 'bad', url: 'https://1', sha256: 'bb' }, { ...at()[0], id: 'good', url: 'https://2', sha256: 'aa' }], d = { bad: 'https://x', good: 'https://y' };
    match(r, 'rootz', l); ok('of two files with the same name only the right one is handed out', JSON.stringify(directOf(r, l, {}, d)) === '{"FireSend-a-setup.exe":"https://y"}' && JSON.stringify(directOf(r, [l[0]], { 'FireSend-a-setup.exe': 'https://z' }, d)) === '{}');
    ok('without a new address it keeps the one it had', directOf(r, l, { 'FireSend-a-setup.exe': 'https://z' }, {})['FireSend-a-setup.exe'] === 'https://z'); }
  ok('a backup steps in when the first host lost the file', linksOf(f, hosts)[0].url === 'https://g');
  ok('the day is the same in every time zone', day('2026-12-26T02:20') === '26 December 2026');
  ok('drafts stay out', (await releasesOf(`data:application/json,${encodeURIComponent(JSON.stringify([{ draft: true, assets: [{ name: 'd' }] }, { assets: [{ name: 'p' }] }]))}`)).map((x) => x.name).join() === 'p');
  { const f = (link) => ({ files: [{ links: link ? { github: link } : {} }] }), a = f(''), b = f('https://x'); ok('a version without links waits', ready([a, b]).length === 1 && ready([b, a]).length === 2 && ready([a]).length === 1); }
  { const r = { version: '0.3.15', notes: ['A', 'B'], files: [{ name: 'x-setup.exe', links: { github: 'https://s' }, signature: 'sig' }, { name: 'x-portable.zip', links: { github: 'https://p' } }] };
    ok('the app hears of a new version', JSON.stringify([news(r, 'setup'), news(r, 'portable')]) === JSON.stringify([{ version: '0.3.15', notes: '- A\n- B', url: 'https://s', signature: 'sig' }, { version: '0.3.15', notes: '- A\n- B', url: 'https://p', signature: '' }])); }
  { const v = newestFirst(data('../releases.json').releases).map((r) => r.version.split('.').map(Number)); ok('no version is newer than the newest one', v.every((x) => v[0][0] * 1e6 + v[0][1] * 1e3 + v[0][2] >= x[0] * 1e6 + x[1] * 1e3 + x[2])); }
  ok('newest first', newestFirst([{ date: '2026-01-01T10:00' }, { date: '2026-01-01T11:00' }])[0].date.endsWith('11:00'));
  ok('names cannot bring code into the page', !olderHtml([{ title: '<script>', date: '2026-01-01', notes: ['<b>'], files: [] }], hosts).includes('<script>'));

  // the router, with a stand-in for Cloudflare's files
  const worker = (await import('./worker.js')).default, ASSETS = { fetch: async (q) => { const p = new URL(q.url ?? q).pathname; return /nothing/.test(p) ? new Response('', { status: 404 }) : new Response(p, { headers: { 'content-type': 'text/html' } }); } };
  const ask = async (address, accept = 'text/html', agent = 'Mozilla/5.0') => { const a = await worker.fetch(new Request(address, { headers: { accept, 'user-agent': agent } }), { ASSETS }); return `${a.status} ${a.headers.get('location') ?? await a.text()} ${a.headers.get('content-type')?.split(';')[0]}`; };
  { const STORE = 'https://rootz-files.cec21c74c1e01d6dc962756955524b2c.r2.cloudflarestorage.com', at = (hoursAgo, host = STORE) => `${host}/a?X-Amz-Date=${new Date(Date.now() - hoursAgo * 3600e3).toISOString().replace(/[-:]|\.\d+/g, '')}&X-Amz-Expires=86400`;
    const get = async (name, rootz, method = 'GET') => { const a = await worker.fetch(new Request(`${SITE}/get/${name}`, { method }), { ASSETS: { fetch: async () => Response.json({ 'a b.exe': { rootz, github: 'https://g/a' } }) } }); return `${a.status} ${a.headers.get('location')}`; };
    const now = at(1), all = async (...urls) => (await Promise.all(urls.map((u) => get('a%20b.exe', u)))).every((a) => a === '302 https://g/a');
    ok('/get/ leads straight to the file on Rootz', await get('a%20b.exe', now) === `302 ${now}`);
    ok('and to GitHub when its address is missing, old or broken', await all(undefined, at(23.5), at(30), `${STORE}/a`, 'nonsense'));
    ok('nobody is sent to another place', await all(at(1, `http${STORE.slice(5)}`), at(1, `${STORE}.evil.com`), at(1, 'https://evil.com')));
    ok('a program that only looks gets GitHub, because the other address is for fetching', await get('a%20b.exe', now, 'HEAD') === '302 https://g/a');
    ok('nothing else can be fetched through it', (await Promise.all(['other.exe', 'constructor', '%E0%A4%A'].map((n) => get(n, now)))).every((a) => a === '404 null')); }
  const F = SITE, claude = 'Mozilla/5.0 (compatible; Claude-User/1.0)';
  ok('a person gets the page', await ask(`${F}/cli`) === '200 /cli text/html');
  ok('and may keep it for five minutes', (await worker.fetch(new Request(`${F}/cli`), { ASSETS })).headers.get('cache-control').includes('max-age=300'));
  ok('an assistant gets its version right there, by name', await ask(`${F}/cli`, '*/*', claude) === '200 /ai/firesend/cli.md text/plain');
  ok('and by asking for Markdown', await ask(`${F}/`, 'text/markdown, */*') === '200 /ai/firesend.md text/markdown');
  ok('a search engine sees the page for people', await ask(`${F}/mcp`, '*/*', 'Mozilla/5.0 (compatible; OAI-SearchBot/1.0)') === '200 /mcp text/html');
  ok('ai.: Markdown for who asks for it', await ask(`${AI}/mcp`, 'text/markdown, */*') === '200 /ai/firesend/mcp.md text/markdown');
  ok('ai.: plain text for every other program', await ask(`${AI}/mcp`, '*/*') === '200 /ai/firesend/mcp.md text/plain');
  { const map = await ask('https://ai.pokedb.site/sitemap.xml', '*/*'); ok('ai.: every guide is in its sitemap', GUIDES.every((g) => map.includes(`${AI}/${g}<`)) && map.endsWith('application/xml')); }
  ok('ai.: a browser shows it as text', await ask(`${AI}/mcp.md`) === '200 /ai/firesend/mcp.md text/plain');
  ok('ai.: the overview', await ask(AI, '*/*') === '200 /ai/firesend.md text/plain' && await ask(`${AI}/help/`, '*/*') === '200 /ai/firesend/gui.md text/plain');
  ok('ai.: the long lists have pages of their own', await ask(`${AI}/commands`, '*/*') === '200 /ai/firesend/commands.md text/plain' && await ask(`${AI}/tools`, '*/*') === '200 /ai/firesend/tools.md text/plain');
  const guide = (f) => read('src', 'ai', `${f}.md`), said = guide('firesend') + guide('firesend/cli'), known = ['login', '--version', 'command', ...data('commands.json').flatMap((g) => g.items.map((c) => c.use.split(' ')[1]))];
  ok('the short guides name only commands that exist', [...said.matchAll(/`firesend ([\w-]+)/g)].every((m) => known.includes(m[1])));
  ok('and stay short', [['firesend', 3000], ['firesend/cli', 4500], ['firesend/mcp', 4500], ['firesend/gui', 3500]].every(([f, most]) => guide(f).length < most));
  ok('ai.: a wrong address answers 404 with the list', (await ask(`${AI}/nothing`, '*/*')).startsWith('404 /ai/index.md') && (await ask(`${AI}/../x`, '*/*')).startsWith('404'));
  ok('the install commands get plain text, whoever asks', await ask(`${F}/install.sh`, '*/*', 'curl/8') === '200 /install.sh text/plain' && await ask(`${F}/install.ps1`, '*/*', claude) === '200 /install.ps1 text/plain');
  ok('each file is known by its name', ['a-setup.exe', 'a-portable.zip', 'a-cli.zip', 'a-cli-linux-x64.tar.gz', 'a.txt'].map(kindOf).join() === 'setup,portable,cli,cliLinux,other');
  ok('old addresses still work', (await ask(`${F}/how`)).startsWith(`301 ${F}/features`));
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'test') await test();
else if (cmd === 'tell') await tell();
else {
  const data = JSON.parse(read('releases.json'));
  if (cmd === 'add') await add(data, args[0], args.slice(1));
  else if (cmd === 'fetch') await look(data);
  else if (cmd) throw new Error(`unknown: ${cmd}. Use add, fetch, tell, test or nothing.`);
  if (cmd) writeFileSync(LIST, JSON.stringify(data, null, 2) + '\n');
  build(data);
}
