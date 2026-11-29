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
    let svg = '', w = 0;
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
    } else if (kind === 'syringe') {
      w = 72; anim = kind; const N = '#09345f';
      // the syringe (moved down 3px so the needle meets the person's shoulder)
      svg += `<g class="syr" style="transform:translate(0px,3px)">`;
      svg += `<rect x="11" y="5.5" width="24" height="11" rx="1.5" fill="#fff" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<g class="dose">${poly(hx(23, 11, 3.6), O, 'none', 1.4) + poly(hx(29.5, 11, 2.2), O, 'none', 1.1)}</g>`;
      svg += `<g class="plunger"><line x1="1" y1="11" x2="6" y2="11" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/><line x1="1" y1="7" x2="1" y2="15" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/><line x1="6" y1="11" x2="12.5" y2="11" stroke="${N}" stroke-width="1.4"/><line x1="13" y1="7" x2="13" y2="15" stroke="${N}" stroke-width="1.6"/></g>`;
      svg += `<line x1="11" y1="3.5" x2="11" y2="18.5" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<path d="M35 8.5 L 38 9.6 V 12.4 L 35 13.5" fill="none" stroke="${N}" stroke-width="1.3"/><line x1="38" y1="11" x2="47" y2="11" stroke="${N}" stroke-width="1.1" stroke-linecap="round"/></g>`;
      // the patient: head and shoulders, sad until treated
      svg += `<path d="M51.5 22 C 51.5 13, 70.5 13, 70.5 22" fill="#fff" stroke="${N}" stroke-width="1.3"/>`;
      svg += `<circle cx="61" cy="6" r="4.2" fill="#fff" stroke="${N}" stroke-width="1.3"/><circle cx="59.5" cy="5" r="0.55" fill="${N}"/><circle cx="62.5" cy="5" r="0.55" fill="${N}"/>`;
      svg += `<path class="sad" d="M59 8.6 Q 61 7.1 63 8.6" fill="none" stroke="${N}" stroke-width="1" stroke-linecap="round"/>`;
      svg += `<path class="happy" d="M59 7.3 Q 61 9.2 63 7.3" fill="none" stroke="${N}" stroke-width="1" stroke-linecap="round" style="opacity:0"/>`;
      svg += `<g class="dosed" style="opacity:0">${poly(hx(57.5, 18.6, 1.5), O, '#fff', 0.9) + poly(hx(62.6, 17.4, 1.5), O, '#fff', 0.9) + poly(hx(65.6, 19.8, 1.2), O, '#fff', 0.9)}</g>`;
    } else return '';
    return `<svg class="pub-icon${anim ? ' anim' : ''}" ${anim ? `data-anim="${anim}"` : ''} width="${w}" height="22" viewBox="0 0 ${w} 22" aria-hidden="true">${svg}</svg>`;
  };
  // collective infectious unit: seven packed cells, and an edge that hugs the whole cluster
  const CIU_CELLS = r => { const dx = r * Math.sqrt(3); return [[0, 0], [dx, 0], [-dx, 0], [dx / 2, -r * 1.5], [-dx / 2, -r * 1.5], [dx / 2, r * 1.5], [-dx / 2, r * 1.5]]; };
  // the edge: one flat-topped hexagon (turned 30° to the cells) that encloses the whole cluster with a margin
  const CIU_EDGE = (r, m) => {
    let ap = 0; CIU_CELLS(r).forEach(([cx, cy]) => { for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 90), x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); for (let j = 0; j < 6; j++) { const n = Math.PI / 180 * (60 * j + 30); ap = Math.max(ap, x * Math.cos(n) + y * Math.sin(n)); } } });
    const R = (ap + m) / Math.cos(Math.PI / 6);
    return [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 180 * 60 * k; return `${(R * Math.cos(a)).toFixed(2)},${(R * Math.sin(a)).toFixed(2)}`; }).join(' L');
  };

  /* ---------------- icon animations (play when a paper is opened) ---------------- */
  const tr = (x, y, rot = 0) => `translate(${x}px,${y}px) rotate(${rot}deg)`;
  const roomRight = svg => { const sm = svg.closest('summary'); return Math.max(0, sm.getBoundingClientRect().right - svg.getBoundingClientRect().right - 6); };
  const ICON_ANIM = {
    // the three segments swap places a few times and settle in a new random order
    multipartite(svg) {
      const vs = [...svg.querySelectorAll('.v')], X = [10, 31, 52];
      let order = svg._order || [0, 1, 2];
      const shuffle = () => { let o; do { o = [...order].sort(() => Math.random() - 0.5); } while (o.join() === order.join()); return o; };
      for (let step = 0; step < 3; step++) setTimeout(() => {
        const next = shuffle();
        vs.forEach((v, i) => {
          const a = X[order.indexOf(i)], b = X[next.indexOf(i)];
          if (a === b) return;
          const lift = a < b ? -5 : 5;
          v.animate([{ transform: tr(a, 11) }, { transform: tr((a + b) / 2, 11 + lift) }, { transform: tr(b, 11) }], { duration: 380, easing: 'ease-in-out', fill: 'forwards' });
        });
        order = next; svg._order = order;
      }, step * 430);
    },
    // copies of the two virions tumble off to the right and bounce along, so there are more of them
    coinfection(svg) {
      svg.querySelectorAll('.copy').forEach(c => c.remove());
      const src = [...svg.querySelectorAll('.v')], n = Math.min(4, Math.floor(roomRight(svg) / 21));
      for (let k = 0; k < n; k++) {
        const c = src[k % 2].cloneNode(true); c.classList.add('copy'); svg.appendChild(c);
        const x0 = 31, x1 = 52 + 21 * k, hops = 2 + k;
        const frames = [];
        for (let j = 0; j <= hops * 2; j++) {
          const t = j / (hops * 2), h = j % 2 ? -9 * Math.pow(0.7, (j - 1) / 2) : 0;
          frames.push({ transform: tr(x0 + (x1 - x0) * t, 11 + h, 360 * t * (1 + k * 0.5)), offset: t });
        }
        c.style.transform = tr(x0, 11); c.style.opacity = 0;
        c.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1 }], { duration: 500 + hops * 260, delay: k * 220, fill: 'forwards' });
        c.animate(frames, { duration: 500 + hops * 260, delay: k * 220, easing: 'linear', fill: 'forwards' });
      }
    },
    // the book shuts and opens again; its one virus has become many, of different sizes and shapes
    openbook(svg) {
      const pages = [...svg.querySelectorAll('.lp, .rp')], one = svg.querySelector('.one'), many = svg.querySelector('.many');
      const fold = sc => `translate(17px,0px) scaleX(${sc}) translate(-17px,0px)`;
      pages.forEach(g => g.animate([{ transform: fold(1) }, { transform: fold(0.04), offset: 0.4 }, { transform: fold(0.04), offset: 0.55 }, { transform: fold(1) }], { duration: 1300, easing: 'ease-in-out' }));
      setTimeout(() => { one.style.opacity = 0; many.style.opacity = 1; }, 1300 * 0.47);
    },
    // the cooperator turns into a cheat, and its horns sprout
    devil(svg) {
      const sprout = s => `translate(12px,8px) scale(${s}) translate(-12px,-8px)`;
      svg.querySelector('.coop').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' });
      svg.querySelector('.cheat').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease-out', fill: 'forwards' });
      svg.querySelector('.horns').animate([{ transform: sprout(0) }, { transform: sprout(0), offset: 0.35 }, { transform: sprout(1.25), offset: 0.8 }, { transform: sprout(1) }], { duration: 1000, easing: 'ease-out', fill: 'forwards' });
    },
    // the syringe goes in, the plunger pushes the cheats into the patient, and their frown turns to a smile
    syringe(svg) {
      const q = c => svg.querySelector(c), f = { fill: 'forwards' };
      q('.syr').animate([{ transform: tr(0, 3) }, { transform: tr(7, 3), offset: 0.2 }, { transform: tr(7, 3), offset: 0.62 }, { transform: tr(0, 3) }], { duration: 1900, easing: 'ease-in-out', ...f });
      q('.plunger').animate([{ transform: tr(0, 0) }, { transform: tr(0, 0), offset: 0.2 }, { transform: tr(15, 0), offset: 0.55 }, { transform: tr(15, 0) }], { duration: 1900, easing: 'ease-in-out', ...f });
      q('.dose').animate([{ transform: tr(0, 0), opacity: 1 }, { transform: tr(0, 0), opacity: 1, offset: 0.2 }, { transform: tr(14, 0), opacity: 0, offset: 0.55 }, { transform: tr(14, 0), opacity: 0 }], { duration: 1900, easing: 'ease-in-out', ...f });
      q('.dosed').animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], { duration: 1900, ...f });
      q('.sad').animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0, offset: 0.85 }, { opacity: 0 }], { duration: 1900, ...f });
      q('.happy').animate([{ opacity: 0 }, { opacity: 0, offset: 0.75 }, { opacity: 1, offset: 0.9 }, { opacity: 1 }], { duration: 1900, ...f });
    },
    // the unit's edge dissolves, the cells scatter, then they regroup further to the right
    collective(svg) {
      const cells = [...svg.querySelectorAll('.cell')], edge = svg.querySelector('.edge');
      const D = Math.min(70, Math.max(0, roomRight(svg) - 4)), from = svg._ciu || 0, to = from ? 0 : D;
      if (!D && !from) return;
      edge.animate([{ transform: tr(13 + from, 11), opacity: 1 }, { transform: tr(13 + from, 11), opacity: 0, offset: 0.2 }, { transform: tr(13 + to, 11), opacity: 0, offset: 0.85 }, { transform: tr(13 + to, 11), opacity: 1 }], { duration: 1600, fill: 'forwards' });
      cells.forEach((c, i) => {
        const x = +c.dataset.x, y = +c.dataset.y, a = Math.random() * Math.PI * 2;
        const sx = x * 3 + Math.cos(a) * 5, sy = y * 2.2 + Math.sin(a) * 4, mid = (from + to) / 2;
        c.animate([
          { transform: tr(13 + from + x, 11 + y) },
          { transform: tr(13 + from + sx, 11 + sy, 40), offset: 0.3 },
          { transform: tr(13 + mid + sx * 0.8 + Math.sin(i) * 3, 11 + sy * 0.8, 120), offset: 0.6 },
          { transform: tr(13 + to + x, 11 + y, 360) }
        ], { duration: 1600, delay: i * 30, easing: 'ease-in-out', fill: 'forwards' });
      });
      svg._ciu = to;
    }
  };
  function resetIcon(svg) {
    svg.getAnimations ? svg.querySelectorAll('g, path').forEach(g => g.getAnimations().forEach(a => a.cancel())) : 0;
    svg.querySelectorAll('.copy').forEach(c => c.remove());
    svg._order = null; svg._ciu = 0;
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
  R.people = () => {
    const card = p => {
      const ini = p.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
      return `<div class="person"><div class="pic">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">` : esc(ini)}</div>
        <h3>${esc(p.name)}</h3><p class="meta">${esc(p.role)}</p><p>${t(p.bio)}</p>
        ${p.links ? `<p class="links">${p.links.map(l => `<a href="${esc(l.url)}">${esc(l.label)}</a>`).join('')}</p>` : ''}</div>`;
    };
    const former = p => {
      const ini = /^\[/.test(p.name) ? '' : p.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2);
      const now = p.now_url ? `<a href="${esc(p.now_url)}">${t(p.now)}</a>` : t(p.now);
      return `<div class="person"><div class="pic">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">` : esc(ini)}</div>
        <h3>${t(p.name)}</h3><p class="meta">${t(p.dates)}</p><p>${t(p.text)}</p><p class="meta">${now}</p></div>`;
    };
    const alumni = C.alumni && C.alumni.length ? `<details class="former"><summary><h2>Former lab members</h2></summary>
        <div class="people">${C.alumni.map(former).join('')}</div></details>` : '';
    const y = C.people_you;
    const you = y ? `<div class="person you"><a class="pic" href="#join" aria-label="${esc(y.link_text)}">
        <svg viewBox="0 0 132 152" aria-hidden="true"><circle cx="66" cy="58" r="22" fill="#fff" stroke="#09345f" stroke-width="2"/>
        <circle cx="58" cy="54" r="2.6" fill="#09345f"/><circle cx="74" cy="54" r="2.6" fill="#09345f"/>
        <path d="M55 64 q11 10 22 0" fill="none" stroke="#09345f" stroke-width="2" stroke-linecap="round"/>
        <path d="M40 152 V100 q0 -12 26 -12 q26 0 26 12 V152" fill="#fff" stroke="#09345f" stroke-width="2"/></svg></a>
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
      if (!d.open) return resetIcon(svg);
      if (!calm && ICON_ANIM[svg.dataset.anim]) ICON_ANIM[svg.dataset.anim](svg);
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
    .catch(e => { app.innerHTML = `<p class="error">The site's content file couldn't be read: ${esc(e.message)}. If you just edited content.yml, check for a missing quote or a wrong indent near your change.</p>`; });
})();
