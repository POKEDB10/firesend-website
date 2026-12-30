// Who gets what. People get the pages; AI assistants get the same facts as Markdown, on ai.pokedb.site.
//   firesend.pokedb.site/cli          the page, or for an assistant the text of:
//   ai.pokedb.site/firesend/cli       Markdown
const AI = 'https://ai.pokedb.site';
const TWIN = { '/': '', '/features': '/gui', '/help': '/gui', '/cli': '/cli', '/mcp': '/mcp', '/download': '/download' };
const ALSO = { app: 'gui', reference: 'commands', features: 'gui', help: 'gui', install: 'download', downloads: 'download', assistants: 'mcp', index: '' };
const GUIDES = ['', '/gui', '/cli', '/mcp', '/download', '/commands', '/tools'];
const MOVED = { '/how': '/features', '/ai': '/mcp' };
// Programs that read a page for a person who asked, and those that read for training. Search engines (OAI-SearchBot, PerplexityBot,
// Claude-SearchBot, Googlebot) are left out on purpose: they should show people the page for people.
const AGENT = /claude-user|claude-code|claudebot|chatgpt-user|gptbot|perplexity-user|mistralai-user|duckassistbot|cohere-ai|meta-externalfetcher/i;
// Where Rootz keeps its files. People are sent there and nowhere else, whatever Rootz answers; should it move, GitHub takes over.
const ROOTZ_FILES = 'rootz-files.cec21c74c1e01d6dc962756955524b2c.r2.cloudflarestorage.com';
const SAFE = { 'x-content-type-options': 'nosniff' };

export default {
  async fetch(request, env) {
    const url = new URL(request.url), accept = request.headers.get('accept') ?? '', path = url.pathname.replace(/(.)\/+$/, '$1').toLowerCase();
    const agent = accept.includes('text/markdown') || AGENT.test(request.headers.get('user-agent') ?? '');
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Only GET\n', { status: 405, headers: { allow: 'GET, HEAD' } });

    // Plain text unless Markdown is asked for: a browser would save a Markdown file, and Gemini's reader refuses that type.
    const markdown = async (file, status = 200) => {
      const r = await env.ASSETS.fetch(new URL(`/ai${file}.md`, url));
      if (!r.ok) return markdown('/index', 404);
      return new Response(request.method === 'HEAD' ? null : r.body, { status, headers: { ...SAFE, 'content-type': `${accept.includes('text/markdown') ? 'text/markdown' : 'text/plain'}; charset=utf-8`, 'cache-control': 'public, max-age=300', vary: 'Accept, User-Agent' } });
    };

    if (url.hostname.startsWith('ai.')) {
      if (path === '/robots.txt') return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${AI}/sitemap.xml\n`, { headers: { 'content-type': 'text/plain' } });
      if (path === '/sitemap.xml') return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${GUIDES.map((g) => `<url><loc>${AI}/firesend${g}</loc></url>`).join('\n')}\n</urlset>\n`, { headers: { 'content-type': 'application/xml' } });
      if (path === '/' || path === '/llms.txt') return markdown('/index');
      const [, product, page = '', ...more] = path.replace(/\.(md|html|txt)$/, '').split('/');
      if (product !== 'firesend' || more.length) return markdown('/index', 404);
      const name = page === 'llms' ? '' : ALSO[page] ?? page;
      return /^[a-z]*$/.test(name) ? markdown(name ? `/firesend/${name}` : '/firesend') : markdown('/index', 404);
    }

    // A download button: the file itself, from Rootz, or from GitHub when Rootz does not hand it out within four seconds.
    // Rootz makes an address that is good for an hour. A HEAD would count as a download there, and that address answers GET only.
    if (path.startsWith('/get/')) {
      const files = await (await env.ASSETS.fetch(new URL('/files.json', url))).json();
      let name = ''; try { name = decodeURIComponent(url.pathname.slice(5)); } catch { /* no such file */ }
      if (!Object.hasOwn(files, name)) return new Response('There is no such file. All downloads: https://firesend.pokedb.site/download\n', { status: 404, headers: { ...SAFE, 'content-type': 'text/plain; charset=utf-8' } });
      const { rootz, github } = files[name];
      let why = 'not asked';
      const there = rootz && request.method === 'GET' && await fetch(`https://rootz.so/api/files/download/${rootz}`, { signal: AbortSignal.timeout(4000) }).then(async (r) => { why = `answer ${r.status} ${r.headers.get('server')}`; const a = await r.json(), to = new URL(a.data.url); return r.ok && a.success === true && to.protocol === 'https:' && to.host === ROOTZ_FILES && to.href; }).catch((e) => { why += ` ${e.name}`; });
      return new Response(null, { status: 302, headers: { location: there || github, 'cache-control': 'no-store', ...(!there && { 'x-not-rootz': why }) } });
    }

    // The install commands of the command line: text for every program that fetches them, and readable in a browser.
    if (path === '/install.sh' || path === '/install.ps1') {
      const r = await env.ASSETS.fetch(new URL(path, url));
      return new Response(r.body, { status: r.status, headers: { ...SAFE, 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache' } });
    }

    if (MOVED[path]) return Response.redirect(new URL(MOVED[path], url), 301);
    const twin = TWIN[path.replace(/\.html$/, '').replace(/^\/index$/, '/')];
    // Right here, not by a redirect: many assistants do not follow one to another address and would read nothing.
    if (twin !== undefined && agent) return markdown(`/firesend${twin}`);
    const r = await env.ASSETS.fetch(request);
    if (twin === undefined || !r.ok) return r;
    const page = new Response(r.body, r);
    page.headers.set('link', `<${AI}/firesend${twin}>; rel="alternate"; type="text/markdown"`);
    page.headers.append('vary', 'Accept, User-Agent');
    // Going back and forth between pages asks nobody; a new version shows up within five minutes.
    page.headers.set('cache-control', 'public, max-age=300, stale-while-revalidate=86400');
    return page;
  },
};
