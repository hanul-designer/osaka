import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {createHash, randomBytes} from 'node:crypto';
import {stickerImages} from './stickers.mjs';
import {tripIcons} from './icons.mjs';
const root = new URL('./', import.meta.url);
const read = path => readFile(new URL(path,root),'utf8');
const write = (path, body, options) => writeFile(new URL(path,root),body,options);
const forCloudflare = process.argv.includes('--cloudflare');
async function readOptional(path) {
  try { return await read(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}
async function getLocalInviteHash() {
  let room = (await readOptional('.invite'))?.trim();
  if (room === undefined) {
    room = randomBytes(24).toString('hex');
    await write('.invite',room,{flag:'wx',mode:0o600});
  }
  if (!/^[a-f0-9]{48}$/.test(room)) throw new Error('Invalid invite');
  return createHash('sha256').update(room).digest('hex');
}
const hash = forCloudflare ? '' : await getLocalInviteHash();
const [template,clientSource,sw,worker,posterCss,seedText,manifest] = await Promise.all([
  ...['site/index.html','site/app.js','site/sw.js','worker.mjs','site/poster.css'].map(read),
  forCloudflare ? null : readOptional('seed.json'),
  forCloudflare ? null : readOptional('.openai/hosting.json'),
]);
const client = 'const TRIP_ICONS = ' + JSON.stringify(tripIcons) + ';\n' + clientSource;
const page = template.replace('</style>', () => posterCss + '</style>')
  .replace(/STICKER_(MASCOT|DEER|TRAM|PLANE|SNACK)/g, (_,name) => stickerImages[name.toLowerCase()]);
const seed = JSON.parse(seedText ?? '[]');
if (!Array.isArray(seed)) throw new Error('seed.json must contain an array of trip entries');
const dayLabels = {
  12: '12/12 토요일 · 간사이공항과 난바',
  13: '12/13 일요일 · 나라와 우메다',
  14: '12/14 월요일 · 마쓰다초와 난바',
  15: '12/15 화요일 · 고베공항',
};
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const previewSections = Object.entries(dayLabels).map(([day,label]) => {
  const cards = seed.filter(item => item.day === Number(day)).map(item => {
    const steps = item.note.split(/[|\n]/).filter(Boolean).map(step => '<li>' + escapeHtml(step.trim()) + '</li>').join('');
    const source = /^https?:\/\//i.test(item.url) ? '<p><a href="' + escapeHtml(item.url) + '">공식 안내</a></p>' : '';
    return '<article class="card preview-card" id="preview-' + escapeHtml(item.id) + '">' +
      '<div class="preview-heading"><time>' + escapeHtml(item.time) + '</time>' + (tripIcons[item.kind] ?? tripIcons['메모']) + '<h3>' + escapeHtml(item.title) + '</h3></div>' +
      (item.place ? '<p class="place">' + escapeHtml(item.place) + '</p>' : '') +
      '<ol class="steps">' + steps + '</ol>' + source + '</article>';
  }).join('\n');
  return '<section class="preview-day" id="day-' + day + '"><h2>' + escapeHtml(label) + '</h2>' + cards + '</section>';
});
const previewNav = Object.keys(dayLabels).map(day => '<a href="#day-' + day + '">12/' + day + '</a>').join(' · ');
const preview = '<main id="offline-preview"><nav aria-label="날짜별 일정">' + previewNav + '</nav>' +
  '<p class="preview-instructions">편집하려면 이 파일을 내려받아 브라우저에서 열어 주세요.</p>' +
  previewSections.join('\n') + '</main>';
const offlinePage = page
  .replace('id="cover" class="station" aria-label="여행 표지" hidden', 'id="cover" class="station" aria-label="여행 표지"')
  .replace('</style>', '.preview-day{margin:24px 0;scroll-margin-top:15px}.preview-day h2{margin-bottom:10px}.preview-card{padding:12px 14px;margin:9px 0}.preview-heading{display:flex;align-items:baseline;gap:12px;margin-bottom:8px}.preview-heading h3{font-size:1rem;margin:0}.preview-instructions{margin:10px 0;color:var(--muted)}</style>')
  .replace('<div id="gate"', () => preview + '\n<div id="gate"')
  .replace('<script src="/app.js" defer></script>', () => '<script>window.TRIP_LOCAL=' + JSON.stringify(seed).replaceAll('<','\\u003c') + ';\n' + client + '</script>');
await mkdir(new URL('dist/server/',root),{recursive:true});
await write('dist/server/index.js',[
  ['PAGE',page],['CLIENT',client],['SERVICE_WORKER',sw],['SEED',seed],['ROOM_HASH',hash]
].map(([name,value]) => 'const ' + name + ' = ' + JSON.stringify(value) + ';').join('\n') + '\n' + worker);
if (!forCloudflare) {
  const insert = "INSERT INTO trip_state (id, version, body) VALUES ('trip/december-2026.json', 'initial', '"
    + JSON.stringify(seed).replaceAll("'","''") + "') ON CONFLICT(id) DO NOTHING;";
  await Promise.all([
    write('offline.html',offlinePage),
    write('dist/trip-bootstrap.json',JSON.stringify({entries:seed,version:'initial'},null,2)),
    write('dist/trip-bootstrap.sql',insert + '\n'),
  ]);
}
if (manifest) {
  await mkdir(new URL('dist/.openai/',root),{recursive:true});
  await write('dist/.openai/hosting.json',manifest);
}
