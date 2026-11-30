import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from './dist/server/index.js';
const room = (await readFile(new URL('.invite',import.meta.url),'utf8')).trim();
const offline = await readFile(new URL('offline.html',import.meta.url),'utf8');
const bootstrap = JSON.parse(await readFile(new URL('dist/trip-bootstrap.json',import.meta.url),'utf8'));
const staticPage = offline.split('<script>')[0];
assert.equal((staticPage.match(/class="card preview-card"/g) ?? []).length,bootstrap.entries.length);
assert.equal((staticPage.match(/<svg class="trip-icon"/g) ?? []).length,bootstrap.entries.length);
for (const day of [12,13,14,15]) assert.match(staticPage,new RegExp('id="day-' + day + '"'));
assert.doesNotMatch(staticPage,/<main id="offline-preview" hidden/);
assert.match(staticPage,/<section id="cover" class="ticket" aria-label="여행 표지">/);
assert.match(staticPage,/alt="신나게 달려가는 타코야키 손그림"/);
assert.equal((staticPage.match(/data:image\/png;base64,/g) ?? []).length,5);
assert.doesNotMatch(staticPage,/STICKER_(MASCOT|DEER|TRAM|PLANE|SNACK)/);
let object = null;
let counter = 0;
const env = {BUCKET:{
  async get() {
    const snapshot = object;
    return snapshot ? {etag:snapshot.etag,json:async () => JSON.parse(snapshot.body)} : null;
  },
  async put(key,body,{onlyIf}) {
    if (object ? onlyIf.etagMatches !== object.etag : onlyIf.get?.('If-None-Match') !== '*') return null;
    object = {body,etag:String(++counter)};
    return object;
  }
}};
const call = (path,payload,token = room) => worker.fetch(new Request('https://trip.test'+path,{
  method:payload ? 'POST' : 'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:payload ? JSON.stringify(payload) : undefined
}),env);
assert.equal((await call('/api/trip',null,'invalid')).status,404);
assert.equal((await call('/')).status,200);
assert.equal((await call('/app.js')).status,200);
assert.equal((await call('/sw.js')).status,200);
const initial = await (await call('/api/trip')).json();
assert.deepEqual(initial,bootstrap);
const remoteKey = '1'.repeat(48);
env.TRIP_INVITE_KEY = remoteKey;
assert.equal((await call('/api/trip')).status,404);
assert.equal((await call('/api/trip',null,remoteKey)).status,200);
delete env.TRIP_INVITE_KEY;
const make = id => ({id,day:13,time:'09:00',kind:'맛집',title:'테스트',place:'Test',note:'',url:''});
const first = make('test-1'), second = make('test-2');
const upsert = (item,previous = null) => call('/api/trip',{operation:'upsert',item,previous});
const writes = await Promise.all([upsert(first),upsert(second)]);
assert.deepEqual(writes.map(r => r.status),[200,200]);
assert.equal((await (await call('/api/trip')).json()).entries.length,bootstrap.entries.length + 2);
assert.equal((await upsert({...first,title:'수정'},first)).status,200);
assert.equal((await upsert({...first,title:'충돌'},first)).status,409);
assert.equal((await call('/api/trip',{operation:'remove',item:{id:second.id},previous:second})).status,200);
const result = await (await call('/api/trip')).json();
assert.equal(result.entries.find(i=>i.id===first.id).title,'수정');
assert.equal(result.entries.some(i=>i.id===second.id),false);
console.log('PASS: gated read, two simultaneous adds, edit conflict, deletion, shell and offline routes');
