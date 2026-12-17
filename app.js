(() => {
  'use strict';
  const data = window.OGE_TASKS ?? [];
  const key = 'oge-rus-19083181:v1';
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let storageOK = true;
  function read() {
    try {
      const o = JSON.parse(localStorage.getItem(key) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch { storageOK = false; return {}; }
  }
  const state = read();
  const views = new Map();
  const nonempty = s => typeof s === 'string' && s.trim() !== '';
  const get = n => state[n] && typeof state[n] === 'object' ? state[n] : (state[n] = {});
  function persist() {
    try { localStorage.setItem(key, JSON.stringify(state)); }
    catch { storageOK = false; }
  }
  function progress() {
    const count = data.filter(t => nonempty(get(t.n).saved)).length;
    $('count').textContent = 'Сохранено ' + count + ' из ' + data.length;
    $('meter').value = count;
    for (const [n,v] of views) {
      const s = nonempty(get(n).saved) ? 'saved' : '';
      v.nav.dataset.state = s;
      v.nav.setAttribute('aria-label', 'Задание ' + n + (s ? ', ответ сохранён' : ''));
    }
  }
  function feedback(v, text, tone = '') {
    v.feedback.textContent = text;
    v.feedback.dataset.tone = tone;
  }
  function checkFormat(t, val) {
    if (!nonempty(val)) return '';
    const s = val.trim();
    if (t.mode === 'text') {
      return /^[а-яё]+$/iu.test(s) ? '' : 'Введите одно слово русскими буквами, без пробелов.';
    }
    const max = t.maxDigit ?? 9;
    if (!/^\d+$/.test(s) || [...s].some(c => Number(c) < 1 || Number(c) > max)) {
      return 'Введите цифры от 1 до ' + max + ' подряд, без пробелов и других символов.';
    }
    if (new Set(s).size !== s.length) return 'Не повторяйте цифры в ответе.';
    return '';
  }
  const norm = (t,s) => t.mode === 'text' ? s.trim().toLocaleLowerCase('ru').replace(/ё/g,'е') :
    t.mode === 'ordered' ? s.trim() : [...s.trim()].sort().join('');
  function hideReview() { $('review').hidden = true; $('finish-status').textContent = ''; progress(); }
  for (const t of data) {
    const id = 'task-' + t.n;
    const nav = el('a', String(t.n)); nav.href = '#' + id;
    const navLi = el('li'); navLi.append(nav); $('index').append(navLi);
    const card = el('article',undefined,'task'); card.id = id;
    const head = el('div',undefined,'task-head');
    const number = el('span', '№' + t.n,'num'); number.setAttribute('aria-hidden','true');
    const caption = el('div');
    const title = el('h2',t.title); title.id = id + '-title'; title.setAttribute('aria-label','Задание ' + t.n + '. ' + t.title);
    const instruction = el('p',t.hint || (t.mode === 'text' ? 'Ответ — одно слово.' : 'Запишите цифры подряд, без пробелов.'));
    caption.append(title,instruction); head.append(number,caption); card.append(head);
    function marked(text, phrase) {
      const fragment = document.createDocumentFragment(), at = phrase ? text.indexOf(phrase) : -1;
      if (at < 0) { fragment.append(text); return fragment; }
      fragment.append(text.slice(0,at),el('strong',phrase),text.slice(at+phrase.length));
      return fragment;
    }
    const condition = el('div',undefined,'condition');
    const prompt = el('p',undefined,'prompt');
    prompt.append(marked(t.prompt,t.emphasis)); condition.append(prompt);
    const reading = window.OGE_READINGS?.[t.reading];
    if (reading) {
      const box = el('details',undefined,'source-reading');
      box.open = t.n !== 3;
      box.append(el('summary',reading.label));
      const body = el('div',undefined,'reading-body');
      for (const paragraph of reading.paragraphs) body.append(el('p',paragraph));
      box.append(body); condition.append(box);
    }
    if (t.example) {
      const example = el('p',undefined,'example');
      example.append(el('em',t.example)); condition.append(example);
    }
    if (t.options?.length) {
      const list = el('ol',undefined,'options');
      for (const option of t.options) {
        const li = el('li');
        li.append(marked(option,t.boldFirst ? option.split(' — ')[0] : ''));
        list.append(li);
      }
      condition.append(list);
    }
    card.append(condition);
    const entry = el('div',undefined,'entry'), row = el('div',undefined,'row');
    const label = el('label','Ответ на задание ' + t.n); label.htmlFor = 'answer-' + t.n;
    const inp = el('input'); inp.type = 'text'; inp.id = label.htmlFor; inp.autocomplete = 'off'; inp.spellcheck = false; inp.autocapitalize = 'none'; inp.inputMode = t.mode === 'text' ? 'text' : 'numeric'; inp.maxLength = t.mode === 'text' ? 100 : 30;
    inp.value = String(get(t.n).draft ?? get(t.n).saved ?? '').slice(0,inp.maxLength);
    const save = el('button','Сохранить','secondary'); save.type = 'button'; save.setAttribute('aria-label','Сохранить ответ на задание ' + t.n);
    const msg = el('p',undefined,'micro'); msg.id = id + '-message'; msg.setAttribute('aria-live','polite'); inp.setAttribute('aria-describedby',msg.id);
    row.append(inp,save); entry.append(label,row,msg); card.append(entry); $('tasks').append(card);
    const v = {nav,inp,feedback:msg}; views.set(t.n,v);
    function saveResponse() {
      const value = inp.value.trim(), err = checkFormat(t,value);
      if (err) { inp.setAttribute('aria-invalid','true'); feedback(v,err,'error'); inp.focus(); return; }
      inp.removeAttribute('aria-invalid'); hideReview();
      get(t.n).draft = get(t.n).saved = value; inp.value = value; persist(); progress();
      feedback(v, !storageOK ? 'Браузер заблокировал сохранение между сеансами.' : value ? 'Ответ сохранён.' : 'Ответ очищен.', value ? 'good' : '');
    }
    inp.addEventListener('input', () => {
      get(t.n).draft = inp.value;
      inp.removeAttribute('aria-invalid'); persist(); hideReview();
      feedback(v, 'Изменения не проверены.');
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveResponse(); } });
    save.addEventListener('click',saveResponse);
    if (nonempty(get(t.n).saved) && get(t.n).saved === inp.value) feedback(v,'Ответ сохранён.','good');
  }
  $('meter').max = data.length || 1;
  $('work').addEventListener('submit',e => {
    e.preventDefault();
    let invalid, correct = 0, missing = 0;
    const outcomes = [];
    for (const t of data) {
      const v = views.get(t.n), value = v.inp.value.trim(), err = checkFormat(t,value);
      if (err) { v.inp.setAttribute('aria-invalid','true'); feedback(v,err,'error'); invalid ??= v.inp; }
      else { v.inp.removeAttribute('aria-invalid'); }
      const skipped = !nonempty(value), right = !skipped && t.answer.some(a => norm(t,a) === norm(t,value));
      outcomes.push({t,v,value,skipped,right});
      if (right) correct++;
      if (skipped) missing++;
    }
    if (invalid) {
      $('finish-status').textContent = 'Исправьте формат отмеченных ответов.';
      invalid.focus(); return;
    }
    $('results').replaceChildren();
    for (const {t,v,value,skipped,right} of outcomes) {
      get(t.n).saved = get(t.n).draft = value;
      const label = skipped ? 'Без ответа' : right ? 'Верно' : 'Неверно';
      const cls = skipped ? '' : right ? 'right' : 'wrong';
      feedback(v,label,skipped ? '' : right ? 'good' : 'error');
      const li = el('li'), a = el('a','№' + t.n + ' · ' + t.title); a.href = '#task-' + t.n;
      li.append(a,el('span',label + (value ? ' · ' + value : ''),cls)); $('results').append(li);
    }
    persist(); progress();
    for (const {v,right,skipped} of outcomes) if (!skipped) v.nav.dataset.state = right ? 'right' : 'wrong';
    $('score').textContent = correct + ' из ' + data.length + ' верно';
    $('summary').textContent = 'Неверно: ' + (data.length - correct - missing) + ' · Без ответа: ' + missing;
    $('review').hidden = false; $('score').focus();
  });
  const reset = () => {
    if (data.some(t => nonempty(views.get(t.n).inp.value)) && !confirm('Очистить все ответы и начать заново?')) return;
    for (const t of data) {
      delete state[t.n];
      const v = views.get(t.n); v.inp.value = ''; v.inp.removeAttribute('aria-invalid'); feedback(v,'');
    }
    persist(); hideReview(); $('results').replaceChildren(); views.get(data[0]?.n)?.inp.focus();
  };
  $('clear').addEventListener('click',reset); $('again').addEventListener('click',reset);
  progress();
})();
