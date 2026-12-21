/* Window behaviour. Conversion maths lives in converter.js. */
(function () {
  'use strict';

  const C = window.Converter;
  const bridge = window.qsApp; // from preload.js; absent when opened in a normal browser
  const $ = (id) => document.getElementById(id);

  const unit1 = $('unit1'), unit2 = $('unit2'), inputField = $('input1');
  const resultPanel = $('resultPanel'), resultValue = $('resultValue'), resultEquation = $('resultEquation');
  const copyBtn = $('copyBtn'), convertBtn = $('convertBtn'), progress = $('progress');
  const decimalsSel = $('decimals');
  const tabs = Array.from(document.querySelectorAll('.tab'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem('qs.' + key); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem('qs.' + key, JSON.stringify(value)); } catch { /* storage full or blocked */ } }
  };

  let currentCategory = 'mass';
  let lastCopyText = '';
  let pending = null;
  let hasResult = false;
  let history = store.get('history', []);
  if (!Array.isArray(history)) history = [];

  // ---- Clipboard -------------------------------------------------------
  function copyText(text) {
    if (bridge && bridge.copy) return bridge.copy(text);
    return navigator.clipboard.writeText(text);
  }
  function flashCopied(btn) {
    btn.classList.remove('copied'); void btn.offsetWidth; btn.classList.add('copied');
    const title = btn.title;
    btn.title = 'Copied';
    setTimeout(() => { btn.classList.remove('copied'); btn.title = title; }, 1600);
  }

  // ---- UI helpers ------------------------------------------------------
  function fillSelect(sel, keys, list, selected) {
    sel.innerHTML = '';
    const compact = !!sel.closest('.select-compact');
    keys.forEach((key) => {
      const u = list[key];
      const opt = new Option(compact ? u.symbol : `${u.name} (${u.symbol})`, key);
      opt.title = u.name;
      if (key === selected) opt.selected = true;
      sel.add(opt);
    });
  }

  function populateUnits() {
    const { list, defaults } = C.categories[currentCategory];
    fillSelect(unit1, Object.keys(list), list, defaults[0]);
    fillSelect(unit2, Object.keys(list), list, defaults[1]);
  }

  function setError(fieldId, errorId, message) {
    $(fieldId).classList.toggle('has-error', !!message);
    $(fieldId).querySelectorAll('input').forEach((i) => i.setAttribute('aria-invalid', message ? 'true' : 'false'));
    if (errorId) $(errorId).textContent = message || '';
  }
  function clearScaleErrors() {
    setError('capacityField', null, ''); setError('readabilityField', null, ''); $('scaleError').textContent = '';
  }

  function resetResult(message = 'Your result will appear here.') {
    clearTimeout(pending);
    resultPanel.classList.remove('is-loading');
    resultValue.innerHTML = '';
    resultEquation.textContent = message;
    copyBtn.disabled = true;
    lastCopyText = '';
    hasResult = false;
  }

  // Brief shimmer in the result area, then the value settles in.
  function showResult({ number, unit, equation, copy }, animate) {
    clearTimeout(pending);
    const render = () => {
      resultValue.innerHTML = '';
      const num = document.createElement('span');
      num.className = 'result-number';
      num.textContent = number;
      const sym = document.createElement('span');
      sym.className = 'result-unit';
      sym.textContent = unit;
      resultValue.append(num, sym);
      resultEquation.textContent = equation;
      resultPanel.classList.remove('is-loading');
      if (animate) { resultValue.classList.remove('settle'); void resultValue.offsetWidth; resultValue.classList.add('settle'); }
      lastCopyText = copy;
      copyBtn.disabled = false;
      hasResult = true;
      progress.dataset.state = 'done';
    };
    if (!animate || reduceMotion) return render();
    resultPanel.classList.add('is-loading');
    copyBtn.disabled = true;
    progress.dataset.state = 'loading';
    pending = setTimeout(render, 320);
  }

  // ---- Calculations ------------------------------------------------------
  function convertResult() {
    const cat = C.categories[currentCategory];
    const r = C.parseAmount(inputField.value, { allowNegative: !!cat.allowNegative });
    if (r.error) return { error: r.error };
    const from = cat.list[unit1.value], to = cat.list[unit2.value];
    const out = C.convert(currentCategory, r.value, unit1.value, unit2.value);
    if (out.error) return { error: out.error };
    const res = C.formatNumber(out.value, decimalsSel.value);
    const inp = C.formatNumber(r.value, 'auto', 15);
    return {
      number: res.display,
      unit: to.symbol,
      equation: `${inp.display} ${C.unitWord(from, r.value)} = ${res.display} ${C.unitWord(to, out.value)}`,
      copy: `${res.plain} ${to.symbol}`,
      key: [currentCategory, r.value, unit1.value, unit2.value, decimalsSel.value].join('|'),
      category: cat.label === 'Temp' ? 'Temperature' : cat.label
    };
  }

  function scaleResult() {
    const cap = C.parseAmount($('capacity').value);
    const rd = C.parseAmount($('readability').value);
    const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
    if (cap.error) return { error: 'Capacity: ' + lower(cap.error), field: 'capacity' };
    if (rd.error) return { error: 'Readability: ' + lower(rd.error), field: 'readability' };
    const cu = $('capacityUnit').value, ru = $('readabilityUnit').value;
    const out = C.scaleDivisions(cap.value, cu, rd.value, ru);
    if (out.error) return out;
    const m = C.categories.mass.list;
    const n = C.formatNumber(out.divisions, decimalsSel.value);
    const pct = C.formatNumber(out.stepPercent, 'auto', 3);
    const capTxt = `${C.formatNumber(cap.value, 'auto', 15).display} ${m[cu].symbol}`;
    const rdTxt = `${C.formatNumber(rd.value, 'auto', 15).display} ${m[ru].symbol}`;
    return {
      number: n.display,
      unit: out.divisions === 1 ? 'division' : 'divisions',
      equation: `${capTxt} ÷ ${rdTxt}. Each step is ${pct.display}% of capacity.`,
      copy: n.plain,
      key: ['scale', cap.value, cu, rd.value, ru, decimalsSel.value].join('|'),
      category: 'Scale'
    };
  }

  /** Runs the current tab. record=false re-renders without adding to history. */
  function run({ record = true, animate = true } = {}) {
    const isScale = currentCategory === 'scale';
    const r = isScale ? scaleResult() : convertResult();
    if (r.error) {
      if (isScale) {
        clearScaleErrors();
        setError(r.field === 'capacity' ? 'capacityField' : 'readabilityField', null, r.error);
        $('scaleError').textContent = r.error;
      } else {
        setError('amountField', 'inputError', r.error);
      }
      return resetResult('');
    }
    if (isScale) clearScaleErrors(); else setError('amountField', 'inputError', '');
    showResult(r, animate);
    if (record) addHistory(r);
  }

  // ---- History ----------------------------------------------------------
  const historyList = $('historyList'), historyEmpty = $('historyEmpty');
  const sheet = $('historySheet'), backdrop = $('historyBackdrop'), historyBtn = $('historyBtn');

  function addHistory(r) {
    history = C.addToHistory(history, {
      key: r.key, category: r.category, result: `${r.number} ${r.unit}`, equation: r.equation, copy: r.copy
    });
    store.set('history', history);
    if (!sheet.hidden) renderHistory();
  }

  function renderHistory() {
    historyList.innerHTML = '';
    history.forEach((h, i) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      const text = document.createElement('div');
      text.className = 'history-text';
      const top = document.createElement('div');
      top.className = 'history-result';
      top.textContent = h.result;
      const tag = document.createElement('span');
      tag.className = 'history-tag';
      tag.textContent = h.category;
      top.append(tag);
      const eq = document.createElement('div');
      eq.className = 'history-eq';
      eq.textContent = h.equation;
      text.append(top, eq);

      const btn = copyBtn.cloneNode(true);
      btn.removeAttribute('id');
      btn.disabled = false;
      btn.classList.remove('copied');
      btn.title = 'Copy';
      btn.setAttribute('aria-label', `Copy ${h.result}`);
      btn.dataset.index = String(i);
      li.append(text, btn);
      historyList.append(li);
    });
    historyEmpty.hidden = history.length > 0;
    $('clearHistoryBtn').hidden = history.length === 0;
  }

  historyList.addEventListener('click', (e) => {
    const btn = e.target.closest('.copy-btn');
    if (!btn) return;
    const h = history[Number(btn.dataset.index)];
    if (h) Promise.resolve(copyText(h.copy)).then(() => flashCopied(btn));
  });

  let lastFocus = null;
  function openHistory() {
    lastFocus = document.activeElement;
    renderHistory();
    sheet.hidden = false; backdrop.hidden = false;
    historyBtn.setAttribute('aria-expanded', 'true');
    $('closeHistoryBtn').focus();
  }
  function closeHistory() {
    sheet.hidden = true; backdrop.hidden = true;
    historyBtn.setAttribute('aria-expanded', 'false');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  historyBtn.addEventListener('click', () => (sheet.hidden ? openHistory() : closeHistory()));
  $('closeHistoryBtn').addEventListener('click', closeHistory);
  backdrop.addEventListener('click', closeHistory);
  $('clearHistoryBtn').addEventListener('click', () => {
    history = []; store.set('history', history); renderHistory(); $('closeHistoryBtn').focus();
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeHistory(); return; }
    if (e.key !== 'Tab') return;
    // Keep keyboard focus inside the open sheet.
    const f = Array.from(sheet.querySelectorAll('button')).filter((b) => !b.hidden && !b.disabled);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---- Keep on top ------------------------------------------------------
  const pinBtn = $('pinBtn');
  function setPinUI(on) {
    pinBtn.setAttribute('aria-pressed', String(on));
    pinBtn.classList.toggle('is-on', on);
    pinBtn.title = on ? 'Stop keeping on top' : 'Keep on top';
  }
  if (bridge && bridge.setPinned) {
    const saved = !!store.get('pinned', false);
    setPinUI(saved);
    if (saved) bridge.setPinned(true).then(setPinUI);
    pinBtn.addEventListener('click', () => {
      const next = pinBtn.getAttribute('aria-pressed') !== 'true';
      bridge.setPinned(next).then((on) => { setPinUI(on); store.set('pinned', on); });
    });
  } else {
    pinBtn.hidden = true; // only works inside the desktop app
  }

  // ---- Events ----------------------------------------------------------
  convertBtn.addEventListener('click', () => run());
  document.querySelectorAll('#mainPanel input, #mainPanel select').forEach((el) => {
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  });
  inputField.addEventListener('input', () => setError('amountField', 'inputError', ''));
  ['capacity', 'readability'].forEach((id) => $(id).addEventListener('input', clearScaleErrors));

  copyBtn.addEventListener('click', () => {
    if (!lastCopyText) return;
    Promise.resolve(copyText(lastCopyText)).then(() => flashCopied(copyBtn));
  });

  decimalsSel.value = String(store.get('decimals', 'auto'));
  if (!decimalsSel.value) decimalsSel.value = 'auto';
  decimalsSel.addEventListener('change', () => {
    store.set('decimals', decimalsSel.value);
    if (hasResult) run({ record: false, animate: false });
  });

  $('reverseBtn').addEventListener('click', (e) => {
    [unit1.value, unit2.value] = [unit2.value, unit1.value];
    e.currentTarget.classList.toggle('flipped');
    if (inputField.value.trim() !== '') run();
  });

  // Sliding white thumb behind the selected tab; follows the tab when the window resizes.
  const thumb = $('tabThumb');
  function moveThumb(instant) {
    const tab = tabs.find((t) => t.classList.contains('active'));
    if (instant) thumb.style.transition = 'none';
    thumb.style.width = tab.offsetWidth + 'px';
    thumb.style.height = tab.offsetHeight + 'px';
    thumb.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
    if (instant) { void thumb.offsetWidth; thumb.style.transition = ''; }
  }
  new ResizeObserver(() => moveThumb(true)).observe($('tabs'));

  function selectTab(tab) {
    if (tab.classList.contains('active')) return;
    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    moveThumb();
    currentCategory = tab.dataset.category;
    const isScale = currentCategory === 'scale';
    const cat = C.categories[currentCategory];
    $('convertPanel').hidden = isScale;
    $('scalePanel').hidden = !isScale;
    $('convertLabel').textContent = isScale ? 'Calculate' : 'Convert';
    $('resultLabel').textContent = isScale ? 'Scale divisions' : 'Result';

    setError('amountField', 'inputError', '');
    clearScaleErrors();
    if (!isScale) {
      populateUnits();
      inputField.value = '';
      if (cat.allowNegative) inputField.removeAttribute('min'); else inputField.min = '0';
    }
    resetResult(isScale ? 'Capacity divided by readability.' : undefined);

    const panel = $('mainPanel');
    panel.classList.remove('reveal'); void panel.offsetWidth; panel.classList.add('reveal');
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      selectTab(tab);
      (currentCategory === 'scale' ? $('capacity') : inputField).focus();
    });
    // Arrow keys move between tabs, as screen-reader and keyboard users expect.
    tab.addEventListener('keydown', (e) => {
      const cols = 4;
      const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -i, End: tabs.length - 1 - i };
      if (!(e.key in moves)) return;
      e.preventDefault();
      const next = tabs[(i + moves[e.key] + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });

  // ---- Start -----------------------------------------------------------
  populateUnits();
  fillSelect($('capacityUnit'), C.scaleUnits, C.categories.mass.list, 'kg');
  fillSelect($('readabilityUnit'), C.scaleUnits, C.categories.mass.list, 'g');

  function start() {
    moveThumb(true);
    document.body.classList.remove('is-booting');
    document.body.classList.add('is-ready');
    setTimeout(() => $('boot').remove(), 400);
    inputField.focus();
  }
  // Wait for the fonts so nothing shifts, with a short placeholder shimmer.
  Promise.all([document.fonts.ready, new Promise((r) => setTimeout(r, reduceMotion ? 0 : 650))]).then(start);
})();
