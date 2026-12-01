// life.js: the rest of the tavern. A fireplace, a bartender polishing glasses and a pair of regulars at a side table.
/* ---------- fireplace ---------- */
const FIRE={lights:[],flames:[]};
{
  const stone=M('#ffffff',{map:noiseTex('#5a524a',.22,[3,3]),roughness:.95,envMapIntensity:.05});
  const g=new THREE.Group();g.position.set(4.82,0,.6);g.rotation.y=-Math.PI/2;scene.add(g);
  g.add(box(1.5,1.2,.4,stone,0,.6,0),box(1.8,.14,.5,stone,0,1.25,.04),box(1.3,1.35,.3,stone,0,1.98,-.04));
  const hole=new THREE.Mesh(new THREE.PlaneGeometry(.9,.72),new THREE.MeshBasicMaterial({color:0x0b0604}));hole.position.set(0,.46,.215);g.add(hole);
  g.add(box(1.0,.06,.3,stone,0,.08,.2));
  for(const[x,r]of[[-.18,.35],[.12,-.3],[0,.05]]){const l=cyl(.06,.06,.6,M('#3b2414',{roughness:.9}),x,.16,.26,10);l.rotation.z=Math.PI/2;l.rotation.y=r;g.add(l)}
  const ftex=canvasTex(64,128,(x,w,h)=>{const gr=x.createRadialGradient(w/2,h*.75,2,w/2,h*.62,h*.6);gr.addColorStop(0,'rgba(255,240,180,1)');gr.addColorStop(.35,'rgba(255,150,40,.9)');gr.addColorStop(.7,'rgba(200,50,10,.4)');gr.addColorStop(1,'rgba(120,20,0,0)');
    x.fillStyle=gr;x.beginPath();x.moveTo(w/2,0);x.quadraticCurveTo(w,h*.6,w/2,h);x.quadraticCurveTo(0,h*.6,w/2,0);x.fill()});
  for(let k=0;k<7;k++){const f=new THREE.Mesh(new THREE.PlaneGeometry(.22,.42),new THREE.MeshBasicMaterial({map:ftex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
    f.position.set(-.3+k*.1,.38,.27+(k%2)*.02);f.userData={ph:Math.random()*6,s:.7+Math.random()*.5,x:f.position.x};g.add(f);FIRE.flames.push(f)}
  const l=new THREE.PointLight(0xff7a2a,1.6,7,1.6);l.position.set(0,.6,.8);g.add(l);FIRE.lights.push(l);
  const emb=new THREE.Mesh(new THREE.PlaneGeometry(.8,.12),new THREE.MeshBasicMaterial({color:0xff5a10,transparent:true,opacity:.8,fog:false}));emb.position.set(0,.13,.3);g.add(emb);
}
// lanterns hanging over the bar
for(const x of[-1.6,1.6]){scene.add(cyl(.005,.005,.6,MAT.iron,x,3.1,-3.9,6));const lg=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,.18,12),new THREE.MeshBasicMaterial({color:0xffc070}));lg.position.set(x,2.72,-3.9);scene.add(lg);
  scene.add(cyl(.09,.09,.02,MAT.iron,x,2.82,-3.9,12),cyl(.09,.09,.02,MAT.iron,x,2.62,-3.9,12));const pl=new THREE.PointLight(0xffa850,.6,4,1.8);pl.position.set(x,2.65,-3.7);scene.add(pl);FIRE.lights.push(pl)}
// a side table for the regulars
const SIDE={x:-3.25,z:-1.6};
{
  const t=new THREE.Group();t.position.set(SIDE.x,0,SIDE.z);scene.add(t);
  t.add(cyl(.5,.5,.05,MAT.polish,0,.76,0,32),cyl(.06,.09,.74,MAT.wood,0,.37,0,12),cyl(.3,.32,.04,MAT.wood,0,.02,0,24));
  const mug=(x,z)=>{const m=new THREE.Group();m.add(cyl(.045,.04,.12,MAT.pewter,0,.06,0),cyl(.041,.041,.012,MAT.foam,0,.115,0));const h=torus(.035,.008,MAT.pewter,.05,.06,0,Math.PI);h.rotation.z=-Math.PI/2;m.add(h);return m};
  const m1=mug(.15,.1);m1.position.set(.18,.785,.05);t.add(m1);const cdl=cyl(.03,.03,.1,MAT.white,-.05,.83,-.1,10);t.add(cdl);
  const fl=new THREE.Mesh(new THREE.SphereGeometry(.018,8,6),new THREE.MeshBasicMaterial({color:0xffc070}));fl.scale.y=1.7;fl.position.set(-.05,.9,-.1);t.add(fl);
  const pl=new THREE.PointLight(0xff9a40,.5,2.5,1.8);pl.position.set(-.05,1.0,-.1);t.add(pl);FIRE.lights.push(pl);
}

/* ---------- the regulars ---------- */
const NPC={list:[],key:''};
const glassMat=M('#cfe6ee',{roughness:.05,metalness:.1,envMapIntensity:1.2,transparent:true,opacity:.55});
const v3=(x,y,z)=>new THREE.Vector3(x,y,z);
function npcClear(){NPC.list.forEach(n=>scene.remove(n.c.root));NPC.list=[]}
function npcBuild(exclude){
  const free=ROSTER.filter(r=>!exclude.includes(r.id)),key=free.map(r=>r.id).join(',');if(key===NPC.key)return;NPC.key=key;npcClear();
  if(!free.length)return;
  const coats=['#3a2a1e','#2a3a2a','#3a2236','#4a3a20'];
  // bartender behind the counter, polishing a glass
  const bs=Object.assign({},free[0],{coat:'#e8e0cc',hat:'none'});const b=buildChar(bs);
  b.root.children.filter(o=>o.userData.chair).forEach(o=>b.root.remove(o));b.fanPivot.visible=false;
  b.root.position.set(.6,.42,-4.55);b.root.rotation.y=.15;scene.add(b.root);
  const glass=new THREE.Mesh(new THREE.CylinderGeometry(.045,.035,.13,16,1,true),glassMat);glass.position.set(0,-.1,.04);b.armL.paw.add(glass);
  b.custom=(c,t)=>{const w=Math.sin(t*3.2),u=Math.cos(t*3.2);
    return{L:{T:v3(-.06,.34,.4),F:v3(.25,1,.2),P:v3(.4,0,-1),g:1},R:{T:v3(-.02+w*.04,.42+u*.03,.42),F:v3(-.6,.3,.5),P:v3(-1,0,-.2),g:0}}};
  NPC.list.push({c:b,kind:'bar'});
  if(MOBILE)return;
  // two regulars at the side table
  free.slice(1,3).forEach((sp,k)=>{const c=buildChar(Object.assign({},sp,{coat:coats[k]}));c.fanPivot.visible=false;
    const a=k?Math.PI*.15:Math.PI*1.15,r=.75;c.root.position.set(SIDE.x+Math.sin(a)*r,0,SIDE.z+Math.cos(a)*r);c.root.lookAt(SIDE.x,0,SIDE.z);scene.add(c.root);
    const mug=new THREE.Group();mug.add(cyl(.045,.04,.12,MAT.pewter,0,.06,0),cyl(.041,.041,.012,MAT.foam,0,.115,0));mug.position.set(0,-.12,.05);mug.rotation.x=Math.PI;c.armR.paw.add(mug);
    const n={c,kind:'regular',drink:0,next:3+Math.random()*6,talkNext:1+Math.random()*3,k};
    c.custom=(c2,t)=>{const d=n.drink;return{L:{T:v3(-.12,.3,.44),F:v3(.2,-.2,1),P:v3(0,-1,0),g:0},
      R:{T:v3(lerp(.12,.05,d),lerp(.36,.74,d),lerp(.44,.2,d)),F:v3(0,lerp(1,.5,d),lerp(.2,-.6,d)).normalize(),P:v3(-1,0,0),g:1}}};
    NPC.list.push(n)});
  NPC.list.forEach(n=>n.c.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}}));
}
function lifeUpdate(t,dt,lookAtTable){
  FIRE.flames.forEach(f=>{const u=f.userData,s=u.s*(.8+.25*Math.sin(t*9+u.ph)+.1*Math.sin(t*23+u.ph*2));f.scale.set(.8+.2*Math.sin(t*7+u.ph),s,1);f.position.x=u.x+Math.sin(t*5+u.ph)*.015});
  FIRE.lights[0].intensity=1.45+Math.sin(t*1.9)*.08+Math.sin(t*4.3)*.05+Math.sin(t*.6)*.06;
  const reg=NPC.list.filter(n=>n.kind==='regular');
  NPC.list.forEach(n=>{
    const c=n.c;let target;
    if(n.kind==='bar')target=lookAtTable||v3(.6,1,-3.6);
    else{
      n.next-=dt;if(n.next<0&&n.drink===0){n.next=6+Math.random()*8;tween(700,k=>n.drink=k).then(()=>sleep(900)).then(()=>tween(700,k=>n.drink=1-k))}
      n.talkNext-=dt;if(n.talkNext<0){n.talkNext=2+Math.random()*4;if(Math.random()<.25)c.a.laugh=.9;else c.a.talk=.8+Math.random()}
      const other=reg[1-n.k];target=lookAtTable||(other?headPos(other.c,v3(0,0,0)):null);
    }
    charUpdate(c,t,dt,target)});
}
