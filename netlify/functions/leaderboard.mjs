// Deadwater Tavern leaderboard: most wins first, then the best win rate.
// GET  /api/leaderboard                          -> { top: [{pid,name,coins,wins,games}] }
// POST /api/leaderboard {pid,name,coins,wins,games} -> stores this player's latest standing
import { getStore } from '@netlify/blobs';

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.\-']/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const cleanPid = p => String(p || '').replace(/[^a-z0-9]/g, '').slice(0, 16);
const int = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));

export default async (req) => {
  const s = getStore({ name: 'deadwater-leaderboard', consistency: 'strong' });
  const board = (await s.get('board', { type: 'json' })) || {};
  if (req.method === 'GET') {
    // ranked by wins, then by win rate: coins are spent in the shop, so they do not count
    const rate = e => e.games ? e.wins / e.games : 0;
    const top = Object.entries(board).map(([pid, e]) => ({ pid, ...e })).sort((a, b) => b.wins - a.wins || rate(b) - rate(a) || a.games - b.games).slice(0, 20);
    return json({ top });
  }
  if (req.method !== 'POST') return json({ error: 'GET or POST only' }, 405);
  let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const pid = cleanPid(b.pid), name = cleanName(b.name);
  if (!pid || name.length < 2) return json({ error: 'missing player or name' }, 400);
  board[pid] = { name, coins: int(b.coins, 10000000), wins: int(b.wins, 100000), games: int(b.games, 100000), t: Date.now() };
  // keep the board small: drop the oldest entries past 500 players
  const keys = Object.keys(board);
  if (keys.length > 500) keys.sort((a, c) => board[a].t - board[c].t).slice(0, keys.length - 500).forEach(k => delete board[k]);
  await s.setJSON('board', board);
  return json({ ok: true });
};

export const config = { path: '/api/leaderboard' };
