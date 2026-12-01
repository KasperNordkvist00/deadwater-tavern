// models.js: hats and revolvers made from 3D model files (see CREDITS.md for who made them).
// Every hat is brought into one shared "hat space" so it fits every head the same way the sculpted hats do:
// the band that rests on the head is at the origin, the front faces +z, and the size suits a head 0.16 m
// in half-width. Each character then places that space on its own head (HAT_FIT in characters.js,
// spec.hat in rigged.js). Revolvers are brought into the sculpted revolver's frame: the cylinder at the
// origin, the barrel along +z, the grip down and back.
const MODEL_CACHE={};
function loadModel(url){return MODEL_CACHE[url]||(MODEL_CACHE[url]=new Promise((res,rej)=>new THREE.GLTFLoader().load(url,g=>res(g.scene),undefined,rej)))}
const D2R=Math.PI/180;
// rot: turn the model first (degrees). size: the widest side (x or z) after turning, in metres.
// seat: how far up from its lowest point (0..1 of its height) the hat rests on the head. dy, dz, tilt: final nudges.
const HAT_MODELS={
  alchemist:{url:'models/hat_alchemist.glb',rot:[0,0,0],size:.4,seat:.08,dy:-.025,dz:0},
  silktop:{url:'models/hat_silktop.glb',rot:[0,0,0],size:.42,seat:.16,dy:-.035,dz:0},
  witchhat:{url:'models/hat_witch.glb',rot:[0,90,0],size:.62,seat:.12,dy:-.04,dz:0},
  kasa:{url:'models/hat_kasa.glb',rot:[0,0,0],size:.56,seat:0,dy:-.085,dz:0},
  plumed:{url:'models/hat_plumed.glb',rot:[0,-90,0],size:.44,seat:.18,dy:-.04,dz:0}
};
// len: overall length front to back; the muzzle ends at z=front; top: height of the top strap above the cylinder's axis
const GUN_MODELS={
  navy:{url:'models/gun_navy.glb',rot:[0,90,0],len:.34,front:.215,top:.04},
  peacemaker:{url:'models/gun_peacemaker.glb',rot:[0,180,0],len:.3,front:.2,top:.04},
  snub:{url:'models/gun_38.glb',rot:[0,180,0],len:.25,front:.15,top:.045},
  ornate:{url:'models/gun_ornate.glb',rot:[0,-90,0],len:.32,front:.21,top:.04}
};
function prepTemplate(scene,spec){
  const inner=scene.clone(true);inner.rotation.set(spec.rot[0]*D2R,spec.rot[1]*D2R,spec.rot[2]*D2R);
  const piv=new THREE.Group();piv.add(inner);piv.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(inner),sz=b.getSize(new THREE.Vector3());
  inner.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const m=o.material;if(m){m.envMapIntensity=.45;if(m.map)m.map.anisotropy=4}}});
  return{inner,piv,b,sz};
}
const HAT_TPL={};
function hatTemplate(id){
  const spec=HAT_MODELS[id];
  return HAT_TPL[id]||(HAT_TPL[id]=loadModel(spec.url).then(scene=>{
    const{inner,piv,b,sz}=prepTemplate(scene,spec);
    inner.position.set(-(b.min.x+b.max.x)/2,-(b.min.y+spec.seat*sz.y),-(b.min.z+b.max.z)/2);
    const s=spec.size/Math.max(sz.x,sz.z);piv.scale.setScalar(s);
    const out=new THREE.Group();piv.position.set(0,spec.dy||0,spec.dz||0);if(spec.tilt)piv.rotation.x=spec.tilt;out.add(piv);return out}));
}
// register each model hat beside the sculpted ones: the hat appears as soon as its file has loaded
for(const id of Object.keys(HAT_MODELS))HATS[id]=(h,y)=>{const g=new THREE.Group();g.position.y=y;h.add(g);hatTemplate(id).then(t=>g.add(t.clone())).catch(e=>console.warn('hat',id,e))};
const GUN_TPL={};
function gunTemplate(id){
  const spec=GUN_MODELS[id];
  return GUN_TPL[id]||(GUN_TPL[id]=loadModel(spec.url).then(scene=>{
    const{inner,piv,b,sz}=prepTemplate(scene,spec);const s=spec.len/sz.z;
    inner.position.set(-(b.min.x+b.max.x)/2,-b.max.y,-b.max.z);piv.scale.setScalar(s);
    const out=new THREE.Group();piv.position.set(0,spec.top,spec.front);out.add(piv);return out}));
}
const isGunModel=v=>typeof v==='string'&&/^m:/.test(v)&&!!GUN_MODELS[v.slice(2)];
// show a revolver as one of the model guns ('m:navy'), or as the sculpted one with a colour finish
function gunLook(gun,val){
  const want=isGunModel(val)?val.slice(2):null;gun.userData.want=want;
  let holder=gun.userData.holder;if(!holder){holder=new THREE.Group();gun.add(holder);gun.userData.holder=holder}
  gun.children.forEach(o=>{if(o!==holder)o.visible=!want});
  if(!want){holder.clear();holder.userData.id=null;return}
  if(holder.userData.id===want)return;holder.clear();holder.userData.id=want;
  gunTemplate(want).then(t=>{if(gun.userData.want!==want)return;holder.clear();holder.add(t.clone())}).catch(e=>{console.warn('gun',want,e);gun.children.forEach(o=>o.visible=true)});
}
// fetch the small model files early so the shop and the table show them without a wait
function preloadModels(){Object.keys(HAT_MODELS).forEach(id=>hatTemplate(id).catch(()=>{}));Object.keys(GUN_MODELS).forEach(id=>gunTemplate(id).catch(()=>{}))}
