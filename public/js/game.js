// game.js: what each player sees. It animates the engine's events, runs the menus and lobby,
// the hand, the trigger, the camera and the HUD. The same code serves solo, host and guest.

/* ---------- table positions, guns, deck, table card ---------- */
// Four places around the table. With fewer players, LAYOUTS spreads them out; position 0 is always you.
const SR=1.35;// chairs sit closer around the smaller table
const SEAT=[[0,SR],[-SR,0],[0,-SR],[SR,0]];
const LAYOUTS={2:[0,2],3:[0,1,3],4:[0,1,2,3]};
const GUN=SEAT.map(()=>makeGun());
const GUN_HOME=SEAT.map((s,i)=>{const o=new THREE.Object3D();o.position.set(s[0],0,s[1]);o.lookAt(0,0,0);o.updateMatrixWorld();
  const x=i?.34:-.34,p=o.localToWorld(new THREE.Vector3(x,TABLE_Y+.016,.66)),t=o.localToWorld(new THREE.Vector3(x*.2,TABLE_Y+.016,.8));
  const d=new THREE.Object3D();d.position.copy(p);d.lookAt(t);d.rotateZ(Math.PI/2);return{p,q:d.quaternion.clone()}});
GUN.forEach((g,i)=>{g.position.copy(GUN_HOME[i].p);g.quaternion.copy(GUN_HOME[i].q)});
// whose turn it is: a warm spotlight falls on them and a ring glows on the table in front of them
const turnSpot=new THREE.SpotLight(0xffd59a,0,5,.36,.6,1.1);turnSpot.position.set(0,3.1,0);scene.add(turnSpot,turnSpot.target);
const turnRing=new THREE.Mesh(new THREE.RingGeometry(.16,.2,56),new THREE.MeshBasicMaterial({color:0xffc15a,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
turnRing.rotation.x=-Math.PI/2;turnRing.position.y=TABLE_Y+.004;turnRing.renderOrder=2;scene.add(turnRing);
function turnUpdate(t,dt){
  const l=S.turn,on=mode!=='select'&&l!=null&&!!P[l]&&P[l].alive&&!(S.danger>.2)&&S.focus!=='pile'&&!S.counting,k=1-Math.exp(-dt*6);
  turnSpot.intensity+=((on?2.4:0)-turnSpot.intensity)*k;
  turnRing.material.opacity+=((on?.45+.25*Math.sin(t*4):0)-turnRing.material.opacity)*k;
  if(l!=null&&SEAT[l]){const s=SEAT[l],d=Math.hypot(s[0],s[1]),r=(TABLE_R-.2)/d;
    turnRing.position.x+=(s[0]*r-turnRing.position.x)*k*1.5;turnRing.position.z+=(s[1]*r-turnRing.position.z)*k*1.5;
    turnSpot.position.x+=(s[0]*.55-turnSpot.position.x)*k*1.5;turnSpot.position.z+=(s[1]*.55-turnSpot.position.z)*k*1.5;
    turnSpot.target.position.set(s[0],1.05,s[1]);turnSpot.target.updateMatrixWorld()}
}
// the table card floats over the middle of the table and slowly turns, its face on both sides
const tableCard=cardMesh('king');tableCard.scale.setScalar(1.6);tableCard.position.set(0,TABLE_Y+.2,0);tableCard.visible=false;scene.add(tableCard);
const DECK_POS=new THREE.Vector3(.2,TABLE_Y+.002,-.05);
const deck=makeDeck();deck.position.copy(DECK_POS);deck.rotation.y=.3;deck.visible=false;scene.add(deck);
const fp=new THREE.Group();cam.add(fp);const handG=new THREE.Group();fp.add(handG);
const fpLight=new THREE.PointLight(0xffc88a,.3,1.4,2);fpLight.position.set(0,.3,-.1);fp.add(fpLight);

/* ---------- view state ---------- */
let P=[null,null,null,null],S={pile:[]},hand=[],C=[null,null,null,null],cast=[],pick=0,paws=null,mode='select',preview=null,hover=null,shake=0;
let mySeat=0,seated=true,N=4,POS=[0,1,2,3],Q=[],qBusy=false,beatT=null,lobbyNick='';
const FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const CAM={yaw:0,pitch:0,yawT:0,pitchT:0,roll:0,rollT:0,userT:-1e9,blend:1,from:null,px:0,py:0,orbit:0,overHand:false};
const isTrue=c=>c===S.table||c==='joker';
const li=g=>POS[((g-mySeat)%N+N)%N];
const gi=pos=>{const r=POS.indexOf(pos);return r<0?-1:(r+mySeat)%N};
const me0=l=>l===0&&seated;
const who=l=>me0(l)?'You':P[l].name;
const vb=(l,a,b)=>me0(l)?b:a;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const live=()=>[0,1,2,3].filter(l=>P[l]);
function say(t){$('status').innerHTML=t}
function seatsNow(){return ENG.on?pubSeats():(CL.seats||[])}

/* ---------- character select and menus ---------- */
const TELLS={look:'glances away',blink:'blinks fast',shake:'fidgets'};
function showPick(i){
  pick=(i+ROSTER.length)%ROSTER.length;const sp=ROSTER[pick];
  if(preview)scene.remove(preview.root);preview=buildChar(dressed(sp,myCos()));placeChar(preview,SEAT[0]);preview.a.talk=.7;
  $('pName').textContent=sp.name;$('pKind').textContent=sp.kind;$('pBlurb').textContent=sp.blurb;
  $('pTell').textContent=`Tell when bluffing: ${TELLS[sp.tell]}`;
  portraitRow();$('wName').textContent=sp.name;$('wKind').textContent=`the ${sp.kind}`;if(!$('shop').hidden)renderShop();
  if(ac)speak(sp.id,'Ahoy, '+sp.name);
  if(NET.table)netSet({sp:sp.id});
}
$('prev').onclick=()=>{audio();sBlip();showPick(pick-1)};
$('next').onclick=()=>{audio();sBlip();showPick(pick+1)};
function panel(id){for(const k of['pickCard','online','lobby'])$(k).hidden=k!==id}
$('solo').onclick=()=>{audio();startSolo()};
$('friends').onclick=async()=>{audio();panel('online');$('nick').value=lobbyNick||ROSTER[pick].name;$('netMsg').textContent='Connecting…';
  $('create').disabled=$('join').disabled=true;
  const room=await roomP;$('netMsg').textContent=room?'':'Online play is not set up on this site yet. Solo play works.';
  $('create').disabled=$('join').disabled=!room};
$('onlineBack').onclick=()=>panel('pickCard');
$('create').onclick=async()=>{audio();await enterLobby(newCode(),true)};
$('join').onclick=async()=>{audio();const code=cleanText($('code').value,12).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(code.length<3){$('netMsg').textContent='Type the table code your friend shared.';return}await enterLobby(code,false)};
$('code').addEventListener('keydown',e=>{if(e.key==='Enter')$('join').click()});
async function enterLobby(code,host){
  lobbyNick=cleanText($('nick').value,16)||ROSTER[pick].name;$('netMsg').textContent='Joining…';$('create').disabled=$('join').disabled=true;
  try{await netJoin(code,host,lobbyNick,ROSTER[pick].id)}catch(e){$('netMsg').textContent=e.message==='offline'?'Online play is not available here.':'Could not connect. Check your internet and try again.';$('create').disabled=$('join').disabled=false;return}
  $('create').disabled=$('join').disabled=false;
  keepAwake(true);$('netMsg').textContent='';$('lobbyCode').textContent=code;panel('lobby');netSet({cos:myCos(),stake:host?stake:0,gm:host?gameMode:''});renderLobby();
}
function renderLobby(){
  if($('lobby').hidden||!NET.table)return;
  const ps=netPeerList(),host=NET.role==='host',bots=$('lobbyBots').checked;$('lobbyList').innerHTML='';
  ps.forEach(p=>{const row=document.createElement('li');const b=document.createElement('b');b.textContent=cleanText(p.presence.nick)||'Sailor';
    const s=document.createElement('span');s.textContent=` the ${spInfo(validSp(p.presence.sp)).kind}${p.presence.role==='host'?' · host':''}${p.isMe&&p.sameTab?' · you':''}`;row.append(b,s);$('lobbyList').append(row)});
  if(bots)for(let k=ps.length;k<4;k++){const row=document.createElement('li');row.className='bot';row.textContent='Empty seat: a bot will play';$('lobbyList').append(row)}
  $('lobbyStart').hidden=!host;$('botRow').hidden=!host;$('lobbyWait').hidden=host;
  const humans=Math.min(4,ps.length);$('lobbyStart').disabled=host&&!bots&&humans<2;
  $('lobbyWait').textContent=netHost()?'Waiting for the host to deal…':'Waiting for the host…';
  const hm=host?gameMode:(netHost()&&MODES[netHost().presence.gm]?netHost().presence.gm:'classic');$('lobbyMode').textContent=`Mode: ${MODES[hm]}`;
  const hs=host?stake:Math.max(0,(netHost()&&netHost().presence.stake)|0);$('lobbyStake').textContent=hs?`Stake: ${hs} coins each. The winner takes the pot.`:'Friendly game: no stake.';
  $('lobbyNote').textContent=ps.length>4?`${ps.length-4} more will watch until a seat frees up.`:host&&!bots&&humans<2?'Without bots you need at least one friend at the table.':'';
}
$('lobbyBots').onchange=renderLobby;
$('lobbyStart').onclick=()=>{audio();hostStart()};
$('lobbyLeave').onclick=async()=>{await netLeave();keepAwake(false);panel('pickCard')};
function hostStart(){
  const ps=netPeerList(),others=ps.filter(p=>!(p.isMe&&p.sameTab)&&p.presence.role!=='host').slice(0,3),bots=$('lobbyBots').checked;
  const seats=[{kind:'human',name:lobbyNick,sp:ROSTER[pick].id,pid:PID,cos:myCos()}];
  const cleanCos=c=>c&&typeof c==='object'?{c:String(c.c||'').slice(0,7),h:String(c.h||'').slice(0,12),g:String(c.g||'').slice(0,14),b:String(c.b||'').slice(0,12)}:null;
  others.forEach(p=>seats.push({kind:'remote',name:cleanText(p.presence.nick)||'Sailor',sp:validSp(p.presence.sp),pid:cleanPid(p.presence.pid),pk:String(p.presence.pk||''),cos:cleanCos(p.presence.cos)}));
  if(bots||seats.length<2){const used=new Set(seats.map(s=>s.sp)),pool=ROSTER.filter(r=>!used.has(r.id)).sort(()=>Math.random()-.5);
    while(seats.length<4){const r=pool.shift()||ROSTER[rnd(ROSTER.length)];seats.push({kind:'ai',name:r.name,sp:r.id})}}
  enterGame();engRun(seats,{online:true,stake,mode:gameMode});
}
function startSolo(){
  if(NET.table)netLeave();
  const you=ROSTER[pick],others=ROSTER.filter((_,k)=>k!==pick).sort(()=>Math.random()-.5).slice(0,3);
  enterGame();engRun([{kind:'human',name:'You',sp:you.id,pid:PID,cos:myCos()},...others.map(r=>({kind:'ai',name:r.name,sp:r.id}))],{online:false,stake,mode:gameMode});
}
// keep phones awake at an online table: a sleeping phone drops its connection
let wakeLock=null;
async function keepAwake(on){try{if(on&&NET.table&&navigator.wakeLock&&!wakeLock&&!document.hidden){wakeLock=await navigator.wakeLock.request('screen');wakeLock.addEventListener('release',()=>{wakeLock=null})}
  else if(!on&&wakeLock){const w=wakeLock;wakeLock=null;await w.release()}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&NET.table)keepAwake(true)});
function enterGame(){
  keepAwake(true);
  if(preview){scene.remove(preview.root);preview=null}
  if(mode==='select'){CAM.from={p:cam.position.clone(),q:cam.quaternion.clone()};CAM.blend=0;tween(1600,k=>CAM.blend=k)}
  mode='seat';$('select').hidden=true;$('hud').hidden=false;$('ov').hidden=true;
}
function backToSelect(){
  if(!NET.table)keepAwake(false);
  engStop();if(NET.table&&NET.role==='host')netSet({st:null});
  Q=[];mode='select';$('ov').hidden=true;$('hud').hidden=true;$('select').hidden=false;$('hud').classList.remove('spect');
  for(let i=0;i<4;i++){if(C[i]){scene.remove(C[i].root);C[i]=null}GUN[i].visible=true}
  DECOR.rotation.y=0;clearPile();diceClear();tableCard.visible=false;deck.visible=false;hand.forEach(m=>handG.remove(m));hand=[];if(paws)paws.L.visible=paws.R.visible=false;
  stopBeats();hideTrigger();setTension(false);grade.uniforms.fade.value=0;S={pile:[]};P=[null,null,null,null];
  panel(NET.table?'lobby':'pickCard');showPick(pick);renderLobby();
}
function onHostGone(){if(mode==='select'&&$('lobby').hidden)return;
  overlay(`<h2 class="red">The host is not answering</h2><p>We have not heard from the host for a minute. Their phone may be locked or their game in the background. The game picks up again as soon as they are back.</p>`,[['Keep waiting','play',()=>{$('ov').hidden=true}],['Leave the table','ghost2',async()=>{await netLeave();backToSelect();panel('pickCard')}]])}
function onHostAway(){if(mode!=='select')$('net').textContent=navigator.onLine===false?'Your internet connection dropped. Waiting for it to come back…':'Waiting for the host… the game carries on when they are back.';$('net').hidden=mode==='select'}
function onHostBack(){$('net').hidden=true;if(/host is not answering/.test($('box').textContent))$('ov').hidden=true}
// the notice only shows if the connection stays down for 3 s, so a quick blip that heals itself goes unnoticed
let netOffT=null;
function onNetStatus(){clearTimeout(netOffT);if(mode==='select')return;const off=NET.table&&NET.status==='reconnecting';
  if(!off){if(/Reconnecting/.test($('net').textContent))$('net').hidden=true;return}
  netOffT=setTimeout(()=>{if(mode!=='select'&&NET.table&&NET.status==='reconnecting'){$('net').textContent='Connection lost. Reconnecting…';$('net').hidden=false}},3000)}
async function onHostState(st,hpk){
  if(!st||typeof st!=='object'||!st.g||!Array.isArray(st.seats)||!Array.isArray(st.log))return;
  CL.hostPk=String(hpk||'');
  if(st.g!==CL.g){CL.g=st.g;CL.hv=0;CL.hx='';CL.hand=[];CL.seats=st.seats;Q=[];
    // joining mid-game: start from this round's deal instead of replaying everything
    const deal=[...st.log].reverse().find(e=>e&&e.t==='deal');CL.lastEv=st.log.length&&st.log[0].id!==1?(deal?deal.id-1:st.log[st.log.length-1].id):0;
    // the round's deal has scrolled out of the log: the host sends it alongside, then everything after it replays
    const dl=!deal&&st.dl&&st.dl.t==='deal'&&st.log.length&&st.dl.id<st.log[0].id?st.dl:null;if(dl)CL.lastEv=st.log[0].id-1;
    if(mode==='select')enterGame();if(CL.lastEv>0||!st.log.length)consume({t:'start'});if(dl)consume(dl)}
  CL.seats=st.seats;CL.stake=Math.max(0,Math.min(1000,st.b|0));
  const mine=st.h&&st.h[PID];
  // only open a hand sealed for this page's current key (after a reconnect the host re-seals it)
  if(mine&&mine.k===NET.pkB64.slice(-12)&&mine.x!==CL.hx){try{const txt=await unseal(CL.hostPk,mine.x);if(mine.x!==CL.hx){CL.hx=mine.x;CL.hv=Math.max(CL.hv,mine.v);CL.hand=[...txt].map(c=>DECODE[c]).filter(Boolean);CL.waiters.splice(0).forEach(f=>f())}}catch(e){console.error(e)}}
  for(const ev of st.log)if(ev&&ev.id>CL.lastEv){CL.lastEv=ev.id;consume(ev)}
}
function onRemoteEmote(pid,k){
  const ss=seatsNow(),g=ss.findIndex(s=>s.p===pid);if(g<0||!EMOTES[k]||mode==='select')return;
  bubble(li(g),EMOTES[k][0]);if(ENG.on)engEmoteReact(g,k);
}
function myHand(hv){
  if(ENG.on)return Promise.resolve(ENG.seats[mySeat].hand.slice());
  if(CL.hv>=hv)return Promise.resolve(CL.hand.slice());
  return new Promise(res=>{const t=setTimeout(()=>res(CL.hand.slice()),5000);CL.waiters.push(()=>{clearTimeout(t);res(CL.hand.slice())})});
}

/* ---------- table helpers ---------- */
function updFan(l){const c=C[l];if(!c||!c.fan)return;const n=P[l]&&P[l].alive&&S.mode!=='dice'?P[l].count:0;
  const bk=cast[l]&&cast[l].back||'back:classic';if(c.fanBack!==bk){while(c.fan.children.length)c.fan.remove(c.fan.children[0]);c.fanBack=bk}
  while(c.fan.children.length<5){const m=cardMesh('back',false,bk);m.children[0].visible=false;m.rotation.y=Math.PI;m.scale.setScalar(.92);c.fan.add(m)}
  c.fan.children.forEach((m,k)=>{m.visible=k<n;const o=k-(n-1)/2,th=o*.2;m.position.set(Math.sin(th)*.05,Math.cos(th)*.05-.045+.02,k*.002);m.rotation.z=-th})}
function buildHand(hidden){hand.forEach(m=>handG.remove(m));hand=(P[0].hand||[]).map((r,k)=>{const m=cardMesh(r,true);m.visible=!hidden;const s=handSlot(k,P[0].hand.length);m.position.copy(s);if(!hidden)m.position.y-=.25;handG.add(m);return m})}
function clearPile(){(S.pile||[]).forEach(m=>scene.remove(m));S.pile=[]}
function pilePos(){const n=S.pile.length;return new THREE.Vector3((Math.random()-.5)*.18,TABLE_Y+.003+n*.0024,.12+(Math.random()-.5)*.14)}
const faceDownQ=ry=>new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,ry==null?Math.random()*6.28:ry,0,'YXZ'));
const faceUpQ=ry=>new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,ry||0,0,'YXZ'));
const easeOut=k=>1-Math.pow(1-k,2.2);
function flyTo(m,p,q,ms,arc){const p0=m.position.clone(),q0=m.quaternion.clone();
  return tween(ms,k=>{m.position.lerpVectors(p0,p,k);m.position.y+=Math.sin(k*Math.PI)*(arc||0);m.quaternion.copy(q0).slerp(q,k)},easeOut)}
function slide(m,dir,dist,ms){const p0=m.position.clone();return tween(ms,k=>{m.position.copy(p0).addScaledVector(dir,dist*k)},easeOut)}
function bubble(l,text,ms){
  if(!P[l]||!text)return;speak(cast[l].id,text);
  if(me0(l)){const b=$('myBub');b.textContent=text;b.hidden=false;clearTimeout(b._t);b._t=setTimeout(()=>b.hidden=true,ms||2200);return}
  P[l].bubble=text;P[l].bubbleT=performance.now()+(ms||2400);if(C[l])C[l].a.talk=Math.min(1.3,.3+text.length*.045);
}
function lean(v,except){for(let k=0;k<4;k++)if(C[k]&&P[k]&&P[k].alive&&k!==except)C[k].a.leanT=v}
function overlay(html,buttons){$('box').innerHTML=html;const row=document.createElement('div');row.className='row';
  (buttons||[]).forEach(([t,cls,fn])=>{const b=document.createElement('button');b.className='btn '+cls;b.textContent=t;b.onclick=()=>{audio();fn()};row.append(b)});
  $('box').append(row);$('ov').hidden=false}
function startBeats(){stopBeats();let gap=900;const tick=()=>{sBeat();gap=Math.max(430,gap*.93);beatT=setTimeout(tick,gap)};tick()}
function stopBeats(){clearTimeout(beatT);beatT=null}

/* ---------- event queue ---------- */
function consume(ev){Q.push(ev);if(!qBusy)pump()}
async function pump(){qBusy=true;while(Q.length){const ev=Q.shift();try{const h=HANDLERS[ev.t];if(h)await h(ev)}catch(e){console.error(e)}}qBusy=false;if(!ENG.on)syncSeats();refresh()}
const qs=ms=>sleep(Q.length?ms*.2:ms);
function syncSeats(){const ss=CL.seats;if(!ss||ss.length!==N)return;for(let g=0;g<N;g++){const l=li(g),s=ss[g],p=P[l];if(!s||!p)continue;
  if(p.alive&&!s.a){p.alive=false;if(C[l])C[l].a.dead=true}p.pulls=s.u|0;p.away=!!s.w;if(!me0(l)&&p.count!==s.c){p.count=s.c|0;updFan(l)}}}
const HANDLERS={
  async start(){
    const ss=seatsNow();if(ss.length<2||ss.length>4)return;
    N=ss.length;POS=LAYOUTS[N];
    if(ENG.on){mySeat=ENG.local;seated=true}else{const k=ss.findIndex(s=>s.p&&s.p===PID);seated=k>=0;mySeat=seated?k:0}
    cast=[null,null,null,null];P=[null,null,null,null];
    // turn the tavern so you see it from the chair you really sit in
    {const a=SEAT[POS[mySeat]];DECOR.rotation.y=seated?-Math.atan2(a[0],a[1]):0}
    for(let g=0;g<N;g++){const l=li(g),s=ss[g];cast[l]=dressed(spInfo(validSp(s.s)),s.x&&typeof s.x==='object'?s.x:null);P[l]={name:cleanText(s.n)||'Sailor',alive:true,count:0,pulls:0,bubble:'',bubbleT:0,hand:[],ai:!!s.k,away:false}}
    for(let l=0;l<4;l++){if(C[l]){scene.remove(C[l].root);C[l]=null}GUN[l].visible=!!P[l];
      if(P[l]&&(l>0||!seated)){C[l]=buildChar(cast[l]);placeChar(C[l],SEAT[l]);C[l].gun=GUN[l]}}
    if(paws)fp.remove(paws.L,paws.R);paws=null;if(seated){paws=buildPaws(cast[0]);fp.add(paws.L,paws.R)}
    for(let i=0;i<4;i++){GUN[i].position.copy(GUN_HOME[i].p);GUN[i].quaternion.copy(GUN_HOME[i].q);gunFinish(GUN[i],cast[i]?cast[i].gun:'')}
    clearPile();diceClear();hand.forEach(m=>handG.remove(m));hand=[];stopBeats();hideTrigger();setTension(false);deck.visible=false;
    const stk=ENG.on?ENG.stake:(CL.stake|0);const paid=seated?payStake(stk):0;
    S={pile:[],last:null,phase:'',table:null,round:0,focus:null,danger:0,youGun:null,turn:null,turnEnd:0,paid,pot:stk*N};
    CAM.rollT=0;grade.uniforms.fade.value=0;handG.visible=true;tableCard.visible=false;
    if(mode!=='select')mode=seated?'seat':'spectate';
    $('hud').classList.toggle('spect',!seated);$('ov').hidden=true;$('newGame').hidden=!ENG.on;
    say(seated?'Pull up a chair. Dealing soon…':'You are watching this game. You get a seat in the next one.');refresh();
    npcBuild(cast.filter(Boolean).map(s=>s.id));
    try{R.compile(scene,cam)}catch(e){}
  },
  async deal(ev){
    if(ev.md==='dice')return diceDeal(ev);
    S.round=ev.r|0;S.mode=MODES[ev.md]?ev.md:'classic';S.table=RANKS.includes(ev.tb)?ev.tb:'king';S.last=null;S.turn=null;S.phase='';clearPile();
    live().forEach(l=>{P[l].count=0;P[l].bubble='';updFan(l)});
    setTableCard(S.table);
    say(`Round ${S.round}. The table card is <em>${NAME[S.table]}</em>.`);refresh();
    P[0].hand=seated&&P[0].alive?await myHand(ev.hv):[];
    buildHand(true);
    const fast=Q.length>0,order=[];
    for(let r=1;r<=N;r++){const l=li((mySeat+r)%N);if(P[l]&&P[l].alive)order.push(l)}
    deck.visible=true;setDeck(order.length*5);sShuffle();await sleep(fast?50:450);
    const lands=[];let dealt=0,mine=0;
    for(let k=0;k<5;k++)for(const l of order){
      const card=me0(l)?cardMesh(P[0].hand[mine]||'back'):cardMesh('back');
      card.position.copy(DECK_POS).add(new THREE.Vector3(0,.012,0));card.quaternion.copy(faceDownQ(.3));scene.add(card);
      let dest,q;
      if(me0(l)){const hm=hand[mine++],s=handSlot(hand.indexOf(hm),hand.length);dest=cam.localToWorld(s.clone());q=cam.quaternion.clone();
        lands.push(flyTo(card,dest,q,fast?80:430,.16).then(()=>{scene.remove(card);if(hm)hm.visible=true}))}
      else if(C[l]){dest=new THREE.Vector3();C[l].fan.getWorldPosition(dest);q=C[l].root.quaternion.clone();
        lands.push(flyTo(card,dest,q,fast?80:400,.14).then(()=>{scene.remove(card);if(P[l]){P[l].count++;updFan(l)}}))}
      else{scene.remove(card);if(P[l])P[l].count++}
      sCard();dealt++;setDeck(order.length*5-dealt);await sleep(fast?10:DEAL_GAP);
    }
    await Promise.all(lands);deck.visible=false;if(mode==='select')return;
    live().forEach(l=>{if(!me0(l)){P[l].count=P[l].alive?5:0;updFan(l)}});
    hand.forEach(m=>m.visible=true);refresh();
  },
  turn(ev){
    if(S.mode==='dice')return diceTurn(ev);
    const l=li(ev.s);S.turn=l;S.focus=l;S.mustCall=!!ev.m;S.turnEnd=ev.dl?performance.now()+ev.dl*1000:0;
    if(me0(l)){S.phase='you';sTurn();say(S.mustCall?'Everyone else is out of cards. You must call <em>Liar</em>.':S.last&&S.last.by!==0?`${esc(P[S.last.by].name)} claims ${S.last.n} <em>${NAME[S.table]}</em>. Throw cards, or call Liar?`:`Your lead. Pick 1–3 cards to throw as <em>${NAME[S.table]}</em>.`)}
    else{S.phase='';say(`${esc(P[l].name)} is thinking…`)}
    refresh();
  },
  async play(ev){
    const l=li(ev.s),n=clamp(ev.n|0,1,3),meshes=[];S.phase='';S.waitAck=0;S.turnEnd=0;
    if(me0(l)){
      // your right paw reaches into the fan, takes the cards and swings them onto the pile
      const ix=(Array.isArray(ev.ix)?ev.ix:[]).slice().sort((a,b)=>b-a);
      const grab=ix.map(k=>hand[k]).filter(Boolean),at=new THREE.Vector3(),pw=new THREE.Vector3();
      const anim=paws&&grab.length&&!Q.length;
      if(anim){grab.forEach(h=>at.add(h.position));at.divideScalar(grab.length);
        S.throwing=true;const st=new THREE.Vector3(at.x+.26,at.y-.3,at.z+.06),en=new THREE.Vector3(at.x+.028,at.y-.032,at.z+.03);paws.R.position.copy(st);
        await tween(300,k=>paws.R.position.lerpVectors(st,en,k),ease);sCard()}
      ix.forEach(k=>{const hm=hand[k];if(!hm)return;const m=cardMesh(hm.userData.rank);hm.getWorldPosition(m.position);hm.getWorldQuaternion(m.quaternion);
        scene.add(m);meshes.push(m);handG.remove(hm);hand.splice(k,1);P[0].hand.splice(k,1)});
      if(anim){
        paws.R.updateMatrixWorld(true);paws.R.getWorldPosition(pw);const offs=meshes.map(m=>m.position.clone().sub(pw)),p0=paws.R.position.clone();
        await tween(220,k=>{paws.R.position.set(p0.x-.03*k,p0.y+.05*k,p0.z-.17*k);paws.R.updateMatrixWorld(true);paws.R.getWorldPosition(pw);meshes.forEach((m,q)=>m.position.copy(pw).add(offs[q]))},k=>k*k);
        const p1=paws.R.position.clone();tween(460,k=>paws.R.position.set(p1.x+.3*k,p1.y-.4*k,p1.z+.06*k),ease).then(()=>{S.throwing=false})}
      if(!ENG.on&&CL.hv>=ev.hv&&CL.hand.length!==P[0].hand.length){P[0].hand=CL.hand.slice();buildHand(false)}
    }else{
      // a rival takes cards from their fan with the other paw and tosses them in
      const c=C[l];
      if(c&&!Q.length){
        await tween(330,k=>c.a.grab=k,ease);
        P[l].count=Math.max(0,P[l].count-n);updFan(l);sCard();
        for(let k=0;k<n;k++){const m=cardMesh('back',false,cast[l].back);m.userData.rank=null;c.armR.paw.add(m);m.position.set(.006*k,-.1,.04);m.rotation.set(0,Math.PI,k*.14);m.scale.setScalar(.92);meshes.push(m)}
        await tween(320,k=>{c.a.grab=1-k;c.a.reach=k},ease);
        meshes.forEach(m=>{scene.attach(m);m.scale.setScalar(1)});
        tween(520,k=>c.a.reach=1-k,ease);
      }else{
        const from=new THREE.Vector3();if(c)c.fan.getWorldPosition(from);
        for(let k=0;k<n;k++){const m=cardMesh('back',false,cast[l]&&cast[l].back);m.userData.rank=null;m.position.copy(from);if(c)m.quaternion.copy(c.root.quaternion);scene.add(m);meshes.push(m)}
        P[l].count=Math.max(0,P[l].count-n);updFan(l);
      }
    }
    S.last={by:l,n:meshes.length||n,meshes};refresh();
    await Promise.all(meshes.map((m,k)=>sleep(k*80).then(async()=>{
      const p=pilePos(),q=faceDownQ(),dir=new THREE.Vector3().subVectors(p,m.position).setY(0).normalize();
      S.pile.push(m);await flyTo(m,p.clone().addScaledVector(dir,-.04),q,Q.length?60:420,.1);sThud();await slide(m,dir,.04,220)})));
    const c=C[l];
    if(ev.x)bubble(l,ev.x);if(ev.tl&&c){c.a.tell=1.6;c.a.tellType=cast[l].tell}if(ev.md&&c)setMood(c,ev.md,1.6);
    say(`${esc(who(l))} ${vb(l,'throws','throw')} ${n}, claiming <em>${NAME[S.table]}</em>.`);
    await qs(300);
  },
  say(ev){const l=li(ev.s);if(!P[l])return;bubble(l,ev.x);const c=C[l];if(!c)return;if(ev.tl){c.a.tell=1.4;c.a.tellType=cast[l].tell}if(ev.md)setMood(c,ev.md,2);if(ev.lg)c.a.laugh=.8},
  kraken(ev){const t=li(ev.s);say(`The Kraken rises. Everyone except ${me0(t)?'you':esc(P[t].name)} lifts the revolver.`);grade.uniforms.flash.value=.25;if(C[t]){C[t].a.laugh=1.5;setMood(C[t],'smug',4)}for(let k=0;k<4;k++)if(C[k]&&k!==t)setMood(C[k],'scared',5)},
  away(ev){const l=li(ev.s);if(!P[l])return;P[l].away=!!ev.w;if(ev.w)say(`${esc(P[l].name)} lost their connection. Their seat is kept for them.`);else say(`${esc(P[l].name)} is back.`)},
  async call(ev){
    const c=li(ev.s),t=li(ev.tg);S.phase='';S.waitAck=0;S.turnEnd=0;sSlam();bubble(c,ev.x||'Liar!');
    if(C[c])setMood(C[c],'angry',3);if(C[t])setMood(C[t],'scared',2);
    say(`<b>${esc(who(c))}</b> ${vb(c,'calls','call')} ${me0(t)?'you':esc(P[t].name)} a liar!`);S.focus='pile';refresh();await qs(1000);
  },
  async rev(ev){
    if(!S.last)return;const t=li(ev.s),lie=!!ev.l,cards=Array.isArray(ev.c)?ev.c:[];
    S.last.meshes.forEach((m,k)=>setCardFace(m,RANKS.includes(cards[k])||cards[k]==='joker'||cards[k]==='kraken'?cards[k]:'joker',false));
    await flipUp();await reveal();
    S.last.meshes.forEach(m=>{if(!isTrue(m.userData.rank))setCardFace(m,m.userData.rank,true)});
    const caller=S.turn;
    if(ev.k){say(`<em>The Kraken!</em> ${esc(who(t))} ${vb(t,'threw','threw')} it.`);sDoom();shake=.02;await qs(1700);await settle();return}
    say(lie?`${esc(who(t))} ${vb(t,'was','were')} <em>lying</em>.`:`All true. ${caller!=null?esc(who(caller))+' '+vb(caller,'was','were'):'The caller was'} <em>wrong</em>.`);
    if(ev.x)bubble(t,ev.x);
    if(C[t]){if(lie)setMood(C[t],'sad',3);else{C[t].a.laugh=.9;setMood(C[t],'smug',3)}}
    if(caller!=null&&C[caller])setMood(C[caller],lie?'smug':'sad',3);
    await qs(1700);await settle();
  },
  async lift(ev){
    const l=li(ev.s);if(!P[l])return;P[l].pulls=ev.u|0;S.focus=l;lean(.16,l);setTension(true);for(let k=0;k<4;k++)if(C[k]&&k!==l)setMood(C[k],'scared',5);
    say(`${esc(who(l))} ${vb(l,'lifts','lift')} the revolver. Chamber ${P[l].pulls} of 6…`);refresh();startBeats();
    if(me0(l)){await youLift();showTrigger(ev.dl||15)}
    else{const c=C[l];if(c){c.holdGun=true;setMood(c,'scared',8);sCock();setTimeout(sSpin,250);await tween(750,k=>c.a.raise=k)}
      if(ev.dl)say(`${esc(P[l].name)} has the revolver to their head…`)}
  },
  async shot(ev){
    const l=li(ev.s),dead=!!ev.d;if(!P[l])return;stopBeats();hideTrigger();S.phase='';
    if(me0(l))await youShot(dead);else await rivalShot(l,dead);
    if(dead){P[l].alive=false;P[l].count=0;if(!me0(l))updFan(l);say(`<em>BANG.</em> ${me0(l)?'You are out.':esc(P[l].name)+' is out.'}`)}
    else{say(`<em>Click.</em> ${esc(who(l))} ${vb(l,'lives','live')} another round.`);if(ev.x)bubble(l,ev.x)}
    lean(0);setTension(false);S.focus=null;refresh();await qs(1500);
  },
  async over(ev){
    const l=li(ev.w),won=me0(l),w=P[l];if(!w)return;S.phase='';S.focus=l;refresh();
    if(C[l]&&!won){C[l].a.laugh=2;setMood(C[l],'happy',6)}won?sSting():sDoom();
    await qs(1200);
    const money=seated?`<p class="gold">${esc(settleGame(won,S.pot||0,S.paid||0))}</p>`:'';
    const head=(won?`<h2>Last one standing</h2><p>The tavern goes quiet. The pot is yours.</p>`:`<h2 class="red">${esc(w.name)} wins</h2><p>${esc(w.name)} the ${esc(cast[l].kind)} takes the pot.</p>`)+money;
    if(ENG.on&&!ENG.online)overlay(head,[['Play again','play',()=>startSolo()],['Change character','ghost2',()=>backToSelect()]]);
    else if(ENG.on)overlay(head,[['Deal again','play',()=>hostStart()],['Back to the lobby','ghost2',()=>backToSelect()]]);
    else overlay(head+`<p>Waiting for the host to deal again…</p>`,[['Leave the table','ghost2',async()=>{await netLeave();backToSelect()}]]);
  }
};

/* ---------- reveal and the revolver ---------- */
async function flipUp(){
  // flip the played cards over where they lie on the pile
  await Promise.all(S.last.meshes.map((m,k)=>sleep(k*120).then(()=>{sCard();const e=new THREE.Euler().setFromQuaternion(m.quaternion,'YXZ');
    const p=m.position.clone();return tween(420,t=>{m.position.copy(p);m.position.y+=Math.sin(t*Math.PI)*.07;m.quaternion.copy(faceDownQ(e.y)).slerp(faceUpQ(e.y),t)},easeOut)})));
  await qs(350);
}
async function reveal(){
  const ms=S.last.meshes,n=ms.length,f=new THREE.Vector3(),right=new THREE.Vector3(),tmp=new THREE.Object3D();
  cam.getWorldDirection(f);right.crossVectors(f,cam.up).normalize();
  await Promise.all(ms.map((m,k)=>{
    const p=mode!=='seat'?new THREE.Vector3((k-(n-1)/2)*.2,TABLE_Y+.35,.1):cam.position.clone().addScaledVector(f,.8).addScaledVector(right,(k-(n-1)/2)*.17).add(new THREE.Vector3(0,.03,0));
    tmp.position.copy(p);tmp.lookAt(cam.position);const q=tmp.quaternion.clone();
    return sleep(k*120).then(()=>{tween(480,e=>m.scale.setScalar(1+e*.5),easeOut);return flyTo(m,p,q,480,.05)})}));
}
async function settle(){
  if(!S.last)return;
  await Promise.all(S.last.meshes.map((m,k)=>{tween(420,e=>m.scale.setScalar(1.5-e*.5));
    return flyTo(m,new THREE.Vector3((k-(S.last.n-1)/2)*.13,TABLE_Y+.03,.32),faceUpQ(Math.random()*.4-.2),450,.04)}));
}
async function youLift(){handG.visible=false;S.youGun=0;sCock();setTimeout(sSpin,250);await tween(850,k=>{S.youGun=k;S.danger=k*.9;CAM.rollT=k*.07})}
async function youShot(dead){
  if(dead){
    sBang();grade.uniforms.flash.value=1;shake=.06;await sleep(160);S.youGun=null;GUN[0].position.copy(GUN_HOME[0].p);GUN[0].quaternion.copy(GUN_HOME[0].q);
    await tween(1300,k=>grade.uniforms.fade.value=k);
    hand.forEach(m=>handG.remove(m));hand=[];P[0].hand=[];mode='spectate';cam.position.set(Math.sin(CAM.orbit)*2.7,2.25,Math.cos(CAM.orbit)*2.7);cam.lookAt(0,.9,0);S.danger=0;CAM.rollT=0;CAM.roll=0;if(paws)paws.L.visible=paws.R.visible=false;
    $('hud').classList.add('spect');await tween(1200,k=>grade.uniforms.fade.value=1-k);
  }else{
    sClick();shake=.012;await sleep(650);
    await tween(650,k=>{S.youGun=1-k;S.danger=(1-k)*.9;CAM.rollT=(1-k)*.07});
    const lp=cam.localToWorld(new THREE.Vector3(.34,-.4,-.45));S.youGun=null;GUN[0].position.copy(lp);handG.visible=true;await moveTo(GUN[0],GUN_HOME[0].p,GUN_HOME[0].q,350);
  }
}
async function rivalShot(l,dead){
  const c=C[l];if(!c)return;
  if(!c.holdGun){c.holdGun=true;await tween(500,k=>c.a.raise=k)}
  if(dead){
    sBang();flashL.position.copy(GUN[l].position);flashL.intensity=12;grade.uniforms.flash.value=.45;shake=.035;
    c.holdGun=false;c.a.dead=true;tween(300,k=>c.a.raise=1-k);for(let k=0;k<4;k++)if(C[k]&&k!==l&&P[k]&&P[k].alive)C[k].a.flinch=.5;
    const drop=GUN_HOME[l].p.clone().add(new THREE.Vector3((Math.random()-.5)*.2,0,(Math.random()-.5)*.1));await moveTo(GUN[l],drop,GUN_HOME[l].q,320);sSlam();
  }else{
    sClick();c.a.flinch=.4;await sleep(550);setMood(c,'happy',3);await tween(550,k=>c.a.raise=1-k);c.holdGun=false;await moveTo(GUN[l],GUN_HOME[l].p,GUN_HOME[l].q,300);
  }
}

/* ---------- the trigger: hold to squeeze ---------- */
let trig={on:false,t0:0,raf:0,deadline:0};
function showTrigger(sec){trig={on:true,t0:0,raf:0,deadline:performance.now()+sec*1000};S.phase='trigger';$('trigger').hidden=false;$('trigFill').style.transform='scaleX(0)';
  say('Your turn at the gun. <em>Hold</em> the trigger, or hold Space, to squeeze.');trigLoop();refresh()}
function hideTrigger(){trig.on=false;$('trigger').hidden=true;cancelAnimationFrame(trig.raf)}
function trigLoop(){
  if(!trig.on)return;const now=performance.now();
  const p=trig.t0?Math.min(1,(now-trig.t0)/900):0;$('trigFill').style.transform=`scaleX(${p})`;
  shake=Math.max(shake,.002+p*.006);
  $('trigT').textContent=`${Math.max(0,Math.ceil((trig.deadline-now)/1000))}s`;
  if(p>=1){fireTrigger();return}
  trig.raf=requestAnimationFrame(trigLoop);
}
function fireTrigger(){if(!trig.on)return;hideTrigger();S.phase='';sendIntent({type:'trigger'});refresh()}
function trigDown(e){if(!trig.on)return;e.preventDefault();audio();trig.t0=performance.now()}
function trigUp(){if(trig.on)trig.t0=0}
$('trigger').addEventListener('pointerdown',trigDown);
for(const ev of['pointerup','pointerleave','pointercancel'])$('trigger').addEventListener(ev,trigUp);

/* ---------- intents ---------- */
function sendIntent(act){
  if(ENG.on){engineIntent(mySeat,act);return}
  NET.actSeq++;netSet({act:Object.assign({},act,{seq:NET.actSeq,g:CL.g})});
  if(act.type!=='trigger'){const seq=NET.actSeq;S.waitAck=seq;setTimeout(()=>{if(S.waitAck===seq&&S.turn===0&&!S.phase){S.phase='you';refresh()}},6000)}
}

/* ---------- input ---------- */
// Desktop: the view follows the mouse (no dragging), cards are clicked, Space throws, L calls Liar.
// Touch: drag to look, tap cards; the view turns to whoever is acting when you leave it alone.
addEventListener('pointerdown',()=>audio(),{once:true});addEventListener('keydown',()=>audio(),{once:true});
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let down=null;
function pickCard(e){ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(ndc,cam);
  const hits=ray.intersectObjects(hand.filter(m=>m.visible).map(m=>m.userData.front));if(!hits.length)return null;return hand.find(m=>m.userData.front===hits[0].object)||null}
function toggle(m){if(!m||S.phase!=='you'||S.mustCall)return;const n=hand.filter(h=>h.userData.sel).length;
  if(m.userData.sel)m.userData.sel=false;else if(n<3)m.userData.sel=true;else return;sCard();refresh()}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{audio();if(e.button===2){doLiar();return}down={x:e.clientX,y:e.clientY,yaw:CAM.yawT,pitch:CAM.pitchT,moved:false,touch:e.pointerType!=='mouse'};
  if(down.touch)try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){CAM.px=e.clientX/innerWidth-.5;CAM.py=e.clientY/innerHeight-.5;hover=pickCard(e);const oc=S.mode==='dice'&&cupHit(e);CAM.overHand=!!hover||oc||e.clientY>innerHeight*.66;
    canvas.style.cursor=oc||hover&&S.phase==='you'&&!S.mustCall?'pointer':'default'}
  if(down&&down.touch){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.abs(dx)+Math.abs(dy)>10)down.moved=true;
    if(down.moved&&mode==='seat'){CAM.yawT=clamp(down.yaw+dx*.005,-1.15,1.15);CAM.pitchT=clamp(down.pitch+dy*.003,-.4,.45);CAM.userT=performance.now()}}
});
canvas.addEventListener('pointerup',e=>{if(down&&!down.moved&&e.button!==2){if(S.mode==='dice'){diceClick(e)}else if(!FINE&&e.clientY>innerHeight*.78&&S.phase!=='you')peekT=performance.now()+3000;else toggle(pickCard(e))}down=null});
document.addEventListener('mouseleave',()=>{CAM.px=0;CAM.py=0});
function doPlay(){if(S.mode==='dice'){doBid();return}if(S.phase!=='you'||S.mustCall)return;const idxs=hand.map((m,k)=>m.userData.sel?k:-1).filter(k=>k>=0);if(!idxs.length)return;S.phase='';refresh();sendIntent({type:'play',idxs})}
function doLiar(){if(S.phase!=='you'||!S.last||S.last.by===0)return;S.phase='';refresh();sendIntent({type:'call'})}
$('playBtn').onclick=()=>{audio();doPlay()};
$('liarBtn').onclick=()=>{audio();doLiar()};
$('newGame').onclick=()=>{audio();if(!ENG.on)return;if(ENG.online)hostStart();else startSolo()};
// Home: from anywhere, back to the main screen (asks first if a game is running)
async function goHome(){audio();if(!$('shop').hidden)closeShop();for(const k of['board','profile','help','snd'])$(k).hidden=true;
  const leave=async()=>{$('ov').hidden=true;if(NET.table)await netLeave();if(mode!=='select')backToSelect();panel('pickCard')};
  if(mode!=='select'){overlay('<h2>Back to the main screen?</h2><p>You leave this table and the current game ends for you.</p>',[['Stay','play',()=>{$('ov').hidden=true}],['Leave','ghost2',leave]]);return}
  await leave()}
$('menuBtn').onclick=goHome;$('homeFab').onclick=goHome;
setInterval(()=>{const open=['shop','board','profile','help','snd','ov'].some(k=>!$(k).hidden);$('homeFab').hidden=$('loading').hidden===false||mode!=='select'||(!open&&!$('pickCard').hidden)},250);
$('profileBtn').onclick=()=>{audio();$('pfMsg').textContent='';$('pfLoad').value='';openProfile()};
$('pfClose').onclick=()=>{$('profile').hidden=true};
$('pfSave').onclick=()=>{audio();const n=cleanText($('pfName').value,16);if(n.length>=2){WALLET.name=n;saveWallet()}$('pfMsg').textContent='Saving…';cloudSave(false)};
$('pfLoadBtn').onclick=()=>{audio();cloudLoad()};
$('pfLoad').addEventListener('keydown',e=>{if(e.key==='Enter')cloudLoad()});
$('mute').onclick=()=>{audio();$('snd').hidden=!$('snd').hidden};
// fullscreen: the buttons (and the F key) switch it on and off; browsers without it (iPhone Safari) hide the buttons
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function toggleFullscreen(){const d=document.documentElement;
  if(fsEl()){(document.exitFullscreen||document.webkitExitFullscreen).call(document)}
  else{const r=(d.requestFullscreen||d.webkitRequestFullscreen).call(d,{navigationUI:'hide'});if(r&&r.catch)r.catch(()=>{})}}
function fsLabel(){document.querySelectorAll('.fsBtn').forEach(b=>{b.textContent=fsEl()?'Exit fullscreen':'Fullscreen';b.hidden=!(document.fullscreenEnabled||document.webkitFullscreenEnabled)})}
document.querySelectorAll('.fsBtn').forEach(b=>b.onclick=()=>{audio();toggleFullscreen()});
document.addEventListener('fullscreenchange',fsLabel);document.addEventListener('webkitfullscreenchange',fsLabel);fsLabel();
for(const k of['sfx','amb']){const el=$('v-'+k);el.value=Math.round(AUD.levels[k]*100);el.oninput=()=>{audio();setLevel(k,el.value/100)}}
$('v-mute').checked=AUD.muted;$('v-mute').onchange=()=>{audio();setMuted($('v-mute').checked)};
$('sndClose').onclick=()=>{$('snd').hidden=true};
$('helpBtn').onclick=()=>{$('help').hidden=false};
$('shopBtn').onclick=()=>{audio();openShop()};$('shopClose').onclick=()=>{closeShop()};
$('boardBtn').onclick=()=>{audio();openBoard()};$('boardClose').onclick=()=>{$('board').hidden=true};
$('boardSave').onclick=()=>{const n=cleanText($('boardName').value,16);if(n.length<2)return;WALLET.name=n;saveWallet();submitScore();setTimeout(openBoard,600)};
$('helpClose').onclick=()=>{$('help').hidden=true};
$('emotes').innerHTML=EMOTES.map(([t],k)=>`<button class="emo" data-k="${k}">${t}</button>`).join('');
let emoteT=0;
function emote(k){
  if(mode!=='seat'||!P[0]||!P[0].alive||performance.now()<emoteT||!EMOTES[k])return;emoteT=performance.now()+1500;audio();sBlip();
  bubble(0,EMOTES[k][0]);
  if(ENG.on)engEmoteReact(mySeat,k);
  if(NET.table){NET.emoSeq++;netSet({emo:{seq:NET.emoSeq,k}})}
}
$('emotes').remove();
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();
  if(k==='f'&&!e.repeat&&!e.ctrlKey&&!e.metaKey){toggleFullscreen();return}
  if(k===' '&&trig.on){e.preventDefault();if(!trig.t0&&!e.repeat)trig.t0=performance.now();return}
  if(mode==='select'){if(!$('pickCard').hidden&&!$('select').hidden){if(k==='arrowleft'||k==='a')showPick(pick-1);if(k==='arrowright'||k==='d')showPick(pick+1);if(k==='enter'){e.preventDefault();audio();startSolo()}}return}
  if(k==='c'){peekKey=true;return}
  if(S.mode==='dice'&&diceKey(k)){e.preventDefault();return}
  if(k>='1'&&k<='5'){toggle(hand[+k-1]);return}
  if(k===' '||k==='enter'){e.preventDefault();doPlay()}
  if(k==='l')doLiar();
  if(FINE&&mode==='seat'){if(k==='arrowleft'||k==='a')CAM.look=1;if(k==='arrowright'||k==='d')CAM.look=-1}
  if(!FINE){if(k==='arrowleft'||k==='a'){CAM.yawT=clamp(CAM.yawT+.45,-1.15,1.15);CAM.userT=performance.now()}if(k==='arrowright'||k==='d'){CAM.yawT=clamp(CAM.yawT-.45,-1.15,1.15);CAM.userT=performance.now()}}
  if(k==='m'){audio();setMuted(!AUD.muted);$('v-mute').checked=AUD.muted}
  if(k==='h'||k==='?')$('help').hidden=!$('help').hidden;
});
addEventListener('keyup',e=>{if(e.key===' ')trigUp();{const k=e.key.toLowerCase();if((k==='arrowleft'||k==='a')&&CAM.look===1||(k==='arrowright'||k==='d')&&CAM.look===-1)CAM.look=0}if(e.key.toLowerCase()==='c')peekKey=false});

/* ---------- HUD ---------- */
const tags=[1,2,3].map(()=>{const t=document.createElement('div');t.className='tag';t.innerHTML='<span class="bub"></span><b></b><small></small><span class="info"></span><span class="lbid"></span>';$('tags').appendChild(t);return t});
const dots=u=>'●'.repeat(clamp(u|0,0,6))+'○'.repeat(6-clamp(u|0,0,6));
function refresh(){
  if(S.mode==='dice'&&mode!=='select'){diceRefresh();return}
  $('bidbox').hidden=true;$('bidPanel').hidden=true;$('peekBtn').hidden=true;
  $('keysDice').hidden=true;$('keysCards').hidden=false;
  const mine=S.phase==='you',n=hand.filter(h=>h.userData.sel).length;
  $('playBtn').disabled=!(mine&&!S.mustCall&&n>=1);
  $('playBtn').textContent=n?`Throw ${n} as ${NAME[S.table]}`:'Throw cards';
  $('liarBtn').disabled=!(mine&&S.last&&S.last.by!==0);
  const cl=$('claim');cl.hidden=!S.table||mode==='select';
  if(S.table){$('ctable').textContent=`${NAME[S.table]} table`;
    if(S.last&&P[S.last.by]){$('cwho').textContent=me0(S.last.by)?'You':P[S.last.by].name;$('cwhat').innerHTML=`claims <b>${S.last.n} \u00d7 ${esc(NAME[S.table])}</b>`}
    else{$('cwho').textContent='Waiting for';$('cwhat').innerHTML='the first claim'}}
  $('ctrls').hidden=!(mine&&FINE);
  $('chip').innerHTML=S.table?`${MODES[S.mode||'classic']} \u00b7 Round ${S.round} · Table: <b>${NAME[S.table]}</b>${NET.table&&NET.code?` · Code <b>${esc(NET.code)}</b>`:''}`:'';
  if(P[0]&&seated&&cast[0])$('me').innerHTML=`<b>${esc(NET.table?P[0].name:cast[0].name)}</b> <span class="dots">${dots(P[0].pulls)}</span>`;
}
function tagsUpdate(now){
  const v=new THREE.Vector3();
  for(let i=0;i<3;i++){const l=i+1,t=tags[i],c=C[l],p=P[l];
    if(!c||!p||mode==='select'){t.style.display='none';continue}
    headPos(c,v);v.y+=.3;v.project(cam);if(v.z>1){t.style.display='none';continue}
    t.style.display='';
    const rx=(v.x+1)/2*innerWidth,x=clamp(rx,70,innerWidth-70),y=clamp((1-v.y)/2*innerHeight,innerWidth<600?150:120,innerHeight-200);t.dataset.edge=rx<40?'l':rx>innerWidth-40?'r':'';
    t.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;
    t.querySelector('b').textContent=p.name;t.querySelector('small').textContent=cast[l].kind+(p.ai?'':' · player');
    t.querySelector('.info').textContent=!p.alive?'out':p.away?'reconnecting…':S.mode==='dice'?`${p.count} dice · ${dots(p.pulls)}`:`${p.count} card${p.count===1?'':'s'} · ${dots(p.pulls)}`;
    const lb=t.querySelector('.lbid'),bk=S.mode==='dice'&&p.alive&&p.bid?p.bid.q+'x'+p.bid.f:'';if(lb.dataset.k!==bk){lb.dataset.k=bk;lb.innerHTML=bk?`<span class="bidchip new">${p.bid.q} \u00d7 ${dieSvg(p.bid.f,20)}</span>`:''}
    const b=t.querySelector('.bub'),txt=p.alive&&p.bubble&&now<p.bubbleT?p.bubble:'';if(b.textContent!==txt)b.textContent=txt;
    b.classList.toggle('liar',/Liar|Lies/.test(txt));t.classList.toggle('turn',p.alive&&S.turn===l&&S.focus!=='pile');t.classList.toggle('dead',!p.alive);
  }
  $('meWrap').classList.toggle('turn',mode==='seat'&&S.turn===0&&!!P[0]&&P[0].alive&&S.focus!=='pile');
  const tl=S.turnEnd?Math.max(0,Math.ceil((S.turnEnd-now)/1000)):0;$('timer').hidden=!tl;if(tl)$('timer').textContent=`${tl}s`;
}

/* ---------- camera and hand ---------- */
const tmpO=new THREE.Object3D(),tv=new THREE.Vector3(),tv2=new THREE.Vector3();
// in Liar's Dice you lean in over the table, so the dice in front of you are easy to see
// the eye sits high enough to see the other players whole across the table, not just their heads
function seatBase(){const a=cam.aspect<1?new THREE.Vector3(0,1.58,SR+.36):new THREE.Vector3(0,1.56,SR+.42),b=cam.aspect<1?new THREE.Vector3(0,1.6,SR-.05):new THREE.Vector3(0,1.55,SR-.1);return a.lerp(b,CAM.lean||0)}
const LOOK_Y=1.02;// the height the seat view aims at in the middle of the table
function handGeom(){const d=.46,vh=2*d*Math.tan(cam.fov*Math.PI/360),vw=vh*cam.aspect;return{d,vh,vw}}
// your cards fan out from a pivot in your left paw, like a real one-handed fan
// the fan rests low at the bottom edge so the table stays visible, and comes up on your turn,
// when you move the mouse to the bottom of the screen, hold C, or tap the bottom edge on a phone
let handLift=0,peekKey=false,peekT=0;
function handWanted(){return S.phase==='you'||(FINE&&CAM.py>.3&&mode==='seat')||peekKey||performance.now()<peekT}
function handPivot(){const{d,vh}=handGeom(),reserve=((innerWidth<600?150:110)/innerHeight)*vh,up=-vh/2+reserve+.01,low=-vh/2-.045;return new THREE.Vector3(0,low+(up-low)*handLift,-d)}
function handSlot(k,n){const p=handPivot(),o=k-(n-1)/2,th=o*(n>3?.25:.29),R=.105;
  const v=new THREE.Vector3(p.x+Math.sin(th)*R,p.y+Math.cos(th)*R,p.z+k*.0015);v.rz=-th;v.th=th;return v}
const deadzone=x=>Math.sign(x)*Math.max(0,Math.abs(x)-.14)/.36;
function cameraUpdate(t,dt,now){
  if(mode==='select'&&WARD.on){wardrobeCamera(t);return}
  // the menu: on a wide screen the panel is on the right, so the character is framed to the left;
  // on a narrow one the panel is at the bottom, so the character is framed high
  if(mode==='select'){const wide=innerWidth>=900&&cam.aspect>=1.25,x=wide?-.62:0;
    cam.position.set(x+Math.sin(t*.3)*.05,wide?1.38:1.5,SR-(wide?2.15:2.3));cam.lookAt(x,wide?.98:.7,SR);return}
  if(mode==='spectate'){CAM.orbit+=dt*.07;const r=2.7;tmpO.position.set(Math.sin(CAM.orbit)*r,2.25,Math.cos(CAM.orbit)*r);tmpO.lookAt(0,.9,0);
    const k=1-Math.exp(-dt*3);cam.position.lerp(tmpO.position,k);cam.quaternion.slerp(tmpO.quaternion,k);return}
  CAM.lean=(CAM.lean||0)+(((S.mode==='dice'&&!S.counting)?1:S.mode==='dice'?.6:0)-(CAM.lean||0))*(1-Math.exp(-dt*2.5));
  const base=seatBase();
  if(FINE){
    // a steady view: it eases toward whoever is acting, the mouse only adds a slight drift,
    // and holding A/D or the arrow keys looks to the side (letting go drifts back)
    let fy=0;const f=S.focus;
    if(typeof f==='number'&&f>0&&SEAT[f])fy=Math.atan2(-(SEAT[f][0]-base.x),-(SEAT[f][1]-base.z))*.35;
    if(CAM.look)fy=CAM.look*1.05;
    const ty=fy-CAM.px*.07,tp=CAM.look?0:clamp(CAM.py*.05,-.06,.06),ka=1-Math.exp(-dt*(CAM.look?3.2:1.5));
    CAM.yawT+=(ty-CAM.yawT)*ka;CAM.pitchT+=(tp-CAM.pitchT)*ka;
  }else if(now-CAM.userT>4000){
    let fy=0;const f=S.focus;
    if(typeof f==='number'&&f>0){fy=Math.atan2(-(SEAT[f][0]-base.x),-(SEAT[f][1]-base.z));fy*=cam.aspect<1.25?.95:.3}
    const ka=1-Math.exp(-dt*2.2);CAM.yawT+=(fy-CAM.yawT)*ka;CAM.pitchT+=(0-CAM.pitchT)*ka;
  }
  const kc=1-Math.exp(-dt*5);CAM.yaw+=(CAM.yawT-CAM.yaw)*kc;CAM.pitch+=(CAM.pitchT-CAM.pitch)*kc;CAM.roll+=(CAM.rollT-CAM.roll)*kc*.7;
  const p0=Math.atan2(LOOK_Y-base.y,base.z);
  tmpO.position.copy(base);tmpO.position.y+=Math.sin(t*.9)*.003;tmpO.rotation.set(p0-CAM.pitch,CAM.yaw,CAM.roll,'YXZ');
  if(shake>.0005){tmpO.position.x+=(Math.random()-.5)*shake;tmpO.position.y+=(Math.random()-.5)*shake;shake*=.9}
  if(CAM.blend<1&&CAM.from){const k=ease(CAM.blend);cam.position.lerpVectors(CAM.from.p,tmpO.position,k);cam.quaternion.copy(CAM.from.q).slerp(tmpO.quaternion,k)}
  else{cam.position.copy(tmpO.position);cam.quaternion.copy(tmpO.quaternion)}
}
function handUpdate(dt){
  handLift+=((handWanted()?1:0)-handLift)*(1-Math.exp(-dt*7));
  const n=hand.length,kk=1-Math.exp(-dt*14),{d}=handGeom();let first=null,last=null;
  hand.forEach((m,k)=>{if(!m.visible)return;const s=handSlot(k,n),sel=m.userData.sel,hov=m===hover&&S.phase==='you'&&!S.mustCall,lift=(sel?.052:0)+(hov?.016:0);
    first=first||s;last=s;
    m.position.x+=(s.x+Math.sin(s.th)*lift-m.position.x)*kk;m.position.y+=(s.y+Math.cos(s.th)*lift-m.position.y)*kk;m.position.z=s.z;
    m.rotation.z+=(s.rz-m.rotation.z)*kk;const gl=m.userData.glow;gl.material.opacity+=((sel?.9:0)-gl.material.opacity)*kk});
  if(!paws)return;
  const show=mode==='seat'&&P[0]&&P[0].alive;
  paws.L.visible=show&&handG.visible&&!!first;paws.R.visible=show&&(S.youGun!=null||S.throwing);
  const pv=handPivot();
  if(first)paws.L.position.set(pv.x,pv.y,pv.z+.0045);
  if(S.youGun!=null){const k=S.youGun,hw=.24*Math.tan(cam.fov*Math.PI/360)*cam.aspect,gx=Math.min(.2,hw*.82);
    const sway=trig.on?Math.sin(performance.now()/140)*.004*(1+(trig.t0?2:0)):0;
    const lp=tv2.set(lerp(gx+.08,gx,k)+sway,lerp(-.4,-.05,k)+sway*.6,lerp(-.45,-.24,k));paws.R.position.copy(lp).add(tv.set(.03,-.07,.04));
    GUN[0].position.copy(cam.localToWorld(lp.clone()));GUN[0].lookAt(cam.localToWorld(tv.set(-.07,.03,.06)))}

}

/* ---------- frame ---------- */
function fit(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);composer.setSize(w,h);bloom.resolution.set(w/2,h/2);
  cam.aspect=w/h;cam.fov=cam.aspect<1?72:58;cam.updateProjectionMatrix()}
addEventListener('resize',fit);fit();
let last=performance.now(),slowT=0,pr=R.getPixelRatio();
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
  // keep it smooth: lower the render resolution a step if frames stay slow
  slowT=dt>.026?slowT+dt:Math.max(0,slowT-dt*.5);if(slowT>2&&pr>1){pr=Math.max(1,pr-.25);R.setPixelRatio(pr);composer.setPixelRatio&&composer.setPixelRatio(pr);fit();slowT=0}
  runAnims(now);sceneUpdate(t,dt);
  turnUpdate(t,dt);
  if(tableCard.visible){tableCard.rotation.set(0,t*.8,0);tableCard.position.y=TABLE_Y+.2+Math.sin(t*1.4)*.012}cameraUpdate(t,dt,now);
  for(let l=0;l<4;l++){const c=C[l];if(!c)continue;const f=S.focus;let tp;
    if(f==='pile'||f===l)tp=tv.set(0,TABLE_Y,.15);else if(typeof f==='number'&&C[f])tp=headPos(C[f],tv);else tp=tv.copy(cam.position);
    charUpdate(c,t,dt,tp)}
  if(preview){charUpdate(preview,t,dt,cam.position);wardrobeUpdate()}
  lifeUpdate(t,dt,S.focus!=null&&S.danger>.3?tv2.set(0,1.1,0):null);
  handUpdate(dt);diceUpdate(dt);
  grade.uniforms.time.value=t;grade.uniforms.danger.value+=((S.danger||0)-grade.uniforms.danger.value)*.1;grade.uniforms.flash.value*=.88;
  composer.render();tagsUpdate(now);
}

/* ---------- boot ---------- */
const fontsReady=document.fonts?Promise.race([document.fonts.load("66px 'Pirata One'"),sleep(2500)]):Promise.resolve();
// 3D-model characters load before the menu; one that fails to load is left out of the cast
preloadModels();
const rigsReady=Promise.all(Object.keys(RIG_SPECS).map(id=>Promise.race([rigLoad(id),sleep(25000).then(()=>{throw new Error('timeout')})]).catch(e=>{console.warn('model',id,e);RIG.failed[id]=1;const i=ROSTER.findIndex(r=>r.id===id);if(i>=0)ROSTER.splice(i,1)})));
Promise.all([fontsReady,rigsReady]).then(()=>refreshCardTextures()).catch(()=>{}).then(()=>{
  renderCoins();showPick(0);panel('pickCard');setTimeout(()=>npcBuild([ROSTER[pick].id]),400);$('loading').hidden=true;$('select').hidden=false;requestAnimationFrame(frame);
  prewarmChars(ROSTER.slice(1));
});
addEventListener('blur',()=>{CAM.look=0;peekKey=false});
