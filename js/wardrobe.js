// wardrobe.js: the wardrobe (what used to be the shop) and the character portraits.
// Every hat, revolver and character gets a real 3D picture, rendered once with the game's own renderer into a
// small image. In the wardrobe your character sits large beside the panel holding the revolver up and the
// cards in a fan, and you can drag to turn them around.
const WARD={on:false,yaw:0,drag:null,queue:Promise.resolve(),pend:new Set()};
const THUMB={};// key -> data URL

/* ---------- pictures ---------- */
let TH=null;
function thumbRig(){if(TH)return TH;
  const s=new THREE.Scene();s.environment=scene.environment;
  s.add(new THREE.HemisphereLight(0xfff2df,0x3a2818,.95));const k=new THREE.DirectionalLight(0xffe4c4,1.5);k.position.set(1.4,2.4,2.6);s.add(k);
  const rim=new THREE.DirectionalLight(0xffc27a,.8);rim.position.set(-2,1.5,-2);s.add(rim);
  const rt=new THREE.WebGLRenderTarget(256,256);rt.texture.encoding=THREE.sRGBEncoding;
  return TH={s,rt,cam:new THREE.PerspectiveCamera(26,1,.01,30),px:new Uint8Array(256*256*4),cv:Object.assign(document.createElement('canvas'),{width:256,height:256})}}
// frame obj (or a box around `focus`) from the given direction and return a PNG data URL
function snap(obj,dir,focus,fill){
  const T=thumbRig();T.s.add(obj);obj.updateMatrixWorld(true);
  const box=focus||new THREE.Box3().setFromObject(obj),c=box.getCenter(new THREE.Vector3()),sz=box.getSize(new THREE.Vector3());
  const r=Math.max(sz.x,sz.y,sz.z)*.5*(fill||1.15),d=r/Math.tan(T.cam.fov*Math.PI/360);
  T.cam.position.copy(c).addScaledVector(dir.clone().normalize(),d);T.cam.near=d/20;T.cam.far=d*10;T.cam.updateProjectionMatrix();T.cam.lookAt(c);
  const cc=R.getClearColor(new THREE.Color()),ca=R.getClearAlpha(),tm=R.toneMapping;
  R.setRenderTarget(T.rt);R.setClearColor(0x000000,0);R.clear();R.render(T.s,T.cam);R.readRenderTargetPixels(T.rt,0,0,256,256,T.px);R.setRenderTarget(null);R.setClearColor(cc,ca);
  T.s.remove(obj);
  const x=T.cv.getContext('2d'),im=x.createImageData(256,256);
  for(let y=0;y<256;y++)im.data.set(T.px.subarray((255-y)*1024,(256-y)*1024),y*1024);// the target is stored bottom-up
  x.putImageData(im,0,0);return T.cv.toDataURL();
}
const tick=()=>new Promise(r=>setTimeout(r,0));
// render one picture at a time; when it is ready, redraw whatever shows it
function want(key,make){
  if(THUMB[key]||WARD.pend.has(key))return THUMB[key]||null;WARD.pend.add(key);
  WARD.queue=WARD.queue.then(async()=>{try{THUMB[key]=await make()}catch(e){console.warn('picture',key,e)}WARD.pend.delete(key);thumbsChanged()});
  return null;
}
let thumbT=0;function thumbsChanged(){clearTimeout(thumbT);thumbT=setTimeout(()=>{if(!$('shop').hidden)renderShop();renderPortraits()},60)}
const THUMB_SP={id:'thumb',accent:'#d9a441'};
// the picture of a shop item, or null while it is being made (the flat drawing shows meanwhile)
function itemThumb(i){
  // "their own hat" and "bare head" show the character you have picked
  if(i.id==='hat:default')return portrait(ROSTER[pick],'');
  if(i.id==='hat:none')return portrait(ROSTER[pick],'none');
  if(i.kind==='hat'){const id=i.val||ROSTER[pick].hat;if(!HATS[id]||id==='none'||id==='neckerchief'||id==='own')return null;
    return want('hat:'+id,async()=>{if(HAT_MODELS[id])await hatTemplate(id);const g=new THREE.Group();HATS[id](g,0,THUMB_SP,g);await tick();await tick();
      return snap(g,new THREE.Vector3(.75,.55,1))})}
  if(i.kind==='gun')return want(i.id,async()=>{const gun=makeGun();scene.remove(gun);gunFinish(gun,i.val||'');if(isGunModel(i.val))await gunTemplate(i.val.slice(2));await tick();await tick();
    gun.rotation.set(0,0,-.12);return snap(gun,new THREE.Vector3(1,.12,.05),null,1.05)});
  return null;
}
// a portrait of each character, in the hat you wear (or in the hat value given: '' = their own, 'none' = bare)
function portrait(sp,hat){
  const h=hat==null?myCos().h:hat,key='por:'+sp.id+':'+h;
  return want(key,async()=>{const c=buildChar(dressed(sp,Object.assign({},myCos(),{h})));for(let k=0;k<6;k++)charUpdate(c,k*.05,.05,new THREE.Vector3(0,1.3,3));await tick();await tick();
    c.root.children.filter(o=>o.userData.chair).forEach(o=>o.visible=false);c.root.updateMatrixWorld(true);
    const h=headPos(c,new THREE.Vector3());const b=new THREE.Box3().setFromCenterAndSize(h.add(new THREE.Vector3(0,-.12,0)),new THREE.Vector3(.5,.55,.5));
    return snap(c.root,new THREE.Vector3(.35,.15,1),b,1)});
}
function renderPortraits(){const box=$('pDots');if(!box)return;
  box.querySelectorAll('button').forEach(b=>{const sp=ROSTER[+b.dataset.k];if(!sp)return;const u=portrait(sp);const im=b.querySelector('img');if(u&&im.src!==u)im.src=u})}
// the row of portraits under the character's name: click one to pick that character
function portraitRow(){
  const box=$('pDots');box.innerHTML='';
  ROSTER.forEach((sp,k)=>{const b=document.createElement('button');b.className='por'+(k===pick?' on':'');b.dataset.k=k;b.title=`${sp.name} the ${sp.kind}`;b.setAttribute('aria-label',b.title);
    const im=document.createElement('img');im.alt='';b.append(im);b.onclick=()=>{audio();sBlip();showPick(k)};box.append(b)});
  renderPortraits();
}

/* ---------- the wardrobe view ---------- */
function wardrobeOn(on){WARD.on=on;WARD.yaw=on?-.35:0;
  // the table and the other revolvers step aside so you see the whole character in the chair
  TABLE_G.visible=!on;GUN.forEach((g,i)=>{if(i)g.visible=!on});
  if(!on){if(preview){preview.custom=null;preview.holdShow=false;if(preview.wy!=null)preview.root.rotation.y=preview.wy}
    GUN[0].position.copy(GUN_HOME[0].p);GUN[0].quaternion.copy(GUN_HOME[0].q)}}
// in the wardrobe: left paw fans the cards, right paw holds the revolver up beside the face
const SHOW_R={T:new THREE.Vector3(.22,.7,.3),F:new THREE.Vector3(.05,1,.45),P:new THREE.Vector3(-1,0,0)};
const _wq=new THREE.Quaternion(),_wv=new THREE.Vector3(),_wt=new THREE.Vector3();
function wardrobeUpdate(){
  if(!WARD.on||!preview)return;const c=preview;
  if(c.wy==null)c.wy=c.root.rotation.y;c.root.rotation.y=c.wy+WARD.yaw;
  if(!c.custom)c.custom=()=>({L:{T:POSE.holdL.T,F:POSE.holdL.F,P:POSE.holdL.P,g:2},R:{T:SHOW_R.T,F:SHOW_R.F,P:SHOW_R.P,g:1}});
  if(!c.fanFull){c.fanFull=true;const key=trying&&trying.kind==='back'?trying.id:WALLET.equip.back||'back:classic';const fan=c.fan;while(fan.children.length)fan.remove(fan.children[0]);
    for(let k=0;k<5;k++){const m=cardMesh('back',false,key);m.children[0].visible=false;m.rotation.y=Math.PI;m.scale.setScalar(.92);const o=k-2,th=o*.2;m.position.set(Math.sin(th)*.05,Math.cos(th)*.05-.025,k*.002);m.rotation.z=-th;fan.add(m)}}
  // the revolver in the right paw, barrel up and a little forward
  const g=GUN[0];c.root.updateMatrixWorld(true);c.armR.paw.localToWorld(g.position.set(0,-.07,.03));
  c.root.getWorldQuaternion(_wq);_wt.copy(g.position).add(_wv.set(-.15,1,.55).applyQuaternion(_wq));g.lookAt(_wt);
}
// the wardrobe camera: the character to the left of the panel (on a narrow screen, above it)
function wardrobeCamera(t){
  const narrow=innerWidth<700,x=narrow?0:-.5,y=narrow?1.05:.86;
  cam.position.set(x+Math.sin(t*.25)*.02,narrow?1.35:1.18,SR-(narrow?2.1:2.05));cam.lookAt(x,y,SR);
}
$('wPrev').onclick=()=>{audio();sBlip();trying=null;showPick(pick-1)};
$('wNext').onclick=()=>{audio();sBlip();trying=null;showPick(pick+1)};
// drag across the character to turn them
canvas.addEventListener('pointerdown',e=>{if(WARD.on)WARD.drag={x:e.clientX,yaw:WARD.yaw}});
addEventListener('pointermove',e=>{if(WARD.on&&WARD.drag)WARD.yaw=WARD.drag.yaw+(e.clientX-WARD.drag.x)*.01});
addEventListener('pointerup',()=>{WARD.drag=null});
