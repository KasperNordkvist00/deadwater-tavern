// net.js: online tables over a realtime channel (Supabase Realtime, or Claude's room when the page runs on claude.ai).
// Every page at a table keeps one presence object. The host's carries the public game state and an event log;
// players' carry their moves. Seats belong to a player id that survives reloads and dropped connections.
// Each player's hand is encrypted for them alone (ECDH + AES-GCM), so no other page and no server can read it.
const NET={hostAt:0,awayShown:false,goneShown:false,pending:null,myState:null,msgUnsub:null,table:null,peer:null,role:null,code:'',nick:'',actSeq:0,emoSeq:0,lastAct:{},lastEmo:{},lastSt:null,hostSeen:false,chain:Promise.resolve(),unsub:null,keys:null,pkB64:'',status:'off'};
const CL={g:null,seats:null,lastEv:0,hv:0,hx:'',hand:[],waiters:[],hostPk:''};
const PID=(()=>{try{let p=localStorage.getItem('dt-pid');if(!p){p=Math.random().toString(36).slice(2,12);localStorage.setItem('dt-pid',p)}return p}catch(e){return Math.random().toString(36).slice(2,12)}})();

/* ---------- transport: Supabase Realtime presence ---------- */
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
// Presence only says who is at the table (name, character, key, role). The game itself travels as broadcast
// messages, which Supabase is built for: presence updates are rate limited far more strictly, and pushing the
// whole game through presence is what used to get connections dropped mid-game.
function supaRoom(){
  let client=null;
  return{async join(name){
    if(!client){if(!window.supabase)await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js');
      // worker:true keeps the connection's heartbeat going while the tab is in the background
      client=window.__dtClient=window.supabase.createClient(DT_CONFIG.supabaseUrl,DT_CONFIG.supabaseKey,{realtime:{worker:true,params:{eventsPerSecond:40}}})}
    const peer=Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
    let ch=null,pres={},snap=[],trackT=null,lastTrack=0,live=true,connected=false,changedAt=Date.now(),rebuildT=null;
    const L=[],C=[],M=[],others=new Map(),seenJs=new Map();
    const meP=()=>Object.freeze({peer,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:Object.freeze(Object.assign({},pres)),updatedAt:Date.now()});
    const fire=(joined,left,updated)=>{snap=Object.freeze([meP(),...others.values()]);const c={peers:snap,joined,left,updated};L.forEach(f=>{try{f(c)}catch(e){console.error(e)}})};
    function sync(){
      const st=ch.presenceState(),seen=new Set(),joined=[],updated=[],left=[];
      for(const k in st){if(k===peer)continue;const metas=st[k];const m=metas&&metas[metas.length-1];if(!m||!m.p)continue;seen.add(k);
        const js=JSON.stringify(m.p);if(seenJs.get(k)===js)continue;const had=others.has(k);seenJs.set(k,js);
        const o=Object.freeze({peer:k,by:null,isMe:false,sameTab:false,kind:'viewer',guest:false,presence:Object.freeze(JSON.parse(js)),updatedAt:Date.now()});
        others.set(k,o);(had?updated:joined).push(o)}
      for(const[k,o]of others)if(!seen.has(k)){others.delete(k);seenJs.delete(k);left.push(o)}
      if(joined.length||updated.length||left.length)fire(joined,left,updated);
    }
    function track(){trackT=null;lastTrack=Date.now();if(connected&&ch)ch.track({p:pres}).catch(()=>{})}
    let resolveFirst=null;
    function setConn(c){if(c===connected)return;connected=c;changedAt=Date.now();C.forEach(f=>{try{f(c)}catch(e){}})}
    function build(){
      const c=client.channel('deadwater:'+name,{config:{presence:{key:peer},broadcast:{self:false,ack:false}}});ch=c;
      c.on('presence',{event:'sync'},()=>{if(ch===c)sync()});
      c.on('broadcast',{event:'m'},msg=>{if(ch!==c)return;const m=msg&&msg.payload;M.forEach(f=>{try{f(m)}catch(e){console.error(e)}})});
      c.subscribe(s=>{if(ch!==c)return;
        if(s==='SUBSCRIBED'){setConn(true);track();if(resolveFirst){resolveFirst();resolveFirst=null}}
        // the library rejoins by itself after a blip (and calls back SUBSCRIBED); only if that fails do we rebuild
        else if(s==='CHANNEL_ERROR'||s==='TIMED_OUT'||s==='CLOSED'){setConn(false);if(live)rebuildSoon(10000)}});
    }
    // A channel that stays down is removed and built again. The removal must finish first: the library hands back
    // the existing channel for a topic that is still in its list, so building at once just got the old one back.
    function rebuildSoon(ms){if(rebuildT||!live)return;rebuildT=setTimeout(async()=>{
      if(!live||connected){rebuildT=null;return}const old=ch;ch=null;try{if(old)await client.removeChannel(old)}catch(e){}
      rebuildT=null;if(live&&!ch)build()},ms)}
    const watch=setInterval(()=>{if(live&&!connected&&Date.now()-changedAt>12000)rebuildSoon(0)},3000);
    const wake=()=>{if(!live)return;if(!document.hidden){if(!connected&&Date.now()-changedAt>3000)rebuildSoon(500);else if(connected)track()}};
    document.addEventListener('visibilitychange',wake);addEventListener('online',wake);
    snap=Object.freeze([meP()]);
    await new Promise((res,rej)=>{resolveFirst=res;const to=setTimeout(()=>{if(resolveFirst){resolveFirst=null;live=false;clearInterval(watch);try{client.removeChannel(ch)}catch(e){}rej(new Error('timeout'))}},15000);
      const r0=res;resolveFirst=()=>{clearTimeout(to);r0()};build()});
    return{name,
      presence(patch){for(const k in patch){if(patch[k]===null)delete pres[k];else pres[k]=JSON.parse(JSON.stringify(patch[k]))}
        fire([],[],[]);if(!trackT)trackT=setTimeout(track,Math.max(0,300-(Date.now()-lastTrack)));return Promise.resolve()},
      send(m){if(ch&&connected)ch.send({type:'broadcast',event:'m',payload:m}).catch(()=>{})},
      onMsg(f){M.push(f);return()=>{const i=M.indexOf(f);if(i>=0)M.splice(i,1)}},
      peers(){return snap},
      onPeers(f){L.push(f);setTimeout(()=>f({peers:snap,joined:snap,left:[],updated:[]}),0);return()=>{const i=L.indexOf(f);if(i>=0)L.splice(i,1)}},
      connected(){return connected},onConnection(f){C.push(f);setTimeout(()=>f(connected),0);return()=>{const i=C.indexOf(f);if(i>=0)C.splice(i,1)}},
      emit(){return Promise.resolve()},on(){return()=>{}},
      async leave(){live=false;clearInterval(watch);clearTimeout(rebuildT);document.removeEventListener('visibilitychange',wake);removeEventListener('online',wake);
        try{if(ch){await ch.untrack();await client.removeChannel(ch)}}catch(e){}}};
  }};
}
// Fallback when Supabase is not configured: the site's own relay at /api/room (a Netlify function), polled about once a second.
function httpRoom(){
  const api='/api/room';
  return{async join(name){
    const peer=Math.random().toString(36).slice(2,10)+Date.now().toString(36);
    let pres={},snap=[],alive=true,pushT=null;const L=[],others=new Map(),seenJs=new Map();
    const meP=()=>Object.freeze({peer,by:null,isMe:true,sameTab:true,kind:'viewer',guest:false,presence:Object.freeze(Object.assign({},pres)),updatedAt:Date.now()});
    const fire=(joined,left,updated)=>{snap=Object.freeze([meP(),...others.values()]);const ch={peers:snap,joined,left,updated};L.forEach(f=>{try{f(ch)}catch(e){console.error(e)}})};
    const post=body=>fetch(api,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),keepalive:true});
    async function push(){pushT=null;if(!alive)return;try{await post({code:name,peer,presence:pres})}catch(e){}}
    const schedule=()=>{if(!pushT)pushT=setTimeout(push,120)};
    async function poll(){
      if(!alive)return;
      try{const r=await fetch(`${api}?code=${encodeURIComponent(name)}`,{cache:'no-store'});
        if(r.ok){const d=await r.json(),seen=new Set(),joined=[],updated=[],left=[];
          for(const x of d.peers||[]){if(!x||x.peer===peer||typeof x.peer!=='string')continue;seen.add(x.peer);const js=JSON.stringify(x.presence||{});
            if(seenJs.get(x.peer)===js)continue;const had=others.has(x.peer);seenJs.set(x.peer,js);
            const o=Object.freeze({peer:x.peer,by:null,isMe:false,sameTab:false,kind:'viewer',guest:false,presence:Object.freeze(JSON.parse(js)),updatedAt:Date.now()});
            others.set(x.peer,o);(had?updated:joined).push(o)}
          for(const[k,o]of others)if(!seen.has(k)){others.delete(k);seenJs.delete(k);left.push(o)}
          if(joined.length||updated.length||left.length)fire(joined,left,updated)}}catch(e){}
      if(alive)setTimeout(poll,document.hidden?2500:800);
    }
    const beat=setInterval(push,5000);
    const bye=()=>{if(!alive)return;alive=false;clearInterval(beat);try{navigator.sendBeacon(api,new Blob([JSON.stringify({code:name,peer,leave:true})],{type:'application/json'}))}catch(e){}};
    addEventListener('pagehide',bye);
    snap=Object.freeze([meP()]);await push();poll();
    return{name,
      presence(patch){for(const k in patch){if(patch[k]===null)delete pres[k];else pres[k]=JSON.parse(JSON.stringify(patch[k]))}
        if(JSON.stringify(pres).length>6000)return Promise.reject({code:'invalid_argument'});fire([],[],[]);schedule();return Promise.resolve()},
      peers(){return snap},
      onPeers(f){L.push(f);setTimeout(()=>f({peers:snap,joined:snap,left:[],updated:[]}),0);return()=>{const i=L.indexOf(f);if(i>=0)L.splice(i,1)}},
      emit(){return Promise.resolve()},on(){return()=>{}},connected(){return alive},onConnection(f){setTimeout(()=>f(alive),0);return()=>{}},
      leave(){bye();removeEventListener('pagehide',bye);return Promise.resolve()}};
  }};
}

const roomP=new Promise(res=>{
  if(typeof DT_CONFIG!=='undefined'&&DT_CONFIG.supabaseUrl&&DT_CONFIG.supabaseKey){res(supaRoom());return}
  let n=0;const tryIt=()=>{const c=window.claude;
    if(c&&typeof c.use==='function')Promise.resolve(c.use('room')).then(r=>res(r||null),()=>res(null));
    else if(++n<15)setTimeout(tryIt,100);else res(/^https?:$/.test(location.protocol)&&!/claude/.test(location.hostname)?httpRoom():null)};tryIt();
});

/* ---------- crypto ---------- */
const b64=buf=>{let s='';new Uint8Array(buf).forEach(b=>s+=String.fromCharCode(b));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function netKeys(){
  if(NET.keys)return;
  NET.keys=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
  NET.pkB64=b64(await crypto.subtle.exportKey('raw',NET.keys.publicKey));
}
const SHARED={};
async function sharedKey(pk){
  if(SHARED[pk])return SHARED[pk];
  const pub=await crypto.subtle.importKey('raw',unb64(pk),{name:'ECDH',namedCurve:'P-256'},false,[]);
  return SHARED[pk]=await crypto.subtle.deriveKey({name:'ECDH',public:pub},NET.keys.privateKey,{name:'AES-GCM',length:128},false,['encrypt','decrypt']);
}
async function seal(pk,text){const key=await sharedKey(pk),iv=crypto.getRandomValues(new Uint8Array(12));
  return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(text)))}
async function unseal(pk,s){const[a,b]=String(s).split('.');const key=await sharedKey(pk);
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(a)},key,unb64(b)))}

/* ---------- tables ---------- */
function cleanText(s,n){return String(s||'').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁠-⁯]/g,'').trim().slice(0,n||16)}
const cleanPid=p=>String(p||'').replace(/[^a-z0-9]/g,'').slice(0,16);
const validSp=id=>ROSTER.some(r=>r.id===id)?id:'crow';
function newCode(){const w=['reef','gull','tide','hook','mast','keel','cove','salt','rope','wave','dock','buoy'];return w[rnd(w.length)]+(10+rnd(90))}
async function netJoin(code,host,nick,sp){
  const room=await roomP;if(!room)throw new Error('offline');
  if(!window.crypto||!crypto.subtle)throw new Error('crypto');
  await netKeys();
  if(NET.table)await netLeave();
  // moves are numbered from the clock, so after a reload they still count up past the ones the host has seen
  NET.actSeq=Math.max(NET.actSeq,Date.now());NET.emoSeq=Math.max(NET.emoSeq,Date.now());
  NET.code=code;NET.role=host?'host':'player';NET.nick=nick;NET.lastSt=null;NET.hostSeen=false;CL.g=null;
  NET.table=await room.join('dt-'+code);
  NET.unsub=NET.table.onPeers(ch=>{try{netPeersChanged(ch)}catch(e){console.error(e)}},()=>{});
  if(NET.table.onConnection)NET.table.onConnection(c=>{NET.status=c?'on':'reconnecting';if(typeof onNetStatus==='function')onNetStatus()});
  if(NET.table.onMsg)NET.msgUnsub=NET.table.onMsg(m=>{try{netMsg(m)}catch(e){console.error(e)}});
  await NET.table.presence({v:2,pid:PID,nick,sp,pk:NET.pkB64,role:NET.role,st:null,act:null,emo:null});
  NET.hostAt=0;NET.awayShown=NET.goneShown=false;NET.pending=null;NET.myState=null;
  if(NET.table.onConnection)NET.table.onConnection(c=>{if(c)netHello()});netHello();
}
function netHello(){if(NET.table&&NET.table.send)NET.table.send({t:'hello',f:PID,r:NET.role})}
async function netLeave(){try{if(NET.msgUnsub)NET.msgUnsub();NET.msgUnsub=null;NET.pending=null;NET.myState=null;if(NET.unsub)NET.unsub();if(NET.table)await NET.table.leave()}catch(e){}NET.table=null;NET.unsub=null;NET.role=null;CL.g=null;NET.hostSeen=false;NET.status='off'}
function netPeerList(){
  // one entry per player id (a player with two tabs or a stale connection counts once, newest wins)
  if(!NET.table)return[];const by=new Map();
  for(const p of NET.table.peers()){if(p.kind!=='viewer'||!p.presence||p.presence.v!==2)continue;const id=cleanPid(p.presence.pid);if(!id)continue;
    const cur=by.get(id);if(!cur||p.isMe&&p.sameTab||p.updatedAt>cur.updatedAt&&!(cur.isMe&&cur.sameTab))by.set(id,p)}
  return[...by.values()];
}
function netHost(){return netPeerList().filter(p=>p.presence.role==='host').sort((a,b)=>a.peer<b.peer?-1:1)[0]||null}
// Game state, moves and emotes go out as messages; table details (name, character, stake, mode) stay in presence.
function netSet(patch){
  const t=NET.table;if(!t)return;
  if(!t.send){t.presence(patch).catch(()=>{});return}
  const pres={};let any=false;
  for(const k in patch){const v=patch[k];
    if(k==='st'){NET.myState=v;if(v)netSendState()}
    else if(k==='act'){if(v){NET.pending={a:v,tries:0,at:Date.now()};t.send({t:'act',f:PID,a:v})}}
    else if(k==='emo'){if(v)t.send({t:'emo',f:PID,e:v})}
    else{pres[k]=v;any=true}}
  if(any)t.presence(pres).catch(()=>{});
}
let stT=null;
function netSendState(){if(stT)return;stT=1;TICK.timeout(()=>{stT=null;if(NET.table&&NET.table.send&&NET.role==='host')NET.table.send({t:'st',f:PID,r:'host',pk:NET.pkB64,st:NET.myState||null})},40)}
// the host's heartbeat: the latest state every 2.5 s, so anyone who missed a message catches up by itself
TICK.interval(()=>{if(NET.table&&NET.table.send&&NET.role==='host')netSendState()},2500);
// a move that the host has not confirmed yet is sent again
TICK.interval(()=>{const p=NET.pending;if(!p||!NET.table||!NET.table.send)return;
  if(++p.tries>10){NET.pending=null;return}NET.table.send({t:'act',f:PID,a:p.a})},1200);
function netMsg(m){
  if(!m||typeof m!=='object')return;const id=cleanPid(m.f);if(!id||id===PID)return;
  if(m.t==='st'&&m.r==='host'&&NET.role==='player'){
    NET.hostAt=Date.now();NET.hostSeen=true;if(NET.awayShown||NET.goneShown){NET.awayShown=NET.goneShown=false;if(typeof onHostBack==='function')onHostBack()}
    const st=m.st;if(!st||typeof st!=='object')return;
    if(NET.pending&&st.ak&&(st.ak[PID]|0)>=NET.pending.a.seq)NET.pending=null;
    NET.chain=NET.chain.then(()=>onHostState(st,String(m.pk||''))).catch(e=>console.error(e));return}
  if(m.t==='act'&&NET.role==='host'){
    const a=m.a;if(ENG.on&&a&&a.g===ENG.gid&&typeof a.seq==='number'&&a.seq>(NET.lastAct[id]||0)){NET.lastAct[id]=a.seq;const i=ENG.seats.findIndex(s=>s.pid===id);if(i>=0)engineIntent(i,a)}
    if(ENG.on&&ENG.online){const st=NET.myState;if(st){st.ak=Object.assign({},NET.lastAct)}netSendState()}return}
  if(m.t==='hello'&&NET.role==='host'){netSendState();return}
  if(m.t==='emo'&&m.e&&typeof m.e.seq==='number'){if(m.e.seq>(NET.lastEmo[id]||0)){NET.lastEmo[id]=m.e.seq;onRemoteEmote(id,m.e.k)}}
}
// players watch the host's heartbeat: a short gap shows a notice; a long one asks whether to keep waiting
TICK.interval(()=>{
  if(NET.role!=='player'||!NET.table||!NET.table.send||!NET.hostSeen)return;const quiet=Date.now()-NET.hostAt;
  if(quiet>9000&&!NET.awayShown){NET.awayShown=true;if(typeof onHostAway==='function')onHostAway()}
  if(quiet>60000&&!NET.goneShown){NET.goneShown=true;if(typeof onHostGone==='function')onHostGone()}
},1000);
let hostGoneT=null;
function netPeersChanged(ch){
  const me=ch.peers.find(p=>p.isMe&&p.sameTab);if(me)NET.peer=me.peer;
  const list=netPeerList();
  for(const p of list){
    if(p.isMe&&p.sameTab)continue;const pr=p.presence||{},id=cleanPid(pr.pid);
    if(pr.emo&&typeof pr.emo.seq==='number'){const seen=id in NET.lastEmo;if(!seen||pr.emo.seq>NET.lastEmo[id]){NET.lastEmo[id]=pr.emo.seq;if(seen)onRemoteEmote(id,pr.emo.k)}}
    if(NET.role==='host'&&ENG.on){
      engSeatSeen(id,String(pr.pk||''));
      if(pr.act&&pr.act.g===ENG.gid&&typeof pr.act.seq==='number'&&pr.act.seq>(NET.lastAct[id]||0)){
        NET.lastAct[id]=pr.act.seq;const i=ENG.seats.findIndex(s=>s.pid===id);if(i>=0)engineIntent(i,pr.act)}
    }
  }
  if(NET.role==='host'&&ENG.on){const here=new Set(list.map(p=>cleanPid(p.presence.pid)));ENG.seats.forEach(s=>{if(s.kind==='remote')engSeatPresence(s,here.has(s.pid))})}
  if(NET.role==='player'&&!(NET.table&&NET.table.send)){
    const h=netHost();
    if(h){NET.hostSeen=true;if(hostGoneT){clearTimeout(hostGoneT);hostGoneT=null;if(typeof onHostBack==='function')onHostBack()}
      if(h.presence.st!==NET.lastSt){const st=h.presence.st,pk=h.presence.pk;NET.lastSt=st;NET.chain=NET.chain.then(()=>onHostState(st,pk)).catch(e=>console.error(e))}}
    else if(NET.hostSeen&&!hostGoneT){if(typeof onHostAway==='function')onHostAway();hostGoneT=setTimeout(()=>{hostGoneT=null;if(NET.role==='player'&&!netHost())onHostGone()},30000)}
  }
  renderLobby();
}
