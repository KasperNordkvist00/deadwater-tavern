// rigged.js: characters made from 3D model files (GLB from TRELLIS / Tripo) instead of sculpted shapes.
// The models arrive without a skeleton, so this file builds one: it places bones at the joints of a T-pose
// figure, works out how much each vertex follows each bone, and then drives the bones with the same
// eased two-bone IK as the sculpted cast (sitting, holding the fan, grabbing, throwing, the revolver).
const RIG={protos:{},failed:{}};
// joint landmarks in the model's own units (a T-pose figure normalised to 1 unit tall, feet at y=-0.5)
const RIG_SPECS={
  bunny:{url:'models/bunny.glb',height:1.75,
    j:{hips:-.06,spine:.02,chest:.09,neck:.165,head:.205,armY:.123,shoulderX:.045,upperX:.085,elbowX:.2,wristX:.305,thighX:.045,kneeY:-.29,ankleY:-.47}}
};
function rigLoad(id){
  const spec=RIG_SPECS[id];if(!spec)return Promise.reject(new Error('no spec'));
  return new Promise((res,rej)=>{
    const L=new THREE.GLTFLoader();
    L.load(spec.url,g=>{try{RIG.protos[id]=rigPrepare(g.scene,spec);res(RIG.protos[id])}catch(e){rej(e)}},undefined,rej);
  });
}
const ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
function rigPrepare(sceneRoot,spec){
  let src=null;sceneRoot.traverse(o=>{if(o.isMesh&&!src)src=o});if(!src)throw new Error('no mesh');
  sceneRoot.updateMatrixWorld(true);
  const geo=src.geometry.clone();geo.applyMatrix4(src.matrixWorld);
  const J=spec.j,pos=geo.attributes.position,n=pos.count;
  // bone list (index order is the skin index)
  const B=['hips','spine','chest','neck','head','shoulderP','upperP','foreP','handP','shoulderN','upperN','foreN','handN','thighP','shinP','footP','thighN','shinN','footN'];
  const bi=k=>B.indexOf(k);
  const SI=new Uint16Array(n*4),SW=new Float32Array(n*4);
  for(let v=0;v<n;v++){
    const x=pos.getX(v),y=pos.getY(v),ax=Math.abs(x),side=x>=0?'P':'N',w={};
    const add=(k,a)=>{if(a>0)w[k]=(w[k]||0)+a};
    if(ax>J.upperX-.012&&Math.abs(y-J.armY)<.065&&y<J.neck){
      // arm: shoulder -> upper arm -> forearm -> hand, blended across each joint
      const tS=ramp(J.upperX-.012,J.upperX+.02,ax),tE=ramp(J.elbowX-.015,J.elbowX+.015,ax),tW=ramp(J.wristX-.012,J.wristX+.01,ax);
      add('chest',(1-tS)*.5);add('shoulder'+side,(1-tS)*.5);add('upper'+side,tS*(1-tE));add('fore'+side,tE*(1-tW));add('hand'+side,tW);
    }else if(y>J.neck-.01){
      const t=ramp(J.neck-.01,J.head+.01,y);add('chest',Math.max(0,1-t*3)*.4);add('neck',(1-t)*.6);add('head',t);
    }else if(y>J.hips){
      const t1=ramp(J.spine-.03,J.spine+.03,y),t2=ramp(J.chest-.03,J.chest+.03,y);
      add('hips',1-t1);add('spine',t1*(1-t2));add('chest',t2);
      if(ax>J.shoulderX&&y>J.armY-.05)add('shoulder'+side,.3);
    }else{
      // legs, with the middle of the dress shared between both
      const tk=ramp(J.kneeY+.025,J.kneeY-.025,y),ta=ramp(J.ankleY+.02,J.ankleY-.01,y),tH=ramp(J.hips,J.hips-.05,y);
      const sideW=ax<.02?.5+.5*(x/.02)*Math.sign(x||1)*Math.sign(x||1)*0:1;
      const legs=ax<.02?[['P',.5+x/.04],['N',.5-x/.04]]:[[side,1]];
      for(const[s2,f]of legs){add('hips',f*(1-tH));add('thigh'+s2,f*tH*(1-tk));add('shin'+s2,f*tH*tk*(1-ta));add('foot'+s2,f*tH*ta)}
    }
    const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((a,b)=>a+b[1],0)||1;
    for(let k=0;k<4;k++){SI[v*4+k]=top[k]?bi(top[k][0]):0;SW[v*4+k]=top[k]?top[k][1]/sum:0}
  }
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  if(!geo.attributes.normal)geo.computeVertexNormals();
  const m=src.material.clone();m.metalness=0;m.roughness=.72;m.envMapIntensity=.35;m.skinning=true;m.metalnessMap=null;m.roughnessMap=null;
  if(m.map)m.map.encoding=THREE.sRGBEncoding;
  return{geo,mat:m,B,J,spec};
}
function rigBones(P){
  const J=P.J,mk=(name,x,y,z)=>{const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);return b},bones={};
  const add=(name,parent,x,y,z)=>{const b=mk(name,x,y,z);bones[name]=b;if(parent)bones[parent].add(b);
    if(parent){const pw=worldOf(parent);b.position.set(x-pw[0],y-pw[1],z-pw[2])}return b};
  const W={};const worldOf=k=>W[k];
  const put=(name,parent,x,y,z)=>{W[name]=[x,y,z];add(name,parent,x,y,z)};
  put('hips',null,0,J.hips,0);put('spine','hips',0,J.spine,0);put('chest','spine',0,J.chest,0);put('neck','chest',0,J.neck,0);put('head','neck',0,J.head,0);
  for(const[s,sg]of[['P',1],['N',-1]]){put('shoulder'+s,'chest',sg*J.shoulderX,J.armY,0);put('upper'+s,'shoulder'+s,sg*J.upperX,J.armY,0);
    put('fore'+s,'upper'+s,sg*J.elbowX,J.armY,0);put('hand'+s,'fore'+s,sg*J.wristX,J.armY,0);
    put('thigh'+s,'hips',sg*J.thighX,J.hips-.03,0);put('shin'+s,'thigh'+s,sg*J.thighX,J.kneeY,0);put('foot'+s,'shin'+s,sg*J.thighX,J.ankleY,0)}
  return{bones,list:P.B.map(k=>bones[k])};
}
const _rv1=new THREE.Vector3(),_rv2=new THREE.Vector3(),_rq0=new THREE.Quaternion(),_rq1=new THREE.Quaternion(),_rq2=new THREE.Quaternion();
function buildRigChar(sp){
  const P=RIG.protos[sp.id];const spec=P.spec,S=spec.height;
  const c={sp,rig:true,root:new THREE.Group(),eyes:[],brows:[],jaw:new THREE.Group(),phase:Math.random()*6,pouch:null,
    a:{blink:9,blinking:0,talk:0,tell:0,tellType:null,lean:0,leanT:0,raise:0,flinch:0,laugh:0,dead:false,reach:0,grab:0,mood:'neutral',moodT:0,idle:3+Math.random()*4,idleType:null,idleT:0,lid:0,brow:0,browY:0,pup:1}};
  seatedChair(c.root);
  const body=new THREE.Group();body.position.set(0,.5,-.08);c.root.add(body);c.body=body;c.torso=new THREE.Object3D();
  const rr=new THREE.Group();rr.scale.setScalar(S);rr.position.set(0,.56-P.J.hips*S,-.07);c.root.add(rr);c.rigRoot=rr;
  const{bones,list}=rigBones(P);rr.add(bones.hips);rr.updateMatrixWorld(true);
  const mesh=new THREE.SkinnedMesh(P.geo,P.mat);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;rr.add(mesh);
  const sk=new THREE.Skeleton(list);mesh.bind(sk);c.bones=bones;c.mesh=mesh;
  // sit: thighs forward, shins down
  for(const s of['P','N']){bones['thigh'+s].rotation.x=-Math.PI/2;bones['shin'+s].rotation.x=Math.PI/2}
  c.head=bones.neck;
  // model characters can wear shop hats too, sitting between the ears
  if(sp.hat&&sp.hat!=='none'&&HATS[sp.hat]&&sp.hat!=='neckerchief'){const hg=new THREE.Group();hg.scale.setScalar(1/S);hg.position.set(0,.075,-.005);bones.head.add(hg);HATS[sp.hat](hg,.0,sp,hg)}
  // paws: frames on the hand bones that match the sculpted hands' convention (fingers -y, palm +z, metres)
  const mkArm=s=>{const sg=s==='P'?1:-1,paw=new THREE.Group(),R0=handQ(new THREE.Vector3(sg,0,0),new THREE.Vector3(0,-1,0),new THREE.Quaternion());
    paw.quaternion.copy(R0);paw.scale.setScalar(1/S);bones['hand'+s].add(paw);
    return{up:bones['upper'+s],fo:bones['fore'+s],hand:bones['hand'+s],paw,s:sg,R0inv:R0.clone().invert(),restDir:new THREE.Vector3(sg,0,0),
      grip:{visible:false},rest:{visible:true},fanH:null}};
  // the model's own left arm (negative x) holds the cards, matching the sculpted cast's left paw
  c.armL=mkArm('N');c.armR=mkArm('P');
  const fanPivot=new THREE.Group();body.add(fanPivot);const fan=new THREE.Group();fan.position.set(0,.06,0);fanPivot.add(fan);fanPivot.rotation.x=-.35;c.fanPivot=fanPivot;c.fan=fan;
  c.HQ={L:new THREE.Quaternion(),R:new THREE.Quaternion(),t:new THREE.Quaternion()};
  c.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  return c;
}
// point a two-bone arm at a target given in the character's body frame
function ikBones(c,arm,T,pole,HQ){
  c.rigRoot.updateMatrixWorld(true);
  const S=c.body.worldToLocal(arm.up.getWorldPosition(_rv1)).clone();
  // poses are authored for the sculpted cast's longer arms; scale them about this figure's own shoulder
  T=S.clone().add(_rv2.set(T.x-arm.s*.218,T.y-.5,T.z).multiplyScalar(.8));
  const l1=arm.up.getWorldPosition(_rv1).distanceTo(arm.fo.getWorldPosition(_rv2)),l2=arm.fo.getWorldPosition(_rv1).distanceTo(arm.hand.getWorldPosition(_rv2));
  const d=new THREE.Vector3().subVectors(T,S),dist=Math.min(Math.max(d.length(),.05),l1+l2-.002),dn=d.normalize();
  const A=Math.acos(clamp((l1*l1+dist*dist-l2*l2)/(2*l1*dist),-1,1)),nrm=new THREE.Vector3().crossVectors(dn,pole).normalize(),perp=new THREE.Vector3().crossVectors(nrm,dn);
  const u=dn.clone().multiplyScalar(Math.cos(A)).addScaledVector(perp,Math.sin(A)).normalize();
  const E=S.clone().addScaledVector(u,l1),f=S.clone().addScaledVector(dn,dist).sub(E).normalize();
  const bq=c.body.getWorldQuaternion(_rq0);
  const setWorld=(bone,qBody)=>{const q=bq.clone().multiply(qBody);bone.parent.getWorldQuaternion(_rq1);bone.quaternion.copy(_rq1.invert().multiply(q));bone.updateMatrixWorld(true)};
  setWorld(arm.up,new THREE.Quaternion().setFromUnitVectors(arm.restDir,u));
  setWorld(arm.fo,new THREE.Quaternion().setFromUnitVectors(arm.restDir,f));
  setWorld(arm.hand,HQ.clone().multiply(arm.R0inv));
}
function rigCharUpdate(c,t,dt,target){
  const a=c.a,b=c.bones,ks=1-Math.exp(-dt*4);
  a.moodT-=dt;if(a.moodT<0)a.mood='neutral';a.talk-=dt;a.laugh-=dt;a.tell-=dt;a.flinch-=dt;a.idle-=dt;a.idleT-=dt;
  if(a.idle<0&&!a.dead&&a.raise<.01){a.idle=5+Math.random()*7;a.idleType=Math.random()<.5?'tilt':'cards';a.idleT=1.1}
  const idling=a.idleT>0?a.idleType:null;
  let yaw=0,pitch=0,roll=0;
  if(target&&!a.dead){_v.copy(target);c.root.worldToLocal(_v);yaw=clamp(Math.atan2(_v.x,_v.z),-1,1);pitch=clamp(-Math.atan2(_v.y-1.3,Math.hypot(_v.x,_v.z))*.6,-.3,.35)}
  if(idling==='cards'){yaw=-.15;pitch=.4}
  if(idling==='tilt')roll=.18;
  if(a.tell>0&&a.tellType==='look'){yaw=yaw>0?-.9:.9;pitch=.25}
  if(a.talk>0)pitch+=Math.sin(t*14)*.04;
  if(a.laugh>0){pitch=-.3;roll=Math.sin(t*8)*.08}
  const hk=1-Math.exp(-dt*4.5);
  b.neck.rotation.y+=(yaw*.6-b.neck.rotation.y)*hk;b.neck.rotation.x+=((a.dead?.6:pitch)*.6-b.neck.rotation.x)*hk;b.neck.rotation.z+=(roll*.6-b.neck.rotation.z)*hk;
  b.head.rotation.y+=(yaw*.4-b.head.rotation.y)*hk;b.head.rotation.x+=((a.dead?.3:pitch)*.4-b.head.rotation.x)*hk;
  const lt=a.dead?.9:a.flinch>0?-.18:a.leanT;a.lean+=(lt-a.lean)*(a.dead?1-Math.exp(-dt*2.5):ks);
  b.spine.rotation.x=a.lean*.6+Math.sin(t*1.7+c.phase)*.01;b.chest.rotation.x=a.lean*.4;
  pose(c,dt);
  if(c.gun&&c.holdGun){c.armR.paw.localToWorld(c.gun.position.set(0,-.07,.03));b.head.getWorldPosition(_v);_v.y+=.12;c.gun.lookAt(_v)}
}
