{
const all = (q, el = document) => [...el.querySelectorAll(q)], id = (n) => document.getElementById(n), root = document.documentElement, still = id('still');
const calm = () => 'still' in root.dataset || matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const say = () => { const off = 'still' in root.dataset; still.setAttribute('aria-pressed', off); still.textContent = off ? 'Play animations' : 'Stop animations'; };
still.onclick = () => { const off = root.toggleAttribute('data-still'); say(); if (off) localStorage.setItem('still', '1'); else localStorage.removeItem('still'); };
say();
for (const b of all('.sum .copy,.code .copy')) b.onclick = async () => {
  const text = b.parentElement.querySelector('code,pre');
  try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(text); b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
};
const seen = (el, share, go) => new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); go(); } }, { threshold: share }).observe(el);

// Bars grow as long as the transfer took, 25 times faster: the shorter time really is over sooner.
const run = (box) => { if (!calm()) for (const i of all('.bar1 i', box)) i.animate({ transform: ['scaleX(0)', 'none'] }, i.dataset.s * 40); };
for (const box of all('.bars')) seen(box, .7, () => run(box));

// The small FireSend: a file slides straight across into the empty place next to it. One at a time, so nothing can overlap.
const demo = id('demo');
if (demo) {
  const rows = all('button.f', demo), slots = all('.slot', demo), lanes = all('.job i', demo), job = id('job'), asked = []; let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(demo);
  const send = async (n) => {
    const row = rows[n], slot = slots[n], name = row.querySelector('span').textContent, big = row.dataset.big, ms = big ? 2600 : 900;
    slot.classList.remove('has');
    if (!calm()) {
      const box = row.offsetParent.getBoundingClientRect(), a = row.getBoundingClientRect(), z = slot.getBoundingClientRect();
      const fly = Object.assign(document.createElement('div'), { className: 'f fly', innerHTML: row.innerHTML });
      Object.assign(fly.style, { left: `${a.left - box.left - 1}px`, top: `${a.top - box.top}px`, width: `${a.width}px` });
      row.offsetParent.append(fly);
      job.textContent = big ? `Sending ${name} over six connections` : `Sending ${name}`;
      lanes.forEach((l, i) => { if (big || !i) l.animate({ transform: ['scaleX(0)', 'none'] }, { duration: ms * (big ? .78 + i % 3 * .11 : 1), pseudoElement: '::before', fill: 'forwards', easing: 'linear' }); });
      await fly.animate({ transform: ['none', `translate(${z.left - a.left}px,${z.top - a.top}px)`] }, { duration: ms, easing: 'cubic-bezier(.55,0,.25,1)', fill: 'forwards' }).finished;
      fly.remove(); lanes.forEach((l) => l.getAnimations({ subtree: true }).forEach((x) => { if (!(x instanceof CSSTransition)) x.cancel(); }));
    }
    slot.classList.add('has'); job.textContent = `${name} has arrived`;
  };
  rows.forEach((r, n) => { r.onclick = () => { if (!asked.includes(n)) asked.push(n); }; });
  (async () => {
    await wait(1100);
    for (let next = slots.findIndex((s) => !s.classList.contains('has')); ;) {
      if (asked.length) { await send(asked.shift()); await wait(350); continue; }
      if (calm() || !visible || document.hidden) { await wait(300); continue; }
      if (next < rows.length) { await send(next++); await wait(500); continue; }
      job.textContent = 'All files have arrived. Click one to send it again.';
      for (let i = 0; i < 12 && !asked.length; i++) await wait(300);
      if (asked.length) continue;
      slots.forEach((s) => s.classList.remove('has')); next = 0; await wait(700);
    }
  })();
}

// A look around: the next picture is shown only when it is ready.
const tabs = all('[role=tab]'), cap = id('cap');
for (const t of tabs) {
  const img = id(t.getAttribute('aria-controls')), load = () => { if (img.dataset.src) { img.srcset = img.dataset.set; img.src = img.dataset.src; delete img.dataset.src; } };
  t.onpointerenter = load;
  t.onclick = async () => {
    load(); tabs.forEach((x) => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; });
    await img.decode().catch(() => {});
    if (t.getAttribute('aria-selected') === 'true') { all('.view img').forEach((i) => i.classList.toggle('on', i === img)); cap.textContent = t.dataset.cap; }
  };
  t.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(tabs.indexOf(t) + d + tabs.length) % tabs.length]; n.focus(); n.click(); } };
}

// The list at the side marks the part you are reading.
const side = all('.side a');
if (side.length) { const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) side.forEach((a) => a.classList.toggle('on', a.hash === `#${e.target.id}`)); }, { rootMargin: '-25% 0px -65%' }); all('article[id]').forEach((a) => eye.observe(a)); }

// How it works: connections, and one file step by step.
const wire = id('wire');
if (wire) {
  const T = { 1: [42.2, 57.8], 4: [14.8, 18.4], 6: [11.7, 14.2] }, race = id('race');
  const show = (n) => {
    [...wire.children].forEach((l, i) => l.classList.toggle('on', i < n));
    all('.pick button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.n === String(n)));
    all('.bar1', race).forEach((b, k) => { b.querySelector('b').textContent = `${T[n][k].toFixed(1)} s`; const i = b.querySelector('i'); i.style.width = `${100 * T[n][k] / 57.8}%`; i.dataset.s = T[n][k]; });
  };
  all('.pick button').forEach((b) => { b.onclick = () => { show(+b.dataset.n); run(race); }; });
  show(6);
  const steps = all('#trip li'), S = [['Is this the right server?', 'Key known', 0, 0, 1], ['A temporary name first', 'site.zip, unfinished', 0, 1, 1], ['The pieces travel', 'site.zip, unfinished', .55, 1, 1], ['Line lost. It goes on from here.', 'site.zip, unfinished', .55, 1, 1], ['Both sides are the same', 'site.zip, checked', 1, 1, 1], ['Done', 'site.zip, new', 1, 1, 0]];
  const at = (n) => {
    const [title, name, part, fresh, old] = S[n]; id('trip').classList.add('seen'); steps.forEach((s, i) => s.classList.toggle('now', i === n));
    id('t-title').textContent = title; id('t-name').textContent = name; id('t-new').style.opacity = fresh || !n ? 1 : 0; id('t-old').style.opacity = old; id('t-part').style.transform = `scaleX(${part})`;
  };
  const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) at(steps.indexOf(e.target)); }, { rootMargin: '-38% 0px -52%' });
  steps.forEach((s) => eye.observe(s)); at(0); id('trip').classList.remove('seen');
}
}
