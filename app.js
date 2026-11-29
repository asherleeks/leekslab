/* Leeks Lab site: renders every page from content.yml. */
(function () {
  const PAGES = [
    ['home', 'Home'], ['social-viruses', 'Social Viruses?'], ['research', 'Research'], ['people', 'People'],
    ['publications', 'Publications'], ['news', 'News'], ['join', 'Join us'], ['values', 'Values']
  ];
  const app = document.getElementById('app');
  let C = null;

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // [placeholder] -> dashed grey; {{claude: text}} -> yellow highlight
  function t(s) {
    s = String(s ?? '');
    if (/^\s*\[.*\]\s*$/.test(s)) return `<span class="ph">${esc(s)}</span>`;
    return esc(s).replace(/\{\{claude:\s*([\s\S]*?)\}\}/g, '<span class="claude">$1</span>');
  }
  // link the first occurrence of a phrase inside already-escaped text
  const linkify = (html, phrase, url) => url ? html.replace(esc(phrase), `<a href="${esc(url)}">${esc(phrase)}</a>`) : html;
  // simple formatting for longer text: "- " bullets, [words](link), blank-line paragraphs
  function md(src) {
    const inline = l => esc(l).replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/([\w.+-]+@[\w-]+\.[\w.]+\w)/g, '<a href="mailto:$1">$1</a>')
      .replace(/__(.+?)__/g, '<u>$1</u>');
    let out = '', list = false;
    for (const raw of String(src ?? '').split('\n')) {
      const l = raw.trim();
      if (/^- /.test(l)) { if (!list) { out += '<ul class="md-list">'; list = true; } out += `<li>${inline(l.slice(2))}</li>`; continue; }
      if (list) { out += '</ul>'; list = false; }
      if (l) out += `<p>${inline(l)}</p>`;
    }
    return out + (list ? '</ul>' : '');
  }
  const hexdot = '<svg class="hexdot" viewBox="0 0 14 16" aria-hidden="true"><polygon points="7,1 13,4.5 13,11.5 7,15 1,11.5 1,4.5" fill="none" stroke="#e68522" stroke-width="1.4"/></svg>';
  const route = () => (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'home');

  function nav(cur) {
    const items = PAGES.map(([id, label]) => `<li><a href="#${id}"${id === cur ? ' aria-current="page"' : ''}>${label}</a></li>`).join('');
    return `<div class="wrap bar">
      <a class="mark" href="#home">${esc(C.site.name)}</a>
      <button class="menu-btn" aria-label="Menu" aria-expanded="false" aria-controls="sitenav"><span></span><span></span><span></span></button>
      <nav id="sitenav" aria-label="Main"><ul>${items}</ul></nav></div>`;
  }
  const pageHead = title => `<header class="page-head wrap">
      <img class="sun" src="assets/header-hex.svg" alt="">
      <h1>${esc(title)}</h1><img class="rule" src="assets/heading-rule.svg" alt=""></header>`;
  const divider = '<img class="divider" src="assets/divider.svg" alt="">';
  const themesLine = list => list.map(x => `<span>${esc(x)}</span>`).join(hexdot);

  function footer() {
    const s = C.site;
    const links = [[s.department, s.department_url], ['Google Scholar', s.scholar], ['asherleeks.com', s.personal_site], ['Bluesky', s.bluesky]].filter(l => l[1]);
    return `<footer><img class="corner" src="assets/hex-motif.svg" alt="">
      <div class="wrap">
        <p class="foot-links">${links.map(([l, u]) => `<a href="${esc(u)}">${esc(l)}</a>`).join('')}</p>
        <p class="fine">© ${new Date().getFullYear()} ${esc(s.name)}</p>
      </div></footer>`;
  }

  function frameFig(f) {
    const inner = f.figure ? `<img src="${esc(f.figure)}" alt="">` : `<div class="slot"><span class="ph">[figure]</span></div>`;
    return `<figure class="frame">${inner}${f.caption ? `<figcaption class="meta">${t(f.caption)}</figcaption>` : ''}</figure>`;
  }
  function newsList(items, show) {
    items = items || [];
    if (show && items.length > show) return newsList(items.slice(0, show)) +
      `<details class="news-more"><summary>${esc(C.news_more_label || 'Older news')}</summary>${newsList(items.slice(show))}</details>`;
    return `<ul class="news-list">${items.map(n =>
      `<li><div><span class="date">${t(n.date)}</span><span>${n.link_url ? linkify(t(n.text), n.link_text, n.link_url) : t(n.text)}</span>
        ${n.note ? `<span class="news-note">${t(n.note)}</span>` : ''}
        ${n.photo ? `<img class="news-photo${n.photo_wide ? ' wide' : ''}${n.photo_full ? ' full' : ''}" src="${esc(n.photo)}" alt="">` : ''}
        ${n.photos && n.photos.length ? `<div class="slides">${n.photos.map((s, i) => `<img src="${esc(s)}" alt="" class="${i ? '' : 'on'}">`).join('')}</div>` : ''}
        ${n.slideshow && n.slideshow.length ? `<div class="slides" aria-label="Photo slideshow">${n.slideshow.map((s, i) => `<img src="${esc(s)}" alt="" ${i ? 'loading="lazy"' : ''} class="${i ? '' : 'on'}">`).join('')}</div>` : ''}</div></li>`).join('')}</ul>`;
  }
  function citation(p) {
    if (!p.authors) return '';
    return `<p class="cite meta">${esc(p.authors)} ${esc(p.year)}. <a href="${esc(p.url)}">${esc(p.title)}</a> ${esc(p.journal)}</p>`;
  }

  // small icons beside paper titles (drawn from the hexagon motif)
  const pubIcon = kind => {
    const B = '#0a6d9a', O = '#e68522', D = '#a63603';
    const hx = (cx, cy, r) => [0,1,2,3,4,5].map(k => { const a = Math.PI/180*(60*k-90); return [cx + r*Math.cos(a), cy + r*Math.sin(a)]; });
    const poly = (pts, stroke, fill = 'none', w = 1.6) => `<polygon points="${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round"/>`;
    const genome = (cx, cy, s, col) => `<path d="M${cx - 3*s} ${cy - 4*s} C ${cx + 3*s} ${cy - 2*s}, ${cx - 3*s} ${cy + 2*s}, ${cx + 3*s} ${cy + 4*s}" fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round"/>`;
    const edges = (pts, cols) => pts.map((p, i) => { const q = pts[(i + 1) % 6]; return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" stroke="${cols[i]}" stroke-width="1.8" stroke-linecap="round"/>`; }).join('');
    let svg = '', w = 0, H = 22;
    // animated icons: each moving part is a <g> drawn around (0,0) and placed with a CSS transform
    const at = (x, y) => `style="transform:translate(${x}px,${y}px)"`;
    let anim = '';
    if (kind === 'multipartite') {
      w = 62; anim = kind;
      [B, O, D].forEach((col, i) => { svg += `<g class="v" ${at(10 + i * 21, 11)}>${poly(hx(0, 0, 9), B, '#fff') + genome(0, 0, 1, col)}</g>`; });
    } else if (kind === 'collective') {
      w = 26; anim = kind; const r = 3.65;
      svg += `<g class="edge" ${at(13, 11)}><path d="M${CIU_EDGE(r, 1.3)}Z" fill="#eef4fb" stroke="${B}" stroke-width="1.3" stroke-linejoin="round"/></g>`;
      CIU_CELLS(r).forEach(([x, y]) => svg += `<g class="cell" data-x="${x.toFixed(2)}" data-y="${y.toFixed(2)}" ${at(13 + x, 11 + y)}>${poly(hx(0, 0, r - 0.5), B, '#fff', 1.05)}</g>`);
    } else if (kind === 'coinfection') {
      w = 42; anim = kind; const h = hx(0, 0, 9);
      svg += `<g class="v" data-k="0" ${at(10, 11)}>${poly(h, 'none', '#fff', 0) + edges(h, [B, B, O, O, O, B]) + genome(0, 0, 1, B)}</g>`;
      svg += `<g class="v" data-k="1" ${at(31, 11)}>${poly(h, 'none', '#fff', 0) + edges(h, [O, O, B, B, B, O]) + genome(0, 0, 1, O)}</g>`;
    } else if (kind === 'openbook') {
      w = 34; anim = kind; const N = '#09345f';
      svg += `<g class="lp"><path d="M17 5 C 12 2.5, 6 2.5, 2 4 V 19 C 6 17.5, 12 17.5, 17 20 Z" fill="#fff" stroke="${N}" stroke-width="1.3" stroke-linejoin="round"/>`;
      [8, 11, 14].forEach(y => svg += `<line x1="5" y1="${y}" x2="14" y2="${y - 0.6}" stroke="#aebfde" stroke-width="1"/>`);
      svg += `</g><g class="rp"><path d="M17 5 C 22 2.5, 28 2.5, 32 4 V 19 C 28 17.5, 22 17.5, 17 20 Z" fill="#fff" stroke="${N}" stroke-width="1.3" stroke-linejoin="round"/>`;
      svg += `<g class="one">${poly(hx(24.5, 11.5, 4.6), B, '#fff', 1.4)}</g>`;
      // after reopening: many viruses of different sizes and shapes
      svg += `<g class="many" style="opacity:0">${poly(hx(22.2, 8.4, 2.9), B, '#fff', 1.2)}${poly(hx(28.4, 7.2, 1.7), O, '#fff', 1)}`
        + `<circle cx="28" cy="13.2" r="1.9" fill="#fff" stroke="${B}" stroke-width="1"/>`
        + `<rect x="19.6" y="13.6" width="5.4" height="2.2" rx="1.1" fill="#fff" stroke="${D}" stroke-width="1" transform="rotate(-20 22.3 14.7)"/>`
        + `<polygon points="29.6,15.4 31.2,18.1 28,18.1" fill="#fff" stroke="${O}" stroke-width="0.9" stroke-linejoin="round"/>${poly(hx(24.2, 17.2, 1.2), B, '#fff', 0.9)}</g></g>`;
    } else if (kind === 'devil') {
      w = 24; anim = kind; const h = hx(12, 13, 8);
      // closed: an ordinary blue cooperator; opened: it turns into the horned cheat
      svg += `<g class="coop">${poly(h, B, '#fff', 1.8) + genome(12, 13, 0.9, B)}</g>`;
      svg += `<g class="cheat" style="opacity:0"><g class="horns"><path d="M7.2 7.6 L 6 1.8 L 9.6 5.4 Z" fill="${D}"/><path d="M16.8 7.6 L 18 1.8 L 14.4 5.4 Z" fill="${D}"/></g>${poly(h, O, '#fff', 1.8) + genome(12, 13, 0.9, O)}</g>`;
    } else if (kind === 'symbionts') {
      // a host cell (minimal capsule) with teal symbionts inside; it divides, one daughter is infected from outside by a cheat
      w = 50; anim = kind; const N = '#09345f', T = '#39b9c4';
      const cap = (x0, x1, cls, op = 1) => `<rect class="${cls}" x="${x0}" y="4" width="${x1 - x0}" height="14" rx="7" fill="#fff" stroke="${N}" stroke-width="1.3" vector-effect="non-scaling-stroke" ${op < 1 ? `style="opacity:${op}"` : ''}/>`;
      const sym = (x, y, cls, col = T, hidden = false) => `<g class="sym ${cls}" data-x="${x}" data-y="${y}" style="transform:translate(${x}px,${y}px)${hidden ? ';opacity:0' : ''}"><circle r="1.9" fill="${col}"/></g>`;
      svg += cap(1, 19, 'd1r', 0) + cap(19, 37, 'd2r', 0) + cap(1, 37, 'host');
      SYM.L.forEach(([x, y]) => svg += sym(x, y, 'l'));
      SYM.Lc.forEach(([x, y], i) => svg += sym(x, y, 'l lc lc' + i, T, true));
      SYM.R.forEach(([x, y]) => svg += sym(x, y, 'r'));
      svg += sym(SYM.ch[0], -9, 'ch', O, true) + sym(SYM.chc[0], SYM.chc[1], 'chc', O, true);
    } else if (kind === 'coins') {
      // a virus that gives away gold coins
      w = 44; anim = kind; const G = '#d9a521', GD = '#9a6f05';
      svg += `<g class="vir">${poly(hx(10, 11, 9), B, '#fff') + genome(10, 11, 1, B)}</g>`;
      [0, 1, 2, 3, 4].forEach(i => svg += `<g class="coin c${i}" style="opacity:0;transform:translate(12px,11px)"><ellipse rx="3" ry="1.4" fill="${G}" stroke="${GD}" stroke-width="0.8"/></g>`);
    } else if (kind === 'spin') {
      // a virion that spins up very fast and winds down
      w = 22; anim = kind;
      svg += `<g class="vir" style="transform:translate(11px,11px)">${poly(hx(0, 0, 9), B, '#fff') + genome(0, 0, 1, B)}</g>`;
    } else if (kind === 'syringe') {
      w = 80; H = 32; anim = kind; const N = '#09345f';
      // the syringe, holding one small cheat (drawn 13px lower so the needle meets the person's shoulder)
      svg += `<g class="syr" style="transform:translate(0px,13px)">`;
      svg += `<rect x="11" y="5.5" width="24" height="11" rx="1.5" fill="#fff" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<g class="dose">${poly(hx(27, 11, 2.4), O, '#fff', 1.2)}</g>`;
      svg += `<g class="plunger"><line x1="1" y1="11" x2="6" y2="11" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/><line x1="1" y1="7" x2="1" y2="15" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/><line x1="6" y1="11" x2="12.5" y2="11" stroke="${N}" stroke-width="1.4"/><line x1="13" y1="7" x2="13" y2="15" stroke="${N}" stroke-width="1.6"/></g>`;
      svg += `<line x1="11" y1="3.5" x2="11" y2="18.5" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<path d="M35 8.5 L 38 9.6 V 12.4 L 35 13.5" fill="none" stroke="${N}" stroke-width="1.3"/><line x1="38" y1="11" x2="47" y2="11" stroke="${N}" stroke-width="1.1" stroke-linecap="round"/></g>`;
      // the patient: a big sad face, with one large cooperator virus inside
      svg += `<path d="M53 32 C 53 19, 79 19, 79 32" fill="#fff" stroke="${N}" stroke-width="1.3"/>`;
      svg += `<circle cx="66" cy="8.5" r="6.4" fill="#fff" stroke="${N}" stroke-width="1.4"/><circle cx="63.8" cy="7.2" r="0.8" fill="${N}"/><circle cx="68.2" cy="7.2" r="0.8" fill="${N}"/>`;
      svg += `<path class="sad" d="M62.9 12.3 Q 66 9.9 69.1 12.3" fill="none" stroke="${N}" stroke-width="1.3" stroke-linecap="round"/>`;
      svg += `<path class="happy" d="M62.9 10.5 Q 66 13.6 69.1 10.5" fill="none" stroke="${N}" stroke-width="1.3" stroke-linecap="round" style="opacity:0"/>`;
      svg += `<g class="coopv" ${at(70.5, 27.3)}>${poly(hx(0, 0, 3.6), B, '#fff', 1.3)}<path d="M-1.4 -1.8 C 1.4 -0.9, -1.4 0.9, 1.4 1.8" fill="none" stroke="${B}" stroke-width="1" stroke-linecap="round"/></g>`;
      [[60.5, 27.6], [63.6, 24.6], [63.8, 30], [58.4, 30.4]].forEach(([x, y], i) => svg += `<g class="ch ch${i}" style="opacity:0;transform:translate(${x}px,${y}px)">${poly(hx(0, 0, 1.75), O, '#fff', 1)}</g>`);
    } else return '';
    return `<svg class="pub-icon${anim ? ' anim' : ''}" ${anim ? `data-anim="${anim}"` : ''} width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" ${H !== 22 ? `style="vertical-align:-${(H - 22) / 2 + 4}px"` : ''} aria-hidden="true">${svg}</svg>`;
  };
  // symbiont icon positions: left daughter's two residents and their copies, right daughter's residents, the incoming cheat and its copy
  const SYM = { L: [[6.5, 11], [13, 8.5]], Lc: [[9.5, 14.5], [14.5, 13.5]], R: [[24.5, 11], [31, 8.5]], ch: [29.5, 14], chc: [33.5, 12.5] };
  // collective infectious unit: seven packed cells, and an edge that hugs the whole cluster
  const CIU_CELLS = r => { const dx = r * Math.sqrt(3); return [[0, 0], [dx, 0], [-dx, 0], [dx / 2, -r * 1.5], [-dx / 2, -r * 1.5], [dx / 2, r * 1.5], [-dx / 2, r * 1.5]]; };
  // the edge: one flat-topped hexagon (turned 30° to the cells) that encloses the whole cluster with a margin
  const CIU_EDGE = (r, m) => {
    let ap = 0; CIU_CELLS(r).forEach(([cx, cy]) => { for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 90), x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); for (let j = 0; j < 6; j++) { const n = Math.PI / 180 * (60 * j + 30); ap = Math.max(ap, x * Math.cos(n) + y * Math.sin(n)); } } });
    const R = (ap + m) / Math.cos(Math.PI / 6);
    return [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 180 * 60 * k; return `${(R * Math.cos(a)).toFixed(2)},${(R * Math.sin(a)).toFixed(2)}`; }).join(' L');
  };

  /* ---------------- icon animations ----------------
     Each plays when its paper opens. Every step is recorded, so closing the paper plays the
     same steps backwards. Cheat therapy is the exception: it simply resets when closed. */
  const tr = (x, y, rot = 0) => `translate(${x}px,${y}px) rotate(${rot}deg)`;
  const sc = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`;
  const roomRight = svg => { const sm = svg.closest('summary'); return Math.max(0, sm.getBoundingClientRect().right - svg.getBoundingClientRect().right - 6); };
  function newRun(svg) {
    const run = { t0: performance.now(), recs: [], events: [], timers: [], reversing: false };
    // A: animate el, starting `at` ms into the run; E: do something at `at` ms (with its undo)
    run.A = (el, frames, opts, at = 0) => {
      const rec = { el, frames, opts: { fill: 'forwards', ...opts }, at, anim: null };
      const go = () => { rec.anim = el.animate(rec.frames, rec.opts); rec.anim.persist && rec.anim.persist(); };
      at ? run.timers.push(setTimeout(go, at)) : go();
      run.recs.push(rec);
    };
    run.E = (at, fwd, back) => { const ev = { at, fwd, back, done: false }; run.events.push(ev); run.timers.push(setTimeout(() => { fwd(); ev.done = true; }, at)); };
    svg._run = run; return run;
  }
  const recEnd = r => r.at + (r.opts.delay || 0) + r.opts.duration;
  function reverseIcon(svg, done) {
    const run = svg._run; if (!run) return done();
    run.timers.forEach(clearTimeout); run.timers = []; run.reversing = true;
    const now = performance.now() - run.t0, total = Math.max(0, ...run.recs.map(recEnd), ...run.events.map(e => e.at));
    const later = (ms, f) => run.timers.push(setTimeout(f, Math.max(0, ms)));
    if (now >= total) {
      // finished: mirror the whole timeline
      run.recs.forEach(r => later(total - recEnd(r), () => {
        if (!r.anim) return; r.anim.playbackRate = -1; r.anim.currentTime = (r.opts.delay || 0) + r.opts.duration; r.anim.play();
        r.anim.onfinish = () => r.anim.cancel();
      }));
      run.events.forEach(e => later(total - e.at, e.back));
      later(total + 60, done);
    } else {
      // closed part-way through: run back from wherever things are
      run.recs.forEach(r => { if (r.anim) { r.anim.reverse(); r.anim.onfinish = () => r.anim.cancel(); } });
      run.events.forEach(e => { if (e.done) later(now - e.at, e.back); });
      later(now + 60, done);
    }
  }
  const ICON_ANIM = {
    // the three segments swap places a few times and settle in a new random order
    multipartite(svg, run) {
      const vs = [...svg.querySelectorAll('.v')], X = [10, 31, 52];
      let order = [0, 1, 2];
      for (let step = 0; step < 3; step++) {
        let next; do { next = [...order].sort(() => Math.random() - 0.5); } while (next.join() === order.join());
        vs.forEach((v, i) => {
          const a = X[order.indexOf(i)], b = X[next.indexOf(i)];
          if (a === b) return;
          run.A(v, [{ transform: tr(a, 11) }, { transform: tr((a + b) / 2, 11 + (a < b ? -5 : 5)) }, { transform: tr(b, 11) }], { duration: 380, easing: 'ease-in-out' }, step * 430);
        });
        order = next;
      }
    },
    // copies of the two virions tumble off to the right and bounce along, so there are more of them
    coinfection(svg, run) {
      const src = [...svg.querySelectorAll('.v')], n = Math.min(4, Math.floor(roomRight(svg) / 21));
      for (let k = 0; k < n; k++) {
        const c = src[k % 2].cloneNode(true); c.classList.add('copy'); svg.appendChild(c);
        // copies come from both virions in turn: the left one's copies vault over its partner
        const x0 = k % 2 ? 31 : 10, x1 = 52 + 21 * k, hops = 2 + k, frames = [];
        for (let j = 0; j <= hops * 2; j++) {
          const t = j / (hops * 2), h = j % 2 ? -(x0 === 10 && j === 1 ? 14 : 9) * Math.pow(0.7, (j - 1) / 2) : 0;
          frames.push({ transform: tr(x0 + (x1 - x0) * t, 11 + h, 360 * t * (1 + k * 0.5)), offset: t });
        }
        c.style.transform = tr(x0, 11); c.style.opacity = 0;
        const o = { duration: 500 + hops * 260, delay: k * 340 };
        run.A(c, [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1 }], o);
        run.A(c, frames, { ...o, easing: 'linear' });
      }
    },
    // the book shuts and opens again; its one virus has become many, of different sizes and shapes
    openbook(svg, run) {
      const one = svg.querySelector('.one'), many = svg.querySelector('.many');
      const fold = s => `translate(17px,0px) scaleX(${s}) translate(-17px,0px)`;
      svg.querySelectorAll('.lp, .rp').forEach(g => run.A(g, [{ transform: fold(1) }, { transform: fold(0.04), offset: 0.4 }, { transform: fold(0.04), offset: 0.55 }, { transform: fold(1) }], { duration: 1300, easing: 'ease-in-out' }));
      run.E(611, () => { one.style.opacity = 0; many.style.opacity = 1; }, () => { one.style.opacity = 1; many.style.opacity = 0; });
    },
    // the cooperator turns into a cheat, and its horns sprout
    devil(svg, run) {
      const sprout = s => `translate(12px,8px) scale(${s}) translate(-12px,-8px)`;
      run.A(svg.querySelector('.coop'), [{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in' });
      run.A(svg.querySelector('.cheat'), [{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out' });
      run.A(svg.querySelector('.horns'), [{ transform: sprout(0) }, { transform: sprout(0), offset: 0.35 }, { transform: sprout(1.25), offset: 0.8 }, { transform: sprout(1) }], { duration: 1000, easing: 'ease-out' });
    },
    // the unit's edge dissolves, the cells scatter, then they regroup further to the right
    collective(svg, run) {
      const cells = [...svg.querySelectorAll('.cell')], edge = svg.querySelector('.edge');
      const D = Math.min(70, Math.max(0, roomRight(svg) - 4)); if (!D) return;
      run.A(edge, [{ transform: tr(13, 11), opacity: 1 }, { transform: tr(13, 11), opacity: 0, offset: 0.2 }, { transform: tr(13 + D, 11), opacity: 0, offset: 0.85 }, { transform: tr(13 + D, 11), opacity: 1 }], { duration: 1600 });
      cells.forEach((c, i) => {
        const x = +c.dataset.x, y = +c.dataset.y, a = Math.random() * Math.PI * 2;
        const sx = x * 3 + Math.cos(a) * 5, sy = y * 2.2 + Math.sin(a) * 4;
        run.A(c, [
          { transform: tr(13 + x, 11 + y) },
          { transform: tr(13 + sx, 11 + sy, 40), offset: 0.3 },
          { transform: tr(13 + D / 2 + sx * 0.8 + Math.sin(i) * 3, 11 + sy * 0.8, 120), offset: 0.6 },
          { transform: tr(13 + D + x, 11 + y, 360) }
        ], { duration: 1600, delay: i * 30, easing: 'ease-in-out' });
      });
    },
    // the host divides; the left daughter's symbionts (inherited vertically) divide; a cheat symbiont arrives from outside
    // and infects the right daughter, then divides; finally the left cell grows so much it bumps the right one away
    symbionts(svg, run) {
      const T = 4600, q = c => svg.querySelector(c);
      const E = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
      const s1 = t => 1 + 0.5 * E(2900, 3900, t), s2 = t => 1 + 0.06 * E(2900, 3900, t);
      let tc = T; for (let t = 2900; t <= 3900; t += 5) if (1 + 18 * s1(t) >= 25) { tc = t; break; }
      const bump = t => t < tc ? 0 : t < tc + 200 ? 5.5 * Math.sin(Math.PI / 2 * (t - tc) / 200) : 5.5 - 2 * E(tc + 200, tc + 600, t);
      const dx2 = t => 6 * E(450, 800, t) + Math.max(0, 1 + 18 * s1(t) - 25) + bump(t);
      const L = (x, y, t) => [1 + (x - 1) * s1(t), 11 + (y - 11) * s1(t)];
      const Rp = (x, y, t) => [28 + (x - 28) * s2(t) + dx2(t), 11 + (y - 11) * s2(t)];
      const pop = (t, t0) => t < t0 ? 0.2 : t < t0 + 220 ? 0.2 + 1.05 * (t - t0) / 220 : t < t0 + 320 ? 1.25 - 0.25 * (t - t0 - 220) / 100 : 1;
      const S = (el, fn) => { const f = []; for (let t = 0; t <= T; t += 40) f.push({ ...fn(t), offset: t / T }); run.A(el, f, { duration: T, easing: 'linear' }); };
      const at = ([x, y], k = 1) => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${k.toFixed(3)})`;
      // the cell divides
      S(q('.host'), t => ({ opacity: 1 - E(150, 450, t) }));
      S(q('.d1r'), t => ({ opacity: E(150, 450, t), transform: `translate(1px,11px) scale(${s1(t).toFixed(3)}) translate(-1px,-11px)` }));
      S(q('.d2r'), t => ({ opacity: E(150, 450, t), transform: `translate(${dx2(t).toFixed(2)}px,0px) translate(28px,11px) scale(${s2(t).toFixed(3)}) translate(-28px,-11px)` }));
      // left: the two inherited symbionts divide (same colour)
      svg.querySelectorAll('.sym.l:not(.lc)').forEach(g => S(g, t => ({ transform: at(L(+g.dataset.x, +g.dataset.y, t)) })));
      svg.querySelectorAll('.sym.lc').forEach((g, i) => {
        const t0 = 950 + i * 160, src = SYM.L[i], dst = [+g.dataset.x, +g.dataset.y];
        S(g, t => { const m = E(t0, t0 + 300, t); return { opacity: t < t0 ? 0 : 1, transform: at(L(src[0] + (dst[0] - src[0]) * m, src[1] + (dst[1] - src[1]) * m, t), pop(t, t0)) }; });
      });
      // right: the residents stay put; a cheat comes down from above, gets in, and divides
      svg.querySelectorAll('.sym.r').forEach(g => S(g, t => ({ transform: at(Rp(+g.dataset.x, +g.dataset.y, t)) })));
      S(q('.ch'), t => ({ opacity: E(1400, 1550, t), transform: at(Rp(SYM.ch[0], -9 + 23 * E(1450, 2150, t), t)) }));
      S(q('.chc'), t => { const t0 = 2350, m = E(t0, t0 + 300, t); return { opacity: t < t0 ? 0 : 1, transform: at(Rp(SYM.ch[0] + (SYM.chc[0] - SYM.ch[0]) * m, SYM.ch[1] + (SYM.chc[1] - SYM.ch[1]) * m, t), pop(t, t0)) }; });
    },
    // a few gold coins pop out of the virus and land in a little pile to its right
    coins(svg, run) {
      const pile = [[29, 19.6], [35.5, 19.6], [32.2, 17.7], [38.6, 17.7], [35.4, 15.8]];
      svg.querySelectorAll('.coin').forEach((c, i) => {
        const [x, y] = pile[i], t0 = i * 230, D = 1600;
        run.A(c, [
          { opacity: 0, transform: `translate(12px,11px) scale(0.4, 1.6)` },
          { opacity: 1, transform: `translate(${(12 + x) / 2}px,${1 - i * 0.4}px) scale(0.9, 2)`, offset: 0.4 },
          { opacity: 1, transform: `translate(${x}px,${y}px) scale(1, 1)`, offset: 0.8, easing: 'ease-out' },
          { opacity: 1, transform: `translate(${x}px,${y - 1.2}px) scale(1, 1)`, offset: 0.9 },
          { opacity: 1, transform: `translate(${x}px,${y}px) scale(1, 1)` }
        ], { duration: 650, delay: t0, easing: 'ease-in' });
      });
    },
    // the virion spins up very fast, then winds down and settles with a little wobble
    spin(svg, run) {
      run.A(svg.querySelector('.vir'), [
        { transform: tr(11, 11, 0), easing: 'cubic-bezier(.55,0,.75,.4)' },
        { transform: tr(11, 11, 1440), offset: 0.35, easing: 'linear' },
        { transform: tr(11, 11, 3240), offset: 0.6, easing: 'cubic-bezier(.2,.6,.35,1)' },
        { transform: tr(11, 11, 3610), offset: 0.92, easing: 'ease-in-out' },
        { transform: tr(11, 11, 3600) }
      ], { duration: 2400 });
    },
    // cheat therapy: the syringe delivers one small cheat; it replicates inside the patient,
    // the cooperator virus disappears, then the cheats do too, and the patient cheers up
    syringe(svg, run) {
      const q = c => svg.querySelector(c), T = 4200, k = ms => ms / T;
      const o = { duration: T, easing: 'ease-in-out' };
      run.A(q('.syr'), [{ transform: tr(0, 13) }, { transform: tr(9, 13), offset: k(500) }, { transform: tr(9, 13), offset: k(1050) }, { transform: tr(0, 13), offset: k(1450) }, { transform: tr(0, 13) }], o);
      run.A(q('.plunger'), [{ transform: tr(0, 0) }, { transform: tr(0, 0), offset: k(500) }, { transform: tr(14, 0), offset: k(1000) }, { transform: tr(14, 0) }], o);
      run.A(q('.dose'), [{ transform: tr(0, 0), opacity: 1 }, { transform: tr(0, 0), opacity: 1, offset: k(550) }, { transform: tr(17, 0), opacity: 0, offset: k(950) }, { transform: tr(17, 0), opacity: 0 }], o);
      // the cheat arrives, then copies of it pop up
      const ch = [0, 1, 2, 3].map(i => q('.ch' + i)), pos = [[60.5, 27.6], [63.6, 24.6], [63.8, 30], [58.4, 30.4]];
      ch.forEach((c, i) => {
        const [x, y] = pos[i], t0 = i ? 1500 + (i - 1) * 260 : 900, t1 = t0 + (i ? 260 : 150);
        run.A(c, [{ opacity: 0, transform: sc(x, y, i ? 0.2 : 1) }, { opacity: 0, transform: sc(x, y, i ? 0.2 : 1), offset: k(t0) }, { opacity: 1, transform: sc(x, y, 1), offset: k(t1) },
          { opacity: 1, transform: sc(x, y, 1), offset: k(2900) }, { opacity: 0, transform: sc(x, y, 0.4), offset: k(3350) }, { opacity: 0, transform: sc(x, y, 0.4) }], { duration: T });
      });
      // the cooperator fades away
      run.A(q('.coopv'), [{ opacity: 1, transform: sc(70.5, 27.3, 1) }, { opacity: 1, transform: sc(70.5, 27.3, 1), offset: k(2450) }, { opacity: 0, transform: sc(70.5, 27.3, 0.3), offset: k(2850) }, { opacity: 0, transform: sc(70.5, 27.3, 0.3) }], { duration: T });
      run.A(q('.sad'), [{ opacity: 1 }, { opacity: 1, offset: k(3450) }, { opacity: 0, offset: k(3750) }, { opacity: 0 }], { duration: T });
      run.A(q('.happy'), [{ opacity: 0 }, { opacity: 0, offset: k(3550) }, { opacity: 1, offset: k(3900) }, { opacity: 1 }], { duration: T });
    }
  };
  const NO_REVERSE = { syringe: true, symbionts: true };
  function resetIcon(svg) {
    if (svg._run) svg._run.timers.forEach(clearTimeout);
    svg._run = null;
    svg.querySelectorAll('*').forEach(g => g.getAnimations().forEach(a => a.cancel()));
    svg.querySelectorAll('.copy').forEach(c => c.remove());
    const one = svg.querySelector('.one'), many = svg.querySelector('.many'); if (one) { one.style.opacity = 1; many.style.opacity = 0; }
  }
  function pubEntry(p) {
    let sum = esc(p.summary);
    if (!p.authors) sum = linkify(sum, 'here', p.url);
    const note = p.note ? `<p class="note">${linkify(esc(p.note), 'here', p.note_link)}</p>` : '';
    const widget = p.widget ? `<div class="widget-box">${p.widget_intro ? `<p class="widget-intro">${esc(p.widget_intro)}</p>` : ''}<div class="widget" data-widget="${esc(p.widget)}"></div></div>` : '';
    const body = `<div class="prose"><p>${sum}</p>${citation(p)}${note}</div>${widget}`;
    if (!p.heading) return `<article class="pub" id="pub-${esc(p.id)}">${body}</article>`;
    const ic = p.icon ? pubIcon(p.icon) : '';
    return `<details class="pub pub-item${ic ? ' has-icon' : ''}" id="pub-${esc(p.id)}"><summary><h3>${esc(p.heading)}</h3>${ic}</summary>${body}</details>`;
  }
  const allPubs = () => (C.publications || []).flatMap(s => s.items || []);

  /* ---------------- pages ---------------- */
  const R = {};
  const linkIcon = kind => {
    const hx = (cx, cy, r) => [0,1,2,3,4,5].map(k => { const a = Math.PI/180*(60*k-90); return (cx+r*Math.cos(a)).toFixed(1)+','+(cy+r*Math.sin(a)).toFixed(1); }).join(' ');
    const svgs = {
      talk: `<polygon points="${hx(120,90,58)}" fill="#fff" stroke="#0a6d9a" stroke-width="3"/><polygon points="106,66 106,114 146,90" fill="#e68522"/>`,
      article: `<rect x="62" y="34" width="116" height="112" fill="#fff" stroke="#0a6d9a" stroke-width="2"/>` + [56,72,88,104,120].map((y,i) => `<line x1="76" y1="${y}" x2="${i===0?150:164}" y2="${y}" stroke="${i===0?'#09345f':'#aebfde'}" stroke-width="${i===0?4:2}"/>`).join('') + `<polygon points="${hx(150,124,9)}" fill="none" stroke="#e68522" stroke-width="2"/>`,
      paper: `<rect x="82" y="44" width="92" height="112" fill="#fff" stroke="#aebfde" stroke-width="2"/><rect x="72" y="36" width="92" height="112" fill="#fff" stroke="#aebfde" stroke-width="2"/><rect x="62" y="28" width="92" height="112" fill="#fff" stroke="#0a6d9a" stroke-width="2"/>` + [48,60,72,84,96].map(y => `<line x1="74" y1="${y}" x2="142" y2="${y}" stroke="#aebfde" stroke-width="2"/>`).join('') + `<polygon points="${hx(108,118,10)}" fill="none" stroke="#e68522" stroke-width="2"/>`
    };
    return `<svg viewBox="0 0 240 180" aria-hidden="true">${svgs[kind] || ''}</svg>`;
  };
  R.home = () => {
    const s = C.site, h = C.home || {};
    const feat = (h.featured_papers || []).map(id => allPubs().find(p => p.id === id)).filter(Boolean);
    return `<header class="hero wrap">
        <div class="wordmark"><img src="assets/divider-left.svg" alt=""><h1>${esc(s.name)}</h1><img src="assets/divider-left.svg" class="r" alt=""></div>
        <p class="dept meta">${esc(s.department)}</p>
        <img class="sun" src="assets/sun-homepage.svg" alt="">
        <p class="tagline">${esc(s.tagline)}</p>
      </header>`;
  };
  R['social-viruses'] = () => {
    const v = C.social_viruses || {};
    return pageHead('Social Viruses?') + `<section class="wrap"><div class="prose">${/^\s*\[.*\]\s*$/.test(v.blurb) ? `<p>${t(v.blurb)}</p>` : md(v.blurb)}</div></section>
      ${divider}
      <section class="wrap"><h2 class="sec-title">${esc(v.more_title)}</h2>
      <div class="three">${(v.links || []).map(l => `<a class="more-card" href="${esc(l.url)}">
        <figure class="frame">${l.image ? `<img class="thumb" src="${esc(l.image)}" alt="">` : `<div class="slot icon">${linkIcon(l.kind)}</div>`}</figure>
        <p class="meta">${esc(l.label)} · ${t(l.date)}</p>
        <h3>${t(l.title)}</h3><p class="meta">${esc(l.by)}</p></a>`).join('')}</div></section>`;
  };
  R.research = () => {
    const r = C.research;
    return pageHead('Research') + `${r.intro ? `<section class="wrap"><div class="prose"><p>${t(r.intro)}</p></div></section>` : ''}
      <section class="wrap three">${(r.themes || []).map(th => `<div class="theme">${frameFig(th)}<h3>${esc(th.title.charAt(0).toUpperCase() + th.title.slice(1))}</h3><p>${t(th.text)}</p></div>`).join('')}</section>`;
  };
  // People photos: a thin cooperator-blue hexagon outline, offset down and to the right, behind each picture
  const picFrame = inner => `<div class="pic-wrap"><svg class="pic-offset" viewBox="0 0 132 152" aria-hidden="true"><polygon points="66,1 131,38.5 131,113.5 66,151 1,113.5 1,38.5" fill="none" stroke="#0a6d9a" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>${inner}</div>`;
  R.people = () => {
    const card = p => {
      const ini = p.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
      return `<div class="person">${picFrame(`<div class="pic">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">` : esc(ini)}</div>`)}
        <h3>${esc(p.name)}</h3><p class="meta">${esc(p.role)}</p><p>${t(p.bio)}</p>
        ${p.links ? `<p class="links">${p.links.map(l => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>` : ''}</div>`;
    };
    const former = p => {
      const ini = /^\[/.test(p.name) ? '' : p.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
      const now = p.now_url ? `<a href="${esc(p.now_url)}">${t(p.now)}</a>` : t(p.now);
      return `<div class="person">${p.photo ? picFrame(`<div class="pic"><img src="${esc(p.photo)}" alt="${esc(p.name)}"></div>`) : ''}
        <h3>${t(p.name)}</h3><p class="meta">${t(p.dates)}</p>${p.text ? `<p>${t(p.text)}</p>` : ''}${p.now ? `<p class="meta">${now}</p>` : ''}</div>`;
    };
    const alumni = C.alumni && C.alumni.length ? `<details class="former"><summary><h2>Former lab members</h2></summary>
        <div class="people">${C.alumni.map(former).join('')}</div></details>` : '';
    const y = C.people_you;
    const you = y ? `<div class="person you">${picFrame(`<a class="pic" href="#join" aria-label="${esc(y.link_text)}">
        <svg viewBox="0 0 132 152" aria-hidden="true"><circle cx="66" cy="58" r="22" fill="#fff" stroke="#09345f" stroke-width="2"/>
        <circle cx="58" cy="54" r="2.6" fill="#09345f"/><circle cx="74" cy="54" r="2.6" fill="#09345f"/>
        <path d="M55 64 q11 10 22 0" fill="none" stroke="#09345f" stroke-width="2" stroke-linecap="round"/>
        <path d="M40 152 V100 q0 -12 26 -12 q26 0 26 12 V152" fill="#fff" stroke="#09345f" stroke-width="2"/></svg></a>`)}
        <h3 class="you-label">${esc(y.label)}</h3><p><a href="#join">${esc(y.link_text)}</a></p></div>` : '';
    return pageHead('People') + `<section class="wrap"><div class="people">${(C.people || []).map(card).join('')}${you}</div>${alumni}</section>`;
  };
  R.publications = () => {
    const s = C.site;
    const intro = (C.publications_intro || []).map((p, i) => {
      let h = esc(p);
      h = linkify(h, 'Google Scholar page', s.scholar);
      return `<p>${h}</p>`;
    }).join('');
    let lastSec = null, html = '';
    for (const sec of C.publications || []) {
      if (sec.section !== lastSec) { html += `${lastSec ? '</div></details>' : ''}<details class="pub-group"><summary class="pub-band"><h2>${esc(sec.section)}</h2></summary><div class="pub-body">`; lastSec = sec.section; }
      if (sec.subsection) html += `<div class="pub-sub"><img src="assets/divider-left.svg" alt=""><span>${esc(sec.subsection)}</span><img src="assets/divider-left.svg" class="r" alt=""></div>`;
      for (const p of sec.items || []) html += pubEntry(p);
    }
    if (lastSec) html += '</div></details>';
    return pageHead('Publications') + `<section class="wrap"><div class="prose">${intro}</div>${html}</section>`;
  };
  R.news = () => pageHead('News') + `<section class="wrap">${newsList(C.news, 3)}</section>`;
  R.join = () => {
    const j = C.join || {};
    const line = l => esc(l).split(' • ').join(`<span class="sep">${hexdot}</span>`);
    return pageHead('Join us') + `<section class="wrap advert">
        <p>${esc(j.open_line)}</p>
        ${j.photo ? `<figure class="frame join-photo"><img src="${esc(j.photo)}" alt="Asher, Rowan and Liya, with a space for you"></figure>` : ''}
        <p class="tag">${line(j.tagline || '')}</p>
      </section>
      <section class="wrap join-text"><div class="prose">${/^\s*\[.*\]\s*$/.test(j.text) ? `<p>${t(j.text)}</p>` : md(j.text)}</div></section>`;
  };
  R.values = () => pageHead('Values') + `<section class="wrap"><p class="soon"><em>Coming soon...</em></p></section>`;

  function render() {
    let id = route(); if (!R[id]) id = 'home';
    const label = (PAGES.find(p => p[0] === id) || [, ''])[1];
    document.title = id === 'home' ? `${C.site.name} · ${C.site.department}` : `${label} · ${C.site.name}`;
    document.body.className = id === 'home' ? 'home' : 'inner';
    app.innerHTML = nav(id) + `<main id="main">${R[id]()}</main>` + footer();
    const btn = app.querySelector('.menu-btn'), nv = app.querySelector('nav');
    btn.addEventListener('click', () => { const o = nv.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
    // slideshows: fade slowly from one photo to the next (paused while hovered)
    (window._slideTimers || []).forEach(clearInterval); window._slideTimers = [];
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) app.querySelectorAll('.slides').forEach(box => {
      const imgs = [...box.querySelectorAll('img')]; let k = 0, hover = false;
      box.addEventListener('mouseenter', () => hover = true); box.addEventListener('mouseleave', () => hover = false);
      window._slideTimers.push(setInterval(() => { if (hover) return; imgs[k].classList.remove('on'); k = (k + 1) % imgs.length; imgs[k].classList.add('on'); }, 5000));
    });
    app.querySelectorAll('details.pub-group, details.pub-item, details.news-more').forEach(d => d.addEventListener('toggle', () => { if (d.open) window.dispatchEvent(new Event('resize')); }));
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    app.querySelectorAll('details.pub-item').forEach(d => d.addEventListener('toggle', () => {
      const svg = d.querySelector(':scope > summary .pub-icon.anim'); if (!svg) return;
      const kind = svg.dataset.anim;
      if (!d.open) return (calm || NO_REVERSE[kind]) ? resetIcon(svg) : reverseIcon(svg, () => resetIcon(svg));
      resetIcon(svg);
      if (!calm && ICON_ANIM[kind]) ICON_ANIM[kind](svg, newRun(svg));
    }));
    app.querySelectorAll('[data-widget]').forEach(el => { const w = (window.LeeksWidgets || {})[el.dataset.widget]; if (w) w(el); });
    window.scrollTo(0, 0);
  }

  async function load() {
    for (const f of ['content.yml', 'content.yml.txt']) {
      try { const r = await fetch(f, { cache: 'no-store' }); if (r.ok) return jsyaml.load(await r.text()); } catch (e) { }
    }
    throw new Error('content.yml not found');
  }
  load().then(c => { C = c; render(); window.addEventListener('hashchange', render); })
    .catch(e => { app.innerHTML = `<p class="error">The site’s content file couldn’t be read: ${esc(e.message)}. If you just edited content.yml, check for a missing quote or a wrong indent near your change.</p>`; });
})();
