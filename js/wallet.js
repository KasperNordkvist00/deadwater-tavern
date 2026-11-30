// wallet.js: coins, stakes, the shop's cosmetics and the leaderboard.
// Your wallet lives in this browser. Win games to earn coins, bet them on a game, spend them on looks.
const SHOP=[
  {id:'coat:default',kind:'coat',name:'Their own coat',price:0},
  {id:'coat:navy',kind:'coat',name:'Navy greatcoat',price:120,val:'#1f2d4a'},
  {id:'coat:oxblood',kind:'coat',name:'Oxblood frock',price:150,val:'#5e1a1a'},
  {id:'coat:forest',kind:'coat',name:'Forest wool',price:150,val:'#23432f'},
  {id:'coat:charcoal',kind:'coat',name:'Charcoal pea coat',price:200,val:'#2a2a2e'},
  {id:'coat:mustard',kind:'coat',name:'Mustard oilskin',price:220,val:'#b88a1c'},
  {id:'coat:royal',kind:'coat',name:'Captain’s purple',price:400,val:'#4a2363'},
  {id:'hat:default',kind:'hat',name:'Their own hat',price:0},
  {id:'hat:none',kind:'hat',name:'Bare head',price:0,val:'none'},
  {id:'hat:beanie',kind:'hat',name:'Wool beanie',price:120,val:'beanie'},
  {id:'hat:flatcap',kind:'hat',name:'Flat cap',price:150,val:'flatcap'},
  {id:'hat:souwester',kind:'hat',name:'Sou’wester',price:200,val:'souwester'},
  {id:'hat:tricorn',kind:'hat',name:'Tricorn',price:350,val:'tricorn'},
  {id:'back:classic',kind:'back',name:'Tavern red',price:0},
  {id:'back:navy',kind:'back',name:'Harbour blue',price:200,val:['#1c3554','#142844','#c9d6e6']},
  {id:'back:gold',kind:'back',name:'Black and gold',price:450,val:['#151313','#0c0b0b','#e0b23c']},
  {id:'gun:steel',kind:'gun',name:'Gunmetal',price:0},
  {id:'gun:black',kind:'gun',name:'Blackened',price:200,val:'#1c1c1f'},
  {id:'gun:brass',kind:'gun',name:'Brass',price:300,val:'#b98a3a'},
  {id:'gun:gold',kind:'gun',name:'Gold-plated',price:700,val:'#e2b53c'}
];
const KIND_NAME={coat:'Coats',hat:'Hats',back:'Card backs',gun:'Revolvers'};
const WALLET=(()=>{let w={coins:250,wins:0,games:0,name:'',owned:['coat:default','hat:default','hat:none','back:classic','gun:steel'],equip:{coat:'coat:default',hat:'hat:default',back:'back:classic',gun:'gun:steel'}};
  try{const s=JSON.parse(localStorage.getItem('dt-wallet')||'null');if(s&&typeof s==='object'){Object.assign(w,s);w.equip=Object.assign({coat:'coat:default',hat:'hat:default',back:'back:classic',gun:'gun:steel'},s.equip||{})}}catch(e){}
  if(!w.owned.includes('hat:none'))w.owned.push('hat:none');return w})();
function saveWallet(){try{localStorage.setItem('dt-wallet',JSON.stringify(WALLET))}catch(e){}renderCoins()}
const shopItem=id=>SHOP.find(i=>i.id===id);
function myCos(){const e=WALLET.equip;return{c:(shopItem(e.coat)||{}).val||'',h:(shopItem(e.hat)||{}).val||'',g:(shopItem(e.gun)||{}).val||''}}
// a species dressed in someone's cosmetics
function dressed(sp,cos){if(!cos)return sp;const o=Object.assign({},sp);
  if(/^#[0-9a-f]{6}$/i.test(cos.c||''))o.coat=cos.c;if(HATS[cos.h])o.hat=cos.h;o.gun=/^#[0-9a-f]{6}$/i.test(cos.g||'')?cos.g:'';return o}
const GUNMAT={};
function gunFinish(gun,col){const m=col?(GUNMAT[col]||(GUNMAT[col]=M(col,{metalness:.95,roughness:.28,envMapIntensity:.6}))):MAT.steel;
  gun.traverse(o=>{if(o.isMesh&&(o.material===MAT.steel||o.userData.steel)){o.userData.steel=true;o.material=m}})}
function cardBackColors(){return(shopItem(WALLET.equip.back)||{}).val||null}

/* ---------- stakes ---------- */
const STAKES=[0,10,25,50,100,250];
let stake=0;
function renderCoins(){document.querySelectorAll('.coins').forEach(e=>e.textContent=WALLET.coins);renderStakes()}
function renderStakes(){
  const box=$('stakes');if(!box)return;box.innerHTML='';
  STAKES.forEach(v=>{const b=document.createElement('button');b.className='chipbtn'+(v===stake?' on':'');b.textContent=v?v:'Free';b.disabled=v>WALLET.coins;
    b.onclick=()=>{audio();sCard();stake=v;renderStakes();if(NET.table&&NET.role==='host')netSet({stake})};box.append(b)});
  if(stake>WALLET.coins){stake=0;renderStakes()}
}
function payStake(v){if(v<=0)return 0;const p=Math.min(v,WALLET.coins);WALLET.coins-=p;saveWallet();return p}
function settleGame(won,pot,paid){WALLET.games++;if(won){WALLET.wins++;WALLET.coins+=pot+15}else WALLET.coins+=5;saveWallet();submitScore();
  return won?`+${pot+15} coins`:`+5 coins for playing${paid?` (stake of ${paid} lost)`:''}`}

/* ---------- shop ---------- */
let shopTab='coat';
function openShop(){$('shop').hidden=false;renderShop()}
function renderShop(){
  $('shopTabs').innerHTML='';Object.keys(KIND_NAME).forEach(k=>{const b=document.createElement('button');b.className='tab'+(k===shopTab?' on':'');b.textContent=KIND_NAME[k];b.onclick=()=>{shopTab=k;renderShop()};$('shopTabs').append(b)});
  const grid=$('shopGrid');grid.innerHTML='';
  SHOP.filter(i=>i.kind===shopTab).forEach(i=>{
    const owned=WALLET.owned.includes(i.id),eq=WALLET.equip[i.kind]===i.id;
    const card=document.createElement('div');card.className='item'+(eq?' eq':'');
    const sw=document.createElement('div');sw.className='sw';
    const v=i.val;if(i.kind==='coat')sw.style.background=v||ROSTER[pick].coat;else if(i.kind==='gun')sw.style.background=v||'#5d6268';
    else if(i.kind==='back'){const c=v||['#6a1712','#531009','#d9a441'];sw.style.background=`repeating-linear-gradient(45deg,${c[0]} 0 6px,${c[1]} 6px 12px)`;sw.style.borderColor=c[2]}
    else{sw.textContent=i.val==='none'?'—':i.val?i.name.split(' ').pop():ROSTER[pick].hat==='none'?'—':'own';sw.className='sw txt'}
    const nm=document.createElement('b');nm.textContent=i.name;
    const btn=document.createElement('button');btn.className='btn '+(eq?'ghost2':'play')+' small';
    btn.textContent=eq?'Equipped':owned?'Equip':`Buy · ${i.price}`;btn.disabled=eq||!owned&&WALLET.coins<i.price;
    btn.onclick=()=>{audio();if(!owned){WALLET.coins-=i.price;WALLET.owned.push(i.id);sSting()}else sCard();WALLET.equip[i.kind]=i.id;saveWallet();applyLooks();renderShop()};
    card.append(sw,nm,btn);grid.append(card)});
}
function applyLooks(){
  if(preview){scene.remove(preview.root);preview=buildChar(dressed(ROSTER[pick],myCos()));placeChar(preview,SEAT[0]);preview.gun=null}
  delete CTEX.back;refreshCardTextures();gunFinish(GUN[0],myCos().g);
  if(NET.table)netSet({cos:myCos()});
}

/* ---------- leaderboard ---------- */
function submitScore(){
  const name=cleanText(WALLET.name||lobbyNick||'',16);if(name.length<2)return;
  fetch('/api/leaderboard',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pid:PID,name,coins:WALLET.coins,wins:WALLET.wins,games:WALLET.games})}).catch(()=>{});
}
async function openBoard(){
  $('board').hidden=false;$('boardName').value=WALLET.name||'';$('boardList').innerHTML='<li class="muted">Loading…</li>';
  try{const r=await fetch('/api/leaderboard',{cache:'no-store'});const d=await r.json();const L=$('boardList');L.innerHTML='';
    (d.top||[]).forEach((e,k)=>{const li=document.createElement('li');if(e.pid===PID)li.className='me';
      const n=document.createElement('span');n.textContent=`${k+1}. ${cleanText(e.name,16)}`;const c=document.createElement('b');c.textContent=`${e.coins|0} coins · ${e.wins|0} wins`;li.append(n,c);L.append(li)});
    if(!(d.top||[]).length)L.innerHTML='<li class="muted">No sailors on the board yet. Win a game and be the first.</li>'}
  catch(e){$('boardList').innerHTML='<li class="muted">The leaderboard is not reachable right now.</li>'}
}
