/* Interactive figure for Leeks et al. 2023, PLOS Biology,
   "Cheating leads to the evolution of multipartite viruses".

   Follows the "Model Dynamics" / "Cheats can lead to multipartite..." slides:
   replicator dynamics on the paper's fitness equations (Eq 1.1-1.3),
     W(C)  = a(1-beta) + beta(c q + c z + d p)
     W(D1) = beta(b p + e z)
     W(D2) = beta(b p + e q)
   dx_i/dt = x_i (W_i - sum_j x_j W_j), starting from p = 0.5, q = 0.1, z = 0.01
   as in the slides, plotted over time 0-30.
   Outcome (paper): cheats invade when b > (a(1-beta) + beta d)/beta, and replace the
   cooperator when e > e* = (2a - 2a beta + 2c beta)/beta.
   Fixed values: a = 1, b = 4, c = 0, d = 2 (cheats strongly outcompete cooperators,
   cooperators do better with other cooperators than alone). */

window.LeeksWidgets = window.LeeksWidgets || {};
window.LeeksWidgets.multipartite = function (root) {
  const P = { a: 1, b: 4, c: 0, d: 2 }, T = 30, DT = 0.05, X0 = [0.5, 0.1, 0.01];
  const COL = { C: '#0a6d9a', D1: '#e68522', D2: '#a63603', ink: '#09345f', muted: '#3a5c7f', axis: '#aebfde' };
  const NAMES = ['Cooperators', 'Cheat 1', 'Cheat 2'];

  function simulate(beta, e) {
    const f = x => {
      const [p, q, z] = x;
      const W = [P.a * (1 - beta) + beta * (P.c * q + P.c * z + P.d * p), beta * (P.b * p + e * z), beta * (P.b * p + e * q)];
      const wbar = x[0] * W[0] + x[1] * W[1] + x[2] * W[2];
      return x.map((xi, i) => xi * (W[i] - wbar));
    };
    let x = X0.slice(); const out = [x.slice()];
    const add = (a, b, s) => a.map((v, i) => v + s * b[i]);
    for (let t = 0; t < T / DT; t++) {
      const k1 = f(x), k2 = f(add(x, k1, DT / 2)), k3 = f(add(x, k2, DT / 2)), k4 = f(add(x, k3, DT));
      x = x.map((v, i) => v + DT / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
      out.push(x.slice());
    }
    return out;
  }
  const invades = beta => beta > 0 && P.b > (P.a * (1 - beta) + beta * P.d) / beta;
  const estar = beta => (2 * P.a - 2 * P.a * beta + 2 * P.c * beta) / beta;

  // hexagon icons (own drawings): capsid outline in cooperator blue, genome inside
  const hexPts = (cx, cy, r) => [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 180 * (60 * k - 90); return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1); }).join(' ');
  const icon = (kind) => {
    const big = kind === 'C', r = big ? 38 : 26, s = big ? 92 : 64, c = s / 2;
    const genome = big
      ? `<path d="M${c - 14} ${c - 22} C ${c + 18} ${c - 10}, ${c - 18} ${c + 10}, ${c + 14} ${c + 22}" fill="none" stroke="${COL.C}" stroke-width="3" stroke-linecap="round"/>`
      : `<path d="M${c - 8} ${c - 10} C ${c + 8} ${c - 4}, ${c - 6} ${c + 4}, ${c + 8} ${c + 10}" fill="none" stroke="${kind === 'D1' ? COL.D1 : COL.D2}" stroke-width="3" stroke-linecap="round"/>`;
    return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><polygon points="${hexPts(c, c, r)}" fill="#fff" stroke="${COL.C}" stroke-width="${big ? 5 : 4}"/>${genome}</svg>`;
  };

  root.innerHTML = `
  <div class="mp">
    <div class="mp-legend">${NAMES.map((n, i) => `<span><i style="background:${[COL.C, COL.D1, COL.D2][i]}"></i>${n}</span>`).join('')}</div>
    <svg class="mp-plot" viewBox="0 0 640 340" role="img" aria-label="Relative frequency of cooperators, cheat 1 and cheat 2 over time"></svg>
    <div class="mp-world">
      <p class="mp-label" aria-live="polite"></p>
      <div class="mp-icons"></div>
    </div>
    <div class="mp-controls">
      <label><span>Fraction of cells coinfected (β) <b class="mp-bv"></b></span><input type="range" class="mp-beta" min="0" max="1" step="0.01" value="0.6" aria-label="beta"></label>
      <label><span>Benefit to coinfection (e) <b class="mp-ev"></b></span><input type="range" class="mp-e" min="0" max="5" step="0.01" value="2" aria-label="e"></label>
    </div>
    <p class="mp-caption">Implementation of analytical model equations (<a href="https://journals.plos.org/plosbiology/article?id=10.1371/journal.pbio.3002092">Eqs 1.1–1.3</a>)</p>
    <p class="mp-params">${['a', 'b', 'c', 'd'].map(k => `<label>${k} = <input type="number" class="mp-p" data-k="${k}" value="${P[k]}" min="0.01" max="10" step="0.1" inputmode="decimal"></label>`).join('')}</p>
  </div>`;

  const svg = root.querySelector('.mp-plot'), lab = root.querySelector('.mp-label'), icons = root.querySelector('.mp-icons');
  const sB = root.querySelector('.mp-beta'), sE = root.querySelector('.mp-e');
  const bv = root.querySelector('.mp-bv'), ev = root.querySelector('.mp-ev');
  const L = 84, Tp = 24, B = 268; let R = 620, VW = 640;
  const X = t => L + t / T * (R - L), Y = v => B - Math.max(0, Math.min(1, v)) * (B - Tp);

  function draw(beta, e) {
    // narrow screens: a narrower drawing so the axis text stays readable
    const cw = svg.getBoundingClientRect ? svg.getBoundingClientRect().width : 0;
    VW = cw && cw < 480 ? 420 : 640; R = VW - 20;
    svg.setAttribute("viewBox", `0 0 ${VW} 340`);
    // axis text: about 22px on screen on desktop, 16px on phones
    const fs = cw ? Math.max(14, Math.min(30, Math.round((cw < 480 ? 16 : 22) * VW / cw))) : 22;
    const data = simulate(beta, e);
    const line = i => data.map((x, k) => (k ? 'L' : 'M') + X(k * DT).toFixed(1) + ' ' + Y(x[i]).toFixed(1)).join('');
    let s = `<g style="font-family:var(--serif);font-size:${fs}px" fill="${COL.ink}">`;
    s += `<line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="${COL.ink}"/><line x1="${L}" y1="${B}" x2="${L}" y2="${Tp}" stroke="${COL.ink}"/>`;
    for (const v of [0, 0.5, 1]) s += `<line x1="${L - 6}" y1="${Y(v)}" x2="${L}" y2="${Y(v)}" stroke="${COL.ink}"/><text x="${L - 12}" y="${Y(v) + fs / 3}" text-anchor="end">${v}</text>`;
    for (const t of [0, 10, 20, 30]) s += `<line x1="${X(t)}" y1="${B}" x2="${X(t)}" y2="${B + 6}" stroke="${COL.ink}"/><text x="${X(t)}" y="${B + 10 + fs}" text-anchor="middle">${t}</text>`;
    s += `<text x="${(L + R) / 2}" y="${B + 28 + fs * 1.5}" text-anchor="middle" style="font-size:${Math.round(fs * 1.2)}px">Time</text>`;
    s += `<text transform="translate(${Math.round(fs * 1.1)} ${(B + Tp) / 2}) rotate(-90)" text-anchor="middle" style="font-size:${Math.round(fs * 1.2)}px">Relative Frequency</text>`;
    s += `</g>`;
    s += `<path d="${line(2)}" fill="none" stroke="${COL.D2}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<path d="${line(1)}" fill="none" stroke="${COL.D1}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    s += `<path d="${line(0)}" fill="none" stroke="${COL.C}" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    svg.innerHTML = s;

    const multi = invades(beta) && e > estar(beta);
    const cheatsStay = invades(beta);
    lab.textContent = multi ? 'Multipartite world' : 'Monopartite world';
    lab.classList.toggle('multi', multi);
    icons.innerHTML = multi ? icon('D1') + icon('D2') : cheatsStay ? icon('C') + icon('D1') + icon('D2') : icon('C');
    bv.textContent = beta.toFixed(2); ev.textContent = e.toFixed(2);
  }
  const update = () => draw(+sB.value, +sE.value);
  sB.addEventListener('input', update); sE.addEventListener('input', update);
  window.addEventListener('resize', update);
  // other parameters: free input, one decimal place, between 0.01 and 10
  root.querySelectorAll('.mp-p').forEach(inp => {
    const commit = () => {
      let v = parseFloat(inp.value);
      if (!isFinite(v)) v = P[inp.dataset.k];
      v = Math.min(10, Math.max(0.01, Math.round(v * 10) / 10));
      P[inp.dataset.k] = v; inp.value = v; update();
    };
    inp.addEventListener('change', commit);
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') commit(); });
  });
  update();
};
