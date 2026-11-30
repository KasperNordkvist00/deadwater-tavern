// Deadwater Tavern rooms: a small presence relay for online tables.
// Each open page keeps one presence object per table (name, character, public key, moves; the host's also holds the game state).
// POST /api/room {code, peer, presence}      -> store this page's presence
// POST /api/room {code, peer, leave: true}   -> remove it
// GET  /api/room?code=reef42                 -> everyone at the table seen in the last 20 seconds
// Hands are encrypted in the browser for each player, so this relay never sees anyone's cards.
import { getStore } from '@netlify/blobs';

const TTL_MS = 20000, MAX_BYTES = 6000, MAX_PEERS = 12;
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const cleanCode = c => String(c || '').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 48);
const cleanPeer = p => String(p || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 32);

export function makeHandler(store) {
  return async (req) => {
    const s = store(), now = Date.now();
    if (req.method === 'GET') {
      const code = cleanCode(new URL(req.url).searchParams.get('code'));
      if (!code) return json({ error: 'missing code' }, 400);
      const { blobs } = await s.list({ prefix: `r/${code}/` });
      const peers = [];
      await Promise.all(blobs.slice(0, 40).map(async ({ key }) => {
        const v = await s.get(key, { type: 'json' });
        if (!v || now - v.t > TTL_MS) { await s.delete(key).catch(() => {}); return; }
        peers.push({ peer: key.split('/').pop(), presence: v.presence, t: v.t });
      }));
      peers.sort((a, b) => a.t - b.t);
      return json({ peers: peers.slice(0, MAX_PEERS), now });
    }
    if (req.method !== 'POST') return json({ error: 'GET or POST only' }, 405);
    let b; try { b = JSON.parse(await req.text()); } catch { return json({ error: 'bad json' }, 400); }
    const code = cleanCode(b.code), peer = cleanPeer(b.peer);
    if (!code || !peer) return json({ error: 'missing code or peer' }, 400);
    const key = `r/${code}/${peer}`;
    if (b.leave) { await s.delete(key).catch(() => {}); return json({ ok: true }); }
    const presence = b.presence && typeof b.presence === 'object' && !Array.isArray(b.presence) ? b.presence : {};
    if (JSON.stringify(presence).length > MAX_BYTES) return json({ error: 'presence too large' }, 413);
    await s.setJSON(key, { presence, t: now });
    return json({ ok: true, now });
  };
}

export default makeHandler(() => getStore({ name: 'deadwater-rooms', consistency: 'strong' }));
export const config = { path: '/api/room' };
