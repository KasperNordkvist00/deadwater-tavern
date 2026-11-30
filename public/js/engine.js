// engine.js: the authoritative game. It runs on the host's page (or alone in solo play),
// decides everything, and emits events that every page, the host's included, animates.
const LINES={
  play:['Easy.','Your move.','Mm-hm.','Honest as the tide.','Read it and weep.','Smooth sailing.'],
  call:['Liar!','Not a chance.','I smell bilge.','Show me.','Lies!'],
  caught:['Blast it.','Worth a shot.','\u2026Fine.','Curses.'],
  honest:['Told you.','Honest sailor, me.','Pay up.',"Should've trusted me."],
  survive:['Ha! Not today.','Phew\u2026','The sea wants me alive.','Still breathing.'],
  bluff:['Prove it.','Call it, then.','Big words.'],
  trust:['Sure you do.','Mm. Do I?',"We'll see."],
  laugh:['Laugh while you can.','Something funny?'],
  hmm:['Something on your mind?','Thinking hurts, eh?']
};
const EMOTES=[['Trust me.','trust'],['Ha!','laugh'],['Hmm\u2026','hmm'],["You're bluffing.",'bluff']];
const ENG={on:false,online:false,gid:'',seats:[],local:0,round:0,table:null,last:null,claimed:0,log:[],ev:0,hv:0,sealed:{},wait:null,trust:0,run:0};
const spInfo=sp=>ROSTER.find(r=>r.id===sp)||ROSTER[0];
const eTrue=c=>c===ENG.table||c==='wild';
const pickLine=a=>a[rnd(a.length)];
const CODE={crown:'c',skull:'s',anchor:'a',wild:'w'},DECODE={c:'crown',s:'skull',a:'anchor',w:'wild'};
function pubSeats(){return ENG.seats.map(s=>({p:s.peer||null,n:s.name,s:s.sp,a:s.alive?1:0,c:s.hand.length,u:s.pulls,k:s.kind==='ai'?1:0}))}
let pubT=null;
function publish(){
  if(!ENG.online||pubT)return;
  pubT=setTimeout(()=>{pubT=null;if(!ENG.online)return;
    const st={g:ENG.gid,seats:pubSeats(),log:ENG.log.slice(),h:ENG.sealed};let j=JSON.stringify(st);
    while(j.length>3300&&st.log.length>1){st.log.shift();j=JSON.stringify(st)}
    netSet({st})},40);
}
function engEmit(ev){ev.id=++ENG.ev;ENG.log.push(ev);if(ENG.log.length>14)ENG.log.shift();publish();consume(ev)}
async function sealHand(i){const s=ENG.seats[i];if(!ENG.online||s.kind!=='remote'||!s.pk)return;
  try{ENG.sealed[s.peer]={v:ENG.hv,x:await seal(s.pk,s.hand.map(c=>CODE[c]).join(''))}}catch(e){console.error(e)}}
function engStop(){ENG.run++;ENG.on=false;ENG.wait=null}

function aiDecide(i,must){
  const s=ENG.seats[i],t=spInfo(s.sp).trait,h=s.hand;
  if(ENG.last&&ENG.last.by!==i){
    if(must)return{type:'call'};
    const mine=h.filter(eTrue).length,avail=8-mine;if(ENG.claimed>avail)return{type:'call'};
    const by=ENG.seats[ENG.last.by];
    const sus=.06+ENG.claimed/avail*.45+(ENG.last.n-1)*.1+t.sus+(by.hand.length===0?.12:0)+(mine===0?.15:0)-s.pulls*.03+(by.kind!=='ai'?ENG.trust:0);
    if(Math.random()<sus)return{type:'call'};
  }
  const tr=[],li=[];h.forEach((c,k)=>(eTrue(c)?tr:li).push(k));let ix;
  if(tr.length){ix=tr.slice(0,Math.min(tr.length,1+(Math.random()<.45?1:0)+(Math.random()<.15?1:0)));if(li.length&&ix.length<3&&Math.random()<t.bluff*.5)ix.push(li[0])}
  else ix=li.slice(0,Math.min(li.length,Math.random()<t.bluff?2:1));
  if(!ix.length)return{type:'call'};
  return{type:'play',ix};
}
function getAction(i,must){
  const s=ENG.seats[i];
  if(s.kind==='ai')return sleep(1100+rnd(1300)).then(()=>aiDecide(i,must));
  return new Promise(res=>{ENG.wait={seat:i,type:'turn',must,res,deadline:Date.now()+(s.kind==='remote'?45000:36e5)}});
}
function waitTrigger(i){
  const s=ENG.seats[i];if(s.kind==='ai')return sleep(2300);
  return new Promise(res=>{ENG.wait={seat:i,type:'trigger',res,deadline:Date.now()+15000}});
}
function engineIntent(seat,act){
  const w=ENG.wait;if(!w||w.seat!==seat||!act)return false;const s=ENG.seats[seat];
  if(w.type==='trigger'){if(act.type!=='trigger')return false;ENG.wait=null;w.res();return true}
  if(act.type==='call'){if(!ENG.last||ENG.last.by===seat)return false;ENG.wait=null;w.res({type:'call'});return true}
  if(act.type==='play'&&!w.must){
    const ix=Array.isArray(act.idxs)?[...new Set(act.idxs)].filter(k=>Number.isInteger(k)&&k>=0&&k<s.hand.length):[];
    if(ix.length<1||ix.length>3)return false;ENG.wait=null;w.res({type:'play',ix});return true}
  return false;
}
setInterval(()=>{const w=ENG.wait;if(!w||Date.now()<w.deadline)return;ENG.wait=null;
  if(w.type==='trigger')w.res();else w.res(aiDecide(w.seat,w.must))},500);
function engEmoteReact(g,k){
  if(!ENG.on||!EMOTES[k])return;const type=EMOTES[k][1];if(type==='trust')ENG.trust+=.06;
  setTimeout(()=>{
    if(!ENG.on)return;const ais=ENG.seats.map((s,i)=>i).filter(i=>i!==g&&ENG.seats[i].kind==='ai'&&ENG.seats[i].alive);if(!ais.length)return;
    if(type==='bluff'&&ENG.last&&ENG.last.by!==g&&ENG.seats[ENG.last.by].kind==='ai'&&ENG.seats[ENG.last.by].alive){
      const b=ENG.last.by,lie=ENG.last.cards.some(c=>!eTrue(c));engEmit({t:'say',s:b,x:pickLine(LINES.bluff),md:'angry',tl:(lie?Math.random()<.55:Math.random()<.15)?1:0});return}
    if(Math.random()<.6){const i=ais[rnd(ais.length)];engEmit({t:'say',s:i,x:pickLine(LINES[type]),lg:type==='laugh'?1:0})}
  },700);
}
function engSeatLeft(peer){
  const i=ENG.seats.findIndex(s=>s.peer===peer&&s.kind==='remote');if(i<0||!ENG.on)return;
  ENG.seats[i].kind='ai';delete ENG.sealed[peer];engEmit({t:'say',s:i,x:'(left the table, a bot sits in)',lf:1});
  const w=ENG.wait;if(w&&w.seat===i){ENG.wait=null;if(w.type==='trigger')w.res();else w.res(aiDecide(i,w.must))}
}

async function engRun(seats,opt){
  engStop();const run=ENG.run;
  Object.assign(ENG,{on:true,online:!!(opt&&opt.online),local:0,gid:Math.random().toString(36).slice(2,8),log:[],ev:0,hv:0,sealed:{},round:0,last:null,claimed:0,trust:0,wait:null});
  ENG.seats=seats.map(s=>Object.assign({},s,{alive:true,hand:[],pulls:0,bullet:1+rnd(6)}));
  const live=()=>run===ENG.run,alive=()=>ENG.seats.filter(s=>s.alive);
  const next=i=>{let j=i;do{j=(j+1)%4}while(!ENG.seats[j].alive);return j};
  engEmit({t:'start'});await sleep(1900);if(!live())return;
  let starter=rnd(4);
  while(alive().length>1){
    const deck=[];RANKS.forEach(r=>{for(let k=0;k<6;k++)deck.push(r)});deck.push('wild','wild');
    for(let k=deck.length-1;k>0;k--){const j=rnd(k+1);[deck[k],deck[j]]=[deck[j],deck[k]]}
    ENG.seats.forEach(s=>{s.hand=s.alive?deck.splice(0,5):[]});
    ENG.round++;ENG.table=RANKS[rnd(3)];ENG.last=null;ENG.claimed=0;ENG.hv++;
    await Promise.all(ENG.seats.map((s,i)=>sealHand(i)));if(!live())return;
    engEmit({t:'deal',r:ENG.round,tb:ENG.table,hv:ENG.hv});
    await sleep(1700);if(!live())return;
    let i=starter;
    for(;;){
      const s=ENG.seats[i];
      if(!s.hand.length){const only=ENG.last&&alive().filter(q=>q!==ENG.seats[ENG.last.by]).every(q=>!q.hand.length);if(!only){i=next(i);continue}}
      const must=!!ENG.last&&(!s.hand.length||alive().filter(q=>q!==s&&q.hand.length).length===0);
      engEmit({t:'turn',s:i,m:must?1:0});
      const act=await getAction(i,must);if(!live())return;
      if(act.type==='play'){
        const order=act.ix.slice().sort((a,b)=>b-a),cards=act.ix.map(k=>s.hand[k]);order.forEach(k=>s.hand.splice(k,1));
        ENG.last={by:i,cards,n:cards.length};ENG.claimed+=cards.length;ENG.hv++;ENG.trust=0;await sealHand(i);
        const ev={t:'play',s:i,n:cards.length,ix:act.ix,hv:ENG.hv};
        if(s.kind==='ai'){const lie=cards.some(c=>!eTrue(c));if(Math.random()<.35)ev.x=pickLine(LINES.play);if(lie?Math.random()<.6:Math.random()<.12)ev.tl=1;if(Math.random()<.3)ev.md=lie?'smug':'happy'}
        engEmit(ev);await sleep(1150);if(!live())return;i=next(i);continue;
      }
      const ti=ENG.last.by,lie=ENG.last.cards.some(c=>!eTrue(c)),loser=lie?ti:i,tgt=ENG.seats[ti];
      engEmit({t:'call',s:i,tg:ti,x:s.kind==='ai'?pickLine(LINES.call):'Liar!'});await sleep(1100);if(!live())return;
      engEmit({t:'rev',s:ti,c:ENG.last.cards,l:lie?1:0,x:tgt.kind==='ai'?pickLine(lie?LINES.caught:LINES.honest):''});await sleep(3500);if(!live())return;
      const L=ENG.seats[loser];L.pulls++;const dead=L.pulls===L.bullet;
      engEmit({t:'lift',s:loser,u:L.pulls,dl:L.kind==='ai'?0:15});
      await sleep(1000);if(!live())return;await waitTrigger(loser);if(!live())return;
      if(dead){L.alive=false;L.hand=[]}
      engEmit({t:'shot',s:loser,d:dead?1:0,x:!dead&&L.kind==='ai'?pickLine(LINES.survive):''});
      await sleep(dead?3400:2900);if(!live())return;
      starter=L.alive?loser:next(loser);break;
    }
  }
  ENG.wait=null;engEmit({t:'over',w:ENG.seats.indexOf(alive()[0])});
}
