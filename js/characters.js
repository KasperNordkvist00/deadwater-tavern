// characters.js: the animal cast. Shapes, fur, faces with lids and brows, moods, idles, tells and the revolver pose.
const ROSTER=[
  {id:'crow',name:'Rook',kind:'Crow',fur:'#1e2026',coat:'#2b3a55',accent:'#d9a441',hat:'tricorn',furRough:.7,
   trait:{sus:.10,bluff:.25},tell:'look',blurb:'Cold and careful. Calls late, rarely wrong.'},
  {id:'toad',name:'Mags',kind:'Toad',fur:'#6f8f3a',coat:'#8e2a22',accent:'#e0b23c',hat:'neckerchief',furRough:.42,
   trait:{sus:.0,bluff:.55},tell:'blink',blurb:'Bluffs like breathing. Hates being called.'},
  {id:'walrus',name:'Old Finn',kind:'Walrus',fur:'#7a5236',coat:'#2f5d4c',accent:'#c9b37a',hat:'beanie',furRough:.85,
   trait:{sus:.18,bluff:.15},tell:'shake',blurb:'Forty years at sea. Trusts nobody.'},
  {id:'raccoon',name:'Slick',kind:'Raccoon',fur:'#74747c',coat:'#4a2f1c',accent:'#b0b0b0',hat:'flatcap',furRough:.9,
   trait:{sus:.08,bluff:.42},tell:'look',blurb:'Smooth talker with quick paws.'},
  {id:'otter',name:'Pebble',kind:'Otter',fur:'#6b4426',coat:'#d9a21e',accent:'#2b2b2b',hat:'souwester',furRough:.7,
   trait:{sus:.12,bluff:.3},tell:'blink',blurb:'Cheerful, chatty, dangerously lucky.'},
  {id:'goat',name:'Bram',kind:'Goat',fur:'#d6cab2',coat:'#4b2c5e',accent:'#d9a441',hat:'none',furRough:.9,
   trait:{sus:.15,bluff:.2},tell:'shake',blurb:'Stubborn. Will call you out of spite.'}
];

/* ---------- materials ---------- */
const EYE_WHITE=M('#f3eee4',{roughness:.18,envMapIntensity:.7});
const PUPIL=M('#050404',{roughness:.05,envMapIntensity:1.2});
const DARK=M('#151210',{roughness:.45,envMapIntensity:.4});
const IVORY=M('#efe6cf',{roughness:.35,envMapIntensity:.5});
const HL=new THREE.MeshBasicMaterial({color:0xffffff});
let FURN=null;
function furNormal(){
  if(FURN)return FURN;const n=128,h=new Float32Array(n*n);
  for(let k=0;k<1100;k++){let x=Math.random()*n,y=Math.random()*n;const len=4+Math.random()*7,a=Math.PI/2+(Math.random()-.5)*.7,v=.3+Math.random()*.7;
    for(let s=0;s<len;s++){const xi=((x|0)%n+n)%n,yi=((y|0)%n+n)%n;h[yi*n+xi]+=v*(1-s/len);x+=Math.cos(a);y+=Math.sin(a)}}
  FURN=canvasTex(n,n,(x)=>{const im=x.createImageData(n,n),H=(i,j)=>h[((j+n)%n)*n+((i+n)%n)];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){let nx=-(H(i+1,j)-H(i-1,j))*1.6,ny=-(H(i,j+1)-H(i,j-1))*1.6,nz=1;const l=Math.hypot(nx,ny,nz);const o=(j*n+i)*4;
      im.data[o]=(nx/l*.5+.5)*255;im.data[o+1]=(ny/l*.5+.5)*255;im.data[o+2]=(nz/l*.5+.5)*255;im.data[o+3]=255}
    x.putImageData(im,0,0)},[3,3],false);
  return FURN;
}
function rimify(m,str){
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>\nfloat rimF=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=vec3(1.,.8,.55)*pow(rimF,2.6)*${str.toFixed(3)};`)};
  m.customProgramCacheKey=()=>'rim'+str.toFixed(3);return m;
}
function furMat(col,rough){return rimify(M('#ffffff',{map:furTex(col),normalMap:furNormal(),normalScale:new THREE.Vector2(.55,.55),roughness:rough==null?.88:rough,envMapIntensity:.15}),.2)}
function clothMat(col){return rimify(M('#ffffff',{map:clothTex(col),roughness:.86,envMapIntensity:.12}),.08)}
function skinTex(base,spot){return canvasTex(256,256,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<40;i++){x.fillStyle=spot;x.globalAlpha=.25+Math.random()*.35;x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,3+Math.random()*9,3+Math.random()*7,Math.random()*3,0,7);x.fill()}
  x.globalAlpha=1;for(let i=0;i<4000;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,255,200':'0,0,0'},${Math.random()*.08})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}},[2,2])}
function stripeTex(a,b,n){return canvasTex(256,16,(x,w,h)=>{for(let k=0;k<n;k++){x.fillStyle=k%2?b:a;x.fillRect(k*w/n,0,w/n+1,h)}
  for(let i=0;i<900;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.15})`;x.fillRect(Math.random()*w,Math.random()*h,2,1)}})}

/* ---------- shape helpers ---------- */
function taperTube(pts,r,taper,mat,seg){
  const curve=new THREE.CatmullRomCurve3(pts),ts=seg||24,rs=10;const g=new THREE.TubeGeometry(curve,ts,r,rs,false);
  const pos=g.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<=ts;i++){const c=curve.getPointAt(i/ts),k=1-taper*i/ts;for(let j=0;j<=rs;j++){const idx=i*(rs+1)+j;v.fromBufferAttribute(pos,idx).sub(c).multiplyScalar(k).add(c);pos.setXYZ(idx,v.x,v.y,v.z)}}
  g.computeVertexNormals();return sh(new THREE.Mesh(g,mat));
}
function eye(parent,c,x,y,z,r,o,lidMat){
  o=o||{};const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.sign(x)*(o.out==null?.25:o.out);parent.add(g);
  g.add(sph(r,EYE_WHITE,0,0,0,20));
  const iris=sph(r*.66,M(o.iris||'#2a1a0c',{roughness:.15,envMapIntensity:1}),0,0,r*.74,18);iris.scale.z=.45;g.add(iris);
  const pup=sph(r*.36,PUPIL,0,0,r*.93,14);const ps=[o.slit?1.75:1,o.slit?.42:1,.4];pup.scale.set(...ps);g.add(pup);
  const hl=new THREE.Mesh(new THREE.SphereGeometry(r*.14,8,6),HL);hl.position.set(r*.26,r*.3,r*1.02);g.add(hl);
  const lid=sh(new THREE.Mesh(new THREE.SphereGeometry(r*1.09,22,10,0,Math.PI*2,0,Math.PI/2),lidMat));lid.rotation.x=-.4;g.add(lid);
  const low=sh(new THREE.Mesh(new THREE.SphereGeometry(r*1.07,22,10,0,Math.PI*2,Math.PI/2,Math.PI/2),lidMat));low.rotation.x=.38;g.add(low);
  c.eyes.push({g,lid,pup,ps});return g;
}
function brows(h,c,y,z,dx,w,mat,thick){
  for(const s of[-1,1]){const b=sph(w,mat,s*dx,y,z,14);b.scale.set(1,thick||.32,.5);h.add(b);c.brows.push({m:b,s,y0:y})}
}
function seatedChair(root){
  root.add(box(.52,.05,.46,MAT.wood,0,.46,-.08));
  for(const x of[-.22,.22])root.add(box(.05,.8,.05,MAT.wood,x,.85,-.3));
  root.add(box(.5,.08,.04,MAT.wood,0,1.22,-.3));
  for(const y of[.75,.95])root.add(box(.46,.05,.03,MAT.wood,0,y,-.3));
  for(const[x,z]of[[-.22,-.29],[.22,-.29],[-.22,.12],[.22,.12]])root.add(cyl(.022,.019,.46,MAT.wood,x,.23,z,8));
}
function makeArm(s,coat,fur,acc){
  const sh_=new THREE.Group();sh_.position.set(s*.25,.54,.02);sh_.rotation.order='YXZ';
  sh_.add(sph(.068,coat,0,0,0,18));sh_.add(cyl(.062,.052,.24,coat,0,-.12,0,16));
  const el=new THREE.Group();el.position.y=-.24;sh_.add(el);
  el.add(sph(.054,coat,0,0,0,16));el.add(cyl(.051,.045,.22,coat,0,-.11,0,16));
  const cuff=torus(.047,.015,acc,0,-.21,0);cuff.rotation.x=Math.PI/2;el.add(cuff);
  const paw=new THREE.Group();paw.position.y=-.262;el.add(paw);
  const p=sph(.048,fur,0,0,0,18);p.scale.set(1.05,.82,1.1);paw.add(p);
  for(let k=0;k<4;k++){const f=sph(.016,fur,(k-1.5)*.021,-.03,.042,10);f.scale.set(1,1.25,1);paw.add(f)}
  paw.add(sph(.017,fur,-s*.045,-.005,.03,10));
  return{sh:sh_,el,paw};
}
const ARM_REST={x:-.6,e:-.95,y:.34},ARM_RAISE={x:-2.2,e:-2.2,y:0};

/* ---------- heads ---------- */
const HEADS={
  crow(h,c,f,sp){
    const sk=sph(.15,f,0,.15,0,32);sk.scale.set(1,1.06,1.1);h.add(sk);
    for(const s of[-1,1]){const ch=sph(.085,f,s*.085,.1,.075,20);ch.scale.set(.8,1,.85);h.add(ch)}
    const bm=M('#d4bd84',{roughness:.3,envMapIntensity:.45});
    const up=cone(.056,.25,bm,0,.13,.22,24);up.rotation.x=Math.PI/2+.2;up.scale.set(1,1,.7);h.add(up);
    for(const s of[-1,1])h.add(sph(.008,DARK,s*.022,.16,.245,8));
    c.jaw.position.set(0,.1,.12);const lo=cone(.04,.17,bm,0,0,.08,20);lo.rotation.x=Math.PI/2+.05;lo.scale.set(1,1,.5);c.jaw.add(lo);
    for(const s of[-1,1])eye(h,c,s*.08,.185,.095,.037,{iris:'#d4ad2a',out:.55},f);
    brows(h,c,.232,.12,.08,.04,M('#0e0f12',{roughness:.6}),.28);
    for(let k=0;k<4;k++){const t=cone(.024,.15,f,(k-1.5)*.025,.3,-.04+k*.02,10);t.rotation.x=-.75+k*.1;t.rotation.z=(k-1.5)*.15;t.scale.z=.35;h.add(t)}
    return .28;
  },
  toad(h,c,f,sp){
    const skin=rimify(M('#ffffff',{map:skinTex(sp.fur,'#3d5a1c'),normalMap:furNormal(),normalScale:new THREE.Vector2(.25,.25),roughness:.38,envMapIntensity:.45}),.14);
    const sk=sph(.19,skin,0,.12,.02,36);sk.scale.set(1.25,.72,1);h.add(sk);
    const belly=M('#d3c98e',{roughness:.45,envMapIntensity:.3});
    for(const s of[-1,1]){h.add(sph(.076,skin,s*.11,.22,.06,22));eye(h,c,s*.11,.245,.105,.053,{iris:'#d9a020',slit:true,out:.35},skin);h.add(sph(.01,DARK,s*.03,.17,.21,8))}
    c.jaw.position.set(0,.085,0);const j=sph(.17,belly,0,-.015,.035,30);j.scale.set(1.22,.42,1);c.jaw.add(j);
    const lip=torus(.166,.011,M('#4f6b27',{roughness:.4}),0,.088,.035,Math.PI);lip.rotation.x=Math.PI/2;lip.scale.set(1.21,1,1);h.add(lip);
    c.pouch=sph(.1,belly,0,-.02,.08,24);c.pouch.scale.set(1.1,.55,.9);c.pouch.userData.s0=c.pouch.scale.clone();c.jaw.add(c.pouch);
    brows(h,c,.305,.1,.11,.035,skin,.25);
    return .26;
  },
  walrus(h,c,f,sp){
    const sk=sph(.19,f,0,.15,0,32);sk.scale.set(1.1,1,1.05);h.add(sk);
    const muz=furMat('#a57a55',.9),wh=M('#e8dcc0',{roughness:.6});
    for(const s of[-1,1]){h.add(sph(.098,muz,s*.066,.085,.15,24));
      for(let k=0;k<9;k++){const b=cyl(.0025,.0015,.08,wh,s*(.05+(k%3)*.03),.06+Math.floor(k/3)*.028,.235,4);b.rotation.z=s*(1.25+(k%3)*.12);b.rotation.y=s*.4;h.add(b)}
      h.add(taperTube([new THREE.Vector3(s*.05,.04,.2),new THREE.Vector3(s*.055,-.06,.23),new THREE.Vector3(s*.045,-.17,.22),new THREE.Vector3(s*.03,-.25,.2)],.024,.75,IVORY,16))}
    const n=sph(.04,DARK,0,.155,.225);n.scale.set(1.4,.8,.8);h.add(n);
    c.jaw.position.set(0,.02,.1);c.jaw.add(sph(.062,muz,0,0,0));
    for(const s of[-1,1])eye(h,c,s*.085,.215,.145,.031,{iris:'#140a04'},f);
    brows(h,c,.26,.16,.085,.055,furMat('#4a2e1c',.95),.45);
    return .3;
  },
  raccoon(h,c,f,sp){
    const sk=sph(.15,f,0,.15,0,32);sk.scale.set(1.05,1,1);h.add(sk);
    const lt=furMat('#dedad2',.9),dk=furMat('#2a2a2e',.9);
    for(const s of[-1,1]){
      const ch=sph(.078,lt,s*.1,.08,.07,20);ch.scale.set(1.15,.9,.9);h.add(ch);
      const fl=cone(.05,.11,lt,s*.17,.07,.03,12);fl.rotation.z=-s*Math.PI/2.4;h.add(fl);
      const m=sph(.06,dk,s*.062,.17,.1,20);m.scale.set(1.55,.82,.6);m.rotation.z=s*.32;h.add(m);
      eye(h,c,s*.062,.172,.132,.031,{iris:'#3a2410'},dk);
      const e=cone(.058,.11,f,s*.1,.29,-.01,14);e.rotation.z=-s*.42;h.add(e);
      const ei=cone(.033,.065,dk,s*.098,.284,.007,10);ei.rotation.z=-s*.42;h.add(ei)}
    const sn=cone(.072,.18,lt,0,.11,.17,20);sn.rotation.x=Math.PI/2;h.add(sn);h.add(sph(.028,DARK,0,.11,.26));
    c.jaw.position.set(0,.07,.12);c.jaw.add(sph(.044,lt,0,0,.02));
    brows(h,c,.222,.12,.065,.035,lt,.4);
    return .27;
  },
  otter(h,c,f,sp){
    const sk=sph(.15,f,0,.14,0,32);sk.scale.set(1.06,.95,1);h.add(sk);
    const lt=furMat('#c9a27a',.8);
    for(const s of[-1,1]){h.add(sph(.064,lt,s*.042,.09,.15,20));
      for(let k=0;k<4;k++){const w=cyl(.0016,.0012,.14,MAT.white,s*.12,.08+k*.014,.19,4);w.rotation.z=Math.PI/2+s*(k-1.5)*.13;w.rotation.y=-s*.35;h.add(w)}
      h.add(sph(.032,f,s*.125,.24,-.02,14));eye(h,c,s*.07,.182,.12,.03,{iris:'#0c0806',out:.2},f)}
    h.add(sph(.05,lt,0,.055,.13));
    const n=sph(.032,DARK,0,.13,.215);n.scale.set(1.45,.85,.8);h.add(n);
    c.jaw.position.set(0,.05,.12);c.jaw.add(sph(.045,lt,0,0,0));
    brows(h,c,.222,.13,.07,.03,furMat('#3d2614',.9),.3);
    return .23;
  },
  goat(h,c,f,sp){
    const sk=sph(.14,f,0,.16,.02,32);sk.scale.set(.92,1.05,1.22);h.add(sk);
    const mz=sph(.078,M('#b39a88',{roughness:.55}),0,.08,.155);mz.scale.set(1,.9,1.2);h.add(mz);
    const hornM=rimify(M('#ffffff',{map:stripeTex('#6b5a44','#574836',14),roughness:.5,envMapIntensity:.3}),.1);
    for(const s of[-1,1]){h.add(sph(.012,DARK,s*.026,.1,.245,8));
      const pts=[];for(let k=0;k<=8;k++){const a=k/8*Math.PI*1.35,r=.085*(1-k/8*.35);pts.push(new THREE.Vector3(s*(.06+k*.008),.27+Math.sin(a)*r,-.02-(1-Math.cos(a))*r*.9))}
      h.add(taperTube(pts,.03,.7,hornM,28));
      const e=cone(.038,.15,f,s*.15,.17,.0,14);e.rotation.z=s*(Math.PI/2+.45);e.scale.z=.45;h.add(e);
      eye(h,c,s*.076,.2,.1,.035,{iris:'#c99a2a',slit:true,out:.45},f)}
    c.jaw.position.set(0,.05,.1);const b=cone(.048,.17,f,0,-.09,.05,14);b.rotation.x=Math.PI+.15;c.jaw.add(b);c.jaw.add(sph(.046,f,0,0,.03));
    brows(h,c,.245,.13,.075,.032,furMat('#a89a80',.9),.3);
    return .3;
  }
};
const HATS={
  tricorn(h,y,sp){const t=cone(.3,.17,M('#141216',{roughness:.7}),0,y+.04,0,3);t.scale.y=.75;h.add(t);h.add(cyl(.16,.16,.05,M(sp.accent,{metalness:.85,roughness:.3,envMapIntensity:.7}),0,y,0,28));
    const pl=sph(.025,M('#efe6d4'),.12,y+.06,.08);pl.scale.set(.5,2.5,.5);pl.rotation.z=-.5;h.add(pl)},
  neckerchief(h,y,sp,body){const m=clothMat('#b8322a');const n=torus(.13,.042,m,0,.6,0);n.rotation.x=Math.PI/2;body.add(n);const k=cone(.075,.13,m,0,.52,.15,4);k.rotation.x=Math.PI;body.add(k)},
  beanie(h,y){const m=clothMat('#7a2a22');h.add(cyl(.18,.2,.14,m,0,y,0,28));const r=torus(.199,.032,m,0,y-.06,0);r.rotation.x=Math.PI/2;h.add(r);h.add(sph(.048,furMat('#efe6d4'),0,y+.1,0))},
  flatcap(h,y){const m=clothMat('#3d3d44');const d=sph(.168,m,0,y-.03,0,28);d.scale.y=.45;h.add(d);const b=box(.2,.015,.1,m,0,y-.06,.15);b.rotation.x=.25;h.add(b)},
  souwester(h,y){const m=M('#d9a21e',{roughness:.3,envMapIntensity:.5});const d=new THREE.Mesh(new THREE.SphereGeometry(.172,28,14,0,Math.PI*2,0,Math.PI/2),m);d.position.y=y-.08;d.castShadow=true;h.add(d);
    const b=cyl(.29,.29,.014,m,0,y-.08,-.02,40);b.rotation.x=-.15;h.add(b)},
  none(){}
};

/* ---------- build ---------- */
function buildChar(sp){
  const c={sp,root:new THREE.Group(),eyes:[],brows:[],jaw:new THREE.Group(),phase:Math.random()*6,pouch:null,
    a:{blink:2+Math.random()*3,blinking:0,talk:0,tell:0,tellType:null,lean:0,leanT:0,raise:0,flinch:0,laugh:0,dead:false,
       reach:0,mood:'neutral',moodT:0,idle:3+Math.random()*4,idleType:null,idleT:0,lid:-.4,brow:0,browY:0,pup:1}};
  const fur=sp.id==='toad'?rimify(M('#ffffff',{map:skinTex(sp.fur,'#3d5a1c'),roughness:.4,envMapIntensity:.4}),.14):furMat(sp.fur,sp.furRough);
  const coat=clothMat(sp.coat),coatDk=clothMat(new THREE.Color(sp.coat).multiplyScalar(.6).getStyle());
  const acc=M(sp.accent,{metalness:.6,roughness:.35,envMapIntensity:.6});
  seatedChair(c.root);
  const body=new THREE.Group();body.position.set(0,.5,-.08);c.root.add(body);c.body=body;
  const prof=[[0,0],[.2,0],[.25,.07],[.268,.24],[.25,.42],[.205,.52],[.13,.6],[.05,.63]].map(([r,y])=>new THREE.Vector2(r,y));
  const torso=sh(new THREE.Mesh(new THREE.LatheGeometry(prof,40),coat));torso.scale.z=.82;body.add(torso);c.torso=torso;
  const chest=sph(.11,fur,0,.5,.12,20);chest.scale.set(1,1.15,.55);body.add(chest);
  for(const s of[-1,1]){const l=box(.035,.24,.012,coatDk,s*.065,.44,.198);l.rotation.z=s*.38;l.rotation.x=-.25;body.add(l)}
  for(let k=0;k<3;k++)body.add(sph(.014,acc,0,.17+k*.085,.214-k*.002,10));
  const belt=torus(.258,.022,M('#2a1a10',{roughness:.5}),0,.08,0);belt.rotation.x=Math.PI/2;belt.scale.set(1,.82,1);body.add(belt);
  body.add(box(.05,.04,.015,MAT.brass,0,.08,.215));
  if(sp.id==='crow')for(const s of[-1,1]){const ep=sph(.07,acc,s*.25,.6,.0,16);ep.scale.set(1,.3,1);body.add(ep)}
  body.add(cyl(.07,.085,.12,fur,0,.62,.02,18));
  c.armL=makeArm(-1,coat,fur,acc);c.armR=makeArm(1,coat,fur,acc);body.add(c.armL.sh,c.armR.sh);
  if(sp.id==='raccoon'){const tm=furMat('#ffffff',.9);tm.map=stripeTex('#2a2a2e','#8a8a92',10);
    body.add(taperTube([new THREE.Vector3(.1,.05,-.2),new THREE.Vector3(.3,0,-.28),new THREE.Vector3(.42,-.12,-.18),new THREE.Vector3(.45,-.3,0)],.07,.55,tm,28))}
  if(sp.id==='otter')body.add(taperTube([new THREE.Vector3(.08,.0,-.2),new THREE.Vector3(.28,-.06,-.25),new THREE.Vector3(.38,-.2,-.1),new THREE.Vector3(.4,-.38,.08)],.065,.8,fur,24));
  const head=new THREE.Group();head.position.set(0,.64,.02);head.rotation.order='YXZ';body.add(head);c.head=head;head.add(c.jaw);
  const hatY=HEADS[sp.id](head,c,fur,sp);
  HATS[sp.hat](head,hatY,sp,body);
  const fan=new THREE.Group();fan.position.set(0,.42,.42);fan.rotation.x=-.4;body.add(fan);c.fan=fan;
  c.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  pose(c,0);return c;
}
function pose(c,k){
  const L=c.armL,Rr=c.armR,a=c.a,rub=a.idleType==='rub'&&a.idleT>0?Math.sin(performance.now()/90)*.08:0;
  L.sh.rotation.set(ARM_REST.x+rub,ARM_REST.y,0);L.el.rotation.x=ARM_REST.e-rub;
  const rc=a.reach||0,rx=lerp(ARM_REST.x-rub,-1.35,rc),ry=lerp(-ARM_REST.y,-.05,rc),re=lerp(ARM_REST.e+rub,-.25,rc);
  Rr.sh.rotation.set(lerp(rx,ARM_RAISE.x,k),lerp(ry,ARM_RAISE.y,k),lerp(0,-.35,k));Rr.el.rotation.x=lerp(re,ARM_RAISE.e,k);
}
function setMood(c,m,sec){if(!c||c.a.dead)return;c.a.mood=m;c.a.moodT=sec||2.5}
const MOODS={
  neutral:{lid:-.4,brow:0,browY:0,pup:1},angry:{lid:-.1,brow:.5,browY:-.012,pup:.85},scared:{lid:-1,brow:-.45,browY:.02,pup:.6},
  smug:{lid:-.05,brow:-.1,browY:0,pup:1,asym:1},happy:{lid:-.3,brow:-.3,browY:.012,pup:1.1},sad:{lid:-.18,brow:-.55,browY:0,pup:1}
};
const IDLES={crow:'tilt',toad:'croak',walrus:'harrumph',raccoon:'rub',otter:'wiggle',goat:'chew'};
const _v=new THREE.Vector3();
function charUpdate(c,t,dt,target){
  const a=c.a,k=1-Math.exp(-dt*12),ks=1-Math.exp(-dt*4);
  c.body.position.y=.5+Math.sin(t*1.7+c.phase)*.004;c.torso.scale.x=1+Math.sin(t*1.7+c.phase)*.008;
  // mood decays back to neutral
  a.moodT-=dt;if(a.moodT<0)a.mood='neutral';
  const md=MOODS[a.dead?'neutral':a.mood];
  // idles
  a.idle-=dt;a.idleT-=dt;
  if(a.idle<0&&!a.dead&&a.raise<.01){a.idle=5+Math.random()*7;a.idleType=Math.random()<.65?IDLES[c.sp.id]:'cards';a.idleT=a.idleType==='chew'?2.2:a.idleType==='croak'?1.4:1.1;
    if(typeof charSound==='function')charSound(c,a.idleType)}
  const idling=a.idleT>0?a.idleType:null;
  // eyelids: blink, mood, tells
  a.blink-=dt;
  if(a.blink<0){a.blinking=.12;a.blink=a.tellType==='blink'&&a.tell>0?.16:2+Math.random()*3.5}
  a.blinking-=dt;
  const lidT=a.dead||a.blinking>0?1.45:md.lid;a.lid+=(lidT-a.lid)*(a.blinking>0?.6:k);
  a.brow+=(md.brow-a.brow)*k;a.browY+=(md.browY-a.browY)*k;a.pup+=(md.pup-a.pup)*k;
  c.eyes.forEach(e=>{e.lid.rotation.x=a.lid;e.pup.scale.set(e.ps[0]*a.pup,e.ps[1]*a.pup,e.ps[2])});
  c.brows.forEach(b=>{b.m.rotation.z=b.s*a.brow;b.m.position.y=b.y0+a.browY+(md.asym&&b.s<0?.014:0)});
  // jaw: talking, laughing, chewing, harrumph
  a.talk-=dt;a.laugh-=dt;
  let jw=0;if(a.talk>0||a.laugh>0)jw=Math.abs(Math.sin(t*(a.laugh>0?22:15)))*.3;
  if(idling==='chew')jw=(Math.sin(t*9)*.5+.5)*.12;if(idling==='harrumph')jw=Math.sin(Math.min(1,(1.1-a.idleT)/1.1)*Math.PI)*.18;
  c.jaw.rotation.x+=(jw-c.jaw.rotation.x)*.5;
  if(c.pouch){const s=idling==='croak'?1+Math.max(0,Math.sin((1.4-a.idleT)*Math.PI*3))*.7:1;c.pouch.scale.copy(c.pouch.userData.s0).multiplyScalar(s)}
  // head direction
  a.tell-=dt;
  let yaw=0,pitch=0,roll=0;
  if(target&&!a.dead){_v.copy(target);c.root.worldToLocal(_v);yaw=clamp(Math.atan2(_v.x,_v.z),-1,1);pitch=clamp(-Math.atan2(_v.y-1.3,Math.hypot(_v.x,_v.z))*.6,-.3,.35)}
  if(idling==='cards'){yaw=0;pitch=.45}
  if(idling==='tilt')roll=Math.sin((1.1-a.idleT)*9)>0?.35:-.25;
  if(idling==='wiggle'){roll=Math.sin(t*12)*.1;yaw+=Math.sin(t*6)*.25}
  if(a.tell>0&&a.tellType==='look'){yaw=yaw>0?-.9:.9;pitch=.25}
  if(a.tell>0&&a.tellType==='shake'){roll=Math.sin(t*14)*.12;yaw+=Math.sin(t*9)*.15}
  if(a.laugh>0){pitch=-.35;roll=Math.sin(t*8)*.08}
  if(a.mood==='scared')roll+=Math.sin(t*30)*.012;
  const hk=idling==='tilt'?.25:1-Math.exp(-dt*4.5);
  c.head.rotation.y+=(yaw-c.head.rotation.y)*hk;
  c.head.rotation.x+=((a.dead?.5:pitch)-c.head.rotation.x)*hk;
  c.head.rotation.z+=(roll-c.head.rotation.z)*(idling==='tilt'?.35:1-Math.exp(-dt*9));
  // lean
  a.flinch-=dt;
  const lt=a.dead?1:a.flinch>0?-.22:a.leanT+(idling==='wiggle'?Math.sin(t*6)*.04:0);
  a.lean+=(lt-a.lean)*(a.dead?1-Math.exp(-dt*2.5):ks);c.body.rotation.x=a.lean;
  pose(c,a.raise);
  if(c.gun&&c.holdGun){c.armR.paw.getWorldPosition(c.gun.position);c.head.getWorldPosition(_v);_v.y+=.15;c.gun.lookAt(_v)}
}
function placeChar(c,seat){c.root.position.set(seat[0],0,seat[1]);c.root.lookAt(0,0,0);scene.add(c.root)}
function headPos(c,out){c.head.getWorldPosition(out);out.y+=.15;return out}

/* ---------- first-person paws ---------- */
function buildPaws(sp){
  const fur=sp.id==='toad'?rimify(M('#ffffff',{map:skinTex(sp.fur,'#3d5a1c'),roughness:.4}),.14):furMat(sp.fur,sp.furRough),coat=clothMat(sp.coat);
  const make=s=>{const g=new THREE.Group();
    g.add(cyl(.045,.055,.3,coat,0,-.15,0,18));const cuff=torus(.046,.013,M(sp.accent,{metalness:.5,roughness:.4}),0,-.01,0);cuff.rotation.x=Math.PI/2;g.add(cuff);
    const p=sph(.05,fur,0,.03,0,20);p.scale.set(1.1,.9,1);g.add(p);for(let k=0;k<4;k++){const f=sph(.017,fur,(k-1.5)*.022,.072,.01,10);f.scale.y=1.3;g.add(f)}
    g.add(sph(.02,fur,-s*.047,.035,.02,10));g.rotation.z=s*.5;g.rotation.x=-.3;g.scale.setScalar(.62);return g};
  return{L:make(-1),R:make(1)};
}
