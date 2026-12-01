// wallet.js: coins, stakes, the shop's cosmetics and the leaderboard.
// Your wallet lives in this browser. Win games to earn coins, bet them on a game, spend them on looks.
const SHOP=[
  {id:'coat:default',kind:'coat',name:'Their own coat',price:0},
  {id:'coat:navy',kind:'coat',name:'Navy greatcoat',price:120,val:'#1f2d4a'},
  {id:'coat:oxblood',kind:'coat',name:'Oxblood frock',price:150,val:'#5e1a1a'},
  {id:'coat:forest',kind:'coat',name:'Forest wool',price:150,val:'#23432f'},
  {id:'coat:seafoam',kind:'coat',name:'Sea-foam linen',price:180,val:'#3d6e66'},
  {id:'coat:charcoal',kind:'coat',name:'Charcoal pea coat',price:200,val:'#2a2a2e'},
  {id:'coat:mustard',kind:'coat',name:'Mustard oilskin',price:220,val:'#b88a1c'},
  {id:'coat:velvet',kind:'coat',name:'Crimson velvet',price:320,val:'#7a1020'},
  {id:'coat:royal',kind:'coat',name:'Captain’s purple',price:400,val:'#4a2363'},
  {id:'hat:default',kind:'hat',name:'Their own hat',price:0},
  {id:'hat:none',kind:'hat',name:'Bare head',price:0,val:'none'},
  {id:'hat:beanie',kind:'hat',name:'Wool beanie',price:120,val:'beanie'},
  {id:'hat:flatcap',kind:'hat',name:'Flat cap',price:150,val:'flatcap'},
  {id:'hat:bowler',kind:'hat',name:'Bowler',price:180,val:'bowler'},
  {id:'hat:souwester',kind:'hat',name:'Sou’wester',price:200,val:'souwester'},
  {id:'hat:captain',kind:'hat',name:'Captain’s cap',price:300,val:'captain'},
  {id:'hat:tricorn',kind:'hat',name:'Tricorn',price:350,val:'tricorn'},
  {id:'hat:tophat',kind:'hat',name:'Top hat',price:500,val:'tophat'},
  {id:'hat:silktop',kind:'hat',name:'Silk topper',price:420,val:'silktop'},
  {id:'hat:kasa',kind:'hat',name:'Iron kasa',price:450,val:'kasa'},
  {id:'hat:plumed',kind:'hat',name:'Plumed cavalier',price:550,val:'plumed'},
  {id:'hat:witchhat',kind:'hat',name:'Curly witch hat',price:600,val:'witchhat'},
  {id:'hat:alchemist',kind:'hat',name:'Alchemist’s topper',price:650,val:'alchemist'},
  {id:'back:classic',kind:'back',name:'Tavern red',price:0},
  {id:'back:navy',kind:'back',name:'Harbour blue',price:200,val:['#1c3554','#142844','#c9d6e6']},
  {id:'back:emerald',kind:'back',name:'Emerald',price:250,val:['#14432f','#0c2e20','#d9c48a']},
  {id:'back:bone',kind:'back',name:'Bone and ink',price:300,val:['#e8e0cc','#cfc4a8','#3a2a1a']},
  {id:'back:skull',kind:'back',name:'Blood moon',price:380,val:['#3a0808','#200404','#e04040']},
  {id:'back:gold',kind:'back',name:'Black and gold',price:450,val:['#151313','#0c0b0b','#e0b23c']},
  {id:'gun:steel',kind:'gun',name:'Gunmetal',price:0},
  {id:'gun:black',kind:'gun',name:'Blackened',price:200,val:'#1c1c1f'},
  {id:'gun:silver',kind:'gun',name:'Engraved silver',price:280,val:'#c8ccd2'},
  {id:'gun:brass',kind:'gun',name:'Brass',price:300,val:'#b98a3a'},
  {id:'gun:ruby',kind:'gun',name:'Ruby lacquer',price:450,val:'#8a1020'},
  {id:'gun:gold',kind:'gun',name:'Gold-plated',price:700,val:'#e2b53c'},
  {id:'gun:snub',kind:'gun',name:'.38 snub-nose',price:500,val:'m:snub'},
  {id:'gun:peacemaker',kind:'gun',name:'Peacemaker',price:650,val:'m:peacemaker'},
  {id:'gun:navy',kind:'gun',name:'Engraved Navy',price:800,val:'m:navy'},
  {id:'gun:ornate',kind:'gun',name:'Black and gold',price:900,val:'m:ornate'}
];
// coats only ever recoloured the sculpted cast; every character is a model now, so the coat tab is hidden
// (bought coats stay in your profile)
const KIND_NAME={hat:'Hats',back:'Card backs',gun:'Revolvers'};
const WALLET=(()=>{let w={coins:250,wins:0,games:0,name:'',owned:['coat:default','hat:default','hat:none','back:classic','gun:steel'],equip:{coat:'coat:default',hat:'hat:default',back:'back:classic',gun:'gun:steel'}};
  try{const s=JSON.parse(localStorage.getItem('dt-wallet')||'null');if(s&&typeof s==='object'){Object.assign(w,s);w.equip=Object.assign({coat:'coat:default',hat:'hat:default',back:'back:classic',gun:'gun:steel'},s.equip||{})}}catch(e){}
  if(!w.owned.includes('hat:none'))w.owned.push('hat:none');return w})();
function saveWallet(){try{localStorage.setItem('dt-wallet',JSON.stringify(WALLET))}catch(e){}renderCoins()}
const shopItem=id=>SHOP.find(i=>i.id===id);
// what others see: coat colour, hat, revolver finish and card back travel with you to every table
function cosOf(eq){return{c:(shopItem(eq.coat)||{}).val||'',h:(shopItem(eq.hat)||{}).val||'',g:(shopItem(eq.gun)||{}).val||'',b:(eq.back||'back:classic').slice(5)}}
function myCos(){return cosOf(WALLET.equip)}
function dressed(sp,cos){if(!cos)return Object.assign({},sp,{back:'back:classic'});const o=Object.assign({},sp);
  if(/^#[0-9a-f]{6}$/i.test(cos.c||'')&&!sp.model)o.coat=cos.c;if(HATS[cos.h]&&!sp.ownHat)o.hat=cos.h;o.gun=/^#[0-9a-f]{6}$/i.test(cos.g||'')||isGunModel(cos.g)?cos.g:'';
  o.back=shopItem('back:'+String(cos.b||''))?'back:'+cos.b:'back:classic';return o}
const GUNMAT={};
function gunFinish(gun,val){gunLook(gun,val);const col=/^#[0-9a-f]{6}$/i.test(val||'')?val:'';const m=col?(GUNMAT[col]||(GUNMAT[col]=M(col,{metalness:.95,roughness:.28,envMapIntensity:.6}))):MAT.steel;
  gun.traverse(o=>{if(o.isMesh&&(o.material===MAT.steel||o.userData.steel)){o.userData.steel=true;o.material=m}})}
// 'back' is your own back; 'back:navy' etc. is a particular design
function backColorsFor(key){const id=key==='back'?WALLET.equip.back:key;return(shopItem(id)||{}).val||null}

/* ---------- stakes ---------- */
const STAKES=[0,10,25,50,100,250];
let stake=0,gameMode='classic';
function renderModes(){const box=$('modes');if(!box)return;box.innerHTML='';
  [['classic',"Liar's Deck"],['kraken',"Kraken's Deck"],['dice',"Liar's Dice"]].forEach(([id,name])=>{const b=document.createElement('button');b.className='chipbtn mode'+(id===gameMode?' on':'');b.textContent=name;
    b.onclick=()=>{audio();sCard();gameMode=id;renderModes();if(NET.table&&NET.role==='host')netSet({gm:gameMode})};box.append(b)})}
function renderCoins(){document.querySelectorAll('.coins').forEach(e=>e.textContent=WALLET.coins);renderStakes();renderModes()}
function renderStakes(){
  const box=$('stakes');if(!box)return;box.innerHTML='';
  STAKES.forEach(v=>{const b=document.createElement('button');b.className='chipbtn'+(v===stake?' on':'');b.textContent=v?v:'Free';b.disabled=v>WALLET.coins;
    b.onclick=()=>{audio();sCard();stake=v;renderStakes();if(NET.table&&NET.role==='host')netSet({stake})};box.append(b)});
  if(stake>WALLET.coins){stake=0;renderStakes()}
}
function payStake(v){if(v<=0)return 0;const p=Math.min(v,WALLET.coins);WALLET.coins-=p;saveWallet();return p}
function settleGame(won,pot,paid){WALLET.games++;if(won){WALLET.wins++;WALLET.coins+=pot+15}else WALLET.coins+=5;saveWallet();submitScore();cloudSave(true);setTimeout(()=>WALL_BOARD.load(),1500);
  return won?`+${pot+15} coins`:`+5 coins for playing${paid?` (stake of ${paid} lost)`:''}`}

/* ---------- shop ---------- */
// The shop opens beside your character. Click an item to try it on; buy it to keep it.
let shopTab='hat',trying=null;
function openShop(){$('shop').hidden=false;$('select').classList.add('shopping');trying=null;wardrobeOn(true);renderShop()}
function closeShop(){$('shop').hidden=true;$('select').classList.remove('shopping');trying=null;wardrobeOn(false);applyLooks();portraitRow()}
function previewArt(i){
  const c=document.createElement('canvas');c.width=c.height=112;const x=c.getContext('2d');
  x.fillStyle='#1b130e';x.fillRect(0,0,112,112);
  if(i.kind==='back'){const t=cardTex(i.id==='back:classic'?'back:classic':i.id).image;x.drawImage(t,31,12,50,88);return c.toDataURL()}
  if(i.kind==='coat'){const col=i.val||ROSTER[pick].coat;x.fillStyle='#e2d8c2';x.beginPath();x.moveTo(30,30);x.lineTo(82,30);x.lineTo(92,100);x.lineTo(20,100);x.fill();
    x.fillStyle=col;x.beginPath();x.moveTo(26,32);x.lineTo(50,32);x.lineTo(56,62);x.lineTo(50,100);x.lineTo(18,100);x.closePath();x.fill();
    x.beginPath();x.moveTo(86,32);x.lineTo(62,32);x.lineTo(56,62);x.lineTo(62,100);x.lineTo(94,100);x.closePath();x.fill();
    x.fillStyle='#d9a441';for(let k=0;k<3;k++){x.beginPath();x.arc(60,70+k*10,2.5,0,7);x.fill()}return c.toDataURL()}
  if(i.kind==='gun'&&isGunModel(i.val)){const id=i.val.slice(2),C={snub:['#1c1c1f','#7a2e1a'],peacemaker:['#3a3d42','#7a4a22'],navy:['#a8acb2','#2a1c14'],ornate:['#1a1716','#d4a73a']}[id];
    x.fillStyle=C[0];const L=id==='snub'?44:id==='navy'?70:62;x.fillRect(84-L,44,L-14,9);x.beginPath();x.arc(66,52,12,0,7);x.fill();x.fillRect(60,40,24,22);
    x.fillStyle=C[1];x.beginPath();x.moveTo(74,58);x.lineTo(90,58);x.lineTo(98,92);x.lineTo(80,94);x.fill();x.strokeStyle=C[0];x.lineWidth=3;x.beginPath();x.arc(68,68,7,0,Math.PI);x.stroke();return c.toDataURL()}
  if(i.kind==='gun'){const col=i.val||'#5d6268';x.fillStyle=col;x.fillRect(20,44,62,10);x.fillRect(46,40,26,20);x.beginPath();x.arc(58,54,11,0,7);x.fill();
    x.fillStyle='#4a2a16';x.beginPath();x.moveTo(70,56);x.lineTo(86,56);x.lineTo(94,88);x.lineTo(78,90);x.fill();x.strokeStyle=col;x.lineWidth=3;x.beginPath();x.arc(64,66,7,0,Math.PI);x.stroke();return c.toDataURL()}
  // hats: a silhouette of each style
  const h=i.val||ROSTER[pick].hat;x.fillStyle='#e6dcc6';x.beginPath();x.arc(56,78,24,0,7);x.fill();x.fillStyle='#141216';
  const draw={tricorn:()=>{x.beginPath();x.moveTo(18,64);x.lineTo(56,40);x.lineTo(94,64);x.lineTo(56,58);x.fill();x.fillStyle='#d9a441';x.fillRect(36,58,40,4)},
    beanie:()=>{x.fillStyle='#7a2a22';x.beginPath();x.arc(56,66,26,Math.PI,0);x.fill();x.fillRect(30,62,52,10);x.fillStyle='#efe6d4';x.beginPath();x.arc(56,38,7,0,7);x.fill()},
    flatcap:()=>{x.fillStyle='#3d3d44';x.beginPath();x.ellipse(56,62,28,12,0,Math.PI,0);x.fill();x.fillRect(56,58,34,6)},
    bowler:()=>{x.beginPath();x.arc(56,62,22,Math.PI,0);x.fill();x.fillRect(26,60,60,5)},
    souwester:()=>{x.fillStyle='#d9a21e';x.beginPath();x.arc(56,64,22,Math.PI,0);x.fill();x.beginPath();x.ellipse(56,66,40,8,0,0,7);x.fill()},
    captain:()=>{x.fillStyle='#1c2a44';x.beginPath();x.ellipse(56,54,28,12,0,0,7);x.fill();x.fillRect(34,54,44,12);x.fillStyle='#d9a441';x.fillRect(34,62,44,3);x.fillStyle='#141216';x.fillRect(40,66,32,5)},
    tophat:()=>{x.fillRect(38,20,36,44);x.fillRect(26,60,60,6);x.fillStyle='#7a1020';x.fillRect(38,52,36,6)},
    silktop:()=>{x.fillRect(40,28,32,34);x.beginPath();x.ellipse(56,62,30,6,0,0,7);x.fill();x.fillStyle='#e8e4dc';x.fillRect(40,52,32,7)},
    kasa:()=>{x.fillStyle='#2a2a2e';x.beginPath();x.moveTo(56,30);x.lineTo(102,66);x.lineTo(10,66);x.fill();x.strokeStyle='#555';x.lineWidth=2;for(let k=-3;k<=3;k++){x.beginPath();x.moveTo(56,30);x.lineTo(56+k*14,66);x.stroke()}},
    plumed:()=>{x.fillStyle='#231d3a';x.beginPath();x.ellipse(56,62,40,9,-.15,0,7);x.fill();x.fillRect(38,44,36,18);x.strokeStyle='#e6dcc6';x.lineWidth=4;x.beginPath();x.moveTo(70,46);x.quadraticCurveTo(84,24,98,14);x.stroke()},
    witchhat:()=>{x.fillStyle='#3a4034';x.beginPath();x.ellipse(56,64,44,8,0,0,7);x.fill();x.beginPath();x.moveTo(40,62);x.lineTo(72,62);x.lineTo(62,22);x.quadraticCurveTo(86,26,80,40);x.quadraticCurveTo(70,30,60,40);x.fill();x.fillStyle='#2b4f8a';x.fillRect(42,54,28,6)},
    alchemist:()=>{x.fillStyle='#4a3428';x.fillRect(36,26,40,36);x.beginPath();x.ellipse(56,62,34,7,0,0,7);x.fill();x.fillStyle='#3f7a5a';x.fillRect(30,50,6,12);x.fillStyle='#3a5f9a';x.fillRect(76,50,6,12);x.fillStyle='#e6dcc6';x.fillRect(64,16,8,14)},
    neckerchief:()=>{x.fillStyle='#b8322a';x.beginPath();x.moveTo(36,100);x.lineTo(76,100);x.lineTo(56,108);x.fill()},none:()=>{}};
  (draw[h]||draw.none)();return c.toDataURL();
}
function renderShop(){
  $('shopTabs').innerHTML='';Object.keys(KIND_NAME).forEach(k=>{const b=document.createElement('button');b.className='tab'+(k===shopTab?' on':'');b.textContent=KIND_NAME[k];b.onclick=()=>{shopTab=k;renderShop()};$('shopTabs').append(b)});
  const grid=$('shopGrid');grid.innerHTML='';
  SHOP.filter(i=>i.kind===shopTab).forEach(i=>{
    const owned=WALLET.owned.includes(i.id),eq=WALLET.equip[i.kind]===i.id,tr=trying&&trying.id===i.id;
    const card=document.createElement('div');card.className='item'+(eq?' eq':'')+(tr?' try':'');card.tabIndex=0;
    const th=itemThumb(i);const img=document.createElement('img');img.alt='';img.src=th||previewArt(i);img.className='prev'+(th?' real':'');
    const nm=document.createElement('b');nm.textContent=i.name;
    const btn=document.createElement('button');btn.className='btn '+(eq?'ghost2':'play')+' small';
    btn.textContent=eq?'Equipped':owned?'Equip':`Buy · ${i.price}`;btn.disabled=eq||!owned&&WALLET.coins<i.price;
    btn.onclick=e=>{e.stopPropagation();audio();if(!owned){WALLET.coins-=i.price;WALLET.owned.push(i.id);sSting()}else sCard();WALLET.equip[i.kind]=i.id;trying=null;saveWallet();applyLooks();renderShop()};
    card.onclick=()=>{audio();sBlip();trying=i;tryOn(i);renderShop()};
    card.append(img,nm,btn);grid.append(card)});
  const sp=ROSTER[pick];$('shopNote').textContent=sp.model&&shopTab==='coat'?`${sp.name}’s outfit is part of the model, so coats don’t change it.`:sp.ownHat&&shopTab==='hat'?`${sp.name} never takes off that hat. Other sailors can wear these.`:trying?`Trying on: ${trying.name}`:'Click anything to try it on. Drag your character to turn them around.';
}
function tryOn(i){
  const eq=Object.assign({},WALLET.equip,{[i.kind]:i.id});const cos=cosOf(eq);
  if(preview){scene.remove(preview.root);preview=buildChar(dressed(ROSTER[pick],cos));placeChar(preview,SEAT[0]);preview.a.talk=.5;
    preview.gun=GUN[0];gunFinish(GUN[0],cos.g);
    if(i.kind==='back'||i.kind==='gun'){const fan=preview.fan;while(fan.children.length)fan.remove(fan.children[0]);
      for(let k=0;k<5;k++){const m=cardMesh('back',false,'back:'+cos.b);m.children[0].visible=false;m.rotation.y=Math.PI;m.scale.setScalar(.92);const o=k-2,th=o*.2;m.position.set(Math.sin(th)*.05,Math.cos(th)*.05-.025,k*.002);m.rotation.z=-th;fan.add(m)}}}
}
function applyLooks(){
  if(preview){scene.remove(preview.root);preview=buildChar(dressed(ROSTER[pick],myCos()));placeChar(preview,SEAT[0]);preview.gun=null}
  delete CTEX.back;refreshCardTextures();gunFinish(GUN[0],myCos().g);
  if(NET.table)netSet({cos:myCos()});
}

/* ---------- leaderboard ---------- */
// The leaderboard and saved profiles live in the Supabase project (see supabase/setup.sql),
// reached through four database functions. The site itself is plain static files.
async function dbCall(fn,args){
  if(typeof DT_CONFIG==='undefined'||!DT_CONFIG.supabaseUrl)throw new Error('not set up');
  const r=await fetch(`${DT_CONFIG.supabaseUrl}/rest/v1/rpc/${fn}`,{method:'POST',cache:'no-store',headers:{'content-type':'application/json',apikey:DT_CONFIG.supabaseKey},body:JSON.stringify(args||{})});
  const t=await r.text();let d=null;try{d=t?JSON.parse(t):null}catch(e){}
  if(!r.ok)throw new Error(d&&d.message||'the server did not answer');return d}
const topScores=()=>dbCall('dt_top_scores').then(a=>({top:Array.isArray(a)?a:[]}));
function submitScore(){
  const name=cleanText(WALLET.name||lobbyNick||'',16);if(name.length<2)return;
  dbCall('dt_submit_score',{p_pid:PID,p_name:name,p_wins:WALLET.wins|0,p_games:WALLET.games|0,p_coins:WALLET.coins|0}).catch(()=>{});
}
async function openBoard(){
  $('board').hidden=false;$('boardName').value=WALLET.name||'';$('boardList').innerHTML='<li class="muted">Loading…</li>';
  try{const d=await topScores();const L=$('boardList');L.innerHTML='';
    (d.top||[]).forEach((e,k)=>{const li=document.createElement('li');if(e.pid===PID)li.className='me';
      const n=document.createElement('span');n.textContent=`${k+1}. ${cleanText(e.name,16)}`;const c=document.createElement('b');const g=e.games|0;c.textContent=`${e.wins|0} wins · ${g} games${g?` · ${Math.round((e.wins|0)/g*100)}%`:''}`;li.append(n,c);L.append(li)});
    if(!(d.top||[]).length)L.innerHTML='<li class="muted">No sailors on the board yet. Win a game and be the first.</li>'}
  catch(e){$('boardList').innerHTML='<li class="muted">The leaderboard is not reachable right now.</li>'}
}

/* ---------- profile: save to the cloud, load with a code ---------- */
function openProfile(){$('profile').hidden=false;renderProfile()}
function renderProfile(){
  const w=WALLET,g=w.games|0;$('pfName').value=w.name||'';
  $('pfStats').innerHTML='';[[`${w.wins|0}`,'wins'],[`${g}`,'games'],[g?`${Math.round((w.wins|0)/g*100)}%`:'—','win rate'],[`${w.coins|0}`,'coins'],[`${w.owned.length}`,'items']].forEach(([v,l])=>{
    const d=document.createElement('div');const b=document.createElement('b');b.textContent=v;const s=document.createElement('span');s.textContent=l;d.append(b,s);$('pfStats').append(d)});
  $('pfCode').textContent=w.code||'Not saved yet';
  $('pfSave').textContent=w.code?'Save now':'Save my profile';
}
async function cloudSave(quiet){
  if(quiet&&!WALLET.code)return;
  const data=Object.assign({},WALLET);delete data.code;
  try{const code=await dbCall('dt_save_profile',{p_code:WALLET.code||'',p_pid:PID,p_data:data});if(typeof code!=='string')throw new Error('save failed');WALLET.code=code;saveWallet();if(!quiet)$('pfMsg').textContent='Saved. Keep your code to load this profile on another device.'}
  catch(e){if(!quiet)$('pfMsg').textContent=`Could not save: ${e.message}`}
  if(!$('profile').hidden)renderProfile();
}
async function cloudLoad(){
  const code=String($('pfLoad').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==12){$('pfMsg').textContent='A profile code has 12 letters and numbers.';return}
  $('pfMsg').textContent='Loading…';
  try{const d=await dbCall('dt_load_profile',{p_code:code});if(!d||typeof d!=='object')throw new Error('not found');
    const data=d.data&&typeof d.data==='object'?d.data:{};
    const keep={coins:Math.max(0,data.coins|0),wins:Math.max(0,data.wins|0),games:Math.max(0,data.games|0),name:cleanText(data.name||'',16),
      owned:Array.isArray(data.owned)?data.owned.filter(id=>shopItem(id)):[],equip:data.equip&&typeof data.equip==='object'?data.equip:{},code:d.code};
    Object.assign(WALLET,keep);['coat:default','hat:default','hat:none','back:classic','gun:steel'].forEach(id=>{if(!WALLET.owned.includes(id))WALLET.owned.push(id)});
    for(const k of['coat','hat','back','gun'])if(!WALLET.owned.includes(WALLET.equip[k]))WALLET.equip[k]=k==='coat'?'coat:default':k==='hat'?'hat:default':k==='back'?'back:classic':'gun:steel';
    saveWallet();try{localStorage.setItem('dt-pid',String(d.pid||'').replace(/[^a-z0-9]/g,'').slice(0,16)||PID)}catch(e){}
    $('pfMsg').textContent='Profile loaded. Reloading the tavern…';setTimeout(()=>location.reload(),900)}
  catch(e){$('pfMsg').textContent=`Could not load: ${e.message}`}
}

/* ---------- easter egg: the leaderboard as a weathered "Wanted" board on the tavern's back wall ---------- */
const WALL_BOARD=(()=>{
  const c=document.createElement('canvas');c.width=512;c.height=640;const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=8;
  const g=new THREE.Group();g.position.set(-2.95,2.05,-4.86);g.scale.setScalar(1.3);
  const frame=new THREE.Mesh(new THREE.BoxGeometry(1.12,1.38,.05),MAT.wood);frame.position.z=-.02;g.add(frame);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(1.0,1.25),M('#ffffff',{map:tex,roughness:.9,emissive:new THREE.Color('#ffffff'),emissiveMap:tex,emissiveIntensity:.6}));face.position.z=.006;g.add(face);
  for(const x of[-.46,.46])for(const y of[-.58,.58]){const n=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),MAT.brass);n.position.set(x,y,.01);g.add(n)}
  // no real light here (lights are costly); the board's own glow keeps it readable
  // a little brass lamp on an arm above the board
  g.add(box(.03,.03,.32,MAT.iron,0,.78,.16));{const sh=new THREE.Mesh(new THREE.ConeGeometry(.09,.1,16,1,true),M('#3d4a2c',{metalness:.6,roughness:.4,side:THREE.DoubleSide}));sh.position.set(0,.74,.32);g.add(sh);
    const bl=new THREE.Mesh(new THREE.SphereGeometry(.03,10,8),new THREE.MeshBasicMaterial({color:0xffe0a0}));bl.position.set(0,.7,.32);g.add(bl)}
  DECOR.add(g);
  let rows=null;
  function draw(){const x=c.getContext('2d'),w=c.width,h=c.height;
    // old paper on planks
    x.fillStyle='#3b2416';x.fillRect(0,0,w,h);
    x.fillStyle='#d8c39a';x.beginPath();x.moveTo(28,22);x.lineTo(w-24,30);x.lineTo(w-30,h-26);x.lineTo(34,h-20);x.closePath();x.fill();
    const gr=x.createRadialGradient(w/2,h/2,80,w/2,h/2,w*.75);gr.addColorStop(0,'rgba(255,240,200,.25)');gr.addColorStop(1,'rgba(90,50,20,.55)');x.fillStyle=gr;x.fill();
    for(let i=0;i<2500;i++){x.fillStyle=`rgba(80,45,15,${Math.random()*.08})`;x.fillRect(28+Math.random()*(w-56),24+Math.random()*(h-48),2,2)}
    x.fillStyle='#2a160b';x.textAlign='center';
    x.font="400 76px 'Pirata One', serif";x.fillText('WANTED',w/2,104);
    x.font="400 26px 'Pirata One', serif";x.fillText('the deadliest sailors on the docks',w/2,140);
    x.strokeStyle='#2a160b';x.lineWidth=3;x.beginPath();x.moveTo(70,158);x.lineTo(w-70,158);x.stroke();
    const list=rows||[];x.textAlign='left';
    if(!list.length){x.textAlign='center';x.font="400 28px 'Pirata One', serif";x.fillText(rows?'No outlaws yet.':'…',w/2,260);x.fillText(rows?'Win a game to be the first.':'',w/2,300)}
    list.slice(0,7).forEach((e,k)=>{const y=212+k*56,me=e.pid===PID;
      x.font=`400 ${k?32:38}px 'Pirata One', serif`;x.fillStyle=me?'#7a1a0e':'#2a160b';
      x.fillText(`${k+1}. ${cleanText(e.name,14)||'Sailor'}`,62,y);
      x.textAlign='right';x.fillText(`${e.wins|0} wins`,w-62,y);x.textAlign='left'});
    x.font="400 24px 'Pirata One', serif";x.textAlign='center';x.fillStyle='#4a2a14';x.fillText('Reward: eternal glory',w/2,h-44);
    tex.needsUpdate=true}
  async function load(){try{const d=await topScores();rows=Array.isArray(d.top)?d.top:[]}catch(e){if(!rows)rows=[]}draw()}
  draw();(document.fonts?document.fonts.ready:Promise.resolve()).then(load);setInterval(()=>{if(!document.hidden)load()},90000);
  return{load,group:g};
})();
