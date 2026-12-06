const q = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const dates = {12:['토','난바'],13:['일','나라 · 우메다'],14:['월','마쓰다초 · 난바'],15:['화','고베공항']};
const bundled = window.TRIP_LOCAL;
const localMode = Array.isArray(bundled);
const room = /^#[a-f0-9]{48}$/.test(location.hash) ? location.hash.slice(1) : '';
const cacheKey = 'trip-footnotes:' + (localMode ? 'local' : room);
const dlg = q('#editor');
const form = q('#edit-form');
let entries = null, view = 'schedule', day = 12, filter = '', editing = null, version = null, toastTimer, readNumber = 0, saving = false;
const endpoint = '/api/trip';
const auth = {Authorization:'Bearer ' + room};
function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content !== undefined) element.textContent = content;
  if (className) element.className = className;
  return element;
}
function cache(data) {
  try { localStorage.setItem(cacheKey, JSON.stringify(data)); } catch {}
}
function cached() {
  try { const data = JSON.parse(localStorage.getItem(cacheKey)); return Array.isArray(data) ? data : null; } catch { return null; }
}
function announce(message) {
  const toast = q('#toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
}
async function copy(value, label) {
  try { await navigator.clipboard.writeText(value); announce(label); }
  catch { window.prompt('길게 눌러 복사해 주세요', value); }
}
function press(selector, value) {
  for (const button of all(selector)) button.setAttribute('aria-pressed', String(Object.values(button.dataset)[0] === String(value)));
}
function safeLink(label, url) {
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (!['https:','http:'].includes(parsed.protocol)) return null;
  const a = node('a',label);
  a.href = parsed.href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function button(label, callback) {
  const element = node('button',label,'quiet');
  element.type = 'button';
  element.addEventListener('click',callback);
  return element;
}
function render() {
  if (!entries) return;
  q('#cover').hidden = false;
  q('#workspace').hidden = false;
  q('#gate').hidden = true;
  q('#share').hidden = localMode;
  q('#days').hidden = view === 'food';
  q('#filters').hidden = view !== 'food';
  const stayLink = safeLink('호텔 공식 약도',entries.find(item => item.kind === '숙소' && item.url)?.url);
  q('#stay-link').replaceChildren(...(stayLink ? [stayLink] : []));
  const heading = view === 'food' ? '먹고 싶은 곳' : (view === 'transit' ? '12/' + day + ' 이동 순서' : dates[day][1] + ' 일정');
  q('#heading').textContent = heading;
  press('[data-tab]',view); press('[data-day]',day); press('[data-filter]',filter);
  const root = q('#list');
  const opened = new Set([...root.querySelectorAll('details[open]')].map(detail => detail.dataset.id));
  root.replaceChildren();
  const selection = entries.filter(item => {
    if (view === 'food') return ['맛집','카페'].includes(item.kind) && (!filter || item.kind === filter);
    return item.day === day && (view !== 'transit' || ['교통','숙소','항공'].includes(item.kind));
  }).sort((a,b) => a.day - b.day || (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title,'ko'));
  for (const item of selection) {
    const card = node('details',undefined,'card');
    card.dataset.kind = item.kind;
    card.dataset.id = item.id;
    card.open = opened.has(item.id);
    const summary = node('summary');
    const title = node('span');
    const kind = node('span',undefined,'kind');
    const illustration = node('span');
    illustration.innerHTML = TRIP_ICONS[item.kind] ?? TRIP_ICONS['메모'];
    kind.append(illustration.firstElementChild,node('span',view === 'food' ? '12/' + item.day + ' · ' + item.kind : item.kind));
    title.append(kind,node('strong',item.title));
    summary.append(node('time',item.time || '미정'),title);
    const body = node('div',undefined,'body');
    if (item.place) body.append(node('p',item.place,'place'));
    const steps = item.note.split(/[|\n]/).map(s => s.trim()).filter(Boolean);
    if (steps.length) {
      const detail = node(steps.length > 1 ? 'ol' : 'div',undefined,'steps');
      for (const step of steps) detail.append(node(steps.length > 1 ? 'li' : 'p',step));
      body.append(detail);
    }
    const actions = node('div',undefined,'actions');
    if (item.place) {
      const map = safeLink('지도 열기','https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(item.place));
      actions.append(button('장소명 복사',() => copy(item.place,'장소명을 복사했어요')),map);
    }
    const official = safeLink('안내 링크',item.url);
    if (official) actions.append(official);
    const edit = button('편집',() => openEditor(item));
    edit.classList.add('edit-action');
    actions.append(edit);
    const remove = button('삭제',() => removeEntry(item));
    remove.classList.add('danger');
    remove.setAttribute('aria-label',item.title + ' 일정 삭제');
    actions.append(remove);
    body.append(actions);
    card.append(summary,body);
    root.append(card);
  }
  if (!selection.length) root.append(node('p','아직 항목이 없어요. + 추가로 채워보세요.','notice'));
  const offlinePreview = q('#offline-preview');
  if (offlinePreview) offlinePreview.hidden = true;
}
function openEditor(item) {
  if (saving) return;
  editing = item;
  form.reset();
  q('#form-title').textContent = item ? '일정 편집' : '일정 추가';
  q('#remove').hidden = !item;
  q('#form-status').textContent = '';
  const values = item ?? {day,kind:view === 'food' ? filter || '맛집' : view === 'transit' ? '교통' : '구경'};
  for (const key of ['title','day','time','kind','place','note','url']) {
    if (values[key] !== undefined) form.elements.namedItem(key).value = values[key];
  }
  updateEditorViewport();
  dlg.showModal();
  q('.sheet-fields').scrollTop = 0;
  form.elements.namedItem('title').focus({preventScroll:true});
}
function keepEditorFieldVisible() {
  if (!dlg.open) return;
  const fields = q('.sheet-fields');
  const active = document.activeElement;
  if (!fields.contains(active)) return;
  const area = fields.getBoundingClientRect();
  const target = active.getBoundingClientRect();
  if (target.bottom > area.bottom - 12) fields.scrollTop += target.bottom - area.bottom + 12;
  else if (target.top < area.top + 12) fields.scrollTop -= area.top - target.top + 12;
}
function updateEditorViewport() {
  const viewport = window.visualViewport;
  dlg.style.setProperty('--editor-viewport-height',(viewport?.height ?? window.innerHeight) + 'px');
  dlg.style.setProperty('--editor-viewport-top',(viewport?.offsetTop ?? 0) + 'px');
  if (dlg.open) requestAnimationFrame(keepEditorFieldVisible);
}
window.visualViewport?.addEventListener('resize',updateEditorViewport);
window.visualViewport?.addEventListener('scroll',updateEditorViewport);
window.addEventListener('resize',updateEditorViewport);
form.addEventListener('focusin',() => requestAnimationFrame(keepEditorFieldVisible));
async function refresh() {
  if (localMode || !room || saving) return;
  const number = ++readNumber;
  try {
    const response = await fetch(endpoint,{headers:auth,cache:'no-store'});
    if (!response.ok) throw new Error(response.status === 404 ? '초대 링크를 다시 확인해 주세요.' : '연결을 확인해 주세요.');
    const data = await response.json();
    if (number !== readNumber || saving) return;
    const changed = data.version !== version;
    entries = data.entries; version = data.version; cache(entries);
    if (changed) render();
    q('#status').textContent = '공유 일정 · 연결됨';
  } catch (error) {
    if (number !== readNumber) return;
    q('#status').textContent = entries ? '오프라인 · 마지막으로 확인한 일정' : error.message;
  }
}
function removeEntry(item) {
  if (!item || saving || !confirm('“' + item.title + '” 일정을 삭제할까요?')) return;
  void write('remove',{id:item.id},item);
}
async function write(operation, item, previous = editing) {
  if (saving) return;
  saving = true;
  ++readNumber;
  q('#save').disabled = q('#remove').disabled = q('#cancel').disabled = true;
  q('#form-status').textContent = '저장 중…';
  try {
    if (localMode) {
      entries = entries.filter(entry => entry.id !== item.id);
      if (operation === 'upsert') entries.push(item);
    } else {
      const response = await fetch(endpoint,{method:'POST',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({operation,item,previous})});
      if (response.status === 409) throw new Error('친구가 이 항목을 먼저 수정했어요. 최신 내용을 확인하고 다시 시도해 주세요.');
      if (!response.ok) throw new Error('저장할 수 없어요. 연결을 확인하고 다시 시도해 주세요.');
      const data = await response.json();
      entries = data.entries; version = data.version;
    }
    cache(entries);
    if (operation === 'upsert') day = item.day;
    if (dlg.open) dlg.close();
    render();
    announce(operation === 'remove' ? '일정을 삭제했어요' : '일정을 저장했어요');
  } catch (error) {
    const message = error.message || '연결이 끊겼어요. 다시 시도해 주세요.';
    if (dlg.open) q('#form-status').textContent = message;
    else announce(message);
  } finally {
    saving = false;
    q('#save').disabled = q('#remove').disabled = q('#cancel').disabled = false;
  }
}
for (const [key,[weekday,label]] of Object.entries(dates)) {
  const choice = node('button','12/' + key + ' ' + weekday);
  choice.dataset.day = key;
  choice.append(node('span',label));
  choice.addEventListener('click',() => { day = Number(key); render(); });
  q('#days').append(choice);
}
for (const b of all('[data-tab]')) b.addEventListener('click',() => { view = b.dataset.tab; render(); });
for (const b of all('[data-filter]')) b.addEventListener('click',() => { filter = b.dataset.filter; render(); });
q('#share').addEventListener('click',() => copy(location.href,'초대 링크를 복사했어요. 받은 사람이 편집할 수 있어요.'));
q('#add').addEventListener('click',() => openEditor(null));
q('#cancel').addEventListener('click',() => dlg.close());
q('#close')?.addEventListener('click',() => { if (!saving) dlg.close(); });
dlg.addEventListener('cancel',event => { if (saving) event.preventDefault(); });
q('#remove').addEventListener('click',() => removeEntry(editing));
form.addEventListener('submit',event => {
  event.preventDefault();
  const draft = Object.fromEntries(new FormData(form));
  draft.title = draft.title.trim();
  if (!draft.title) { q('#form-status').textContent = '일정 이름을 입력해 주세요.'; return; }
  const id = editing?.id ?? (globalThis.crypto?.randomUUID?.() ?? ('item-' + Date.now().toString(36) + Math.random().toString(36).slice(2)));
  void write('upsert',{id,day:Number(draft.day),time:draft.time,kind:draft.kind,title:draft.title,place:draft.place.trim(),note:draft.note.trim(),url:draft.url.trim()});
});
if (localMode) {
  entries = cached() ?? bundled;
  q('#status').textContent = '이 기기에서만 편집하는 사본';
  render();
} else if (room) {
  entries = cached();
  q('#status').textContent = '일정을 불러오는 중…';
  render();
  void refresh();
  setInterval(() => { if (!document.hidden && !dlg.open) void refresh(); },10000);
  document.addEventListener('visibilitychange',() => { if (!document.hidden && !dlg.open) void refresh(); });
  window.addEventListener('online',refresh);
  window.addEventListener('offline',() => { q('#status').textContent = '오프라인 · 마지막으로 확인한 일정'; });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
} else {
  q('#gate').hidden = false;
}
