function json(data, status = 200) {
  return Response.json(data, {status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
const recordKey = 'trip/december-2026.json';
const allowedKinds = ['구경','교통','맛집','카페','쇼핑','숙소','항공','메모'];
const fields = ['id','day','time','kind','title','place','note','url'];
const textWithin = (value, size) => typeof value === 'string' && value.length <= size;
const validId = value => typeof value === 'string' && /^[a-z0-9-]{1,64}$/.test(value);
function validEntry(item) {
  return item && validId(item.id) && [12,13,14,15].includes(item.day) &&
    typeof item.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$|^$/.test(item.time) &&
    allowedKinds.includes(item.kind) && textWithin(item.title,100) && item.title.trim() &&
    textWithin(item.place,160) && textWithin(item.note,1600) && textWithin(item.url,600) &&
    (!item.url || /^https?:\/\//i.test(item.url));
}
async function openRecord(db) {
  const row = await db.prepare('SELECT version, body FROM trip_state WHERE id = ?').bind(recordKey).first();
  return row
    ? {data:{entries:JSON.parse(row.body),version:row.version},version:row.version}
    : {data:{entries:SEED,version:'initial'},version:null};
}
async function saveRecord(db, previousVersion, next) {
  const body = JSON.stringify(next.entries);
  const result = previousVersion === null
    ? await db.prepare('INSERT INTO trip_state (id, version, body) VALUES (?, ?, ?) ON CONFLICT(id) DO NOTHING')
      .bind(recordKey,next.version,body).run()
    : await db.prepare('UPDATE trip_state SET version = ?, body = ? WHERE id = ? AND version = ?')
      .bind(next.version,body,recordKey,previousVersion).run();
  return result.meta.changes === 1;
}
async function inviteHash(key) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest),byte => byte.toString(16).padStart(2,'0')).join('');
}
async function authorized(request, env) {
  const token = request.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{48})$/)?.[1];
  if (!token) return false;
  const expected = env.TRIP_INVITE_HASH ?? ROOM_HASH;
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) return false;
  return Boolean(expected) && await inviteHash(token) === expected;
}
async function trip(request, env) {
  if (!await authorized(request,env)) return json({error:'Invite required'},404);
  if (!env.DB) return json({error:'Storage unavailable'},503);
  if (request.method === 'GET') return json((await openRecord(env.DB)).data);
  if (request.method !== 'POST') return json({error:'Method not allowed'},405);
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({error:'JSON required'},415);
  const raw = await request.text();
  if (raw.length > 9500) return json({error:'Request too large'},413);
  let payload;
  try { payload = JSON.parse(raw); } catch { return json({error:'Invalid request'},400); }
  const {operation,item,previous} = payload ?? {};
  if (!['upsert','remove'].includes(operation) || !validId(item?.id) ||
      (operation === 'upsert' && !validEntry(item)) ||
      (previous !== null && (!validEntry(previous) || previous.id !== item.id)) ||
      (operation === 'remove' && !previous)) return json({error:'Invalid entry'},400);
  const clean = operation === 'upsert' ? Object.fromEntries(fields.map(key => [key,item[key]])) : null;
  for (let retry = 0; retry < 5; retry++) {
    const {data,version} = await openRecord(env.DB);
    const current = data.entries.find(entry => entry.id === item.id) ?? null;
    if ((!clean && !current) || (clean && current && fields.every(key => clean[key] === current[key]))) return json(data);
    if ((current === null) !== (previous === null) ||
        (current && fields.some(key => current[key] !== previous[key]))) return json({error:'Entry changed'},409);
    if (!current && data.entries.length >= 150) return json({error:'Trip is full'},422);
    const entries = data.entries.filter(entry => entry.id !== item.id);
    if (clean) entries.push(clean);
    const next = {entries,version:crypto.randomUUID()};
    if (await saveRecord(env.DB,version,next)) return json(next);
  }
  return json({error:'Try again'},503);
}
const resources = {'/':[PAGE,'text/html; charset=utf-8'],'/app.js':[CLIENT,'text/javascript; charset=utf-8'],'/sw.js':[SERVICE_WORKER,'text/javascript; charset=utf-8']};
export default {
  async fetch(request,env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/trip') return trip(request,env).catch(() => json({error:'Storage unavailable'},503));
    if (!Object.hasOwn(resources,path)) return new Response('Not found',{status:404});
    if (!['GET','HEAD'].includes(request.method)) return new Response(null,{status:405});
    const [body,type] = resources[path];
    return new Response(request.method === 'HEAD' ? null : body,{headers:{
      'Content-Type':type,'Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"
    }});
  }
};
