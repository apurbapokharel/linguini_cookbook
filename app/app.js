// Linguini Cookbook: renders ../cook1.md as a one-screen recipe app.
// cook1.md is the single source of truth. Edit the markdown; the app follows.
(() => {
  'use strict';

  const MD_URL = '../cook1.md';
  const BEAN_REF = 'Cooking Dry Beans & Peas at Home';

  // ---------------- tiny markdown renderer (the subset cook1.md uses) ----------------
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function inline(s) {
    s = esc(s);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    return s;
  }

  const reItem = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
  const reHead = /^(#{1,6})\s+(.*)$/;
  const isHr = (l) => /^\s*(-{3,}|\*{3,})\s*$/.test(l);
  const isTable = (l) => /^\s*\|/.test(l);
  const isBlank = (l) => !l.trim();
  const indentOf = (l) => l.match(/^\s*/)[0].length;

  function splitRow(line) {
    let t = line.trim();
    if (t.startsWith('|')) t = t.slice(1);
    if (t.endsWith('|')) t = t.slice(0, -1);
    return t.split('|').map((c) => c.trim());
  }

  function renderTable(rows) {
    const head = splitRow(rows[0]);
    let body = rows.slice(1);
    let align = head.map(() => '');
    if (body.length && /^[\s|:-]+$/.test(body[0])) {
      align = splitRow(body[0]).map((c) => (/^:-+:$/.test(c) ? 'c' : /-+:$/.test(c) ? 'r' : ''));
      body = body.slice(1);
    }
    const cls = (i) => (align[i] ? ` class="${align[i]}"` : '');
    let h = '<div class="tbl"><table><thead><tr>';
    head.forEach((c, i) => { h += `<th${cls(i)}>${inline(c)}</th>`; });
    h += '</tr></thead><tbody>';
    for (const r of body) {
      const cells = splitRow(r);
      const total = /total/i.test(cells[0] || '');
      h += `<tr${total ? ' class="total"' : ''}>`;
      head.forEach((_, i) => { h += `<td${cls(i)}>${inline(cells[i] || '')}</td>`; });
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }

  function parseList(lines, i) {
    const first = reItem.exec(lines[i]);
    const root = { indent: first[1].length, ordered: /\d/.test(first[2]), items: [] };
    const stack = [root];
    while (i < lines.length) {
      const line = lines[i];
      if (isBlank(line)) {
        let j = i + 1;
        while (j < lines.length && isBlank(lines[j])) j++;
        if (j < lines.length && (reItem.test(lines[j]) || indentOf(lines[j]) > root.indent) && !isTable(lines[j])) { i = j; continue; }
        break;
      }
      const m = reItem.exec(line);
      if (m) {
        const ind = m[1].length;
        if (ind < root.indent) break;
        while (stack.length > 1 && stack[stack.length - 1].indent > ind) stack.pop();
        let cur = stack[stack.length - 1];
        if (ind > cur.indent && cur.items.length) {
          const nl = { indent: ind, ordered: /\d/.test(m[2]), items: [] };
          cur.items[cur.items.length - 1].parts.push(nl);
          stack.push(nl);
          cur = nl;
        }
        cur.items.push({ parts: [m[3]] });
      } else if (indentOf(line) > root.indent && !isTable(line) && !reHead.test(line.trim())) {
        const ind = indentOf(line);
        while (stack.length > 1 && stack[stack.length - 1].indent >= ind) stack.pop();
        const cur = stack[stack.length - 1];
        cur.items[cur.items.length - 1].parts.push(line.trim());
      } else break;
      i++;
    }
    return [renderList(root), i];
  }

  function renderList(list) {
    const hasChecks = list.items.some((it) => typeof it.parts[0] === 'string' && /^\[[ xX]\]\s/.test(it.parts[0]));
    const tag = list.ordered ? 'ol' : 'ul';
    let h = `<${tag}${hasChecks ? ' class="checks"' : ''}>`;
    for (const it of list.items) {
      let out = '';
      let afterList = false;
      let text = [];
      const flush = () => {
        if (!text.length) return;
        const t = inline(text.join(' '));
        out += afterList ? `<div class="cont">${t}</div>` : t;
        text = [];
      };
      it.parts.forEach((p, idx) => {
        if (typeof p === 'string') {
          const cb = idx === 0 && /^\[([ xX])\]\s+(.*)$/.exec(p);
          if (cb) {
            out += `<label><input type="checkbox" data-key="${esc(cb[2])}"><span>${inline(cb[2])}</span></label>`;
          } else text.push(p);
        } else {
          flush();
          out += renderList(p);
          afterList = true;
        }
      });
      flush();
      h += `<li>${out}</li>`;
    }
    return h + `</${tag}>`;
  }

  function md(lines) {
    let h = '';
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (isBlank(line)) { i++; continue; }
      let m;
      if ((m = reHead.exec(line))) {
        const lvl = Math.min(6, m[1].length + 1);
        h += `<h${lvl}>${inline(m[2])}</h${lvl}>`;
        i++; continue;
      }
      if (isHr(line)) { h += '<hr>'; i++; continue; }
      if (isTable(line)) {
        const rows = [];
        while (i < lines.length && isTable(lines[i])) rows.push(lines[i++]);
        h += renderTable(rows);
        continue;
      }
      if (reItem.test(line)) {
        const [html, next] = parseList(lines, i);
        h += html; i = next; continue;
      }
      const para = [];
      while (i < lines.length && !isBlank(lines[i]) && !reHead.test(lines[i]) && !isHr(lines[i]) && !isTable(lines[i]) && !reItem.test(lines[i])) {
        para.push(lines[i++].trim());
      }
      h += `<p>${inline(para.join(' '))}</p>`;
    }
    return h;
  }

  // ---------------- document structure ----------------
  function trimChunk(lines) {
    let a = 0, b = lines.length;
    while (a < b && (isBlank(lines[a]) || isHr(lines[a]))) a++;
    while (b > a && (isBlank(lines[b - 1]) || isHr(lines[b - 1]))) b--;
    return lines.slice(a, b);
  }

  function structure(text) {
    const lines = text.replace(/\r/g, '').split('\n');
    const doc = { title: '', intro: [], sections: [] };
    let group = '', sec = null, sub = null;
    for (const line of lines) {
      let m;
      if ((m = /^#\s+(.*)$/.exec(line))) {
        if (!doc.title && !sec) doc.title = m[1].trim();
        else { group = m[1].trim(); sec = null; sub = null; }
        continue;
      }
      if ((m = /^##\s+(.*)$/.exec(line))) {
        sec = { title: m[1].trim(), group, intro: [], subs: [], raw: '' };
        doc.sections.push(sec);
        sub = null;
        continue;
      }
      if ((m = /^###\s+(.*)$/.exec(line)) && sec) {
        sub = { title: m[1].trim(), lines: [] };
        sec.subs.push(sub);
        continue;
      }
      if (sec) sec.raw += line + '\n';
      if (sub) sub.lines.push(line);
      else if (sec) sec.intro.push(line);
      else if (!group) doc.intro.push(line);
    }
    doc.intro = trimChunk(doc.intro);
    for (const s of doc.sections) {
      s.intro = trimChunk(s.intro);
      s.subs.forEach((x) => { x.lines = trimChunk(x.lines); });
    }
    return doc;
  }

  const slug = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  function infoLabel(title) {
    if (/macro|summary/i.test(title)) return 'Overview';
    if (/broccoli/i.test(title)) return 'Broccoli';
    if (/bean|pea/i.test(title)) return 'Bean Safety';
    if (/safety/i.test(title)) return 'General Safety';
    if (/grocer|shopping/i.test(title)) return 'Groceries';
    return title.replace(/\(.*?\)/g, '').split(/[:—-]/)[0].trim();
  }

  function tabLabel(title) {
    const t = title.trim();
    let m;
    if (/^primary/i.test(t)) return 'Recipe';
    if (/^macro/i.test(t)) return 'Macros';
    if (/^safety/i.test(t)) return 'Safety';
    if ((m = /^fiber boost\s*\(\+?\s*(\d+)\s*g/i.exec(t))) return `Fiber +${m[1]}g`;
    if (/^fiber/i.test(t)) return 'Fiber Boost';
    if (/^change it up/i.test(t)) return 'Swaps';
    if (/^step by step/i.test(t)) return 'Steps';
    if (/cook times?/i.test(t)) return 'Cook Times';
    if (/^warning/i.test(t)) return '⚠ ' + t.replace(/^warning:\s*/i, '').replace(/^./, (c) => c.toUpperCase());
    if (/storing|cooling/i.test(t)) return 'Storing';
    if (/^amounts/i.test(t)) return 'Amounts';
    return t.length > 22 ? t.slice(0, 20) + '…' : t;
  }

  // Pull per-recipe numbers from the "Macro Summary" table (rows like "| 1 | ... |" and "| 1+ | ... |").
  function summaryRows(doc) {
    const out = {};
    const sec = doc.sections.find((s) => /macro summary/i.test(s.title));
    if (!sec) return out;
    const rows = sec.intro.filter(isTable);
    if (rows.length < 3) return out;
    const head = splitRow(rows[0]).map((h) => h.toLowerCase());
    const col = (re) => head.findIndex((h) => re.test(h));
    const idx = { method: col(/method/), time: col(/time/), kcal: col(/kcal|cal/), p: col(/protein/), c: col(/carb/), f: col(/fat/), fib: col(/fiber/) };
    for (const r of rows.slice(2)) {
      const cells = splitRow(r);
      const m = /^(\d+)(\+?)$/.exec(cells[0] || '');
      if (!m) continue;
      const get = (k) => (idx[k] >= 0 ? (cells[idx[k]] || '').replace(/\*/g, '') : '');
      const rec = { method: get('method'), time: get('time'), kcal: get('kcal'), p: get('p'), c: get('c'), f: get('f'), fib: get('fib') };
      out[m[1] + (m[2] ? '+' : '')] = rec;
    }
    return out;
  }

  // ---------------- app ----------------
  const $views = document.getElementById('views');
  const $main = document.getElementById('main');
  let VIEWS = [];
  let SUMMARY = {};
  let DOC = null;

  function buildViews(doc) {
    const recipes = [], infos = [];
    for (const sec of doc.sections) {
      const m = /^(\d+)\.\s*(.*)$/.exec(sec.title);
      if (m) recipes.push({ id: 'r' + m[1], kind: 'recipe', num: m[1], name: m[2].replace(/\*\(.*?\)\*/g, '').trim(), sec });
      else infos.push({ id: slug(infoLabel(sec.title)) || slug(sec.title), kind: 'info', name: sec.title.replace(/\s*\(.*?\)\s*$/, ''), label: infoLabel(sec.title), sec });
    }
    // A long intro above the tabs squeezes the panel on phones, so it becomes its own first tab.
    for (const v of infos) {
      const s = v.sec;
      if (v.id !== 'groceries' && s.subs.length && s.intro.join(' ').length > 240) {
        s.subs.unshift({ title: 'Start here', lines: s.intro });
        s.intro = [];
      }
    }
    const order = ['overview', 'general-safety', 'bean-safety', 'broccoli', 'groceries'];
    infos.sort((a, b) => (order.indexOf(a.id) + 1 || 99) - (order.indexOf(b.id) + 1 || 99));
    return { recipes, infos, all: [...recipes, ...infos] };
  }

  function renderNav(v) {
    let h = '';
    const groups = [];
    for (const r of v.recipes) {
      if (!groups.length || groups[groups.length - 1].name !== r.sec.group) groups.push({ name: r.sec.group, items: [] });
      groups[groups.length - 1].items.push(r);
    }
    for (const g of groups) {
      if (g.name) h += `<div class="label">${inline(g.name)}</div>`;
      for (const r of g.items) {
        h += `<button class="chip" data-view="${r.id}" title="${esc(r.name)}"><span class="n">${r.num}</span><span class="t">${inline(r.name)}</span></button>`;
      }
    }
    h += '<span class="sep" aria-hidden="true"></span><div class="label">Reference</div>';
    for (const r of v.infos) h += `<button class="chip info" data-view="${r.id}"><span class="t">${esc(r.label)}</span></button>`;
    $views.innerHTML = h;
  }

  function pillsFor(num) {
    const s = SUMMARY[num];
    if (!s) return '';
    const b = SUMMARY[num + '+'];
    const pill = (val, lbl, cls = '') => (val ? `<span class="pill ${cls}"><b>${esc(val)}</b> ${lbl}</span>` : '');
    return `<div class="pills">${pill(s.kcal, 'kcal')}${pill(s.p, 'protein')}${pill(s.c, 'carbs')}${pill(s.f, 'fat')}${pill(s.fib, 'fiber', 'fiber')}${
      b && b.fib ? `<span class="pill boost">boosted: <b>${esc(b.fib)}</b> fiber</span>` : ''}</div>`;
  }

  function header(view) {
    if (view.kind === 'recipe') {
      const s = SUMMARY[view.num];
      const meta = s ? [s.method, s.time].filter(Boolean).join(' · ') : '';
      return `<div class="vhead"><div class="num">${view.num}</div><div>
        ${view.sec.group ? `<div class="group">${inline(view.sec.group)}</div>` : ''}
        <h2>${inline(view.name)}</h2>${meta ? `<div class="meta">${esc(meta)}</div>` : ''}</div></div>${pillsFor(view.num)}`;
    }
    return `<div class="vhead"><div><h2>${inline(view.name)}</h2></div></div>`;
  }

  const isDanger = (t) => /safety|warning/i.test(t);

  function panelHtml(view, tabIndex) {
    const sec = view.sec;
    if (view.id === 'groceries') {
      const parts = sec.subs.map((s) => `<section><h3>${inline(s.title)}</h3>${md(s.lines)}</section>`).join('');
      return `<div class="toolbar"><button class="btn" data-action="clear-checks">Uncheck all</button></div>${md(sec.intro)}<div class="grocery">${parts}</div>`;
    }
    if (!sec.subs.length) {
      const intro = view.id === 'overview' && DOC.intro.length ? md(DOC.intro) + '<hr>' : '';
      return intro + md(sec.intro);
    }
    const sub = sec.subs[tabIndex] || sec.subs[0];
    return md(sub.lines);
  }

  function render(id, tabIndex = 0) {
    const view = VIEWS.all.find((v) => v.id === id) || VIEWS.all.find((v) => v.id === 'overview') || VIEWS.all[0];
    if (!view) return;
    const sec = view.sec;
    const tabbed = sec.subs.length && view.id !== 'groceries';
    if (tabIndex >= sec.subs.length) tabIndex = 0;

    $views.querySelectorAll('.chip').forEach((c) => {
      const on = c.dataset.view === view.id;
      c.setAttribute('aria-current', on ? 'true' : 'false');
      if (on) c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });

    let h = header(view);
    if (view.kind === 'recipe' && sec.raw.includes(BEAN_REF)) {
      const beans = VIEWS.all.find((v) => v.id === 'bean-safety');
      if (beans) h += `<button class="banner" data-view="${beans.id}"><span>⚠ Uses beans or peas? Boil them fully first.</span><span class="go">Bean Safety</span></button>`;
    }
    if (tabbed && sec.intro.length) h += `<div class="lead">${md(sec.intro)}</div>`;
    if (tabbed) {
      h += '<div class="tabs" role="tablist">';
      sec.subs.forEach((s, i) => {
        h += `<button class="tab${isDanger(s.title) ? ' danger' : ''}" role="tab" aria-selected="${i === tabIndex}" data-tab="${i}" title="${esc(s.title)}">${esc(tabLabel(s.title))}</button>`;
      });
      h += '</div>';
    }
    const danger = tabbed ? isDanger(sec.subs[tabIndex].title) : isDanger(sec.title) && view.id !== 'bean-safety';
    h += `<div class="panel${danger ? ' danger' : ''}" role="tabpanel" tabindex="0">${panelHtml(view, tabIndex)}</div>`;
    $main.innerHTML = h;

    const activeTab = $main.querySelector('.tab[aria-selected="true"]');
    if (activeTab) activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    restoreChecks();
    document.title = (view.kind === 'recipe' ? `${view.num}. ${view.name}` : view.label) + ' · Linguini Cookbook';
    store('last', `${view.id}/${tabIndex}`);
  }

  // ---------------- routing ----------------
  function parseHash() {
    const m = /^#\/([\w-]+)(?:\/(\d+))?/.exec(location.hash);
    return m ? [m[1], Number(m[2] || 0)] : null;
  }
  function go(id, tab = 0) {
    const h = `#/${id}/${tab}`;
    if (location.hash === h) render(id, tab);
    else location.hash = h;
  }
  window.addEventListener('hashchange', () => {
    const r = parseHash();
    if (r) render(r[0], r[1]);
  });

  document.addEventListener('click', (e) => {
    const v = e.target.closest('[data-view]');
    if (v) { go(v.dataset.view, 0); return; }
    const t = e.target.closest('[data-tab]');
    if (t) {
      const r = parseHash() || [VIEWS.all[0].id, 0];
      go(r[0], Number(t.dataset.tab));
      return;
    }
    if (e.target.closest('[data-action="clear-checks"]')) {
      $main.querySelectorAll('input[type=checkbox][data-key]').forEach((cb) => { cb.checked = false; store('cb:' + cb.dataset.key, null); });
    }
  });

  document.addEventListener('change', (e) => {
    const cb = e.target.closest('input[type=checkbox][data-key]');
    if (cb) store('cb:' + cb.dataset.key, cb.checked ? '1' : null);
  });

  // Arrow keys switch tabs on desktop.
  document.addEventListener('keydown', (e) => {
    if (!e.target.closest || !e.target.closest('.tabs')) return;
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = [...$main.querySelectorAll('.tab')];
    const cur = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const next = (cur + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const r = parseHash();
    if (r) { go(r[0], next); requestAnimationFrame(() => $main.querySelectorAll('.tab')[next]?.focus()); }
  });

  // ---------------- storage (per-device conveniences only) ----------------
  function store(k, v) {
    try { v === null ? localStorage.removeItem('lc:' + k) : localStorage.setItem('lc:' + k, v); } catch (_) { /* ignore */ }
  }
  function read(k) {
    try { return localStorage.getItem('lc:' + k); } catch (_) { return null; }
  }
  function restoreChecks() {
    $main.querySelectorAll('input[type=checkbox][data-key]').forEach((cb) => { cb.checked = read('cb:' + cb.dataset.key) === '1'; });
  }

  // ---------------- boot ----------------
  async function boot() {
    let text;
    try {
      const res = await fetch(MD_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      text = await res.text();
    } catch (err) {
      $main.innerHTML = `<p class="error">Could not load the recipes (cook1.md). If you opened this file directly, serve the folder instead, for example: <code>python3 -m http.server</code> in the cooking folder, then open <code>http://localhost:8000/app/</code>.</p>`;
      return;
    }
    DOC = structure(text);
    VIEWS = buildViews(DOC);
    SUMMARY = summaryRows(DOC);
    renderNav(VIEWS);
    const r = parseHash();
    if (r) render(r[0], r[1]);
    else {
      const last = (read('last') || '').split('/');
      go(last[0] && VIEWS.all.some((v) => v.id === last[0]) ? last[0] : 'overview', Number(last[1] || 0));
    }
  }

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  boot();
})();
