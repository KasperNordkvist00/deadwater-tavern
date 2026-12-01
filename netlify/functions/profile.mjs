// Deadwater Tavern profiles: save your progress and load it on another device with a profile code.
// POST /api/profile {code?, pid, data}  -> {code}   (no code: a new profile is created)
// GET  /api/profile?code=ABCD-EFGH-JKLM -> {pid, data}
// The code works like a password: anyone who has it can load and overwrite that profile.
import { getStore } from '@netlify/blobs';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
const fmt = c => c.match(/.{1,4}/g).join('-');
const newCode = () => { const b = crypto.getRandomValues(new Uint8Array(12)); return [...b].map(x => ALPHA[x % ALPHA.length]).join(''); };

export default async (req) => {
  const s = getStore({ name: 'deadwater-profiles', consistency: 'strong' });
  if (req.method === 'GET') {
    const code = cleanCode(new URL(req.url).searchParams.get('code'));
    if (code.length !== 12) return json({ error: 'That code is not valid.' }, 400);
    const p = await s.get('p-' + code, { type: 'json' });
    if (!p) return json({ error: 'No profile with that code.' }, 404);
    return json({ code: fmt(code), pid: p.pid, data: p.data });
  }
  if (req.method !== 'POST') return json({ error: 'GET or POST only' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const pid = String(b.pid || '').replace(/[^a-z0-9]/g, '').slice(0, 16);
  if (!pid || !b.data || typeof b.data !== 'object') return json({ error: 'missing data' }, 400);
  if (JSON.stringify(b.data).length > 20000) return json({ error: 'profile too large' }, 413);
  let code = cleanCode(b.code);
  if (code.length === 12) {
    const old = await s.get('p-' + code, { type: 'json' });
    if (old && old.pid !== pid) return json({ error: 'That code belongs to another profile.' }, 403);
  } else {
    do { code = newCode(); } while (await s.get('p-' + code));
  }
  await s.setJSON('p-' + code, { pid, data: b.data, t: Date.now() });
  return json({ code: fmt(code) });
};

export const config = { path: '/api/profile' };
