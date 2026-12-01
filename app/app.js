// Linguini Cookbook: pick a recipe, tap swaps and add-ons, get the final steps and macros.
(() => {
  'use strict';
  const RECIPES = window.RECIPES, GUIDES = window.GUIDES;
  const $ = (s, r = document) => r.querySelector(s);

  // ---- storage (per-viewer conveniences only; the app works without it) ----
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  };

  // ---- text helpers ----
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  const n1 = (x) => { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : r.toFixed(1); };
  const signed = (x, unit = '') => (x > 0 ? '+' : x < 0 ? '−' : '±') + n1(Math.abs(x)) + unit;
  const MAC = [
    { k: 'kcal', label: 'kcal', unit: '' },
    { k: 'p', label: 'Protein', unit: 'g' },
    { k: 'c', label: 'Carbs', unit: 'g' },
    { k: 'f', label: 'Fat', unit: 'g' },
    { k: 'fib', label: 'Fiber', unit: 'g' },
  ];

  // ---- state ----
  let view = store.get('lc.view', RECIPES[0].id);
  let tab = store.get('lc.tab', 'steps');
  let guideTab = 0;
  const sels = store.get('lc.sel', {});
  const done = new Set(); // ticked-off steps for the current build
  let needOpen = false;

  const recipe = (id) => RECIPES.find((r) => r.id === id);
  const guide = (id) => GUIDES.find((g) => g.id === id);

  function defaults(r) {
    const s = { slots: {}, add: {} };
    r.slots.forEach((x) => { s.slots[x.key] = x.options[0].id; });
    r.addons.forEach((a) => { if (a.on) s.add[a.id] = true; });
    return s;
  }
  function selection(r) {
    let s = sels[r.id];
    if (!s || typeof s !== 'object') s = sels[r.id] = defaults(r);
    s.slots = s.slots || {}; s.add = s.add || {};
    r.slots.forEach((x) => { if (!x.options.some((o) => o.id === s.slots[x.key])) s.slots[x.key] = x.options[0].id; });
    return s;
  }
  const isBase = (r, s) => JSON.stringify(normal(s)) === JSON.stringify(normal(defaults(r)));
  const normal = (s) => ({ slots: s.slots, add: Object.keys(s.add).filter((k) => s.add[k]).sort() });
  const save = () => store.set('lc.sel', sels);

  function compute(r, s) {
    const o = {}, a = {};
    r.slots.forEach((x) => { o[x.key] = x.options.find((p) => p.id === s.slots[x.key]); });
    r.addons.forEach((x) => { if (s.add[x.id]) a[x.id] = x; });
    const items = [...r.fixed, ...r.slots.map((x) => o[x.key]).filter((p) => p.m), ...Object.values(a)];
    const tot = [0, 0, 0, 0, 0];
    items.forEach((i) => i.m.forEach((v, k) => { tot[k] += v; }));
    const ctx = { o, a };
    const steps = r.steps(ctx).filter(Boolean).map((x) => (typeof x === 'string' ? { t: x } : x));
    const picked = [...r.slots.map((x) => o[x.key]), ...Object.values(a)];
    const safety = [...new Set([...picked.flatMap((p) => p.warn || []), ...r.safety])];
    return {
      o, a, items, tot, steps, safety,
      bean: picked.some((p) => p.bean), kidney: picked.some((p) => p.kidney),
      time: r.time(ctx),
    };
  }
  const totalsOf = (r, s) => compute(r, s).tot;

  // ---- skeleton ----
  const el = {
    app: $('#app'), nav: $('#nav'), hero: $('#hero'), build: $('#build'),
    tabs: $('#tabs'), panel: $('#panel'), sheet: $('#sheet'),
  };

  function renderNav() {
    el.nav.innerHTML = RECIPES.map((r) => `
      <button class="rchip${view === r.id ? ' on' : ''}" data-view="${r.id}" style="--c:${r.color};--ci:${r.ink}" aria-current="${view === r.id}">
        <span class="em">${r.emoji}</span><span class="nm">${esc(r.short)}</span>${r.tried ? '' : '<span class="new">new</span>'}
      </button>`).join('') + `
      <button class="rchip guides${view.startsWith('g:') ? ' on' : ''}" data-view="g:${GUIDES[0].id}" style="--c:#6d5a4a;--ci:#fff">
        <span class="em">📖</span><span class="nm">Guides</span>
      </button>`;
    const on = $('.rchip.on', el.nav);
    if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // ---- macro ring ----
  const RAD = 34, CIRC = 2 * Math.PI * RAD;
  function ringSegs(t) {
    const pk = t[1] * 4, ck = t[2] * 4, fk = t[3] * 9, sum = pk + ck + fk || 1;
    let start = 0;
    return [['p', pk], ['c', ck], ['f', fk]].map(([k, v]) => {
      const len = (v / sum) * CIRC, gap = 2.5;
      const seg = { k, dash: `${Math.max(len - gap, 0)} ${CIRC}`, off: -start };
      start += len;
      return seg;
    });
  }
  function tween(node, to, fmt) {
    const from = parseFloat(node.dataset.v || to);
    node.dataset.v = to;
    if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 450;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function renderHero(r) {
    el.hero.innerHTML = `
      <div class="ring" aria-hidden="true">
        <svg viewBox="0 0 84 84"><circle class="track" cx="42" cy="42" r="${RAD}"/>
          ${['p', 'c', 'f'].map((k) => `<circle class="seg ${k}" cx="42" cy="42" r="${RAD}" stroke-dasharray="0 ${CIRC}"/>`).join('')}
        </svg>
        <div class="k"><b data-m="kcal">0</b><small>kcal</small></div>
      </div>
      <div class="hinfo">
        <h1 class="title"><span class="num">${r.num}</span>${esc(r.title)}</h1>
        <div class="pills"><span class="pill">${r.method === 'Air fryer' ? '💨' : r.method === 'Rice cooker' ? '🍚' : '🥄'} ${esc(r.method)}</span><span class="pill" data-time>⏱</span></div>
        <div class="stats">
          ${MAC.slice(1).map((m, i) => `<div class="stat ${m.k}"><b data-m="${m.k}">0</b><small>${m.label}</small></div>`).join('')}
        </div>
      </div>`;
  }
  function updateHero(c) {
    MAC.forEach((m, i) => {
      const node = $(`[data-m="${m.k}"]`, el.hero);
      tween(node, Math.round(c.tot[i] * (i ? 1 : 1)), (v) => (i ? Math.round(v) + 'g' : Math.round(v)));
    });
    ringSegs(c.tot).forEach((s) => {
      const node = $(`.seg.${s.k}`, el.hero);
      node.setAttribute('stroke-dasharray', s.dash);
      node.setAttribute('stroke-dashoffset', s.off);
    });
    $('[data-time]', el.hero).textContent = '⏱ ' + c.time;
  }

  // ---- builder (swaps + add-ons) ----
  function renderBuild(r, s) {
    const base = isBase(r, s);
    el.build.innerHTML = `
      <div class="row"><span class="lbl">Swap</span>
        ${r.slots.map((x) => {
          const o = x.options.find((p) => p.id === s.slots[x.key]);
          const changed = o.id !== x.options[0].id;
          return `<button class="slot${changed ? ' changed' : ''}" data-slot="${x.key}" aria-haspopup="dialog">
            <span class="em">${x.emoji}</span><span class="sl"><small>${esc(x.label)}</small>${esc(o.label)}</span><span class="car">▾</span></button>`;
        }).join('')}
      </div>
      <div class="row"><span class="lbl">Add</span>
        ${r.addons.map((a) => `<button class="add${s.add[a.id] ? ' on' : ''}" data-add="${a.id}" aria-pressed="${!!s.add[a.id]}">
            <span class="em">${a.emoji}</span>${esc(a.label)}<span class="tick">${s.add[a.id] ? '✓' : '+'}</span></button>`).join('')}
      </div>
      <button class="reset" data-reset ${base ? 'disabled' : ''}>${base ? '★ Base recipe' : '↺ Back to base recipe'}</button>`;
  }

  // ---- tabs + panel ----
  function renderTabs(list, current) {
    el.tabs.innerHTML = list.map((t) => `<button class="tab${t.id === current ? ' on' : ''}" data-tab="${t.id}" role="tab" aria-selected="${t.id === current}">${t.label}</button>`).join('');
  }

  function beanBanner(c) {
    if (!c.bean) return '';
    return `<button class="banner ${c.kidney ? 'danger' : 'warn'}" data-view="g:beans">
      <span class="bi">🫘</span><span><strong>${c.kidney ? 'Kidney beans: 10-minute rolling boil first.' : 'Beans must already be boiled until soft.'}</strong>
      This recipe only warms them. Tap for the bean guide →</span></button>`;
  }

  function panelSteps(r, c) {
    return `
      ${beanBanner(c)}
      <details class="needbox"${needOpen ? ' open' : ''}><summary>🧺 You need <small>${c.items.length} ingredients</small></summary>
      <ul class="need">${c.items.map((i) => `<li><span>${esc(i.name)}</span><em>${esc(i.amt)}</em></li>`).join('')}</ul></details>
      <h3 class="sub">Steps <small>tap a step to tick it off</small></h3>
      <ol class="steps">${c.steps.map((st, i) => `<li class="${st.add ? 'chg' : ''}${done.has(i) ? ' done' : ''}" data-step="${i}"><span class="n">${i + 1}</span><span class="t">${md(st.t)}</span></li>`).join('')}</ol>`;
  }

  function panelSafety(r, c) {
    return `
      ${beanBanner(c)}
      <ul class="safety">${c.safety.map((t) => `<li>${md(t)}</li>`).join('')}</ul>
      <h3 class="sub no">Do NOT use in this recipe</h3>
      <ul class="avoid">${r.avoid.map(([w, why]) => `<li><b>✕ ${md(w)}</b><span>${md(why)}</span></li>`).join('')}</ul>`;
  }

  function panelMacros(r, s, c) {
    const baseTot = totalsOf(r, defaults(r));
    const diff = c.tot.map((v, i) => v - baseTot[i]);
    const changed = diff.some((d) => Math.abs(d) >= 0.05);
    return `
      ${changed ? `<p class="delta">Compared with the base recipe: ${MAC.map((m, i) => `<span class="${m.k}">${signed(diff[i], m.unit)} ${m.k === 'kcal' ? 'kcal' : m.label.toLowerCase()}</span>`).join('')}</p>` : '<p class="delta">This is the base recipe.</p>'}
      <div class="tablewrap"><table class="mac">
        <thead><tr><th>Ingredient</th>${MAC.map((m) => `<th>${m.k === 'kcal' ? 'kcal' : m.label[0] === 'F' && m.k === 'fib' ? 'Fib' : m.label}</th>`).join('')}</tr></thead>
        <tbody>${c.items.map((i) => `<tr><td>${esc(i.name)}<small>${esc(i.amt)}</small></td>${i.m.map((v) => `<td>${n1(v)}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td>Total</td>${c.tot.map((v, i) => `<td>${i ? n1(v) : Math.round(v)}</td>`).join('')}</tr></tfoot>
      </table></div>
      <p class="muted">Grams per serving, approximate. Water (not broth), 2% Greek yogurt. Bone broth adds about 5–10 g protein.</p>`;
  }

  // ---- guides ----
  function renderGuide(g) {
    el.hero.innerHTML = `
      <div class="gicon" aria-hidden="true">${g.emoji}</div>
      <div class="hinfo"><h1 class="title">${esc(g.title)}</h1><p class="muted small">Reference guides. Read the bean guide before every bean recipe.</p></div>`;
    el.build.innerHTML = `<div class="row">${GUIDES.map((x) => `<button class="add${x.id === g.id ? ' on' : ''}" data-view="g:${x.id}"><span class="em">${x.emoji}</span>${esc(x.title)}</button>`).join('')}</div>`;
    if (g.grocery) {
      el.tabs.innerHTML = '';
      el.tabs.hidden = true;
      const checks = store.get('lc.grocery', {});
      el.panel.innerHTML = `<div class="grocery">${g.grocery.map(([sec, items]) => `
        <section><h3 class="sub">${esc(sec)}</h3>${items.map((it) => `
          <label class="gi"><input type="checkbox" data-g="${esc(it)}" ${checks[it] ? 'checked' : ''}><span>${esc(it)}</span></label>`).join('')}</section>`).join('')}
        </div><button class="reset" data-gclear>Clear all ticks</button>`;
      return;
    }
    el.tabs.hidden = false;
    if (guideTab >= g.tabs.length) guideTab = 0;
    renderTabs(g.tabs.map((t, i) => ({ id: String(i), label: esc(t.title) })), String(guideTab));
    el.panel.innerHTML = `<div class="prose">${g.tabs[guideTab].html}</div>`;
  }

  // ---- main render ----
  function render(opts = {}) {
    renderNav();
    if (view.startsWith('g:')) {
      el.app.style.setProperty('--accent', '#6d5a4a');
      el.app.style.setProperty('--accent-ink', '#fff');
      el.app.classList.add('is-guide');
      renderGuide(guide(view.slice(2)) || GUIDES[0]);
      if (!opts.keepScroll) el.panel.scrollTop = 0;
      return;
    }
    el.app.classList.remove('is-guide');
    const r = recipe(view) || RECIPES[0];
    const s = selection(r);
    const c = compute(r, s);
    el.app.style.setProperty('--accent', r.color);
    el.app.style.setProperty('--accent-ink', r.ink);
    if (!opts.keepHero) renderHero(r);
    updateHero(c);
    renderBuild(r, s);
    el.tabs.hidden = false;
    renderTabs([
      { id: 'steps', label: `Steps <span class="cnt">${c.steps.length}</span>` },
      { id: 'safety', label: `Safety${c.bean ? ' <span class="dot"></span>' : ''}` },
      { id: 'macros', label: 'Macros' },
    ], tab);
    const top = el.panel.scrollTop;
    el.panel.innerHTML = tab === 'safety' ? panelSafety(r, c) : tab === 'macros' ? panelMacros(r, s, c) : panelSteps(r, c);
    el.panel.scrollTop = opts.keepScroll ? top : 0;
    if (!opts.keepScroll) el.panel.classList.remove('enter'), void el.panel.offsetWidth, el.panel.classList.add('enter');
  }

  function go(v) {
    if (v === view) return;
    view = v; done.clear(); guideTab = 0;
    store.set('lc.view', view);
    history.replaceState(null, '', '#/' + view.replace('g:', 'guide/'));
    render();
  }

  // ---- bottom sheet for a swap slot ----
  function openSheet(key) {
    const r = recipe(view), s = selection(r), slot = r.slots.find((x) => x.key === key);
    const curTot = totalsOf(r, s);
    el.sheet.innerHTML = `
      <div class="sheet-in">
        <header><span class="em">${slot.emoji}</span><h2>Choose ${esc(slot.label.toLowerCase())}</h2><button class="x" data-close aria-label="Close">✕</button></header>
        <div class="opts">${slot.options.map((o, i) => {
          const trial = { slots: { ...s.slots, [key]: o.id }, add: s.add };
          const t = totalsOf(r, trial), d = t.map((v, k) => v - curTot[k]);
          const cur = o.id === s.slots[key];
          const delta = cur ? '<span class="cur">Selected</span>'
            : `<span>${signed(d[0])} kcal</span><span class="p">${signed(d[1], 'g')} protein</span><span class="fib">${signed(d[4], 'g')} fiber</span>`;
          return `<button class="opt${cur ? ' on' : ''}" data-pick="${o.id}">
            <span class="oh"><b>${esc(o.label)}</b>${i === 0 ? '<span class="tag">base</span>' : ''}${o.bean ? '<span class="tag bean">boil first</span>' : ''}${o.kidney ? '<span class="tag danger">toxic raw</span>' : ''}${o.soy ? '<span class="tag">bite test</span>' : ''}</span>
            ${o.amt ? `<span class="amt">${esc(o.amt)}</span>` : ''}
            ${o.note ? `<span class="note">${esc(o.note)}</span>` : ''}
            <span class="d">${delta}</span></button>`;
        }).join('')}</div>
      </div>`;
    el.sheet.dataset.slot = key;
    if (typeof el.sheet.showModal === 'function') el.sheet.showModal(); else el.sheet.setAttribute('open', '');
  }
  const closeSheet = () => { if (el.sheet.open) el.sheet.close ? el.sheet.close() : el.sheet.removeAttribute('open'); };

  // ---- events ----
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, li[data-step]');
    if (!t) return;
    if (t.dataset.view) { closeSheet(); go(t.dataset.view); return; }
    if (t.dataset.tab != null) {
      if (view.startsWith('g:')) { guideTab = +t.dataset.tab; render(); }
      else { tab = t.dataset.tab; store.set('lc.tab', tab); render({ keepHero: true }); }
      return;
    }
    if (t.dataset.slot) { openSheet(t.dataset.slot); return; }
    if (t.dataset.close != null) { closeSheet(); return; }
    if (t.dataset.pick) {
      const r = recipe(view), s = selection(r);
      s.slots[el.sheet.dataset.slot] = t.dataset.pick;
      save(); done.clear(); closeSheet();
      render({ keepHero: true, keepScroll: true });
      pop(`[data-slot="${el.sheet.dataset.slot}"]`);
      return;
    }
    if (t.dataset.add) {
      const r = recipe(view), s = selection(r);
      s.add[t.dataset.add] = !s.add[t.dataset.add];
      save(); done.clear();
      render({ keepHero: true, keepScroll: true });
      pop(`[data-add="${t.dataset.add}"]`);
      return;
    }
    if (t.dataset.reset != null) {
      const r = recipe(view); sels[r.id] = defaults(r); save(); done.clear();
      render({ keepHero: true, keepScroll: true });
      return;
    }
    if (t.dataset.gclear != null) { store.set('lc.grocery', {}); render({ keepScroll: true }); return; }
    if (t.dataset.step != null) {
      const i = +t.dataset.step;
      done.has(i) ? done.delete(i) : done.add(i);
      t.classList.toggle('done');
    }
  });
  const pop = (sel) => { const n = $(sel, el.build); if (n) { n.classList.add('pop'); } };

  document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('needbox')) needOpen = e.target.open; }, true);

  document.addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-g]');
    if (!cb) return;
    const checks = store.get('lc.grocery', {});
    checks[cb.dataset.g] = cb.checked;
    store.set('lc.grocery', checks);
  });

  el.sheet.addEventListener('click', (e) => { if (e.target === el.sheet) closeSheet(); });

  // ---- routing ----
  function fromHash() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    if (!h) return;
    if (h.startsWith('guide/') && guide(h.slice(6))) view = 'g:' + h.slice(6);
    else if (recipe(h)) view = h;
  }
  window.addEventListener('hashchange', () => { fromHash(); done.clear(); render(); });
  fromHash();
  if (!view.startsWith('g:') && !recipe(view)) view = RECIPES[0].id;
  if (view.startsWith('g:') && !guide(view.slice(2))) view = RECIPES[0].id;
  if (!['steps', 'safety', 'macros'].includes(tab)) tab = 'steps';
  render();

  // ---- PWA ----
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
