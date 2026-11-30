// game.js: what each player sees. It animates the engine's events, runs the menus and lobby,
// the hand, the trigger, the camera and the HUD. The same code serves solo, host and guest.

/* ---------- seats, guns, table card ---------- */
const SEAT=[[0,1.55],[-1.55,0],[0,-1.55],[1.55,0]];
const GUN=SEAT.map(()=>makeGun());
const GUN_HOME=SEAT.map((s,i)=>{const o=new THREE.Object3D();o.position.set(s[0],0,s[1]);o.lookAt(0,0,0);o.updateMatrixWorld();
  const x=i?.34:-.34,p=o.localToWorld(new THREE.Vector3(x,TABLE_Y+.016,.66)),t=o.localToWorld(new THREE.Vector3(x*.2,TABLE_Y+.016,.8));
  const d=new THREE.Object3D();d.position.copy(p);d.lookAt(t);d.rotateZ(Math.PI/2);return{p,q:d.quaternion.clone()}});
GUN.forEach((g,i)=>{g.position.copy(GUN_HOME[i].p);g.quaternion.copy(GUN_HOME[i].q)});
scene.add(box(.17,.03,.07,MAT.brass,0,TABLE_Y+.015,-.12));
const tableCard=cardMesh('crown');tableCard.scale.setScalar(1.25);tableCard.position.set(0,TABLE_Y+.1,-.12);tableCard.rotation.x=-.12;tableCard.visible=false;scene.add(tableCard);
const fp=new THREE.Group();cam.add(fp);const handG=new THREE.Group();fp.add(handG);
const fpLight=new THREE.PointLight(0xffc88a,.3,1.4,2);fpLight.position.set(0,.3,-.1);fp.add(fpLight);

/* ---------- view state ---------- */
let P=[],S={pile:[]},hand=[],C=[null,null,null,null],cast=[],pick=0,paws=null,mode='select',preview=null,hover=null,shake=0;
let mySeat=0,seated=true,Q=[],qBusy=false,beatT=null,lobbyNick='';
const CAM={yaw:0,pitch:0,yawT:0,pitchT:0,roll:0,rollT:0,userT:-1e9,blend:1,from:null,px:0,py:0,orbit:0};
const isTrue=c=>c===S.table||c==='wild';
const li=g=>(g-mySeat+4)%4,gi=l=>(l+mySeat)%4;
const me0=l=>l===0&&seated;
const who=l=>me0(l)?'You':P[l].name;
const vb=(l,a,b)=>me0(l)?b:a;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function say(t){$('status').innerHTML=t}
function seatsNow(){return ENG.on?pubSeats():(CL.seats||[])}

/* ---------- character select and menus ---------- */
const TELLS={look:'glances away',blink:'blinks fast',shake:'fidgets'};
function showPick(i){
  pick=(i+ROSTER.length)%ROSTER.length;const sp=ROSTER[pick];
  if(preview)scene.remove(preview.root);preview=buildChar(sp);placeChar(preview,SEAT[0]);preview.a.talk=.7;
  $('pName').textContent=sp.name;$('pKind').textContent=sp.kind;$('pBlurb').textContent=sp.blurb;
  $('pTell').textContent=`Tell when bluffing: ${TELLS[sp.tell]}`;
  $('pDots').innerHTML=ROSTER.map((_,k)=>`<i class="${k===pick?'on':''}"></i>`).join('');
  if(ac)speak(sp.id,'Ahoy, '+sp.name);
  if(NET.table)netSet({sp:sp.id});
}
$('prev').onclick=()=>{audio();sBlip();showPick(pick-1)};
$('next').onclick=()=>{audio();sBlip();showPick(pick+1)};
function panel(id){for(const k of['pickCard','online','lobby'])$(k).hidden=k!==id}
$('solo').onclick=()=>{audio();startSolo()};
$('friends').onclick=async()=>{audio();panel('online');$('nick').value=lobbyNick||ROSTER[pick].name;$('netMsg').textContent='Connecting\u2026';
  $('create').disabled=$('join').disabled=true;
  const room=await roomP;$('netMsg').textContent=room?'':(/claude\.ai$/.test(location.hostname)||location.hostname.endsWith('.claude.ai')?'Online play needs you to be signed in to Claude.':'Online play is not set up on this website yet. Solo play works.');
  $('create').disabled=$('join').disabled=!room};
$('onlineBack').onclick=()=>panel('pickCard');
$('create').onclick=async()=>{audio();await enterLobby(newCode(),true)};
$('join').onclick=async()=>{audio();const code=cleanText($('code').value,12).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(code.length<3){$('netMsg').textContent='Type the table code your friend shared.';return}await enterLobby(code,false)};
$('code').addEventListener('keydown',e=>{if(e.key==='Enter')$('join').click()});
async function enterLobby(code,host){
  lobbyNick=cleanText($('nick').value,16)||ROSTER[pick].name;$('netMsg').textContent='Joining\u2026';
  try{await netJoin(code,host,lobbyNick,ROSTER[pick].id)}catch(e){$('netMsg').textContent=e.message==='offline'?'Online play is not available in this view.':'Could not join that table. Try again.';return}
  $('netMsg').textContent='';$('lobbyCode').textContent=code;panel('lobby');renderLobby();
}
function renderLobby(){
  if($('lobby').hidden||!NET.table)return;
  const ps=netPeerList();$('lobbyList').innerHTML='';
  ps.forEach(p=>{const row=document.createElement('li');const b=document.createElement('b');b.textContent=cleanText(p.presence.nick)||'Sailor';
    const s=document.createElement('span');s.textContent=` the ${spInfo(validSp(p.presence.sp)).kind}${p.presence.role==='host'?' \u00b7 host':''}${p.isMe&&p.sameTab?' \u00b7 you':''}`;row.append(b,s);$('lobbyList').append(row)});
  for(let k=ps.length;k<4;k++){const row=document.createElement('li');row.className='bot';row.textContent='Empty seat: a bot will play';$('lobbyList').append(row)}
  const host=NET.role==='host';$('lobbyStart').hidden=!host;$('lobbyWait').hidden=host;
  $('lobbyWait').textContent=netHost()?'Waiting for the host to deal\u2026':'Waiting for the host to arrive\u2026';
  $('lobbyNote').textContent=ps.length>4?`${ps.length-4} more will watch until a seat frees up.`:'';
}
$('lobbyStart').onclick=()=>{audio();hostStart()};
$('lobbyLeave').onclick=async()=>{await netLeave();panel('pickCard')};
function hostStart(){
  const ps=netPeerList(),others=ps.filter(p=>!(p.isMe&&p.sameTab)&&p.presence.role!=='host').slice(0,3);
  const seats=[{kind:'human',name:lobbyNick,sp:ROSTER[pick].id,peer:NET.peer}];
  others.forEach(p=>seats.push({kind:'remote',name:cleanText(p.presence.nick)||'Sailor',sp:validSp(p.presence.sp),peer:p.peer,pk:String(p.presence.pk||'')}));
  const used=new Set(seats.map(s=>s.sp)),pool=ROSTER.filter(r=>!used.has(r.id)).sort(()=>Math.random()-.5);
  while(seats.length<4){const r=pool.shift()||ROSTER[rnd(6)];seats.push({kind:'ai',name:r.name,sp:r.id})}
  enterGame();engRun(seats,{online:true});
}
function startSolo(){
  if(NET.table)netLeave();
  const you=ROSTER[pick],others=ROSTER.filter((_,k)=>k!==pick).sort(()=>Math.random()-.5).slice(0,3);
  enterGame();engRun([{kind:'human',name:'You',sp:you.id},...others.map(r=>({kind:'ai',name:r.name,sp:r.id}))],{online:false});
}
function enterGame(){
  if(preview){scene.remove(preview.root);preview=null}
  if(mode==='select'){CAM.from={p:cam.position.clone(),q:cam.quaternion.clone()};CAM.blend=0;tween(1600,k=>CAM.blend=k)}
  mode='seat';$('select').hidden=true;$('hud').hidden=false;$('ov').hidden=true;
}
function backToSelect(){
  engStop();if(NET.table&&NET.role==='host')netSet({st:null});
  Q=[];mode='select';$('ov').hidden=true;$('hud').hidden=true;$('select').hidden=false;$('hud').classList.remove('spect');
  for(let i=0;i<4;i++)if(C[i]){scene.remove(C[i].root);C[i]=null}
  clearPile();tableCard.visible=false;hand.forEach(m=>handG.remove(m));hand=[];if(paws)paws.L.visible=paws.R.visible=false;
  stopBeats();hideTrigger();setTension(false);grade.uniforms.fade.value=0;S={pile:[]};
  panel(NET.table?'lobby':'pickCard');showPick(pick);renderLobby();
}
function onHostGone(){if(mode==='select'&&$('lobby').hidden)return;
  overlay(`<h2 class="red">The host left</h2><p>The table closed when the host left.</p>`,[['Back to the menu','play',async()=>{await netLeave();backToSelect()}]])}
async function onHostState(st,hpk){
  if(!st||typeof st!=='object'||!st.g||!Array.isArray(st.seats)||!Array.isArray(st.log))return;
  CL.hostPk=String(hpk||'');
  if(st.g!==CL.g){CL.g=st.g;CL.lastEv=0;CL.hv=0;CL.hand=[];CL.seats=st.seats;Q=[];
    if(mode==='select')enterGame();if(!st.log.length||st.log[0].id!==1)consume({t:'start'})}
  CL.seats=st.seats;
  const mine=st.h&&NET.peer?st.h[NET.peer]:null;
  if(mine&&mine.v>CL.hv){try{const txt=await unseal(CL.hostPk,mine.x);if(mine.v>CL.hv){CL.hv=mine.v;CL.hand=[...txt].map(c=>DECODE[c]).filter(Boolean);CL.waiters.splice(0).forEach(f=>f())}}catch(e){console.error(e)}}
  for(const ev of st.log)if(ev&&ev.id>CL.lastEv){CL.lastEv=ev.id;consume(ev)}
}
function onRemoteEmote(peer,k){
  const ss=seatsNow(),g=ss.findIndex(s=>s.p===peer);if(g<0||!EMOTES[k]||mode==='select')return;
  bubble(li(g),EMOTES[k][0]);if(ENG.on)engEmoteReact(g,k);
}
function myHand(hv){
  if(ENG.on)return Promise.resolve(ENG.seats[mySeat].hand.slice());
  if(CL.hv>=hv)return Promise.resolve(CL.hand.slice());
  return new Promise(res=>{const t=setTimeout(()=>res(CL.hand.slice()),4000);CL.waiters.push(()=>{clearTimeout(t);res(CL.hand.slice())})});
}

/* ---------- table helpers ---------- */
function updFan(l){const c=C[l];if(!c||!c.fan)return;while(c.fan.children.length)c.fan.remove(c.fan.children[0]);
  const n=P[l]&&P[l].alive?P[l].count:0;
  for(let k=0;k<n;k++){const m=cardMesh('back');m.children[0].visible=false;m.rotation.y=Math.PI;m.scale.setScalar(.75);const o=k-(n-1)/2;
    m.position.set(o*.024,-Math.abs(o)*.004,k*.002);m.rotation.z=o*.16;c.fan.add(m)}}
function buildHand(){hand.forEach(m=>handG.remove(m));hand=(P[0].hand||[]).map(r=>{const m=cardMesh(r,true);m.position.set(0,-.5,-.46);handG.add(m);return m})}
function clearPile(){(S.pile||[]).forEach(m=>scene.remove(m));S.pile=[]}
function pilePos(){const n=S.pile.length;return new THREE.Vector3((Math.random()-.5)*.18,TABLE_Y+.002+n*.0022,.12+(Math.random()-.5)*.14)}
const faceDown=()=>new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI/2,Math.random()*6.28,0,'YXZ'));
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
function syncSeats(){const ss=CL.seats;if(!ss||P.length!==4)return;for(let l=0;l<4;l++){const s=ss[gi(l)];if(!s)continue;const p=P[l];
  if(p.alive&&!s.a){p.alive=false;if(C[l])C[l].a.dead=true}p.pulls=s.u|0;if(!me0(l)&&p.count!==s.c){p.count=s.c|0;updFan(l)}}}
const HANDLERS={
  async start(){
    const ss=seatsNow();if(ss.length!==4)return;
    if(ENG.on){mySeat=ENG.local;seated=true}else{const k=ss.findIndex(s=>s.p&&s.p===NET.peer);seated=k>=0;mySeat=seated?k:0}
    cast=[0,1,2,3].map(l=>spInfo(validSp(ss[gi(l)].s)));
    P=[0,1,2,3].map(l=>{const s=ss[gi(l)];return{name:cleanText(s.n)||'Sailor',alive:true,count:0,pulls:0,bubble:'',bubbleT:0,hand:[],ai:!!s.k}});
    for(let l=0;l<4;l++){if(C[l]){scene.remove(C[l].root);C[l]=null}if(l>0||!seated){C[l]=buildChar(cast[l]);placeChar(C[l],SEAT[l]);C[l].gun=GUN[l]}}
    if(paws)fp.remove(paws.L,paws.R);paws=null;if(seated){paws=buildPaws(cast[0]);fp.add(paws.L,paws.R)}
    for(let i=0;i<4;i++){GUN[i].position.copy(GUN_HOME[i].p);GUN[i].quaternion.copy(GUN_HOME[i].q)}
    clearPile();hand.forEach(m=>handG.remove(m));hand=[];stopBeats();hideTrigger();setTension(false);
    S={pile:[],last:null,phase:'',table:null,round:0,focus:null,danger:0,youGun:null,turn:null};
    CAM.rollT=0;grade.uniforms.fade.value=0;handG.visible=true;tableCard.visible=false;
    if(mode!=='select')mode=seated?'seat':'spectate';
    $('hud').classList.toggle('spect',!seated);$('ov').hidden=true;$('newGame').hidden=!ENG.on;
    say(seated?'Pull up a chair. Dealing soon\u2026':'You are watching this game. You get a seat in the next one.');refresh();
  },
  async deal(ev){
    S.round=ev.r|0;S.table=RANKS.includes(ev.tb)?ev.tb:'crown';S.last=null;S.turn=null;clearPile();
    P.forEach(p=>{p.count=p.alive?5:0;p.bubble=''});
    tableCard.userData.front.material.map=cardTex(S.table);tableCard.userData.front.material.needsUpdate=true;tableCard.visible=true;
    if(seated&&P[0].alive){P[0].hand=await myHand(ev.hv)}else P[0].hand=[];
    buildHand();for(let l=0;l<4;l++)if(!me0(l))updFan(l);sShuffle();
    say(`Round ${S.round}. The table card is <em>${NAME[S.table]}</em>.`);refresh();await qs(900);
  },
  turn(ev){
    const l=li(ev.s);S.turn=l;S.focus=l;S.mustCall=!!ev.m;
    if(me0(l)){S.phase='you';say(S.mustCall?'Everyone else is out of cards. You must call <em>Liar</em>.':S.last&&S.last.by!==0?`${esc(P[S.last.by].name)} claims ${S.last.n} <em>${NAME[S.table]}</em>. Play on, or call Liar?`:`Your lead. Pick 1\u20133 cards to play as <em>${NAME[S.table]}</em>.`)}
    else{S.phase='';say(`${esc(P[l].name)} is thinking\u2026`)}
    refresh();
  },
  async play(ev){
    const l=li(ev.s),n=clamp(ev.n|0,1,3),meshes=[];S.phase='';S.waitAck=0;
    if(me0(l)){
      const ix=(Array.isArray(ev.ix)?ev.ix:[]).slice().sort((a,b)=>b-a);
      ix.forEach(k=>{const hm=hand[k];if(!hm)return;const m=cardMesh(hm.userData.rank);hm.getWorldPosition(m.position);hm.getWorldQuaternion(m.quaternion);
        scene.add(m);meshes.push(m);handG.remove(hm);hand.splice(k,1);P[0].hand.splice(k,1)});
      if(!ENG.on&&CL.hv>=ev.hv&&CL.hand.length!==P[0].hand.length){P[0].hand=CL.hand.slice();buildHand()}
    }else{
      const from=new THREE.Vector3();if(C[l])C[l].fan.getWorldPosition(from);
      for(let k=0;k<n;k++){const m=cardMesh('back');m.userData.rank=null;m.position.copy(from);if(C[l])m.quaternion.copy(C[l].root.quaternion);scene.add(m);meshes.push(m)}
      P[l].count=Math.max(0,P[l].count-n);updFan(l);
    }
    S.last={by:l,n:meshes.length||n,meshes};refresh();
    await Promise.all(meshes.map((m,k)=>sleep(k*110).then(()=>{sCard();S.pile.push(m);return moveTo(m,pilePos(),faceDown(),480)})));
    const c=C[l];
    if(ev.x)bubble(l,ev.x);if(ev.tl&&c){c.a.tell=1.6;c.a.tellType=cast[l].tell}if(ev.md&&c)setMood(c,ev.md,1.6);
    say(`${esc(who(l))} ${vb(l,'plays','play')} ${n}, claiming <em>${NAME[S.table]}</em>.`);
    await qs(300);
  },
  say(ev){const l=li(ev.s);if(!P[l])return;bubble(l,ev.x);const c=C[l];if(ev.lf)P[l].ai=true;if(!c)return;if(ev.tl){c.a.tell=1.4;c.a.tellType=cast[l].tell}if(ev.md)setMood(c,ev.md,2);if(ev.lg)c.a.laugh=.8},
  async call(ev){
    const c=li(ev.s),t=li(ev.tg);S.phase='';S.waitAck=0;sSlam();bubble(c,ev.x||'Liar!');
    if(C[c])setMood(C[c],'angry',3);if(C[t])setMood(C[t],'scared',2);
    say(`<b>${esc(who(c))}</b> ${vb(c,'calls','call')} ${me0(t)?'you':esc(P[t].name)} a liar!`);S.focus='pile';refresh();await qs(1000);
  },
  async rev(ev){
    if(!S.last)return;const t=li(ev.s),lie=!!ev.l,cards=Array.isArray(ev.c)?ev.c:[];
    S.last.meshes.forEach((m,k)=>{const r=RANKS.includes(cards[k])||cards[k]==='wild'?cards[k]:'wild';m.userData.rank=r;m.userData.front.material.map=cardTex(r);m.userData.front.material.needsUpdate=true});
    await reveal();
    const caller=S.turn;
    say(lie?`${esc(who(t))} ${vb(t,'was','were')} <em>lying</em>.`:`All true. ${caller!=null?esc(who(caller))+' '+vb(caller,'was','were'):'The caller was'} <em>wrong</em>.`);
    if(ev.x)bubble(t,ev.x);
    if(C[t]){if(lie)setMood(C[t],'sad',3);else{C[t].a.laugh=.9;setMood(C[t],'smug',3)}}
    if(caller!=null&&C[caller])setMood(C[caller],lie?'smug':'sad',3);
    await qs(1700);await settle();
  },
  async lift(ev){
    const l=li(ev.s);P[l].pulls=ev.u|0;S.focus=l;lean(.16,l);setTension(true);for(let k=0;k<4;k++)if(C[k]&&k!==l)setMood(C[k],'scared',5);
    say(`${esc(who(l))} ${vb(l,'lifts','lift')} the revolver. Chamber ${P[l].pulls} of 6\u2026`);refresh();startBeats();
    if(me0(l)){await youLift();showTrigger(ev.dl||15)}
    else{const c=C[l];if(c){c.holdGun=true;setMood(c,'scared',8);sCock();setTimeout(sSpin,250);await tween(750,k=>c.a.raise=k)}
      if(ev.dl)say(`${esc(P[l].name)} has the revolver to their head. Waiting for the trigger\u2026`)}
  },
  async shot(ev){
    const l=li(ev.s),dead=!!ev.d;stopBeats();hideTrigger();S.phase='';
    if(me0(l))await youShot(dead);else await rivalShot(l,dead);
    if(dead){P[l].alive=false;P[l].count=0;if(!me0(l))updFan(l);say(`<em>BANG.</em> ${me0(l)?'You are out.':esc(P[l].name)+' is out.'}`)}
    else{say(`<em>Click.</em> ${esc(who(l))} ${vb(l,'lives','live')} another round.`);if(ev.x)bubble(l,ev.x)}
    lean(0);setTension(false);S.focus=null;refresh();await qs(1500);
  },
  async over(ev){
    const l=li(ev.w),won=me0(l),w=P[l];if(!w)return;S.phase='';S.focus=l;refresh();
    if(C[l]&&!won){C[l].a.laugh=2;setMood(C[l],'happy',6)}won?sSting():sDoom();
    await qs(1200);
    const head=won?`<h2>Last one standing</h2><p>The tavern goes quiet. The pot is yours.</p>`:`<h2 class="red">${esc(w.name)} wins</h2><p>${esc(w.name)} the ${esc(cast[l].kind)} takes the pot.</p>`;
    if(ENG.on&&!ENG.online)overlay(head,[['Play again','play',()=>startSolo()],['Change character','ghost2',()=>backToSelect()]]);
    else if(ENG.on)overlay(head,[['Deal again','play',()=>hostStart()],['Back to the lobby','ghost2',()=>backToSelect()]]);
    else overlay(head+`<p>Waiting for the host to deal again\u2026</p>`,[['Leave the table','ghost2',async()=>{await netLeave();backToSelect()}]]);
  }
};

/* ---------- reveal and the revolver ---------- */
async function reveal(){
  const ms=S.last.meshes,n=ms.length,f=new THREE.Vector3(),right=new THREE.Vector3(),tmp=new THREE.Object3D();
  cam.getWorldDirection(f);right.crossVectors(f,cam.up).normalize();
  await Promise.all(ms.map((m,k)=>{
    const p=mode!=='seat'?new THREE.Vector3((k-(n-1)/2)*.2,TABLE_Y+.35,.1):cam.position.clone().addScaledVector(f,.8).addScaledVector(right,(k-(n-1)/2)*.17).add(new THREE.Vector3(0,.03,0));
    tmp.position.copy(p);tmp.lookAt(cam.position);const q=tmp.quaternion.clone();
    return sleep(k*160).then(()=>{sCard();tween(520,e=>m.scale.setScalar(1+e*.5));return moveTo(m,p,q,520)})}));
  ms.forEach(m=>{if(!isTrue(m.userData.rank))m.userData.front.material.emissive.set(0x8a0c0c)});
}
async function settle(){
  if(!S.last)return;
  await Promise.all(S.last.meshes.map((m,k)=>{const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,Math.random()*.4-.2,0,'YXZ'));
    tween(400,e=>m.scale.setScalar(1.5-e*.5));return moveTo(m,new THREE.Vector3((k-(S.last.n-1)/2)*.13,TABLE_Y+.03,.32),q,450)}));
}
async function youLift(){handG.visible=false;S.youGun=0;sCock();setTimeout(sSpin,250);await tween(850,k=>{S.youGun=k;S.danger=k*.9;CAM.rollT=k*.07})}
async function youShot(dead){
  if(dead){
    sBang();grade.uniforms.flash.value=1;shake=.06;await sleep(160);S.youGun=null;GUN[0].position.copy(GUN_HOME[0].p);GUN[0].quaternion.copy(GUN_HOME[0].q);
    await tween(1300,k=>grade.uniforms.fade.value=k);
    hand.forEach(m=>handG.remove(m));hand=[];P[0].hand=[];mode='spectate';S.danger=0;CAM.rollT=0;CAM.roll=0;if(paws)paws.L.visible=paws.R.visible=false;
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
    c.holdGun=false;c.a.dead=true;tween(300,k=>c.a.raise=1-k);for(let k=0;k<4;k++)if(C[k]&&k!==l&&P[k].alive)C[k].a.flinch=.5;
    const drop=GUN_HOME[l].p.clone().add(new THREE.Vector3((Math.random()-.5)*.2,0,(Math.random()-.5)*.1));await moveTo(GUN[l],drop,GUN_HOME[l].q,320);sSlam();
  }else{
    sClick();c.a.flinch=.4;await sleep(550);setMood(c,'happy',3);await tween(550,k=>c.a.raise=1-k);c.holdGun=false;await moveTo(GUN[l],GUN_HOME[l].p,GUN_HOME[l].q,300);
  }
}

/* ---------- the trigger: hold to squeeze ---------- */
let trig={on:false,t0:0,raf:0,deadline:0};
function showTrigger(sec){trig={on:true,t0:0,raf:0,deadline:performance.now()+sec*1000};S.phase='trigger';$('trigger').hidden=false;$('trigFill').style.transform='scaleX(0)';
  say('Your turn at the gun. <em>Hold</em> the trigger to squeeze.');trigLoop();refresh()}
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
  if(act.type!=='trigger'){const seq=NET.actSeq;S.waitAck=seq;setTimeout(()=>{if(S.waitAck===seq&&S.turn===0&&!S.phase){S.phase='you';refresh()}},5000)}
}

/* ---------- input ---------- */
addEventListener('pointerdown',()=>audio(),{once:true});addEventListener('keydown',()=>audio(),{once:true});
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let down=null;
function pickCard(e){ndc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(ndc,cam);
  const hits=ray.intersectObjects(hand.map(m=>m.userData.front));if(!hits.length)return null;return hand.find(m=>m.userData.front===hits[0].object)||null}
function toggle(m){if(!m||S.phase!=='you'||S.mustCall)return;const n=hand.filter(h=>h.userData.sel).length;
  if(m.userData.sel)m.userData.sel=false;else if(n<3)m.userData.sel=true;else return;sCard();refresh()}
canvas.addEventListener('pointerdown',e=>{audio();down={x:e.clientX,y:e.clientY,yaw:CAM.yawT,pitch:CAM.pitchT,moved:false};try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){CAM.px=e.clientX/innerWidth-.5;CAM.py=e.clientY/innerHeight-.5}
  if(down){const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.abs(dx)+Math.abs(dy)>8)down.moved=true;
    if(down.moved&&mode==='seat'){CAM.yawT=clamp(down.yaw+dx*.004,-1.15,1.15);CAM.pitchT=clamp(down.pitch+dy*.003,-.4,.45);CAM.userT=performance.now()}}
  else if(e.pointerType==='mouse'){hover=pickCard(e);canvas.style.cursor=hover&&S.phase==='you'&&!S.mustCall?'pointer':'default'}
});
canvas.addEventListener('pointerup',e=>{if(down&&!down.moved)toggle(pickCard(e));down=null});
canvas.addEventListener('dblclick',()=>{CAM.yawT=0;CAM.pitchT=0});
function doPlay(){if(S.phase!=='you'||S.mustCall)return;const idxs=hand.map((m,k)=>m.userData.sel?k:-1).filter(k=>k>=0);if(!idxs.length)return;S.phase='';refresh();sendIntent({type:'play',idxs})}
function doLiar(){if(S.phase!=='you'||!S.last||S.last.by===0)return;S.phase='';refresh();sendIntent({type:'call'})}
$('playBtn').onclick=()=>{audio();doPlay()};
$('liarBtn').onclick=()=>{audio();doLiar()};
$('newGame').onclick=()=>{audio();if(!ENG.on)return;if(ENG.online)hostStart();else startSolo()};
$('menuBtn').onclick=()=>{audio();overlay('<h2>Leave the table?</h2><p>The current game ends for you.</p>',[['Stay','play',()=>{$('ov').hidden=true}],['Leave','ghost2',async()=>{if(NET.table&&NET.role!=='host')await netLeave();backToSelect()}]])};
$('mute').onclick=()=>{audio();$('snd').hidden=!$('snd').hidden};
for(const k of['music','sfx','amb']){const el=$('v-'+k);el.value=Math.round(AUD.levels[k]*100);el.oninput=()=>{audio();setLevel(k,el.value/100)}}
$('v-mute').checked=AUD.muted;$('v-mute').onchange=()=>{audio();setMuted($('v-mute').checked)};
$('sndClose').onclick=()=>{$('snd').hidden=true};
$('helpBtn').onclick=()=>{$('help').hidden=false};
$('helpClose').onclick=()=>{$('help').hidden=true};
$('emotes').innerHTML=EMOTES.map(([t],k)=>`<button class="emo" data-k="${k}">${t}</button>`).join('');
let emoteT=0;
function emote(k){
  if(mode!=='seat'||!P[0]||!P[0].alive||performance.now()<emoteT||!EMOTES[k])return;emoteT=performance.now()+1500;audio();sBlip();
  bubble(0,EMOTES[k][0]);
  if(ENG.on)engEmoteReact(mySeat,k);
  if(NET.table){NET.emoSeq++;netSet({emo:{seq:NET.emoSeq,k}})}
}
$('emotes').addEventListener('click',e=>{const b=e.target.closest('.emo');if(b)emote(+b.dataset.k)});
addEventListener('keydown',e=>{
  if(e.target.tagName==='INPUT')return;const k=e.key.toLowerCase();
  if(k===' '&&trig.on){e.preventDefault();if(!trig.t0&&!e.repeat)trig.t0=performance.now();return}
  if(mode==='select'){if(!$('pickCard').hidden&&!$('select').hidden){if(k==='arrowleft'||k==='a')showPick(pick-1);if(k==='arrowright'||k==='d')showPick(pick+1);if(k==='enter'){e.preventDefault();audio();startSolo()}}return}
  if(k>='1'&&k<='5'){toggle(hand[+k-1]);return}
  if(k==='enter'||k===' '){e.preventDefault();doPlay()}
  if(k==='l')doLiar();
  const ek='qwer'.indexOf(k);if(ek>=0)emote(ek);
  if(k==='arrowleft'||k==='a'){CAM.yawT=clamp(CAM.yawT+.45,-1.15,1.15);CAM.userT=performance.now()}
  if(k==='arrowright'||k==='d'){CAM.yawT=clamp(CAM.yawT-.45,-1.15,1.15);CAM.userT=performance.now()}
  if(k==='s'||k==='arrowdown'){CAM.yawT=0;CAM.pitchT=0}
  if(k==='m'){audio();setMuted(!AUD.muted);$('v-mute').checked=AUD.muted}
  if(k==='h'||k==='?')$('help').hidden=!$('help').hidden;
});
addEventListener('keyup',e=>{if(e.key===' ')trigUp()});

/* ---------- HUD ---------- */
const tags=[1,2,3].map(()=>{const t=document.createElement('div');t.className='tag';t.innerHTML='<span class="bub"></span><b></b><small></small><span class="info"></span>';$('tags').appendChild(t);return t});
const dots=u=>'\u25cf'.repeat(clamp(u|0,0,6))+'\u25cb'.repeat(6-clamp(u|0,0,6));
function refresh(){
  const mine=S.phase==='you',n=hand.filter(h=>h.userData.sel).length;
  $('playBtn').disabled=!(mine&&!S.mustCall&&n>=1);
  $('playBtn').textContent=n?`Play ${n} as ${NAME[S.table]}`:'Play cards';
  $('liarBtn').disabled=!(mine&&S.last&&S.last.by!==0);
  $('chip').innerHTML=S.table?`Round ${S.round} \u00b7 Table: <b>${NAME[S.table]}</b>${NET.table&&NET.code?` \u00b7 Code <b>${esc(NET.code)}</b>`:''}`:'';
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
    t.querySelector('b').textContent=p.name;t.querySelector('small').textContent=cast[l].kind+(p.ai?'':' \u00b7 player');
    t.querySelector('.info').textContent=p.alive?`${p.count} card${p.count===1?'':'s'} \u00b7 ${dots(p.pulls)}`:'out';
    const b=t.querySelector('.bub'),txt=p.alive&&p.bubble&&now<p.bubbleT?p.bubble:'';if(b.textContent!==txt)b.textContent=txt;
    b.classList.toggle('liar',/Liar|Lies/.test(txt));t.classList.toggle('turn',p.alive&&S.focus===l);t.classList.toggle('dead',!p.alive);
  }
}

/* ---------- camera and hand ---------- */
const tmpO=new THREE.Object3D(),tv=new THREE.Vector3(),tv2=new THREE.Vector3();
function seatBase(){return cam.aspect<1?new THREE.Vector3(0,1.4,1.88):new THREE.Vector3(0,1.3,1.74)}
function cameraUpdate(t,dt,now){
  if(mode==='select'){cam.position.set(Math.sin(t*.3)*.06,1.18,.28);cam.lookAt(0,1.0,1.55);return}
  if(mode==='spectate'){CAM.orbit+=dt*.07;const r=2.7;tmpO.position.set(Math.sin(CAM.orbit)*r,2.25,Math.cos(CAM.orbit)*r);tmpO.lookAt(0,.9,0);
    const k=1-Math.exp(-dt*3);cam.position.lerp(tmpO.position,k);cam.quaternion.slerp(tmpO.quaternion,k);return}
  const base=seatBase();
  if(now-CAM.userT>3500){
    let fy=0;const f=S.focus;
    if(typeof f==='number'&&f>0){fy=Math.atan2(-(SEAT[f][0]-base.x),-(SEAT[f][1]-base.z));fy*=cam.aspect<1.25?.95:.3}
    const ka=1-Math.exp(-dt*2.6);CAM.yawT+=(fy-CAM.yawT)*ka;CAM.pitchT+=(0-CAM.pitchT)*ka;
  }
  const kc=1-Math.exp(-dt*6);CAM.yaw+=(CAM.yawT-CAM.yaw)*kc;CAM.pitch+=(CAM.pitchT-CAM.pitch)*kc;CAM.roll+=(CAM.rollT-CAM.roll)*kc*.7;
  const p0=Math.atan2(.85-base.y,base.z);
  tmpO.position.copy(base);tmpO.rotation.set(p0-CAM.pitch-CAM.py*.08,CAM.yaw-CAM.px*.12,CAM.roll,'YXZ');
  if(shake>.0005){tmpO.position.x+=(Math.random()-.5)*shake;tmpO.position.y+=(Math.random()-.5)*shake;shake*=.9}
  if(CAM.blend<1&&CAM.from){const k=ease(CAM.blend);cam.position.lerpVectors(CAM.from.p,tmpO.position,k);cam.quaternion.copy(CAM.from.q).slerp(tmpO.quaternion,k)}
  else{cam.position.copy(tmpO.position);cam.quaternion.copy(tmpO.quaternion)}
}
function handUpdate(){
  const d=.46,vh=2*d*Math.tan(cam.fov*Math.PI/360),vw=vh*cam.aspect,n=hand.length;
  const reserve=((innerWidth<600?172:128)/innerHeight)*vh,sp=n>1?Math.min(.064,(vw*.8-CARD_W)/(n-1)):0,baseY=-vh/2+reserve+CARD_H*.5;
  hand.forEach((m,k)=>{const o=k-(n-1)/2,sel=m.userData.sel,hov=m===hover&&S.phase==='you'&&!S.mustCall;
    m.position.x+=(o*sp-m.position.x)*.2;m.position.y+=(baseY-o*o*.004+(sel?.035:0)+(hov?.012:0)-m.position.y)*.2;m.position.z=-d+k*.0015+(sel?.01:0);
    m.rotation.z+=(-o*.07-m.rotation.z)*.2;const gl=m.userData.glow;gl.material.opacity+=((sel?.9:0)-gl.material.opacity)*.25});
  if(!paws)return;
  const show=mode==='seat'&&P[0]&&P[0].alive;
  paws.L.visible=show&&handG.visible&&n>0;paws.R.visible=show&&(n>0||S.youGun!=null);
  const ex=n?((n-1)/2)*sp+.05:.1;
  paws.L.position.lerp(tv.set(-ex-.02,baseY-.085,-d+.03),.2);
  if(S.youGun!=null){const k=S.youGun,hw=.24*Math.tan(cam.fov*Math.PI/360)*cam.aspect,gx=Math.min(.2,hw*.82);
    const sway=trig.on?Math.sin(performance.now()/140)*.004*(1+(trig.t0?2:0)):0;
    const lp=tv2.set(lerp(gx+.08,gx,k)+sway,lerp(-.4,-.05,k)+sway*.6,lerp(-.45,-.24,k));paws.R.position.copy(lp).add(tv.set(.01,-.05,.02));
    GUN[0].position.copy(cam.localToWorld(lp.clone()));GUN[0].lookAt(cam.localToWorld(tv.set(-.07,.03,.06)))}
  else paws.R.position.lerp(tv.set(ex+.02,baseY-.085,-d+.03),.2);
}

/* ---------- frame ---------- */
function fit(){const w=innerWidth,h=innerHeight;R.setSize(w,h,false);composer.setSize(w,h);bloom.resolution.set(w/2,h/2);
  cam.aspect=w/h;cam.fov=cam.aspect<1?72:58;cam.updateProjectionMatrix()}
addEventListener('resize',fit);fit();
let last=performance.now();
function frame(now){
  requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;const t=now/1000;
  runAnims(now);sceneUpdate(t,dt);cameraUpdate(t,dt,now);
  const fpos=new THREE.Vector3();
  for(let l=0;l<4;l++){const c=C[l];if(!c)continue;const f=S.focus;let tp;
    if(f==='pile'||f===l)tp=fpos.set(0,TABLE_Y,.15);else if(typeof f==='number'&&C[f])tp=headPos(C[f],fpos.clone());else tp=cam.position.clone();
    charUpdate(c,t,dt,tp)}
  if(preview)charUpdate(preview,t,dt,cam.position);
  handUpdate();
  grade.uniforms.time.value=t;grade.uniforms.danger.value+=((S.danger||0)-grade.uniforms.danger.value)*.1;grade.uniforms.flash.value*=.88;
  composer.render();tagsUpdate(now);
}

/* ---------- boot ---------- */
const fontsReady=document.fonts?Promise.race([document.fonts.load("66px 'Pirata One'"),sleep(2500)]):Promise.resolve();
fontsReady.then(()=>{for(const k in CTEX){CTEX[k].dispose();delete CTEX[k]}}).catch(()=>{}).then(()=>{
  showPick(0);panel('pickCard');$('loading').hidden=true;$('select').hidden=false;requestAnimationFrame(frame);
});
