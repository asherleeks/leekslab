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
    if (kind === 'multipartite') {
      w = 62; [B, O, D].forEach((col, i) => { const cx = 10 + i * 21; svg += poly(hx(cx, 11, 9), B, '#fff') + genome(cx, 11, 1, col); });
    } else if (kind === 'collective') {
      w = 26; const r = 4.4, dx = r * Math.sqrt(3), cx = 13, cy = 11;
      svg += poly(hx(cx, cy, 12.5), B, '#eef4fb', 1.2);
      [[0, 0], [dx, 0], [-dx, 0], [dx / 2, -r * 1.5], [-dx / 2, -r * 1.5], [dx / 2, r * 1.5], [-dx / 2, r * 1.5]].forEach(([x, y]) => svg += poly(hx(cx + x, cy + y, r - 0.4), B, '#fff', 1.1));
    } else if (kind === 'coinfection') {
      w = 42; const h1 = hx(10, 11, 9), h2 = hx(31, 11, 9);
      svg += poly(h1, 'none', '#fff', 0) + edges(h1, [B, B, O, O, O, B]) + genome(10, 11, 1, B);
      svg += poly(h2, 'none', '#fff', 0) + edges(h2, [O, O, B, B, B, O]) + genome(31, 11, 1, O);
    } else if (kind === 'openbook') {
      w = 34; const N = '#09345f';
      svg += `<path d="M17 5 C 12 2.5, 6 2.5, 2 4 V 19 C 6 17.5, 12 17.5, 17 20 Z" fill="#fff" stroke="${N}" stroke-width="1.3" stroke-linejoin="round"/>`;
      svg += `<path d="M17 5 C 22 2.5, 28 2.5, 32 4 V 19 C 28 17.5, 22 17.5, 17 20 Z" fill="#fff" stroke="${N}" stroke-width="1.3" stroke-linejoin="round"/>`;
      [8, 11, 14].forEach(y => svg += `<line x1="5" y1="${y}" x2="14" y2="${y - 0.6}" stroke="#aebfde" stroke-width="1"/>`);
      svg += poly(hx(24.5, 11.5, 4.6), B, '#fff', 1.4);
    } else if (kind === 'devil') {
      w = 24; const h = hx(12, 13, 8);
      svg += `<path d="M7.2 7.6 L 6 1.8 L 9.6 5.4 Z" fill="${D}"/><path d="M16.8 7.6 L 18 1.8 L 14.4 5.4 Z" fill="${D}"/>`;
      svg += poly(h, O, '#fff', 1.8) + genome(12, 13, 0.9, O);
    } else if (kind === 'syringe') {
      w = 48; const N = '#09345f';
      svg += `<line x1="1" y1="11" x2="6" y2="11" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/><line x1="1" y1="7" x2="1" y2="15" stroke="${N}" stroke-width="1.6" stroke-linecap="round"/>`;
      svg += `<line x1="6" y1="11" x2="11" y2="11" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<rect x="11" y="5.5" width="24" height="11" rx="1.5" fill="#fff" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<line x1="11" y1="3.5" x2="11" y2="18.5" stroke="${N}" stroke-width="1.4"/>`;
      svg += `<path d="M35 8.5 L 38 9.6 V 12.4 L 35 13.5" fill="none" stroke="${N}" stroke-width="1.3"/><line x1="38" y1="11" x2="47" y2="11" stroke="${N}" stroke-width="1.1" stroke-linecap="round"/>`;
      svg += poly(hx(23, 11, 3.6), O, 'none', 1.4) + poly(hx(29.5, 11, 2.2), O, 'none', 1.1);
    } else return '';
    return `<svg class="pub-icon" width="${w}" height="22" viewBox="0 0 ${w} 22" aria-hidden="true">${svg}</svg>`;
  };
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
