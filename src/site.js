{
const id = (n) => document.getElementById(n), all = (q, el = document) => [...el.querySelectorAll(q)], root = document.documentElement, play = root.classList.contains('play');
const still = id('still'), off = localStorage.getItem('still');
still.textContent = off ? 'Play animations' : 'Stop animations';
still.onclick = () => { if (off) localStorage.removeItem('still'); else localStorage.setItem('still', '1'); location.reload(); };
for (const b of all('.sum .copy,.code .copy')) b.onclick = async () => {
  const text = b.parentElement.querySelector('code,pre');
  try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(text); b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
};
const side = all('.side a');
if (side.length) { const eye = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) side.forEach((a) => a.classList.toggle('on', a.hash === `#${e.target.id}`)); }, { rootMargin: '-25% 0px -65%' }); all('article[id]').forEach((a) => eye.observe(a)); }

// The bar takes the colour of what lies under it.
const bar = document.querySelector('.bar'), head = document.querySelector('.head');
if (head) new IntersectionObserver(([e]) => bar.classList.toggle('hot', e.isIntersecting), { rootMargin: '-72px 0px 0px' }).observe(head);

// The story: one file on its way. The scroll position alone decides what is where, so it runs forwards and backwards.
const story = id('story'), roomy = matchMedia('not all and (max-height:479px) and (orientation:landscape)');
if (story) roomy.onchange = () => location.reload(); // a phone was turned: on its side there is no room for the stage
if (story && play) {
  const LAST = 9.2, SLOW = 14.2 / 57.8; // the story has 9.2 steps; the single connection moves at its measured pace
  const stage = id('stage'), scene = id('scene'), hero = id('hero'), pc = id('pc'), server = id('server'), from = id('from'), old = id('old'), slot = id('slot'), open = id('open'), file = id('file'), road = id('road'), state = id('state'), shots = id('shots'), strip = shots.firstElementChild, end = id('end'), mark = id('mark'), same = id('same'), sums = [id('sum1'), id('sum2')];
  const lanes = all('.lane', road), tags = all('.tag', road), bits = all('#bits i'), list = id('caps'), caps = all('li', list).map((el) => [el, +el.dataset.in, +el.dataset.out]), up = all('.up i'), last = all('.last i');
  const mix = (a, b, x) => a + (b - a) * x, part = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, line = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const put = (el, x, y, sx = 1, sy = sx, turn = 0) => { el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) ${turn ? `rotate(${turn.toFixed(1)}deg) ` : ''}scale(${sx.toFixed(4)},${sy.toFixed(4)})`; }, fade = (el, o) => { el.style.opacity = o.toFixed(3); };
  const inside = (p, el) => ({ x: p.x + el.offsetLeft * p.s, y: p.y + el.offsetTop * p.s, w: el.offsetWidth * p.s, h: el.offsetHeight * p.s });
  let W, H, full, tall, k1, k0, ko, pw, ph, qh, top, area, low, tip, size, way, heroY, shotW, shotH, shotS, markBox, now = 0, goal = 0, before = 0, running = false;

  const fit = () => {
    // H is what is always visible; `full` also counts the strip under a phone browser's own bar
    W = stage.clientWidth; H = list.clientHeight; full = stage.clientHeight; tall = matchMedia('(max-width:759px),(orientation:portrait) and (max-width:1100px)').matches;
    pw = pc.offsetWidth; ph = pc.offsetHeight; qh = server.offsetHeight; tip = Math.min(250, Math.max(120, full * .24)); stage.style.setProperty('--tip', `${tip}px`); low = tall ? Math.min(46, H * .08) : Math.min(84, H * .1);
    top = Math.max(...caps.map(([el]) => el.offsetTop + el.offsetHeight)) + (tall ? 14 : 24); area = H - top - low - 14;
    k1 = tall ? Math.min(1.5, area / (ph + qh), (W - 32) / pw) : Math.min(1.5, area / ph, (W - 48) / (2 * pw)); way = Math.max(84, area * .27);
    ko = Math.min(k1, tall ? (area - way) / (ph + qh) : (Math.min(W - 48, 1480) * .3) / pw); size = tall ? Math.min(1.5, ko * 1.15) : Math.min(1.5, Math.max(1, ko / .6));
    heroY = hero.offsetTop + hero.offsetHeight + (tall ? 22 : 36); k0 = Math.min(k1, Math.max(.5, (H - heroY - 14) / (tall ? ph + qh : ph)));
    shots.style.height = tall ? `${area}px` : ''; shotW = shots.offsetWidth; shotH = shots.offsetHeight; shotS = Math.min(1, area / shotH);
    markBox = { x: end.offsetLeft + mark.offsetLeft, y: end.offsetTop + mark.offsetTop, w: mark.offsetWidth };
    file.style.width = `${from.offsetWidth}px`; file.style.height = `${from.offsetHeight}px`;
  };

  const draw = (t) => {
    // the window: closed, open, closed again
    const rise = part(t, 0, .95), apart = part(t, 1, 1.8) - part(t, 5.85, 6.35), k = mix(k0, k1, rise), s = mix(k, ko, apart), gone = part(t, 6.55, 6.8);
    const m = Math.max(24, (W - 1480) / 2), mid = top + area / 2, y0 = mix(heroY, mid - (tall ? ph + qh : ph) * k / 2, rise);
    const P = tall ? { x: W / 2 - pw * s / 2, y: mix(y0, top, apart), s } : { x: mix(W / 2 - pw * k, m, apart), y: mix(y0, mid - ph * s / 2, apart), s };
    const S = tall ? { x: P.x, y: mix(y0 + ph * k, top + area - qh * s, apart), s } : { x: mix(W / 2, W - m - pw * s, apart), y: P.y, s };
    put(pc, P.x, P.y, s); put(server, S.x, S.y, s); fade(pc, 1 - gone); fade(server, 1 - gone);
    put(hero, 0, (tall ? -12 : -70) * part(t, 0, .5)); fade(hero, 1 - part(t, .05, .42)); hero.style.visibility = t > .42 ? 'hidden' : '';

    // the road between them, and how far the pieces are
    const a = tall ? P.y + ph * s : P.x + pw * s, b = tall ? S.y : S.x, pad = tall ? 10 : 24, len = Math.max(0, b - a - 2 * pad), c = mid, A = inside(P, from), Z = inside(S, slot), O = inside(S, old);
    const gap = Math.min(34, ph * ko / 9), v = (i) => (tall ? A.x + A.w * (i + .5) / 6 : c + (i - 3.2) * gap), at = (u, w) => (tall ? [w, a + pad + u] : [a + pad + u, w]);
    const went = .55 * line(t, 2.2, 3.05) + .45 * line(t, 3.75, 4.3), lost = part(t, 3.05, 3.15) - part(t, 3.65, 3.75), shown = part(t, 1.85, 2.15) - part(t, 4.3, 4.5), pace = (i) => Math.min(1, went * (1 + .06 * Math.sin(i * 2.4) * (1 - went)));
    fade(road, shown);
    lanes.forEach((l, i) => { const one = i === 6, [x, y] = at(0, one ? c + 4.4 * gap : v(i)); l.style.transform = `translate(${x}px,${y}px) rotate(${tall ? 90 : 0}deg) scale(${len / 100},1)`; l.style.setProperty('--p', one ? went * SLOW : pace(i)); });
    if (!tall) tags.forEach((g, i) => put(g, a + pad, c + (i ? 4.4 * gap - 36 : -3.2 * gap - 46)));
    scene.classList.toggle('apart', apart > .01); road.classList.toggle('lost', lost > .5); server.classList.toggle('lost', lost > .5);
    const word = lost > .5 ? 'Line lost' : went > 0 && went < 1 ? `${Math.round(went * 100)} %` : 'Connected'; if (state.textContent !== word) state.textContent = word;

    // the file: lifted, cut into six, put together again, then in the place of the old one
    const swap = part(t, 5.4, 5.8), cut = part(t, 1.85, 2.2), join = part(t, 4.3, 4.6), whole = cut >= 1 && join <= 0 ? 0 : 1;
    const R = t < 3 ? A : { x: mix(Z.x, O.x, swap), y: mix(Z.y, O.y, swap), w: Z.w, h: Z.h };
    put(file, R.x, R.y, R.w / file.offsetWidth); fade(file, whole * (t < 3 ? 1 - part(t, 1.85, 1.95) : part(t, 4.52, 4.6)) * (1 - gone)); file.classList.toggle('cool', t > 6);
    fade(old, 1 - swap); fade(slot, 1 - part(t, 5.6, 5.8));
    bits.forEach((bit, i) => {
      const [x, y] = at(len * pace(i), v(i)), first = t < 3, F = first ? A : Z, g = first ? cut : 1 - join;
      if (tall) { const w = 34 * size, h = 34 * size; put(bit, mix(F.x + F.w * i / 6, x - w / 2, g), mix(F.y, y - h * (first ? 1 : .6), g), mix(F.w / 6, w, g) / 34, mix(F.h, h, g) / 34); }
      else { const w = 58 * size, h = 16 * size, thin = part(g, 0, .45), far = part(g, .25, 1), wide = mix(F.w, w, thin); put(bit, mix(first ? F.x + F.w - wide : F.x, x - w, far), mix(F.y + F.h * i / 6, y - h / 2, far), wide / 58, mix(F.h / 6, h, g) / 16); }
      fade(bit, t > 1.85 && t < 4.6 ? 1 : 0); bit.style.setProperty('--burn', (1 - lost) * Math.min(1, went * 5, (1 - went) * 8));
    });

    // the comparison: both checksums leave their file and meet in the middle
    const meet = part(t, 4.65, 4.95), out = 1 - part(t, 5.2, 5.4), fits = part(t, 4.95, 5.05);
    sums.forEach((el, i) => { const w = el.offsetWidth, h = el.offsetHeight, x = tall ? W / 2 + (i ? 5 : -w - 5) : i ? mix(S.x - w - 8, W / 2 + 6, meet) : mix(P.x + pw * s + 8, W / 2 - w - 6, meet), y = tall ? mix(i ? S.y - h : a, (a + b) / 2 - h / 2 - 12, meet) : c - h / 2; put(el, x, y); fade(el, part(t, 4.62, 4.7) * out); el.classList.toggle('ok', fits > .5); });
    put(same, W / 2 - same.offsetWidth / 2, tall ? (a + b) / 2 + 12 : c + 34, mix(.7, 1, fits)); fade(same, fits * out);

    // a file opens out of its row, the next picture follows in the same frame, and the frame becomes the logo
    const grow = part(t, 6.35, 6.8), small = part(t, 8.25, 8.85), row = inside(S, open.offsetWidth ? open : old), sx = mix(row.w / shotW, shotS, grow), sy = mix(row.h / shotH, shotS, grow), z = markBox.w / shotW;
    const X = mix(row.x, W / 2 - shotW * shotS / 2, grow), Y = mix(row.y, top + (area - shotH * shotS) / 2, grow);
    put(shots, mix(X, markBox.x, small), mix(Y, markBox.y, small), mix(sx, z, small), mix(sy, markBox.w / shotH, small)); fade(shots, part(t, 6.35, 6.42) * (1 - part(t, 8.68, 8.85)));
    open.classList.toggle('hot', t > 6.2 && t < 6.6); strip.style.transform = `translate3d(0,${-50 * part(t, 7.3, 7.6)}%,0)`;

    // the fire burns the first colour down to coal, and at the end burns it back
    up.forEach((f, i) => put(f, 0, mix(full * (.72 + i * .045), -full * .32, Math.min(1, rise * (1.35 - i * .17)))));
    // until then a low fire burns along the bottom: higher while the file travels, almost out when the line is lost
    const flame = low * part(t, .75, 1.1) * (.8 + .3 * (part(t, 2.1, 2.4) - part(t, 4.2, 4.6)) - .75 * lost);
    last.forEach((f, i) => put(f, 0, mix(H + tip * (1 + .1 * i) - flame * 1.5 + (t < .75 ? 40 : 0), -full * .32, Math.min(1, part(t, 8.2, 8.95) * (1.3 - i * .15)))));
    stage.classList.toggle('burn', t < LAST);
    caps.forEach(([el, i, o]) => { const come = part(t, i, i + .22), go = part(t, o, o + .2); put(el, 0, (tall ? 14 : 22) * (1 - come) - 36 * go); fade(el, come * (1 - go)); });
    const over = part(t, 8.75, 9.05); fade(end, over); end.style.visibility = t < 8.7 ? 'hidden' : '';
    bar.classList.toggle('hot', t < .78 || t > 8.86);
  };

  const place = () => { goal = LAST * Math.min(1, Math.max(0, scrollY / (story.offsetHeight - full))); };
  const tick = (ms) => {
    now += (goal - now) * (1 - Math.exp(-Math.min(50, ms - before) / 85)); before = ms;
    if (Math.abs(goal - now) < .0008) now = goal;
    draw(now); running = now !== goal; if (running) requestAnimationFrame(tick);
  };
  const go = () => { place(); if (!running) { running = true; before = performance.now(); requestAnimationFrame(tick); } };
  const start = () => { fit(); place(); now = goal; draw(now); };
  addEventListener('scroll', go, { passive: true });
  const eye = new ResizeObserver(start); eye.observe(stage); eye.observe(list);
  document.fonts?.ready.then(start); start(); root.classList.add('ready');
}
}
