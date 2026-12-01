// rigged.js: characters made from 3D model files instead of sculpted shapes.
// The models arrive without a skeleton we can use, so this file builds one, works out how much each vertex
// follows each bone, and then drives the bones with the same eased two-bone IK as the sculpted cast
// (sitting, holding the fan, grabbing, throwing, the revolver).
//  - 'j' specs (the bunny): a T-pose figure described by a few joint heights; arms are found by their reach.
//  - 'pts' specs: any standing pose. Each joint is a point, read off tools/models/measure.html, in the model
//    normalised to 1 unit tall with its feet at y=-0.5 and its box centred on x and z. Every vertex follows
//    the bones it is nearest to, measured against each bone's thickness, so thin arms do not steal the torso.
const RIG={protos:{},failed:{}};
const RIG_SPECS={
  bunny:{url:'models/bunny.glb',height:1.75,
    j:{hips:-.06,spine:.02,chest:.09,neck:.165,head:.205,armY:.123,shoulderX:.045,upperX:.085,elbowX:.2,wristX:.305,thighX:.045,kneeY:-.29,ankleY:-.47},
    hat:{p:[0,.343,-.014],w:.072,rx:-.12}},
  witch:{url:'models/witch.glb',height:1.62,
    pts:{hips:[0,.04,.06],spine:[0,.11,.07],chest:[0,.2,.06],neck:[0,.29,.03],head:[0,.33,.02],top:[0,.43,0],
      shP:[.075,.245,.04],elP:[.113,.139,.02],wrP:[.15,.017,.04],tipP:[.172,-.04,.05],
      hipP:[.055,.03,.07],knP:[.035,-.208,.1],anP:[.023,-.445,.07],toP:[.02,-.5,.13]},
    r:{torso:.08,head:.06,neck:.03,arm:.028,hand:.025,leg:.05,foot:.03},force:[{box:[.085,.1,.018,.16,.3,.09],bone:'chest'}],hat:null},
  chick:{url:'models/chick.glb',height:1.45,
    pts:{hips:[0,-.2,.04],spine:[0,-.1,.06],chest:[0,.04,.07],neck:[0,.16,.03],head:[0,.33,0],top:[0,.47,0],
      shP:[.21,.05,.1],elP:[.22,-.045,.2],wrP:[.17,-.12,.33],tipP:[.07,-.2,.5],
      shN:[-.2,.05,.1],elN:[-.2,-.045,.2],wrN:[-.14,-.1,.33],tipN:[-.05,-.18,.49],
      hipP:[.07,-.26,.03],knP:[.075,-.36,.02],anP:[.075,-.49,0],toP:[.075,-.5,.06],
      hipN:[-.07,-.26,0],knN:[-.08,-.34,-.2],anN:[-.09,-.29,-.37],toN:[-.1,-.32,-.39]},
    palm:'down',r:{torso:.15,head:.07,neck:.045,arm:.05,hand:.05,leg:.02,foot:.02},armMargin:.03,grow:.09,
    force:[{box:[.13,.05,-.07,.33,.22,.12],bone:'chest'},{box:[-.33,.05,-.07,-.13,.22,.12],bone:'chest'}],hat:{p:[0,.44,-.012],w:.068}},
  // a round chef with no legs and free-floating hands: thin invisible arms carry the hands, nothing else follows them
  pug:{url:'models/pug.glb',height:1.35,
    pts:{hips:[0,-.42,.05],spine:[0,-.33,.05],chest:[0,-.22,.05],neck:[0,-.13,.04],head:[0,0,.035],top:[0,.14,.03],
      shP:[.2,-.2,.06],elP:[.25,-.23,.07],wrP:[.3,-.24,.07],tipP:[.3,-.39,.08],
      hipP:[.1,-.46,.05],knP:[.1,-.48,.15],anP:[.1,-.5,.15],toP:[.1,-.5,.2]},
    palm:'in',r:{torso:.2,head:.18,neck:.15,arm:.003,hand:.04,leg:.001,foot:.001},armMargin:.005,grow:.1,
    hatPart:.09,hat:{p:[0,.17,.02],w:.18}},
  robot:{url:'models/robot.glb',height:1.3,
    pts:{hips:[0,-.24,0],spine:[0,-.1,0],chest:[0,.08,0],neck:[0,.22,0],head:[0,.3,0],top:[0,.5,0],
      shP:[.17,.115,0],elP:[.335,.115,0],wrP:[.48,.115,0],tipP:[.505,.115,0],
      hipP:[.07,-.25,0],knP:[.07,-.38,0],anP:[.07,-.49,0],toP:[.07,-.5,.03]},
    palm:'down',r:{torso:.14,head:.13,neck:.13,arm:.025,leg:.035},armMargin:.04,hat:{p:[0,.46,0],w:.13}}
};
function rigLoad(id){
  const spec=RIG_SPECS[id];if(!spec)return Promise.reject(new Error('no spec'));
  return new Promise((res,rej)=>{
    const L=new THREE.GLTFLoader();
    L.load(spec.url,g=>{try{RIG.protos[id]=spec.pts?rigPrepare2(g.scene,spec):rigPrepare(g.scene,spec);res(RIG.protos[id])}catch(e){rej(e)}},undefined,rej);
  });
}
const RIG_HIDDEN=new THREE.MeshBasicMaterial({visible:false,skinning:true});
const ramp=(a,b,x)=>Math.max(0,Math.min(1,(x-a)/(b-a)));
function rigMaterial(src){
  // the merged geometry has one UV set; an occlusion map would read a missing second set and paint the part black
  // likewise a normal map: three.js r128 derives tangents on the fly, which fails on these skinned meshes (black)
  const m=src.material.clone();m.vertexColors=false;m.aoMap=null;m.lightMap=null;m.normalMap=null;m.metalness=0;m.roughness=.72;m.envMapIntensity=.35;m.skinning=true;m.metalnessMap=null;m.roughnessMap=null;
  if(m.map)m.map.encoding=THREE.sRGBEncoding;return m;
}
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
      const legs=ax<.02?[['P',.5+x/.04],['N',.5-x/.04]]:[[side,1]];
      for(const[s2,f]of legs){add('hips',f*(1-tH));add('thigh'+s2,f*tH*(1-tk));add('shin'+s2,f*tH*tk*(1-ta));add('foot'+s2,f*tH*ta)}
    }
    const top=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((a,b)=>a+b[1],0)||1;
    for(let k=0;k<4;k++){SI[v*4+k]=top[k]?bi(top[k][0]):0;SW[v*4+k]=top[k]?top[k][1]/sum:0}
  }
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  if(!geo.attributes.normal)geo.computeVertexNormals();
  return{geo,mat:rigMaterial(src),B,J,spec};
}
// joint points for a 'pts' spec, with the N (model's right, -x) side mirrored from P where it is not given
function rigPoints(spec){
  const P={},src=spec.pts,v=a=>new THREE.Vector3(a[0],a[1],a[2]);
  for(const k of Object.keys(src))P[k]=v(src[k]);
  for(const k of['sh','el','wr','tip','hip','kn','an','to'])if(!P[k+'N']&&P[k+'P'])P[k+'N']=P[k+'P'].clone().setX(-P[k+'P'].x);
  return P;
}
const B2=['hips','spine','chest','neck','head','upperP','foreP','handP','upperN','foreN','handN','thighP','shinP','footP','thighN','shinN','footN'];
// bone name -> [joint it starts at, joint it points to, thickness key]
function rigSegments(spec){
  const s={hips:['hips','spine','torso'],spine:['spine','chest','torso'],chest:['chest','neck','torso'],neck:['neck','head','neck'],head:['head','top','head']};
  for(const S of['P','N']){s['upper'+S]=['sh'+S,'el'+S,'arm'];s['fore'+S]=['el'+S,'wr'+S,'arm'];s['hand'+S]=['wr'+S,'tip'+S,'hand'];
    s['thigh'+S]=['hip'+S,'kn'+S,'leg'];s['shin'+S]=['kn'+S,'an'+S,'leg'];s['foot'+S]=['an'+S,'to'+S,'foot']}
  return s;
}
// which bones touch which (parent and children), by index in B2
const B2_PARENT={spine:'hips',chest:'spine',neck:'chest',head:'neck',upperP:'chest',foreP:'upperP',handP:'foreP',upperN:'chest',foreN:'upperN',handN:'foreN',
  thighP:'hips',shinP:'thighP',footP:'shinP',thighN:'hips',shinN:'thighN',footN:'shinN'};
const ADJ=B2.map(()=>new Set());
for(const[k,p]of Object.entries(B2_PARENT)){const a=B2.indexOf(k),b=B2.indexOf(p);ADJ[a].add(b);ADJ[b].add(a)}
function rigPrepare2(sceneRoot,spec){
  // every mesh of the model joined into one geometry, one group (and material) per mesh
  sceneRoot.updateMatrixWorld(true);const parts=[];sceneRoot.traverse(o=>{if(o.isMesh)parts.push(o)});if(!parts.length)throw new Error('no mesh');
  const PA=[],NA=[],UA=[],IA=[],groups=[],mats=[];let base=0;
  for(const o of parts){const g=o.geometry.index?o.geometry:o.geometry.toNonIndexed();
    const ps=g.attributes.position,cnt=ps.count;if(!g.attributes.normal)g.computeVertexNormals();
    const MW=o.matrixWorld,NM=new THREE.Matrix3().getNormalMatrix(MW),tv=new THREE.Vector3();
    // read through the attribute (not .array) so interleaved data works, and undo quantisation by hand:
    // this three.js version returns the raw integers of a normalised attribute
    const nm=g.attributes.normal,uv=g.attributes.uv;
    const den=a=>{if(!a||!a.normalized)return 1;const t=(a.array||a.data.array).constructor;return t===Int8Array?127:t===Uint8Array?255:t===Int16Array?32767:t===Uint16Array?65535:1};
    const kp=den(ps),kn=den(nm),ku=den(uv);
    for(let i=0;i<cnt;i++){tv.set(ps.getX(i)/kp,ps.getY(i)/kp,ps.getZ(i)/kp).applyMatrix4(MW);PA.push(tv.x,tv.y,tv.z);
      tv.set(nm.getX(i)/kn,nm.getY(i)/kn,nm.getZ(i)/kn).applyMatrix3(NM).normalize();NA.push(tv.x,tv.y,tv.z);UA.push(uv?uv.getX(i)/ku:0,uv?uv.getY(i)/ku:0)}
    const ix=g.index?g.index.array:Array.from({length:cnt},(_,i)=>i),start=IA.length;for(let i=0;i<ix.length;i++)IA.push(ix[i]+base);
    groups.push({start,count:ix.length,materialIndex:mats.length});mats.push(o.material);base+=cnt}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(PA,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(NA,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(UA,2));geo.setIndex(IA);
  // normalise: 1 unit tall, feet at y=-0.5, box centred on x and z
  geo.computeBoundingBox();const bb=geo.boundingBox,k=1/(bb.max.y-bb.min.y);
  geo.translate(-(bb.min.x+bb.max.x)/2,-bb.min.y,-(bb.min.z+bb.max.z)/2);geo.scale(k,k,k);geo.translate(0,-.5,0);
  // spec.hatPart: the model's own hat is the part lying wholly above this height; it can be taken off for a shop hat
  let hatPart=-1;if(spec.hatPart!=null){const vp=geo.attributes.position;groups.forEach((gr,gi)=>{let lo=1e9;for(let i=gr.start;i<gr.start+gr.count;i++)lo=Math.min(lo,vp.getY(IA[i]));if(lo>spec.hatPart)hatPart=gi})}
  const P=rigPoints(spec),SEG=rigSegments(spec),r=spec.r||{};
  const R={torso:r.torso||.1,head:r.head||.08,neck:r.neck||(r.head||.08)*.6,arm:r.arm||.035,hand:r.hand||(r.arm||.035)*.9,leg:r.leg||.05,foot:r.foot||(r.leg||.05)*.8};
  const segs=B2.map(b=>{const[a,c,t]=SEG[b];return{a:P[a],d:new THREE.Vector3().subVectors(P[c],P[a]),r:R[t]}});
  const pos=geo.attributes.position,n=pos.count,SI=new Uint16Array(n*4),SW=new Float32Array(n*4),dist=new Float32Array(B2.length),p=new THREE.Vector3(),q=new THREE.Vector3();
  // a vertex follows the bone whose capsule surface (radius = that part's thickness) it is nearest to,
  // blended with any other bone within BLEND of that; 'force' boxes pin awkward parts (a braid, a cape) to one bone
  // arm bones only take points within their own thickness (plus a little), so a hand resting on a belly or
  // hanging beside a cape does not carry those along when it moves
  const ARM=B2.map(b=>/^(upper|fore|hand)/.test(b)),ARM_MARGIN=spec.armMargin==null?.012:spec.armMargin;
  const BLEND=spec.blend||.025,force=(spec.force||[]).map(f=>({b:f.box,i:B2.indexOf(f.bone)}));
  for(let v=0;v<n;v++){
    p.fromBufferAttribute(pos,v);let best=1e9;
    const fb=force.find(f=>p.x>=f.b[0]&&p.y>=f.b[1]&&p.z>=f.b[2]&&p.x<=f.b[3]&&p.y<=f.b[4]&&p.z<=f.b[5]);
    if(fb){SI[v*4]=fb.i;SW[v*4]=1;continue}
    for(let b=0;b<segs.length;b++){const s=segs[b],l2=s.d.lengthSq();let t=l2?q.subVectors(p,s.a).dot(s.d)/l2:0;t=t<0?0:t>1?1:t;
      let d=q.copy(s.a).addScaledVector(s.d,t).distanceTo(p)-s.r;if(ARM[b]&&d>ARM_MARGIN)d=1e9;dist[b]=d;if(d<best)best=d}
    // blend only with bones joined to the nearest one, so hands that touch or cuffs that rest on the belly do not tear
    let bi=0;for(let b=1;b<segs.length;b++)if(dist[b]<dist[bi])bi=b;
    const w=[];for(let b=0;b<segs.length;b++){const e=dist[b]-best;if(e<BLEND&&(b===bi||ADJ[bi].has(b))){const f=1-e/BLEND;w.push([b,f*f])}}
    w.sort((a,b)=>b[1]-a[1]);const top=w.slice(0,4),sum=top.reduce((a,b)=>a+b[1],0)||1;
    for(let j=0;j<4;j++){SI[v*4+j]=top[j]?top[j][0]:0;SW[v*4+j]=top[j]?top[j][1]/sum:0}
  }
  // spec.grow: arms also take the surface connected to them (fingers spread past the hand bone, thick cuffs),
  // out to this distance from the arm. Only for models whose arms are separate from the body they touch.
  if(spec.grow&&geo.index){
    const I=geo.index.array,nb=Array.from({length:n},()=>[]);
    for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c2=I[t+2];nb[a].push(b,c2);nb[b].push(a,c2);nb[c2].push(a,b)}
    // forearms and hands only: an upper arm usually runs into the shoulder and blends there as normal
    const chain={P:['foreP','handP'].map(b=>B2.indexOf(b)),N:['foreN','handN'].map(b=>B2.indexOf(b))},FH=B2.map(b=>/^(fore|hand)/.test(b));
    const qd=[];for(let v=0;v<n;v++)if(FH[SI[v*4]])qd.push(v);
    while(qd.length){const v=qd.pop(),sd=/P$/.test(B2[SI[v*4]])?'P':'N';
      for(const u of nb[v]){if(ARM[SI[u*4]])continue;p.fromBufferAttribute(pos,u);let bb=-1,bd=1e9;
        for(const b of chain[sd]){const s=segs[b],l2=s.d.lengthSq();let t=l2?q.subVectors(p,s.a).dot(s.d)/l2:0;t=t<0?0:t>1?1:t;const d=q.copy(s.a).addScaledVector(s.d,t).distanceTo(p)-s.r;if(d<bd){bd=d;bb=b}}
        if(bd<spec.grow){SI[u*4]=bb;SW[u*4]=1;for(let j=1;j<4;j++){SI[u*4+j]=0;SW[u*4+j]=0}qd.push(u)}}}
  }
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(SI,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  // Scanned or generated models are often one closed surface, so a hand that touched the hip is joined to it.
  // Triangles that tie an arm to a part it is not attached to would stretch into sheets; leave them out.
  {const I=geo.index.array,keep=[],side=b=>/P$/.test(B2[b])?'P':/N$/.test(B2[b])?'N':'';
    const ok=(a,b)=>a===b||ADJ[a].has(b)||!(ARM[a]||ARM[b])||ARM[a]&&ARM[b]&&side(a)===side(b);
    geo.clearGroups();
    groups.forEach(gr=>{const start=keep.length;for(let t=gr.start;t<gr.start+gr.count;t+=3){const a=SI[I[t]*4],b=SI[I[t+1]*4],c2=SI[I[t+2]*4];if(ok(a,b)&&ok(b,c2)&&ok(a,c2))keep.push(I[t],I[t+1],I[t+2])}
      geo.addGroup(start,keep.length-start,gr.materialIndex)});
    geo.setIndex(keep)}
  geo.computeBoundingSphere();
  return{geo,mat:mats.map(m=>rigMaterial({material:m})),hatPart,B:B2,P,spec,v2:true};
}
function rigBones(P){
  const J=P.J,mk=(name,x,y,z)=>{const b=new THREE.Bone();b.name=name;b.position.set(x,y,z);return b},bones={};
  const add=(name,parent,x,y,z)=>{const b=mk(name,x,y,z);bones[name]=b;if(parent)bones[parent].add(b);
    if(parent){const pw=worldOf(parent);b.position.set(x-pw[0],y-pw[1],z-pw[2])}return b};
  const W={};const worldOf=k=>W[k];
  const put=(name,parent,x,y,z)=>{W[name]=[x,y,z];add(name,parent,x,y,z)};
  if(P.v2){const Q=P.P,pp=(name,parent,j)=>put(name,parent,Q[j].x,Q[j].y,Q[j].z);
    pp('hips',null,'hips');pp('spine','hips','spine');pp('chest','spine','chest');pp('neck','chest','neck');pp('head','neck','head');
    for(const s of['P','N']){pp('upper'+s,'chest','sh'+s);pp('fore'+s,'upper'+s,'el'+s);pp('hand'+s,'fore'+s,'wr'+s);
      pp('thigh'+s,'hips','hip'+s);pp('shin'+s,'thigh'+s,'kn'+s);pp('foot'+s,'shin'+s,'an'+s)}
    return{bones,list:P.B.map(k=>bones[k])}}
  put('hips',null,0,J.hips,0);put('spine','hips',0,J.spine,0);put('chest','spine',0,J.chest,0);put('neck','chest',0,J.neck,0);put('head','neck',0,J.head,0);
  for(const[s,sg]of[['P',1],['N',-1]]){put('shoulder'+s,'chest',sg*J.shoulderX,J.armY,0);put('upper'+s,'shoulder'+s,sg*J.upperX,J.armY,0);
    put('fore'+s,'upper'+s,sg*J.elbowX,J.armY,0);put('hand'+s,'fore'+s,sg*J.wristX,J.armY,0);
    put('thigh'+s,'hips',sg*J.thighX,J.hips-.03,0);put('shin'+s,'thigh'+s,sg*J.thighX,J.kneeY,0);put('foot'+s,'shin'+s,sg*J.thighX,J.ankleY,0)}
  return{bones,list:P.B.map(k=>bones[k])};
}
const _rv1=new THREE.Vector3(),_rv2=new THREE.Vector3(),_rq0=new THREE.Quaternion(),_rq1=new THREE.Quaternion(),_rq2=new THREE.Quaternion();
// turn a bone so that, seen from the rig root, it has this orientation
function setRootQ(bone,qRoot){bone.parent.updateMatrixWorld(true);const pq=new THREE.Quaternion(),rq=new THREE.Quaternion();
  // the rig root is unrotated while the character is being built, so world and root orientation agree here
  bone.parent.getWorldQuaternion(pq);bone.quaternion.copy(pq.invert().multiply(qRoot));bone.updateMatrixWorld(true)}
function buildRigChar(sp){
  const P=RIG.protos[sp.id];const spec=P.spec,S=spec.height;
  const c={sp,rig:true,root:new THREE.Group(),eyes:[],brows:[],jaw:new THREE.Group(),phase:Math.random()*6,pouch:null,
    a:{blink:9,blinking:0,talk:0,tell:0,tellType:null,lean:0,leanT:0,raise:0,flinch:0,laugh:0,dead:false,reach:0,grab:0,mood:'neutral',moodT:0,idle:3+Math.random()*4,idleType:null,idleT:0,lid:0,brow:0,browY:0,pup:1}};
  seatedChair(c.root);
  const body=new THREE.Group();body.position.set(0,.5,-.08);c.root.add(body);c.body=body;c.torso=new THREE.Object3D();
  const rr=new THREE.Group();rr.scale.setScalar(S);c.root.add(rr);c.rigRoot=rr;
  if(P.v2)rr.position.set(0,.56-P.P.hips.y*S,-.07-P.P.hips.z*S);else rr.position.set(0,.56-P.J.hips*S,-.07);
  const{bones,list}=rigBones(P);rr.add(bones.hips);rr.updateMatrixWorld(true);
  // a model's own hat (spec.hatPart) shows only while it wears its own ('own'); bare head or a shop hat hides it
  let mats=P.mat;if(P.hatPart>=0&&sp.hat!=='own'){mats=P.mat.slice();mats[P.hatPart]=RIG_HIDDEN}
  const mesh=new THREE.SkinnedMesh(P.geo,mats);mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;rr.add(mesh);
  const sk=new THREE.Skeleton(list);mesh.bind(sk);c.bones=bones;c.mesh=mesh;
  if(P.v2){
    // sit: thighs forward and a little down, shins down, feet as they were
    const Q=P.P,fwd=new THREE.Vector3(0,-.12,1).normalize(),down=new THREE.Vector3(0,-1,.06).normalize();
    for(const s of['P','N']){const rt=new THREE.Vector3().subVectors(Q['kn'+s],Q['hip'+s]).normalize(),rs=new THREE.Vector3().subVectors(Q['an'+s],Q['kn'+s]).normalize();
      setRootQ(bones['thigh'+s],new THREE.Quaternion().setFromUnitVectors(rt,fwd));
      setRootQ(bones['shin'+s],new THREE.Quaternion().setFromUnitVectors(rs,down));
      setRootQ(bones['foot'+s],new THREE.Quaternion())}
  }else for(const s of['P','N']){bones['thigh'+s].rotation.x=-Math.PI/2;bones['shin'+s].rotation.x=Math.PI/2}
  c.head=bones.neck;
  // model characters wear shop hats too, placed by spec.hat: p = the band's centre (normalised units), w = head half-width
  if(sp.hat&&sp.hat!=='none'&&HATS[sp.hat]&&sp.hat!=='neckerchief'&&spec.hat){
    const hp=P.v2?P.P.head:new THREE.Vector3(0,P.J.head,0),f=spec.hat;
    const hg=new THREE.Group();hg.position.set(f.p[0]-hp.x,f.p[1]-hp.y,f.p[2]-hp.z);hg.scale.setScalar(f.w/.16);hg.rotation.x=f.rx||0;bones.head.add(hg);HATS[sp.hat](hg,0,sp,hg)}
  // paws: frames on the hand bones that match the sculpted hands' convention (fingers -y, palm +z, metres)
  const mkArm=s=>{const sg=s==='P'?1:-1,paw=new THREE.Group();let R0,restDir,restDirF;
    if(P.v2){const Q=P.P;restDir=new THREE.Vector3().subVectors(Q['el'+s],Q['sh'+s]).normalize();restDirF=new THREE.Vector3().subVectors(Q['wr'+s],Q['el'+s]).normalize();
      const F=new THREE.Vector3().subVectors(Q['tip'+s],Q['wr'+s]).normalize();
      const palm=spec.palm==='down'||Math.abs(F.y)<.6?new THREE.Vector3(0,-1,0):new THREE.Vector3(-sg,0,0);
      R0=handQ(F,palm,new THREE.Quaternion())}
    else{restDir=new THREE.Vector3(sg,0,0);R0=handQ(new THREE.Vector3(sg,0,0),new THREE.Vector3(0,-1,0),new THREE.Quaternion())}
    paw.quaternion.copy(R0);paw.scale.setScalar(1/S);bones['hand'+s].add(paw);
    return{up:bones['upper'+s],fo:bones['fore'+s],hand:bones['hand'+s],paw,s:sg,R0inv:R0.clone().invert(),restDir,restDirF:restDirF||restDir,
      grip:{visible:false},rest:{visible:true},fanH:null}};
  // the model's own left arm (negative x) holds the cards, matching the sculpted cast's left paw
  c.armL=mkArm('N');c.armR=mkArm('P');
  // poses are authored for the sculpted cast's arms (0.525 m); scale them to this figure's reach
  rr.updateMatrixWorld(true);{const a=c.armR,l=a.up.getWorldPosition(_rv1).distanceTo(a.fo.getWorldPosition(_rv2))+a.fo.getWorldPosition(_rv1).distanceTo(a.hand.getWorldPosition(_rv2));
    c.armK=P.v2?clamp(l/.525,.45,1.1):.8}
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
  T=S.clone().add(_rv2.set(T.x-arm.s*.218,T.y-.5,T.z).multiplyScalar(c.armK||.8));
  const l1=arm.up.getWorldPosition(_rv1).distanceTo(arm.fo.getWorldPosition(_rv2)),l2=arm.fo.getWorldPosition(_rv1).distanceTo(arm.hand.getWorldPosition(_rv2));
  const d=new THREE.Vector3().subVectors(T,S),dist=Math.min(Math.max(d.length(),.05),l1+l2-.002),dn=d.normalize();
  const A=Math.acos(clamp((l1*l1+dist*dist-l2*l2)/(2*l1*dist),-1,1)),nrm=new THREE.Vector3().crossVectors(dn,pole).normalize(),perp=new THREE.Vector3().crossVectors(nrm,dn);
  const u=dn.clone().multiplyScalar(Math.cos(A)).addScaledVector(perp,Math.sin(A)).normalize();
  const E=S.clone().addScaledVector(u,l1),f=S.clone().addScaledVector(dn,dist).sub(E).normalize();
  const bq=c.body.getWorldQuaternion(_rq0);
  const setWorld=(bone,qBody)=>{const q=bq.clone().multiply(qBody);bone.parent.getWorldQuaternion(_rq1);bone.quaternion.copy(_rq1.invert().multiply(q));bone.updateMatrixWorld(true)};
  setWorld(arm.up,new THREE.Quaternion().setFromUnitVectors(arm.restDir,u));
  setWorld(arm.fo,new THREE.Quaternion().setFromUnitVectors(arm.restDirF||arm.restDir,f));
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
  if(a.tell>0&&a.tellType==='shake'){roll=Math.sin(t*14)*.1;yaw+=Math.sin(t*9)*.12}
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
