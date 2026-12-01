// engine.js: the authoritative game. It runs on the host's page (or alone in solo play),
// decides everything, and emits events that every page, the host's included, animates.
const LINES={
  play:['Easy.','Your move.','Mm-hm.','Honest as the tide.','Read it and weep.','Smooth sailing.'],
  call:['Liar!','Not a chance.','I smell bilge.','Show me.','Lies!'],
  caught:['Blast it.','Worth a shot.','…Fine.','Curses.'],
  honest:['Told you.','Honest sailor, me.','Pay up.',"Should've trusted me."],
  survive:['Ha! Not today.','Phew…','The sea wants me alive.','Still breathing.'],
  bluff:['Prove it.','Call it, then.','Big words.'],
  trust:['Sure you do.','Mm. Do I?',"We'll see."],
  laugh:['Laugh while you can.','Something funny?'],
  hmm:['Something on your mind?','Thinking hurts, eh?']
};
const EMOTES=[['Trust me.','trust'],['Ha!','laugh'],['Hmm…','hmm'],["You're bluffing.",'bluff']];
const ENG={on:false,online:false,gid:'',seats:[],local:0,round:0,table:null,last:null,claimed:0,log:[],ev:0,hv:0,sealed:{},wait:null,trust:0,run:0};
const spInfo=sp=>ROSTER.find(r=>r.id===sp)||ROSTER[0];
const eTrue=c=>c===ENG.table||c==='joker';
const pickLine=a=>a[rnd(a.length)];
const CODE={jack:'j',queen:'q',king:'k',ace:'a',joker:'x',kraken:'z',1:'1',2:'2',3:'3',4:'4',5:'5',6:'6'},DECODE={j:'jack',q:'queen',k:'king',a:'ace',x:'joker',z:'kraken',1:'1',2:'2',3:'3',4:'4',5:'5',6:'6'};
const MODES={classic:"Liar's Deck",kraken:"Kraken's Deck",dice:"Liar's Dice"};
const TURN_MS=40000,AWAY_TURN_MS=12000,TRIGGER_MS=15000;
function pubSeats(){return ENG.seats.map(s=>({p:s.pid||null,n:s.name,s:s.sp,a:s.alive?1:0,c:s.hand.length,u:s.pulls,k:s.kind==='ai'?1:0,w:s.away?1:0,x:s.cos||null}))}
let pubT=null;
function publish(){
  if(!ENG.online||pubT)return;
  pubT=setTimeout(()=>{pubT=null;if(!ENG.online)return;
    const st={g:ENG.gid,b:ENG.stake,seats:pubSeats(),log:ENG.log.slice(),h:ENG.sealed,ak:Object.assign({},NET.lastAct),dl:ENG.lastDeal||null};let j=JSON.stringify(st);
    while(j.length>3300&&st.log.length>1){st.log.shift();j=JSON.stringify(st)}
    if(st.dl&&st.log.some(e=>e.id===st.dl.id))st.dl=null;
    netSet({st})},60);
}
function engEmit(ev){ev.id=++ENG.ev;if(ev.t==='deal')ENG.lastDeal=ev;else if(ev.t==='start')ENG.lastDeal=null;ENG.log.push(ev);if(ENG.log.length>14)ENG.log.shift();publish();consume(ev)}
async function sealHand(i){const s=ENG.seats[i];if(!ENG.online||s.kind!=='remote'||!s.pk)return;
  try{ENG.sealed[s.pid]={v:ENG.hv,k:s.pk.slice(-12),x:await seal(s.pk,s.hand.map(c=>CODE[c]).join(''))}}catch(e){console.error(e)}}
function engStop(){ENG.run++;ENG.on=false;ENG.wait=null}
const nextOf=i=>{const n=ENG.seats.length;let j=i;do{j=(j+1)%n}while(!ENG.seats[j].alive&&j!==i);return j};

/* ---------- players coming and going ---------- */
// A player whose connection drops keeps their seat. While away their turns time out sooner, and they
// slip straight back in when they reconnect (with a fresh key, so their hand is re-sealed for them).
function engSeatSeen(pid,pk){
  const i=ENG.seats.findIndex(s=>s.pid===pid&&s.kind==='remote');if(i<0)return;const s=ENG.seats[i];
  if(pk&&pk!==s.pk){s.pk=pk;sealHand(i).then(publish)}
}
function engSeatPresence(s,here){
  if(here===!s.away)return;s.away=!here;const i=ENG.seats.indexOf(s);
  engEmit({t:'away',s:i,w:s.away?1:0});
  const w=ENG.wait;if(w&&w.seat===i&&s.away&&w.type==='turn')w.deadline=Math.min(w.deadline,Date.now()+AWAY_TURN_MS);
}

/* ---------- bots ---------- */
function aiDecide(i,must){
  if(ENG.mode==='dice')return aiDice(i);
  const s=ENG.seats[i],t=spInfo(s.sp).trait,h=s.hand,n=ENG.seats.length;
  if(ENG.last&&ENG.last.by!==i){
    if(must)return{type:'call'};
    const mine=h.filter(eTrue).length,avail=(ENG.mode==='kraken'?7:8)-mine;if(ENG.claimed>avail)return{type:'call'};
    const by=ENG.seats[ENG.last.by];
    const sus=.06+ENG.claimed/avail*(n<4?.55:.45)+(ENG.last.n-1)*.1+t.sus+(by.hand.length===0?.12:0)+(mine===0?.15:0)-s.pulls*.03+(by.kind!=='ai'?ENG.trust:0);
    if(Math.random()<sus)return{type:'call'};
  }
  const tr=[],li=[];h.forEach((c,k)=>(eTrue(c)?tr:li).push(k));let ix;
  // a bot holding the Kraken likes to slip it in alone and hope someone calls
  const kr=h.indexOf('kraken');if(kr>=0&&Math.random()<.45)return{type:'play',ix:[kr]};
  if(tr.length){ix=tr.slice(0,Math.min(tr.length,1+(Math.random()<.45?1:0)+(Math.random()<.15?1:0)));if(li.length&&ix.length<3&&Math.random()<t.bluff*.5)ix.push(li[0])}
  else ix=li.slice(0,Math.min(li.length,Math.random()<t.bluff?2:1));
  if(!ix.length)return ENG.last&&ENG.last.by!==i?{type:'call'}:{type:'play',ix:[0]};
  return{type:'play',ix};
}
function autoAction(i,must){
  // a human who ran out of time: play one card, or call if forced
  const s=ENG.seats[i];
  if(ENG.mode==='dice')return ENG.bid?{type:'call'}:{type:'bid',q:1,f:+(s.hand[0]||2)>1?+s.hand[0]:2};
  if(must&&ENG.last&&ENG.last.by!==i)return{type:'call'};
  if(s.hand.length)return{type:'play',ix:[0]};
  return{type:'call'};
}
function getAction(i,must){
  const s=ENG.seats[i];
  if(s.kind==='ai')return sleep(1200+rnd(1300)).then(()=>aiDecide(i,must));
  const ms=s.kind==='remote'?(s.away?AWAY_TURN_MS:TURN_MS):36e5;
  return new Promise(res=>{ENG.wait={seat:i,type:'turn',must,res,deadline:Date.now()+ms}});
}
function waitTrigger(i){
  const s=ENG.seats[i];if(s.kind==='ai')return sleep(2300);
  return new Promise(res=>{ENG.wait={seat:i,type:'trigger',res,deadline:Date.now()+(s.away?4000:TRIGGER_MS)}});
}
function engineIntent(seat,act){
  const w=ENG.wait;if(!w||w.seat!==seat||!act)return false;const s=ENG.seats[seat];
  if(w.type==='trigger'){if(act.type!=='trigger')return false;ENG.wait=null;w.res();return true}
  if(act.type==='bid'&&ENG.mode==='dice'){const q=act.q|0,f=act.f|0;if(!bidOk(q,f))return false;ENG.wait=null;w.res({type:'bid',q,f});return true}
  if(act.type==='call'){if(!ENG.last||ENG.last.by===seat)return false;ENG.wait=null;w.res({type:'call'});return true}
  if(act.type==='play'&&!w.must){
    const ix=Array.isArray(act.idxs)?[...new Set(act.idxs)].filter(k=>Number.isInteger(k)&&k>=0&&k<s.hand.length):[];
    if(ix.length<1||ix.length>3)return false;ENG.wait=null;w.res({type:'play',ix});return true}
  return false;
}
TICK.interval(()=>{const w=ENG.wait;if(!w||Date.now()<w.deadline)return;ENG.wait=null;
  if(w.type==='trigger')w.res();else w.res(ENG.seats[w.seat].kind==='ai'?aiDecide(w.seat,w.must):autoAction(w.seat,w.must))},400);
function engEmoteReact(g,k){
  if(!ENG.on||!EMOTES[k])return;const type=EMOTES[k][1];if(type==='trust')ENG.trust+=.06;
  setTimeout(()=>{
    if(!ENG.on)return;const ais=ENG.seats.map((s,i)=>i).filter(i=>i!==g&&ENG.seats[i].kind==='ai'&&ENG.seats[i].alive);if(!ais.length)return;
    if(type==='bluff'&&ENG.mode!=='dice'&&ENG.last&&ENG.last.by!==g&&ENG.seats[ENG.last.by].kind==='ai'&&ENG.seats[ENG.last.by].alive){
      const b=ENG.last.by,lie=ENG.last.cards.some(c=>!eTrue(c));engEmit({t:'say',s:b,x:pickLine(LINES.bluff),md:'angry',tl:(lie?Math.random()<.55:Math.random()<.15)?1:0});return}
    if(Math.random()<.6){const i=ais[rnd(ais.length)];engEmit({t:'say',s:i,x:pickLine(LINES[type]),lg:type==='laugh'?1:0})}
  },700);
}

/* ---------- the match ---------- */
async function engRun(seats,opt){
  engStop();const run=ENG.run;
  Object.assign(ENG,{on:true,online:!!(opt&&opt.online),stake:(opt&&opt.stake)|0,mode:MODES[opt&&opt.mode]?opt.mode:'classic',local:0,gid:Math.random().toString(36).slice(2,8),log:[],ev:0,hv:0,sealed:{},round:0,last:null,claimed:0,trust:0,wait:null});
  // everyone sits at a random place around the table (and so the turn order is random too)
  seats=seats.slice();for(let k=seats.length-1;k>0;k--){const j=rnd(k+1);[seats[k],seats[j]]=[seats[j],seats[k]]}
  ENG.seats=seats.map(s=>Object.assign({},s,{alive:true,hand:[],pulls:0,bullet:1+rnd(6),away:false}));
  ENG.local=Math.max(0,ENG.seats.findIndex(s=>s.kind==='human'));
  const n=ENG.seats.length,live=()=>run===ENG.run,alive=()=>ENG.seats.filter(s=>s.alive);
  engEmit({t:'start'});await sleep(2000);if(!live())return;
  let starter=rnd(n);
  while(alive().length>1){
    if(ENG.mode==='dice'){const r=await diceRound(starter,run);if(r==null)return;starter=r;continue}
    const deck=[];RANKS.forEach(r=>{for(let k=0;k<6;k++)deck.push(r)});if(ENG.mode==='kraken')deck.push('joker','kraken');else deck.push('joker','joker');
    for(let k=deck.length-1;k>0;k--){const j=rnd(k+1);[deck[k],deck[j]]=[deck[j],deck[k]]}
    ENG.seats.forEach(s=>{s.hand=s.alive?deck.splice(0,5):[]});
    ENG.round++;ENG.table=RANKS[rnd(RANKS.length)];ENG.last=null;ENG.claimed=0;ENG.hv++;
    await Promise.all(ENG.seats.map((s,i)=>sealHand(i)));if(!live())return;
    engEmit({t:'deal',r:ENG.round,tb:ENG.table,hv:ENG.hv,md:ENG.mode});
    await sleep(1000+alive().length*5*DEAL_GAP+900);if(!live())return;
    let i=starter;
    for(;;){
      const s=ENG.seats[i];
      if(!s.hand.length){const only=ENG.last&&alive().filter(q=>q!==ENG.seats[ENG.last.by]).every(q=>!q.hand.length);if(!only){i=nextOf(i);continue}}
      const must=!!ENG.last&&(!s.hand.length||alive().filter(q=>q!==s&&q.hand.length).length===0);
      engEmit({t:'turn',s:i,m:must?1:0,dl:s.kind==='remote'?Math.round((s.away?AWAY_TURN_MS:TURN_MS)/1000):0});
      const act=await getAction(i,must);if(!live())return;
      if(act.type==='play'){
        const order=act.ix.slice().sort((a,b)=>b-a),cards=act.ix.map(k=>s.hand[k]);order.forEach(k=>s.hand.splice(k,1));
        ENG.last={by:i,cards,n:cards.length};ENG.claimed+=cards.length;ENG.hv++;ENG.trust=0;await sealHand(i);
        const ev={t:'play',s:i,n:cards.length,ix:act.ix,hv:ENG.hv};
        if(s.kind==='ai'){const lie=cards.some(c=>!eTrue(c));if(Math.random()<.35)ev.x=pickLine(LINES.play);if(lie?Math.random()<.6:Math.random()<.12)ev.tl=1;if(Math.random()<.3)ev.md=lie?'smug':'happy'}
        engEmit(ev);await sleep(1750);if(!live())return;i=nextOf(i);continue;
      }
      const ti=ENG.last.by,lie=ENG.last.cards.some(c=>!eTrue(c)),loser=lie?ti:i,tgt=ENG.seats[ti];
      engEmit({t:'call',s:i,tg:ti,x:s.kind==='ai'?pickLine(LINES.call):'Liar!'});await sleep(1100);if(!live())return;
      const kraken=ENG.mode==='kraken'&&ENG.last.cards.includes('kraken');
      engEmit({t:'rev',s:ti,c:ENG.last.cards,l:lie?1:0,k:kraken?1:0,x:tgt.kind==='ai'&&!kraken?pickLine(lie?LINES.caught:LINES.honest):''});await sleep(4000);if(!live())return;
      // the Kraken: everyone except the one who threw it faces the revolver, in turn order
      let losers=[loser];
      if(kraken){losers=[];for(let k=1;k<n;k++){const q=(ti+k)%n;if(ENG.seats[q].alive)losers.push(q)}engEmit({t:'kraken',s:ti});await sleep(2600);if(!live())return}
      for(const lo of losers){
        if(alive().length<2)break;const L=ENG.seats[lo];if(!L.alive)continue;L.pulls++;const dead=L.pulls===L.bullet;
        engEmit({t:'lift',s:lo,u:L.pulls,dl:L.kind==='ai'?0:Math.round(TRIGGER_MS/1000)});
        await sleep(1000);if(!live())return;await waitTrigger(lo);if(!live())return;
        if(dead){L.alive=false;L.hand=[]}
        engEmit({t:'shot',s:lo,d:dead?1:0,x:!dead&&L.kind==='ai'?pickLine(LINES.survive):''});
        await sleep(dead?3400:2900);if(!live())return;
      }
      const base=kraken?ti:loser;starter=ENG.seats[base].alive?base:nextOf(base);break;
    }
  }
  ENG.wait=null;engEmit({t:'over',w:ENG.seats.indexOf(alive()[0])});
}
const DEAL_GAP=95;

/* ---------- Liar's Dice ---------- */
// Everyone rolls five dice under a cup. Bids name a quantity and a face (2-6) across ALL dice on the
// table; ones are wild. Each bid must raise the quantity, or keep it and raise the face. Instead of
// bidding you can call Liar on the last bid: the cups come up, and whoever was wrong takes the revolver.
const diceTotal=()=>ENG.seats.reduce((a,s)=>a+(s.alive?s.hand.length:0),0);
function bidOk(q,f){if(!Number.isInteger(q)||!Number.isInteger(f)||f<2||f>6||q<1||q>diceTotal())return false;
  const b=ENG.bid;return !b||q>b.q||(q===b.q&&f>b.f)}
const countFace=(dice,f)=>dice.filter(d=>+d===f||+d===1).length;
function aiDice(i){
  const s=ENG.seats[i],t=spInfo(s.sp).trait,b=ENG.bid,D=diceTotal(),other=D-s.hand.length;
  const expect=f=>countFace(s.hand,f)+other/3;
  if(b){const need=b.q-countFace(s.hand,b.f);
    // how likely is the bid? compare what is needed from the other cups with what they should hold
    const room=need-other/3,p=room<=0?.04:Math.min(.95,.18+room*.28+t.sus);
    if(need>other||Math.random()<p)return{type:'call'}}
  // raise on the face this bot holds most of; now and then bluff on another face
  let best=2;for(let f=3;f<=6;f++)if(expect(f)>expect(best)||(expect(f)===expect(best)&&Math.random()<.4))best=f;
  if(Math.random()<t.bluff*.35)best=2+rnd(5);
  let q,f=best;
  if(!b)q=Math.max(1,Math.round(expect(best)-.6-Math.random()));
  else{q=f>b.f?b.q:b.q+1;if(q>Math.floor(expect(f)+1.2)&&b.f<6&&Math.random()<.5){f=6;q=b.q;if(!(q===b.q&&f>b.f))q=b.q+1}}
  if(!bidOk(q,f)){q=b?b.q+1:1;f=best}
  if(!bidOk(q,f))return{type:'call'};
  return{type:'bid',q,f};
}
async function diceRound(starter,run){
  const live=()=>run===ENG.run,alive=()=>ENG.seats.filter(s=>s.alive);
  ENG.seats.forEach(s=>{s.hand=s.alive?Array.from({length:5},()=>String(1+rnd(6))):[]});
  ENG.round++;ENG.table=null;ENG.last=null;ENG.bid=null;ENG.hv++;
  await Promise.all(ENG.seats.map((s,i)=>sealHand(i)));if(!live())return null;
  engEmit({t:'deal',r:ENG.round,hv:ENG.hv,md:'dice'});
  await sleep(2600);if(!live())return null;
  let i=ENG.seats[starter].alive?starter:nextOf(starter);
  for(;;){
    const s=ENG.seats[i];
    engEmit({t:'turn',s:i,m:0,dl:s.kind==='remote'?Math.round((s.away?AWAY_TURN_MS:TURN_MS)/1000):0});
    const act=await getAction(i,false);if(!live())return null;
    if(act.type==='bid'&&bidOk(act.q,act.f)){
      ENG.bid={q:act.q,f:act.f,by:i};ENG.last={by:i};
      const ev={t:'bid',s:i,q:act.q,f:act.f};
      if(s.kind==='ai'){const lie=countFace(s.hand,act.f)+(diceTotal()-5)/3<act.q-.5;if(lie?Math.random()<.5:Math.random()<.1)ev.tl=1;if(Math.random()<.25)ev.md=lie?'smug':'happy'}
      engEmit(ev);await sleep(1300);if(!live())return null;i=nextOf(i);continue}
    if(!ENG.bid){i=nextOf(i);continue}
    const b=ENG.bid,all=ENG.seats.map(q=>q.alive?q.hand.join(''):''),n=all.reduce((a,d)=>a+countFace([...d],b.f),0),lie=n<b.q,loser=lie?b.by:i;
    engEmit({t:'call',s:i,tg:b.by,x:s.kind==='ai'?pickLine(LINES.call):'Liar!'});await sleep(1100);if(!live())return null;
    engEmit({t:'drev',s:b.by,q:b.q,f:b.f,n,d:all,l:lie?1:0});await sleep(4400+Math.min(n,24)*300+2600);// time for the dice to be counted outif(!live())return null;
    const L=ENG.seats[loser];L.pulls++;const dead=L.pulls===L.bullet;
    engEmit({t:'lift',s:loser,u:L.pulls,dl:L.kind==='ai'?0:Math.round(TRIGGER_MS/1000)});
    await sleep(1000);if(!live())return null;await waitTrigger(loser);if(!live())return null;
    if(dead){L.alive=false;L.hand=[]}
    engEmit({t:'shot',s:loser,d:dead?1:0,x:!dead&&L.kind==='ai'?pickLine(LINES.survive):''});
    await sleep(dead?3400:2900);if(!live())return null;
    return L.alive?loser:nextOf(loser);
  }
}
