// net.js: online tables. Everyone at a table joins a named room; each page shares one presence object.
// The host's presence carries the public game state and an event log; players' presence carries their moves.
// Each player's hand is encrypted for them alone (ECDH key agreement + AES-GCM), so other pages cannot read it.
const NET={room:null,table:null,peer:null,role:null,code:'',nick:'',actSeq:0,emoSeq:0,lastAct:{},lastEmo:{},lastSt:null,hostSeen:false,chain:Promise.resolve(),unsub:null,keys:null,pkB64:''};
const CL={g:null,seats:null,lastEv:0,hv:0,hand:[],waiters:[],hostPk:''};
// Two transports with the same shape: the Claude artifact room when the page runs on claude.ai,
// otherwise the site's own relay at /api/room (a Netlify function), polled about once a second.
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
const ON_CLAUDE=/(^|\.)claude\.ai$/.test(location.hostname)||/claudeusercontent|claude\.site/.test(location.hostname);
const roomP=new Promise(res=>{let n=0;const tryIt=()=>{const c=window.claude;
  if(c&&typeof c.use==='function'){Promise.resolve(c.use('room')).then(r=>res(r||(ON_CLAUDE?null:httpRoom())),()=>res(ON_CLAUDE?null:httpRoom()))}
  else if(++n<15)setTimeout(tryIt,100);else res(ON_CLAUDE?null:/^https?:$/.test(location.protocol)?httpRoom():null)};tryIt()});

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

/* ---------- room ---------- */
function cleanText(s,n){return String(s||'').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g,'').trim().slice(0,n||16)}
const validSp=id=>ROSTER.some(r=>r.id===id)?id:'crow';
function newCode(){const w=['reef','gull','tide','hook','mast','keel','cove','salt','rope','wave','dock','buoy'];return w[rnd(w.length)]+(10+rnd(90))}
async function netJoin(code,host,nick,sp){
  const room=await roomP;if(!room)throw new Error('offline');
  if(!window.crypto||!crypto.subtle)throw new Error('crypto');
  await netKeys();
  if(NET.table)await netLeave();
  NET.room=room;NET.code=code;NET.role=host?'host':'player';NET.nick=nick;NET.lastSt=null;NET.hostSeen=false;CL.g=null;
  NET.table=await room.join('dt-'+code);
  NET.unsub=NET.table.onPeers(ch=>{try{netPeersChanged(ch)}catch(e){console.error(e)}},()=>{});
  await NET.table.presence({v:1,nick,sp,pk:NET.pkB64,role:NET.role,st:null,act:null,emo:null});
}
async function netLeave(){try{if(NET.unsub)NET.unsub();if(NET.table)await NET.table.leave()}catch(e){}NET.table=null;NET.unsub=null;NET.role=null;CL.g=null;NET.hostSeen=false}
function netPeerList(){return NET.table?NET.table.peers().filter(p=>p.kind==='viewer'&&p.presence&&p.presence.v===1):[]}
function netHost(){return netPeerList().filter(p=>p.presence.role==='host').sort((a,b)=>a.peer<b.peer?-1:1)[0]||null}
function netSet(patch){if(NET.table)NET.table.presence(patch).catch(()=>{})}
let hostGoneT=null;
function netPeersChanged(ch){
  const me=ch.peers.find(p=>p.isMe&&p.sameTab);if(me)NET.peer=me.peer;
  for(const p of ch.peers){
    if(p.isMe&&p.sameTab)continue;const pr=p.presence||{};
    if(pr.emo&&typeof pr.emo.seq==='number'){const seen=p.peer in NET.lastEmo;if(!seen||pr.emo.seq>NET.lastEmo[p.peer]){NET.lastEmo[p.peer]=pr.emo.seq;if(seen)onRemoteEmote(p.peer,pr.emo.k)}}
    if(NET.role==='host'&&ENG.on&&pr.act&&pr.act.g===ENG.gid&&typeof pr.act.seq==='number'&&pr.act.seq>(NET.lastAct[p.peer]||0)){
      NET.lastAct[p.peer]=pr.act.seq;const i=ENG.seats.findIndex(s=>s.peer===p.peer);if(i>=0)engineIntent(i,pr.act)}
  }
  if(NET.role==='host')for(const p of ch.left)if(!(p.isMe&&p.sameTab))engSeatLeft(p.peer);
  if(NET.role==='player'){
    const h=netHost();
    if(h){NET.hostSeen=true;clearTimeout(hostGoneT);hostGoneT=null;
      if(h.presence.st!==NET.lastSt){const st=h.presence.st,pk=h.presence.pk;NET.lastSt=st;NET.chain=NET.chain.then(()=>onHostState(st,pk)).catch(e=>console.error(e))}}
    else if(NET.hostSeen&&!hostGoneT)hostGoneT=setTimeout(()=>{hostGoneT=null;if(NET.role==='player'&&!netHost())onHostGone()},4000);
  }
  renderLobby();
}
