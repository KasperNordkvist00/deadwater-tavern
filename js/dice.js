// dice.js: Liar's Dice at the table. Leather cups, bone dice, the bid panel and the big reveal.
// The engine (engine.js, diceRound) decides everything; this file only shows it.
const DIE=.04,CUP_R=.085;
const FACE_GLYPH=f=>{const P={1:[[50,50]],2:[[28,28],[72,72]],3:[[26,26],[50,50],[74,74]],4:[[28,28],[72,28],[28,72],[72,72]],5:[[26,26],[74,26],[50,50],[26,74],[74,74]],6:[[28,24],[72,24],[28,50],[72,50],[28,76],[72,76]]}[f]||[];return P};
function dieSvg(f,px){return `<svg class="die" width="${px||22}" height="${px||22}" viewBox="0 0 100 100" aria-label="${f}"><rect x="4" y="4" width="92" height="92" rx="20" fill="#efe4cc" stroke="#2a1a10" stroke-width="5"/>${FACE_GLYPH(f).map(([x,y])=>`<circle cx="${x}" cy="${y}" r="10" fill="${f===1?'#9b1c12':'#1d130c'}"/>`).join('')}</svg>`}
const DIE_MATS={},DIE_HOT={};
function dieMat(f,hot){const C=hot?DIE_HOT:DIE_MATS;if(C[f])return C[f];
  const tex=canvasTex(128,128,(x,w,h)=>{x.fillStyle='#e9dcc0';x.fillRect(0,0,w,h);
    const g=x.createRadialGradient(w/2,h/2,10,w/2,h/2,w*.72);g.addColorStop(0,'rgba(255,250,235,.5)');g.addColorStop(1,'rgba(120,90,50,.45)');x.fillStyle=g;x.fillRect(0,0,w,h);
    FACE_GLYPH(f).forEach(([px,py])=>{x.fillStyle=f===1?'#8f1a10':'#1a110b';x.beginPath();x.arc(px*1.28,py*1.28,13.5,0,7);x.fill();
      x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.arc(px*1.28-3,py*1.28-3,4,0,7);x.fill()})},null,true);
  return C[f]=M('#d9cdb4',{map:tex,roughness:.72,envMapIntensity:.15,emissive:hot?new THREE.Color('#ff9a2e'):new THREE.Color(0),emissiveIntensity:hot?.45:0})}
const DIE_GEO=new THREE.BoxGeometry(DIE,DIE,DIE);
// face f looks up; opposite faces add up to 7 like a real die
function makeDie(f,hot){f=clamp(f|0,1,6);const rest=[1,2,3,4,5,6].filter(x=>x!==f&&x!==7-f),a=rest[0],b=rest.find(x=>x!==a&&x!==7-a);
  const m=new THREE.Mesh(DIE_GEO,[a,7-a,f,7-f,b,7-b].map(x=>dieMat(x,hot)));m.castShadow=true;m.userData.face=f;return m}
const CUP_MAT=M('#5a2c18',{roughness:.62,envMapIntensity:.25,side:THREE.DoubleSide});
function makeCup(){const g=new THREE.Group();
  const wall=new THREE.Mesh(new THREE.CylinderGeometry(CUP_R*.78,CUP_R,.13,32,1,true),CUP_MAT);wall.position.y=.065;wall.castShadow=true;g.add(wall);
  const top=new THREE.Mesh(new THREE.CircleGeometry(CUP_R*.78,32),CUP_MAT);top.rotation.x=-Math.PI/2;top.position.y=.13;g.add(top);
  for(const[y,r]of[[.004,CUP_R+.002],[.126,CUP_R*.78+.002]]){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.005,8,40),MAT.brass);t.rotation.x=Math.PI/2;t.position.y=y;g.add(t)}
  return g}
const DICE={cups:[null,null,null,null],dice:[[],[],[],[]],busy:false,peek:0,peekOn:false,open:false,anim:false,autoT:0,hit:null};
const BID={q:1,f:2};
// where each seat's cup stands: a little in from the table edge, toward the middle
const MY_S=1.5,MY_CUP=1.35;// your own dice are drawn bigger so you can read them at a glance
function cupHome(l){const s=SEAT[l],d=new THREE.Vector3(s[0],0,s[1]).normalize();return d.multiplyScalar(l===0?.34:.48).setY(TABLE_Y)}
function sideOf(l){const s=SEAT[l];return new THREE.Vector3(s[1],0,-s[0]).normalize()}
function diceClear(){$('tally').hidden=true;$('bidPanel').hidden=true;DICE.open=DICE.peekOn=false;DICE.peek=0;for(let l=0;l<4;l++){if(DICE.cups[l]){scene.remove(DICE.cups[l]);DICE.cups[l]=null}DICE.dice[l].forEach(m=>scene.remove(m));DICE.dice[l]=[]}
  S.bid=null;$('bidbox').hidden=true}
function clusterAt(c,k,s){s=s||1;const a=k/5*Math.PI*2+.4;return new THREE.Vector3(c.x+Math.cos(a)*.037*s,TABLE_Y+DIE*s/2,c.z+Math.sin(a)*.037*s)}
function rowAt(l,k,n,gap){const h=cupHome(l),sd=sideOf(l),o=(k-(n-1)/2)*(gap||DIE*1.35);return new THREE.Vector3(h.x+sd.x*o,TABLE_Y+DIE/2,h.z+sd.z*o)}
function putDice(l,faces,hot){DICE.dice[l].forEach(m=>scene.remove(m));const c=cupHome(l);
  DICE.dice[l]=faces.map((f,k)=>{const m=makeDie(f,hot&&hot(f));m.position.copy(clusterAt(c,k));m.rotation.y=Math.random()*6.28;scene.add(m);return m})}
const diceCount=()=>live().filter(l=>P[l].alive).length*5;
const faceOf=f=>({2:'twos',3:'threes',4:'fours',5:'fives',6:'sixes'}[f]||'');
const NUMW=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const bidWords=(q,f)=>`${NUMW[q]||q} ${faceOf(f)}`.replace(/^./,c=>c.toUpperCase());
function bidValid(q,f){if(f<2||f>6||q<1||q>diceCount())return false;const b=S.bid;return !b||q>b.q||(q===b.q&&f>b.f)}

/* ---------- events ---------- */
async function diceDeal(ev){
  S.round=ev.r|0;S.mode='dice';S.reveal=null;S.counting=false;S.table=null;S.last=null;S.bid=null;S.turn=null;S.phase='';clearPile();tableCard.visible=false;deck.visible=false;
  hand.forEach(m=>handG.remove(m));hand=[];
  live().forEach(l=>{P[l].count=P[l].alive?5:0;P[l].bubble='';P[l].bid=null;updFan(l)});S.hist=[];DICE.open=DICE.peekOn=false;DICE.peek=0;
  for(let l=0;l<4;l++){DICE.dice[l].forEach(m=>scene.remove(m));DICE.dice[l]=[];
    if(!P[l]||!P[l].alive){if(DICE.cups[l]){scene.remove(DICE.cups[l]);DICE.cups[l]=null}continue}
    if(!DICE.cups[l]){DICE.cups[l]=makeCup();scene.add(DICE.cups[l])}
    const c=DICE.cups[l];c.position.copy(cupHome(l));c.rotation.set(0,0,0);c.scale.setScalar(me0(l)?MY_CUP:1)}
  say('');refresh();
  P[0].hand=seated&&P[0].alive?await myHand(ev.hv):[];
  const mine=P[0].hand.map(Number).filter(f=>f>=1&&f<=6);
  if(seated&&P[0].alive){putDice(0,mine);DICE.dice[0].forEach((m,k)=>{m.scale.setScalar(MY_S);m.position.copy(clusterAt(cupHome(0),k,MY_S));m.userData.ry=Math.random()*6.28;m.rotation.y=m.userData.ry})}
  // all cups rise, rattle and slam down together
  DICE.anim=true;const fast=Q.length>0,cups=DICE.cups.filter(Boolean),base=cups.map(c=>c.position.clone());
  if(!fast){sDice(900);await tween(900,k=>cups.forEach((c,i)=>{const b=base[i],up=Math.sin(Math.min(1,k*1.4)*Math.PI/2)*(1-Math.max(0,k-.8)*5)*.12;
    c.position.set(b.x+Math.sin(k*40+i)*.012*(1-k),b.y+Math.max(0,up),b.z+Math.cos(k*37+i*2)*.012*(1-k));c.rotation.z=Math.sin(k*45+i)*.18*(1-k)}),k=>k);
    cups.forEach((c,i)=>{c.position.copy(base[i]);c.rotation.z=0});shake=.006}
  DICE.anim=false;
  // take a first look under your cup for a few seconds; after that you click it to look again
  if(seated&&P[0].alive&&!fast){DICE.peekOn=true;const tok=++DICE.autoT;setTimeout(()=>{if(DICE.autoT===tok){DICE.peekOn=false;refresh()}},3800)}
  say('');refresh();
}
function diceTurn(ev){
  const l=li(ev.s);S.turn=l;S.focus=l;S.turnEnd=ev.dl?performance.now()+ev.dl*1000:0;
  if(me0(l)){S.phase='you';sTurn();diceDefault();
    say(S.bid?'Your turn: raise the bid, or call <em>Liar</em>.':'Your turn: make the first bid.')}
  else{S.phase='';say('')}
  refresh();
}
function diceDefault(){
  const mine=(P[0].hand||[]).map(Number),cnt=f=>mine.filter(x=>x===f||x===1).length;
  let best=2;for(let f=3;f<=6;f++)if(cnt(f)>=cnt(best))best=f;
  const b=S.bid;if(!b){BID.q=Math.max(1,cnt(best));BID.f=best;return}
  if(b.f<6&&cnt(b.f+1)>=cnt(b.f)){BID.q=b.q;BID.f=b.f+1}else{BID.q=b.q+1;BID.f=cnt(best)>cnt(b.f)?best:b.f}
  if(!bidValid(BID.q,BID.f)){BID.q=b.q+1;BID.f=b.f}
}
HANDLERS.bid=async ev=>{
  const l=li(ev.s),q=ev.q|0,f=clamp(ev.f|0,2,6);if(!P[l])return;S.phase='';S.waitAck=0;S.turnEnd=0;S.bid={q,f,by:l};S.last={by:l,n:q};
  P[l].bid={q,f};(S.hist=S.hist||[]).push({l,q,f});S.bidPop=true;
  sBlip();const c=C[l];if(me0(l)){P[0].bubble=''}
  if(c){c.a.talk=1;if(ev.tl){c.a.tell=1.4;c.a.tellType=cast[l].tell}if(ev.md)setMood(c,ev.md,1.6);
    const cup=DICE.cups[l];if(cup&&!Q.length){const b=cupHome(l);sDice(260);tween(300,k=>{cup.position.set(b.x,TABLE_Y+Math.sin(k*Math.PI)*.02,b.z);cup.rotation.z=Math.sin(k*30)*.08*(1-k)})}}
  say('');refresh();await qs(500);
};
HANDLERS.drev=async ev=>{
  const t=li(ev.s),f=clamp(ev.f|0,2,6),q=ev.q|0,lie=!!ev.l,d=Array.isArray(ev.d)?ev.d:[],caller=S.turn,hot=x=>x===f||x===1;
  S.focus='pile';S.reveal=null;S.counting=true;refresh();
  // every cup comes up; dice that count toward the bid glow
  const lifts=[];
  for(let g=0;g<N;g++){const l=li(g);if(!P[l]||!P[l].alive)continue;
    const faces=[...String(d[g]||'')].map(Number).filter(x=>x>=1&&x<=6);if(!faces.length)continue;
    if(me0(l)){DICE.open=true;DICE.dice[0].forEach((m,k)=>{const nm=makeDie(m.userData.face,hot(m.userData.face));nm.userData.ry=m.userData.ry;nm.position.copy(m.position);nm.quaternion.copy(m.quaternion);nm.scale.copy(m.scale);scene.remove(m);scene.add(nm);DICE.dice[0][k]=nm});continue}
    putDice(l,faces,hot);const cup=DICE.cups[l];if(!cup)continue;const b=cup.position.clone(),to=b.clone().addScaledVector(sideOf(l),-.2);
    lifts.push(sleep(lifts.length*160).then(()=>{sDie();return tween(560,k=>{cup.position.lerpVectors(b,to,k);cup.position.y=TABLE_Y+Math.sin(k*Math.PI)*.16;cup.rotation.x=Math.sin(k*Math.PI)*.4},easeOut)})
      .then(()=>Promise.all(DICE.dice[l].map((m,k)=>moveTo(m,rowAt(l,k,faces.length),m.quaternion,300))))) }
  await Promise.all(lifts);await qs(400);
  say('');refresh();
  await tallyDice(f,q,ev.n|0,lie);S.reveal={n:ev.n|0,q,f};refresh();
  if(C[t]){if(lie)setMood(C[t],'sad',3);else{C[t].a.laugh=.9;setMood(C[t],'smug',3)}}
  if(caller!=null&&C[caller])setMood(C[caller],lie?'smug':'sad',3);
  await qs(1600);$('tally').hidden=true;S.counting=false;refresh();
};

// the counting: each die that counts jumps out of its seat and lands in a line in the middle of the
// table, the big number ticks up with it, then the verdict. Ones (wild) count too.
async function tallyDice(f,q,n,lie){
  const T=$('tally'),N=$('tallyN');T.hidden=false;N.textContent='0';$('tallyOf').innerHTML=`${faceOf(f)} needed: ${q}`;$('tallyV').textContent='';$('tallyV').className='';
  const hot=[];for(let l=0;l<4;l++)DICE.dice[l].forEach(m=>{if(m.userData.face===f||m.userData.face===1)hot.push(m)});
  hot.sort((a,b)=>(a.userData.face===1)-(b.userData.face===1));
  const fast=Q.length>0,per=Math.min(8,Math.max(1,hot.length)),rows=Math.ceil(hot.length/per),S2=1.7,gap=DIE*S2*1.25;
  // lie the counted face up, turned a little toward you
  const qUp=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,Math.atan2(cam.position.x,cam.position.z),0));
  for(let k=0;k<hot.length;k++){const m=hot[k],r=Math.floor(k/per),c=k%per,inRow=Math.min(per,hot.length-r*per);
    const to=new THREE.Vector3((c-(inRow-1)/2)*gap,TABLE_Y+DIE*S2/2,.05+(r-(rows-1)/2)*gap*1.15),p0=m.position.clone(),q0=m.quaternion.clone(),s0=m.scale.x;
    const go=tween(fast?60:520,t=>{m.position.lerpVectors(p0,to,t);m.position.y+=Math.sin(t*Math.PI)*.32;m.quaternion.copy(q0).slerp(qUp,t);m.scale.setScalar(s0+(S2-s0)*t);},easeOut).then(()=>{sDie();N.textContent=String(k+1);N.classList.remove('pop');void N.offsetWidth;N.classList.add('pop');shake=Math.max(shake,.003)});
    if(fast)await go;else await sleep(k===hot.length-1?560:300)}
  if(!hot.length)await qs(500);
  N.textContent=String(n);await qs(500);
  const V=$('tallyV');V.textContent=lie?'Liar!':'The bid holds';V.className=lie?'red':'ok';lie?sSlam():sSting();grade.uniforms.flash.value=lie?.2:.1;
  await qs(1300);
}

/* ---------- your cup: click it to look ---------- */
const cupRay=new THREE.Raycaster(),cupNdc=new THREE.Vector2();
function cupHit(e){const c=DICE.cups[0];if(!c||mode!=='seat'||!P[0]||!P[0].alive)return false;
  cupNdc.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);cupRay.setFromCamera(cupNdc,cam);
  return cupRay.intersectObjects([c,...DICE.dice[0]],true).length>0}
function togglePeek(){audio();DICE.autoT++;DICE.peekOn=!DICE.peekOn;sDie();refresh()}
function diceClick(e){if(!cupHit(e))return false;togglePeek();return true}
$('peekBtn').onclick=togglePeek;
function diceUpdate(dt){
  const c=DICE.cups[0];if(!c||DICE.anim||S.mode!=='dice')return;
  const want=DICE.open||((DICE.peekOn||peekKey)&&mode==='seat')?1:0;DICE.peek+=(want-DICE.peek)*(1-Math.exp(-dt*9));
  const k=ease(clamp(DICE.peek,0,1)),h=cupHome(0);
  // the cup lifts and tips over to the left, its open mouth turned toward the dice, so nothing blocks them
  c.position.set(h.x-k*.24,h.y+k*.08,h.z+k*.02);c.rotation.set(0,0,k*1.15);
  // while the cup is open your dice spread into a row, lowest to highest, and gather again when it closes
  if(S.counting)return;const ds=DICE.dice[0],order=ds.map((m,i)=>i).sort((a,b)=>ds[a].userData.face-ds[b].userData.face);
  // the camera stays put: the dice slide a little toward the middle, grow and tip their faces toward you
  const big=1.9;order.forEach((i,r)=>{const m=ds[i],a=clusterAt(h,i,MY_S),b=rowAt(0,r,ds.length,DIE*big*1.3);b.z-=.24;const kk=clamp(k*1.2-.1,0,1);
    b.y=TABLE_Y+DIE*big*.62;m.position.lerpVectors(a,b,kk);m.position.y+=Math.sin(kk*Math.PI)*.03;m.scale.setScalar(MY_S+(big-MY_S)*kk);m.rotation.set(kk*.95,(m.userData.ry||0)*(1-kk),0)})
}

/* ---------- the bid panel ---------- */
$('bfaces').innerHTML=[2,3,4,5,6].map(f=>`<button class="chipbtn face" data-f="${f}" aria-label="Face ${f}">${dieSvg(f,22)}</button>`).join('');
$('bfaces').addEventListener('click',e=>{const b=e.target.closest('button');if(!b||S.phase!=='you')return;audio();sBlip();BID.f=+b.dataset.f;refresh()});
$('bqm').onclick=()=>{if(S.phase!=='you')return;audio();BID.q=Math.max(1,BID.q-1);refresh()};
$('bqp').onclick=()=>{if(S.phase!=='you')return;audio();BID.q=Math.min(diceCount(),BID.q+1);refresh()};
function doBid(){if(S.phase!=='you'||!bidValid(BID.q,BID.f))return;S.phase='';refresh();sendIntent({type:'bid',q:BID.q,f:BID.f})}
function diceKey(k){
  if(k>='2'&&k<='6'){if(S.phase==='you'){BID.f=+k;sBlip();refresh()}return true}
  if(k==='+'||k==='='||k==='arrowup'){$('bqp').click();return true}
  if(k==='-'||k==='arrowdown'){$('bqm').click();return true}
  return false}
function diceRefresh(){
  const mine=S.phase==='you',ok=mine&&bidValid(BID.q,BID.f);
  $('playBtn').disabled=!ok;$('playBtn').innerHTML=`Bid ${BID.q} × ${dieSvg(BID.f,18)}`;
  $('liarBtn').disabled=!(mine&&S.bid&&S.bid.by!==0);
  const box=$('bidbox');box.hidden=!mine||mode==='select'||!seated||!P[0]||!P[0].alive||!!S.counting;box.classList.toggle('mine',mine);
  $('bq').textContent=BID.q;$('bqm').disabled=!mine||BID.q<=1;$('bqp').disabled=!mine||BID.q>=diceCount();
  box.querySelectorAll('.face').forEach(b=>{b.classList.toggle('on',+b.dataset.f===BID.f);b.disabled=!mine});
  const D=diceCount(),mineD=(P[0]&&seated&&P[0].alive?P[0].hand:[]).map(Number),have=f=>mineD.filter(x=>x===f||x===1).length;
  const hint=$('bidHint');hint.hidden=true;if(false){const v=bidValid(BID.q,BID.f);hint.classList.toggle('bad',!v);
    hint.innerHTML=v?`Your bid: <b>at least ${BID.q} ${BID.q===1?faceOf(BID.f).replace(/s$/,''):faceOf(BID.f)}</b> among all ${D} dice. You hold ${have(BID.f)} yourself.`:S.bid?`Too low. Raise the number, or keep ${S.bid.q} and pick a higher face.`:'Pick a number and a face.'}
  $('claim').hidden=true;
  const bp=$('bidPanel');bp.hidden=mode==='select'||!!S.counting;
  if(S.bid&&P[S.bid.by]){const b=S.bid,need=Math.max(0,b.q-have(b.f)),others=D-mineD.length;
    $('bpWho').textContent=`${me0(b.by)?'You bid':P[b.by].name+' bids'}`;
    $('bpBig').innerHTML=`${b.q} <span style="font-size:.7em">\u00d7</span> ${dieSvg(b.f,40)}`;
    $('bpExp').innerHTML=mineD.length?`You hold <b>${have(b.f)}</b>. The other ${others} dice need <b>${need}</b> more (usually about ${Math.round(others/3)}).`:`At least ${b.q} ${faceOf(b.f)} among all ${D} dice.`;}
  else{$('bpWho').textContent='No bid yet';$('bpBig').innerHTML=`? <span style="font-size:.7em">\u00d7</span> ${dieSvg(6,40)}`;
    $('bpExp').innerHTML=`How many of one face among all ${D} dice? <b>Ones are wild.</b>`}
  if(S.bidPop){S.bidPop=false;const bb=$('bpBig');bb.classList.remove('pop');void bb.offsetWidth;bb.classList.add('pop')}
  $('bpHist').innerHTML='';
  const pb=$('peekBtn');pb.hidden=mode!=='seat'||!seated||!P[0]||!P[0].alive||!!S.counting||DICE.open;pb.textContent=DICE.peekOn?'Close cup':'Look at dice';
  $('ctrls').hidden=true;
  $('keysDice').hidden=true;$('keysCards').hidden=true;
  $('chip').innerHTML=`${MODES.dice} · Round ${S.round}${NET.table&&NET.code?` · Code <b>${esc(NET.code)}</b>`:''}`;
  if(P[0]&&seated&&cast[0])$('me').innerHTML=`<b>${esc(NET.table?P[0].name:cast[0].name)}</b> <span class="dots">${dots(P[0].pulls)}</span>${P[0].bid?` <span class="bidchip">${P[0].bid.q} \u00d7 ${dieSvg(P[0].bid.f,18)}</span>`:''}`;
}
