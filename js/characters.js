// characters.js: the animal cast, sculpted from smooth signed-distance shapes (see sculpt.js).
// Heads, bodies and hands are smooth meshes with painted colours; arms follow the hands with two-bone IK,
// so paws really hold the cards, reach to throw and raise the revolver.
const ROSTER=[
  {id:'crow',shirt:'#cfc6b0',name:'Rook',kind:'Crow',fur:'#1d2027',coat:'#2b3a55',accent:'#d9a441',hat:'tricorn',
   trait:{sus:.10,bluff:.25},tell:'look',blurb:'Cold and careful. Calls late, rarely wrong.'},
  {id:'toad',shirt:'#e3d9bd',name:'Mags',kind:'Toad',female:true,fur:'#5f8e2d',coat:'#8e2a22',accent:'#e0b23c',hat:'neckerchief',
   trait:{sus:.0,bluff:.55},tell:'blink',blurb:'Bluffs like breathing. Hates being called.'},
  {id:'walrus',shirt:'#a8987a',name:'Old Finn',kind:'Walrus',fur:'#7a5236',coat:'#2f5d4c',accent:'#c9b37a',hat:'beanie',
   trait:{sus:.18,bluff:.15},tell:'shake',blurb:'Forty years at sea. Trusts nobody.'},
  {id:'raccoon',shirt:'#33333a',name:'Slick',kind:'Raccoon',fur:'#7a7a82',coat:'#4a2f1c',accent:'#b0b0b0',hat:'flatcap',
   trait:{sus:.08,bluff:.42},tell:'look',blurb:'Smooth talker with quick paws.'},
  {id:'otter',shirt:'#e8e2d2',name:'Pebble',kind:'Otter',fur:'#6b4426',coat:'#d9a21e',accent:'#2b2b2b',hat:'souwester',
   trait:{sus:.12,bluff:.3},tell:'blink',blurb:'Cheerful, chatty, dangerously lucky.'},
  {id:'cat',shirt:'#ece4d2',name:'Vesper',kind:'Cat',female:true,fur:'#9c9aa3',coat:'#5a1f2a',accent:'#d9a441',hat:'none',
   trait:{sus:.14,bluff:.35},tell:'look',blurb:'Sharp-eyed card sharp. Never blinks first.'},
  {id:'bunny',model:1,shirt:'#a3141c',name:'Ruby',kind:'Rabbit',female:true,fur:'#efd3bd',coat:'#a3141c',accent:'#d9a441',hat:'none',
   trait:{sus:.1,bluff:.45},tell:'look',blurb:'Glamorous, patient, never shows her hand.'},
  {id:'goat',shirt:'#d4c6a6',name:'Bram',kind:'Goat',fur:'#d9cdb4',coat:'#4b2c5e',accent:'#d9a441',hat:'none',
   trait:{sus:.15,bluff:.2},tell:'shake',blurb:'Stubborn. Will call you out of spite.'},
  {id:'witch',model:1,ownHat:1,shirt:'#9e1b1b',name:'Scarlet',kind:'Witch',female:true,fur:'#f0cdb6',coat:'#9e1b1b',accent:'#d9a441',hat:'none',
   trait:{sus:.12,bluff:.4},tell:'look',blurb:'Reads palms, reads faces, reads you.'},
  {id:'chick',model:1,shirt:'#2c3e5c',name:'Cluck',kind:'Chicken',fur:'#e6d9a8',coat:'#2c3e5c',accent:'#c9973a',hat:'none',
   trait:{sus:.2,bluff:.3},tell:'shake',blurb:'Armoured, twitchy and loaded with grenades.'},
  {id:'robot',model:1,shirt:'#d9772b',name:'Rusty',kind:'Robot',fur:'#d9772b',coat:'#d9772b',accent:'#2a2a2a',hat:'none',
   trait:{sus:.06,bluff:.1},tell:'blink',blurb:'Salvage bot. Counts every card, still loses.'}
];
// per species: skin finish, palm/pad colour, belly/muzzle colour
const LOOK={
  crow:{rough:.55,env:.45,pad:'#2b2a29',light:'#2a2f3a',nail:'#c9b37a'},
  toad:{rough:.3,env:.6,pad:'#d8d08e',light:'#e2d996',nail:'#d8d08e'},
  walrus:{rough:.8,env:.15,pad:'#4a2f20',light:'#b48a63',nail:'#3a2418'},
  raccoon:{rough:.85,env:.12,pad:'#2a2526',light:'#e2ded6',nail:'#1d1b1b'},
  otter:{rough:.75,env:.18,pad:'#3a2416',light:'#d1ab84',nail:'#2a1a10'},
  goat:{rough:.85,env:.12,pad:'#8a7b6a',light:'#b9a28f',nail:'#6b5a44'},
  cat:{rough:.82,env:.14,pad:'#c98a8e',light:'#ece6dc',nail:'#e8d8d2'},
  bunny:{rough:.75,env:.15,pad:'#e8b0a6',light:'#f6e6d8',nail:'#a3141c'},
  witch:{rough:.6,env:.2,pad:'#e8b8a4',light:'#f6dccb',nail:'#7a1016'},
  chick:{rough:.7,env:.15,pad:'#d8c690',light:'#f2e8c4',nail:'#c9a43a'},
  robot:{rough:.45,env:.5,pad:'#3a3a3a',light:'#e89a52',nail:'#2a2a2a'}
};
// where hats sit on each sculpted head (head space): y = height of the band, z = forward shift,
// s = head size against the 0.16 m head the hats are made for, rx = tilt (+ tips the front down)
const HAT_FIT={
  crow:{y:.28,z:0,s:1,rx:0},toad:{y:.315,z:-.035,s:1.12,rx:-.12},walrus:{y:.305,z:0,s:1.08,rx:0},raccoon:{y:.29,z:-.01,s:1,rx:0},
  otter:{y:.27,z:-.015,s:.98,rx:-.05},cat:{y:.31,z:-.01,s:.98,rx:0},goat:{y:.31,z:-.01,s:.95,rx:0}
};
// a hat placed in "hat space" on a head: the group that HATS draw into
function hatGroup(head,fit){const g=new THREE.Group();g.position.set(0,fit.y,fit.z||0);g.rotation.x=fit.rx||0;g.scale.setScalar(fit.s||1);head.add(g);return g}

/* ---------- materials ---------- */
const EYE_WHITE=M('#f3eee4',{roughness:.12,envMapIntensity:.9});
const PUPIL=M('#050404',{roughness:.05,envMapIntensity:1.2});
const DARK=M('#151210',{roughness:.45,envMapIntensity:.4});
const IVORY=M('#efe6cf',{roughness:.3,envMapIntensity:.5});
const HL=new THREE.MeshBasicMaterial({color:0xffffff});
function rimify(m,str){
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>\nfloat rimF=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);totalEmissiveRadiance+=vec3(1.,.8,.55)*pow(rimF,2.6)*${str.toFixed(3)};`)};
  m.customProgramCacheKey=()=>'rim'+str.toFixed(3);return m;
}
const SKIN={};
function skinMat(sp){const L=LOOK[sp.id];return SKIN[sp.id]||(SKIN[sp.id]=rimify(new THREE.MeshStandardMaterial({vertexColors:true,roughness:L.rough,envMapIntensity:L.env}),.18))}
const CLOTH=rimify(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,envMapIntensity:.12}),.08);
function plainSkin(sp,col){const L=LOOK[sp.id];return rimify(M(col||sp.fur,{roughness:L.rough,envMapIntensity:L.env}),.15)}
function stripeTex(a,b,n){return canvasTex(256,16,(x,w,h)=>{for(let k=0;k<n;k++){x.fillStyle=k%2?b:a;x.fillRect(k*w/n,0,w/n+1,h)}})}

/* ---------- cached sculpted parts ---------- */
const GEO={};
function part(key,make,mat){const g=GEO[key]||(GEO[key]=make());const m=new THREE.Mesh(g,mat);m.castShadow=m.receiveShadow=true;return m}
function furGrain(x,y,z,c,amt){const n=vnoise(x*90,y*90,z*90)*.6+vnoise(x*260,y*260,z*260)*.4;return mixc(c,[c[0]*.7,c[1]*.7,c[2]*.7],n*(amt==null?.35:amt))}
function taperTube(pts,r,taper,mat,seg){
  const curve=new THREE.CatmullRomCurve3(pts),ts=seg||24,rs=12;const g=new THREE.TubeGeometry(curve,ts,r,rs,false);
  const pos=g.attributes.position,v=new THREE.Vector3();
  for(let i=0;i<=ts;i++){const c=curve.getPointAt(i/ts),k=1-taper*i/ts;for(let j=0;j<=rs;j++){const idx=i*(rs+1)+j;v.fromBufferAttribute(pos,idx).sub(c).multiplyScalar(k).add(c);pos.setXYZ(idx,v.x,v.y,v.z)}}
  g.computeVertexNormals();return sh(new THREE.Mesh(g,mat));
}

/* ---------- eyes and brows ---------- */
function eye(parent,c,x,y,z,r,o,lidMat){
  o=o||{};const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=Math.sign(x)*(o.out==null?.25:o.out);g.scale.setScalar(o.big||1.22);parent.add(g);
  g.add(sph(r,EYE_WHITE,0,0,0,24));
  const iris=sph(r*.68,M(o.iris||'#2a1a0c',{roughness:.12,envMapIntensity:1}),0,0,r*.74,20);iris.scale.z=.45;g.add(iris);
  const pup=sph(r*.36,PUPIL,0,0,r*.93,14);const ps=[o.slit?1.75:1,o.slit?.42:1,.4];pup.scale.set(...ps);g.add(pup);
  const hl=new THREE.Mesh(new THREE.SphereGeometry(r*.15,8,6),HL);hl.position.set(r*.26,r*.3,r*1.02);g.add(hl);
  const lid=sh(new THREE.Mesh(new THREE.SphereGeometry(r*1.1,28,12,0,Math.PI*2,0,Math.PI/2),lidMat));lid.rotation.x=-.4;g.add(lid);
  if(o.lashes){const lm=M('#120d0e',{roughness:.6});for(let k=0;k<6;k++){const a=-.95+k*.32+(x>0?.12:-.12),l=cone(r*.07,r*.55,lm,Math.sin(a)*r*1.08,0,Math.cos(a)*r*1.08,5);
    l.rotation.order='YXZ';l.rotation.y=a;l.rotation.x=.9-Math.abs(a)*.2;l.rotation.z=(x>0?-1:1)*(a)*.6;lid.add(l)}}
  const low=sh(new THREE.Mesh(new THREE.SphereGeometry(r*1.08,28,12,0,Math.PI*2,Math.PI/2,Math.PI/2),lidMat));low.rotation.x=.38;g.add(low);
  c.eyes.push({g,lid,pup,ps});return g;
}
function brows(h,c,y,z,dx,w,mat,thick){for(const s of[-1,1]){const b=sph(w,mat,s*dx,y,z,16);b.scale.set(1,thick||.32,.5);h.add(b);c.brows.push({m:b,s,y0:y})}}

/* ---------- heads (head space: origin at the top of the neck, face toward +z) ---------- */
const HEADS={
  toad(h,c,sp){
    const G=hex(sp.fur),D=hex('#2c4a16'),B=hex(LOOK.toad.light),LIP=hex('#9c2f45');
    const up=(x,y,z)=>{let d=SD.ell(x,y,z,0,.13,.03,.235,.13,.2);
      d=SD.smin(d,SD.sph(x,y,z,-.11,.212,.075,.074),.07);d=SD.smin(d,SD.sph(x,y,z,.11,.212,.075,.074),.07);
      d=SD.smin(d,SD.ell(x,y,z,-.15,.1,.05,.08,.06,.08),.05);d=SD.smin(d,SD.ell(x,y,z,.15,.1,.05,.08,.06,.08),.05);
      d=SD.smax(d,-SD.sph(x,y,z,-.032,.152,.226,.011),.012);d=SD.smax(d,-SD.sph(x,y,z,.032,.152,.226,.011),.012);
      d+=(vnoise(x*60,y*60,z*60)-.5)*.004;return SD.smax(d,.088-y,.012)};
    const upC=(x,y,z)=>{let col=G;const sp2=vnoise(x*24+3,y*24,z*24);if(sp2>.62)col=mixc(col,D,sstep(.62,.7,sp2)*.8);
      col=mixc(col,B,sstep(.12,.09,y)*sstep(-.05,.08,z));if(Math.abs(y-.092)<.009&&z>0)col=mixc(col,LIP,.85);return furGrain(x,y,z,col,.15)};
    h.add(part('toad-up',()=>sculpt(up,upC,[-.27,.06,-.2,.27,.3,.26],.0065),skinMat(sp)));
    c.jaw.position.set(0,.09,-.06);
    const jw=(x,y,z)=>{y+=.09;z+=-.06;let d=SD.ell(x,y,z,0,.085,.035,.228,.072,.195);return SD.smax(d,y-.093,.01)};
    const jwC=(x,y,z)=>{y+=.09;return furGrain(x,y,z,mixc(G,B,sstep(.088,.06,y)),.12)};
    c.jaw.add(part('toad-jaw',()=>sculpt(jw,jwC,[-.25,-.09,-.13,.25,.02,.32],.0065),skinMat(sp)));
    c.pouch=sph(.1,M(LOOK.toad.light,{roughness:.3,envMapIntensity:.5}),0,-.04,.13);c.pouch.scale.set(1.1,.55,.9);c.pouch.userData.s0=c.pouch.scale.clone();c.jaw.add(c.pouch);
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.11,.232,.12,.052,{iris:'#d9a020',slit:true,out:.35,lashes:1},lid);
    brows(h,c,.29,.11,.11,.03,lid,.25);
    return .28;
  },
  crow(h,c,sp){
    const F=hex(sp.fur),SH=hex('#2d3a52'),BK=hex('#d2bb83');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.15,0,.15,.16,.165);
      d=SD.smin(d,SD.ell(x,y,z,-.085,.1,.07,.07,.08,.075),.05);d=SD.smin(d,SD.ell(x,y,z,.085,.1,.07,.07,.08,.075),.05);
      for(let k=0;k<4;k++){const a=(k-1.5)*.03;d=SD.smin(d,SD.cap(x,y,z,a,.27,-.02,a*1.4,.36,-.11+k*.015,.022,.004),.02)}
      d+=Math.sin(y*90+Math.sin(x*40)*1.5)*.0018;return d};
    const hdC=(x,y,z)=>furGrain(x,y,z,mixc(F,SH,sstep(.1,.3,y)*.4*(.5+.5*Math.sin(x*20))),.25);
    h.add(part('crow-head',()=>sculpt(hd,hdC,[-.2,-.04,-.2,.2,.4,.22],.0065),skinMat(sp)));
    const bm=rimify(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3,envMapIntensity:.5}),.1);
    const bk=(x,y,z)=>{let d=SD.cap(x,y,z,0,.145,.12,0,.13,.25,.05,.024);d=SD.smin(d,SD.cap(x,y,z,0,.13,.25,0,.105,.34,.024,.004),.03);return SD.smax(d,.122-y,.006)};
    const bkC=(x,y,z)=>mixc(BK,hex('#8f7a4c'),sstep(.25,.34,z)*.6);
    h.add(part('crow-beak',()=>sculpt(bk,bkC,[-.07,.09,.08,.07,.21,.36],.004),bm));
    c.jaw.position.set(0,.12,.1);
    const lo=(x,y,z)=>{y+=.12;z+=.1;let d=SD.cap(x,y,z,0,.12,.13,0,.112,.3,.04,.004);return SD.smax(d,y-.121,.005)};
    c.jaw.add(part('crow-jaw',()=>sculpt(lo,bkC,[-.06,-.05,0,.06,.03,.22],.004),bm));
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.082,.185,.1,.038,{iris:'#d4ad2a',out:.55},lid);
    brows(h,c,.232,.12,.08,.04,M('#0e0f12',{roughness:.6}),.28);
    return .28;
  },
  walrus(h,c,sp){
    const F=hex(sp.fur),MZ=hex(LOOK.walrus.light),DK=hex('#2a1810');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.15,0,.2,.19,.2);
      d=SD.smin(d,SD.sph(x,y,z,-.068,.085,.15,.1),.05);d=SD.smin(d,SD.sph(x,y,z,.068,.085,.15,.1),.05);
      d=SD.smin(d,SD.ell(x,y,z,0,.155,.215,.045,.03,.03),.03);d+=Math.sin(y*70)*.0015*sstep(.2,.3,y);return d};
    const hdC=(x,y,z)=>{let col=F;const pad=Math.min(Math.hypot(x+.068,y-.085,z-.15),Math.hypot(x-.068,y-.085,z-.15));
      col=mixc(col,MZ,sstep(.12,.08,pad));if(pad<.1&&z>.18&&vnoise(x*140,y*140,z*140)>.72)col=DK;
      if(Math.hypot(x,y-.155,z-.22)<.04)col=DK;return furGrain(x,y,z,col,.3)};
    h.add(part('walrus-head',()=>sculpt(hd,hdC,[-.24,-.06,-.22,.24,.36,.27],.0068),skinMat(sp)));
    for(const s of[-1,1]){h.add(taperTube([new THREE.Vector3(s*.05,.04,.2),new THREE.Vector3(s*.055,-.06,.23),new THREE.Vector3(s*.045,-.17,.22),new THREE.Vector3(s*.03,-.25,.2)],.024,.75,IVORY,20));
      const wm=M('#e8dcc0',{roughness:.6});for(let k=0;k<6;k++){const b=cyl(.002,.0012,.09,wm,s*(.06+(k%3)*.03),.07+Math.floor(k/3)*.03,.23,4);b.rotation.z=s*(1.25+(k%3)*.12);b.rotation.y=s*.4;h.add(b)}}
    c.jaw.position.set(0,.02,.1);c.jaw.add(sph(.062,plainSkin(sp,LOOK.walrus.light),0,0,0,20));
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.085,.215,.15,.031,{iris:'#140a04'},lid);
    brows(h,c,.262,.165,.085,.055,plainSkin(sp,'#4a2e1c'),.45);
    return .3;
  },
  raccoon(h,c,sp){
    const F=hex(sp.fur),W=hex(LOOK.raccoon.light),K=hex('#1e1c1f');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.15,0,.158,.15,.15);
      d=SD.smin(d,SD.cap(x,y,z,0,.13,.06,0,.105,.25,.075,.03),.05);
      for(const s of[-1,1]){d=SD.smin(d,SD.ell(x,y,z,s*.1,.08,.06,.085,.06,.07),.04);d=SD.smin(d,SD.cap(x,y,z,s*.16,.08,.03,s*.215,.06,0,.035,.006),.03);
        d=SD.smin(d,SD.cap(x,y,z,s*.09,.24,-.02,s*.135,.33,-.03,.045,.01),.03)}
      return d+(vnoise(x*70,y*70,z*70)-.5)*.004};
    const hdC=(x,y,z)=>{let col=F;
      if(z>.05&&y<.12||z>.18)col=W;
      if(Math.abs(x)>.09&&y<.12&&z>-.02)col=W;
      const band=Math.abs(y-.17+Math.abs(x)*.25),mk=band<.035&&z>.06&&Math.abs(x)<.14;if(mk)col=K;
      if(y>.2&&z>.08&&Math.abs(x)<.06)col=mixc(col,W,.6);
      if(Math.hypot(x,y-.105,z-.255)<.03)col=K;
      if(y>.27&&Math.abs(x)>.08&&z>-.005)col=mixc(col,K,.7);
      return furGrain(x,y,z,col,.35)};
    h.add(part('raccoon-head',()=>sculpt(hd,hdC,[-.25,-.03,-.19,.25,.38,.3],.0062),skinMat(sp)));
    c.jaw.position.set(0,.07,.12);c.jaw.add(sph(.044,plainSkin(sp,LOOK.raccoon.light),0,0,.02,16));
    const lid=plainSkin(sp,'#1e1c1f');for(const s of[-1,1])eye(h,c,s*.062,.172,.132,.031,{iris:'#3a2410'},lid);
    brows(h,c,.222,.12,.065,.035,plainSkin(sp,LOOK.raccoon.light),.4);
    return .27;
  },
  otter(h,c,sp){
    const F=hex(sp.fur),L=hex(LOOK.otter.light),K=hex('#1a110c');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.14,0,.16,.14,.15);
      for(const s of[-1,1]){d=SD.smin(d,SD.sph(x,y,z,s*.042,.09,.15,.064),.04);d=SD.smin(d,SD.sph(x,y,z,s*.125,.24,-.02,.032),.025)}
      d=SD.smin(d,SD.ell(x,y,z,0,.055,.13,.05,.035,.04),.03);return d+(vnoise(x*70,y*70,z*70)-.5)*.003};
    const hdC=(x,y,z)=>{let col=F;if(z>.08&&y<.13)col=mixc(F,L,sstep(.13,.1,y));if(Math.hypot(x,y-.13,z-.215)<.032)col=K;return furGrain(x,y,z,col,.3)};
    h.add(part('otter-head',()=>sculpt(hd,hdC,[-.2,-.02,-.18,.2,.32,.25],.0062),skinMat(sp)));
    const wm=M('#f0eadc',{roughness:.5});for(const s of[-1,1])for(let k=0;k<4;k++){const w=cyl(.0016,.001,.14,wm,s*.12,.08+k*.014,.19,4);w.rotation.z=Math.PI/2+s*(k-1.5)*.13;w.rotation.y=-s*.35;h.add(w)}
    c.jaw.position.set(0,.05,.12);c.jaw.add(sph(.045,plainSkin(sp,LOOK.otter.light),0,0,0,16));
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.07,.182,.12,.03,{iris:'#0c0806',out:.2},lid);
    brows(h,c,.222,.13,.07,.03,plainSkin(sp,'#3d2614'),.3);
    return .23;
  },
  cat(h,c,sp){
    const F=hex(sp.fur),ST=hex('#5e5c66'),W=hex(LOOK.cat.light),PK=hex('#d6858c'),HR=hex('#2a2026'),K=hex('#1a1416');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.15,0,.148,.135,.14);
      for(const s of[-1,1]){d=SD.smin(d,SD.sph(x,y,z,s*.028,.085,.125,.042),.03);d=SD.smin(d,SD.ell(x,y,z,s*.112,.09,.035,.06,.05,.06),.04);
        d=SD.smin(d,SD.cap(x,y,z,s*.085,.24,-.01,s*.125,.345,-.025,.048,.006),.03)}
      d=SD.smin(d,SD.sph(x,y,z,0,.058,.105,.034),.03);
      d=SD.smin(d,SD.sph(x,y,z,0,.27,-.1,.062),.035);d=SD.smin(d,SD.ell(x,y,z,0,.25,.055,.125,.04,.075),.03);
      return d+(vnoise(x*80,y*80,z*80)-.5)*.003};
    const hdC=(x,y,z)=>{let col=F;
      if(y>.15&&Math.sin(x*70+Math.abs(x)*20-y*12)>.55&&z<.12)col=ST;
      if(z>.08&&y<.13||y<.08)col=W;
      if(Math.hypot(x,y-.108,z-.168)<.017)col=PK;
      if(Math.abs(x)>.08&&y>.25&&z>-.02&&Math.abs(x)<.12)col=mixc(col,PK,.6);
      if(y>.235&&(z<-.03||z>.02&&Math.abs(x)<.12))col=HR;
      return furGrain(x,y,z,col,.28)};
    h.add(part('cat-head',()=>sculpt(hd,hdC,[-.22,-.02,-.19,.22,.38,.22],.0058),skinMat(sp)));
    c.jaw.position.set(0,.06,.11);c.jaw.add(sph(.03,plainSkin(sp,LOOK.cat.light),0,0,.005,16));
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.058,.168,.112,.033,{iris:'#6fb04e',slit:true,out:.3,lashes:1,big:1.3},lid);
    brows(h,c,.215,.13,.06,.03,plainSkin(sp,'#2a2026'),.22);
    const gold=M('#e0b23c',{metalness:.9,roughness:.25,envMapIntensity:.9});
    for(const s of[-1,1]){const e=torus(.016,.003,gold,s*.118,.27,.0);e.rotation.y=Math.PI/2;h.add(e)}
    return .3;
  },
  goat(h,c,sp){
    const F=hex(sp.fur),MZ=hex(LOOK.goat.light),K=hex('#2a2018');
    const hd=(x,y,z)=>{let d=SD.ell(x,y,z,0,.17,.03,.13,.15,.17);d=SD.smin(d,SD.sph(x,y,z,0,.08,.16,.08),.07);
      for(const s of[-1,1])d=SD.smin(d,SD.cap(x,y,z,s*.11,.2,0,s*.22,.15,.02,.03,.012),.02);
      return d+(vnoise(x*80,y*80,z*80)-.5)*.004};
    const hdC=(x,y,z)=>{let col=F;if(z>.12&&y<.13)col=mixc(F,MZ,sstep(.14,.09,y));for(const s of[-1,1])if(Math.hypot(x-s*.026,y-.1,z-.235)<.012)col=K;return furGrain(x,y,z,col,.3)};
    h.add(part('goat-head',()=>sculpt(hd,hdC,[-.25,-.01,-.16,.25,.34,.26],.0062),skinMat(sp)));
    const hornM=rimify(M('#ffffff',{map:stripeTex('#6b5a44','#574836',14),roughness:.5,envMapIntensity:.3}),.1);
    for(const s of[-1,1]){const pts=[];for(let k=0;k<=8;k++){const a=k/8*Math.PI*1.35,r=.085*(1-k/8*.35);pts.push(new THREE.Vector3(s*(.06+k*.008),.27+Math.sin(a)*r,-.02-(1-Math.cos(a))*r*.9))}
      h.add(taperTube(pts,.03,.7,hornM,32))}
    c.jaw.position.set(0,.05,.1);const bd=plainSkin(sp);const b=cone(.045,.17,bd,0,-.09,.05,16);b.rotation.x=Math.PI+.15;c.jaw.add(b);c.jaw.add(sph(.046,bd,0,0,.03,16));
    const lid=plainSkin(sp);for(const s of[-1,1])eye(h,c,s*.076,.2,.1,.035,{iris:'#c99a2a',slit:true,out:.45},lid);
    brows(h,c,.245,.13,.075,.032,plainSkin(sp,'#a89a80'),.3);
    return .3;
  }
};

/* ---------- hats ---------- */
const HATS={
  tricorn(h,y,sp){
    const K=hex('#141216'),A=hex(sp.accent);
    const f=(x,yy,z)=>{yy-=y;const r=Math.hypot(x,z),th=Math.atan2(z,x)-Math.PI/2,lift=.085*(.5-.5*Math.cos(3*th))*sstep(.08,.27,r);
      let d=Math.max(Math.abs(yy-.0-lift)-.009,r-(.25+.035*Math.cos(3*th)));d=SD.smin(d,SD.ell(x,yy,z,0,.04,0,.155,.075,.155),.03);return d};
    const fc=(x,yy,z)=>{const r=Math.hypot(x,z),th=Math.atan2(z,x)-Math.PI/2;return r>.23+.035*Math.cos(3*th)-.02&&yy-y>.0?A:K};
    h.add(part('hat-tricorn-'+sp.accent+y,()=>sculpt(f,fc,[-.3,y-.03,-.3,.3,y+.14,.3],.007),CLOTH));
  },
  neckerchief(h,y,sp,body){const m=M('#ffffff',{map:clothTex('#b8322a'),roughness:.8});const n=torus(.13,.042,m,0,.6,0);n.rotation.x=Math.PI/2;body.add(n);const k=cone(.075,.13,m,0,.52,.15,6);k.rotation.x=Math.PI;body.add(k)},
  beanie(h,y){const m=M('#ffffff',{map:clothTex('#7a2a22'),roughness:.95});h.add(cyl(.18,.2,.14,m,0,y,0,32));const r=torus(.199,.032,m,0,y-.06,0);r.rotation.x=Math.PI/2;h.add(r);h.add(sph(.048,M('#efe6d4',{roughness:1}),0,y+.1,0))},
  flatcap(h,y){const m=M('#ffffff',{map:clothTex('#3d3d44'),roughness:.95});const d=sph(.168,m,0,y-.03,0,32);d.scale.y=.45;h.add(d);const b=box(.2,.015,.1,m,0,y-.06,.15);b.rotation.x=.25;h.add(b)},
  souwester(h,y){const m=M('#d9a21e',{roughness:.3,envMapIntensity:.5});const d=new THREE.Mesh(new THREE.SphereGeometry(.172,32,16,0,Math.PI*2,0,Math.PI/2),m);d.position.y=y-.08;d.castShadow=true;h.add(d);
    const b=cyl(.29,.29,.014,m,0,y-.08,-.02,48);b.rotation.x=-.15;h.add(b)},
  bowler(h,y){const m=M('#1a1716',{roughness:.5,envMapIntensity:.3});const d=new THREE.Mesh(new THREE.SphereGeometry(.15,32,16,0,Math.PI*2,0,Math.PI/2),m);d.position.y=y-.05;d.scale.y=.9;d.castShadow=true;h.add(d);
    h.add(cyl(.215,.215,.012,m,0,y-.05,0,40));const band=cyl(.152,.152,.025,M('#3a2418',{roughness:.6}),0,y-.035,0,32);h.add(band)},
  captain(h,y){const m=M('#1c2a44',{roughness:.7});const top=cyl(.19,.16,.08,m,0,y,0,36);top.scale.z=.95;h.add(top);h.add(cyl(.16,.16,.05,M('#141216',{roughness:.6}),0,y-.05,0,32));
    h.add(cyl(.163,.163,.012,MAT.brass,0,y-.03,0,32));const peak=sph(.13,M('#0d0d10',{roughness:.3,envMapIntensity:.6}),0,y-.075,.1,24);peak.scale.set(1,.12,.75);h.add(peak);
    h.add(sph(.025,MAT.brass,0,y,.17,12))},
  tophat(h,y){const m=M('#121014',{roughness:.45,envMapIntensity:.35});h.add(cyl(.13,.135,.27,m,0,y+.08,0,36));h.add(cyl(.22,.22,.012,m,0,y-.05,0,44));
    h.add(cyl(.137,.137,.035,M('#7a1020',{roughness:.6}),0,y-.02,0,36))},
  none(){}
};

/* ---------- body: coat with lapels and folds (body space: hip pivot at origin) ---------- */
function bodyPart(sp){
  const VE=hex(sp.coat),VD=mixc(VE,[0,0,0],.4),SH=hex(sp.shirt||'#d9cfb8'),SHD=mixc(SH,[0,0,0],.25),FU=hex(sp.fur);
  const fem=!!sp.female;
  const f=(x,y,z)=>{let d=fem?SD.ell(x,y,z,0,.37,0,.175,.17,.13):SD.ell(x,y,z,0,.36,0,.2,.19,.145);
    if(fem){d=SD.smin(d,SD.ell(x,y,z,-.06,.355,.085,.07,.065,.06),.06);d=SD.smin(d,SD.ell(x,y,z,.06,.355,.085,.07,.065,.06),.06);d=SD.smin(d,SD.ell(x,y,z,0,.18,.01,.135,.15,.115),.1)}
    else d=SD.smin(d,SD.ell(x,y,z,0,.17,.01,.17,.16,.13),.1);d=SD.smin(d,SD.ell(x,y,z,0,.03,-.01,.19,.08,.15),.08);
    d=SD.smin(d,SD.ell(x,y,z,0,.505,-.005,.235,.075,.13),.08);d=SD.smin(d,SD.cap(x,y,z,0,.5,.01,0,.69,.03,.085,.072),.05);
    for(const s2 of[-1,1])d=SD.smin(d,SD.cap(x,y,z,s2*.07,.47,.13,s2*.02,.2,.14,.01,.008),.01);
    d+=.0022*Math.sin(y*60+Math.sin(x*14)*2)*(1-sstep(.44,.54,y));return d};
  const col=(x,y,z)=>{let c=VE;
    const open=fem?z>0&&y>.4&&Math.abs(x)<(y-.4)*.9+.02:z>0&&y>.19&&Math.abs(x)<(y-.19)*.3+.012;
    if(open||y>.44&&Math.abs(x)>.12||y>.49)c=SH;
    if(z>.1&&y>.19&&Math.abs(Math.abs(x)-(y-.19)*.3-.02)<.01&&y<.47)c=VD;
    if(y>.57)c=FU;
    if(y<.07&&y>.04)c=hex('#2a1a10');
    return furGrain(x,y,z,c,.2)};
  return part('body3-'+sp.id+sp.coat+(sp.shirt||''),()=>sculpt(f,col,[-.28,-.06,-.2,.28,.75,.22],.0095),CLOTH);
}

/* ---------- hands (hand space: wrist at origin, fingers toward -y, palm toward +z) ---------- */
function handPart(sp,side,grip){
  const L=LOOK[sp.id],FU=hex(sp.fur),PAD=hex(L.pad),NL=hex(L.nail),toad=sp.id==='toad';
  const f=(x,y,z)=>{x*=side;let d=SD.ell(x,y,z,0,-.05,0,.04,.053,.02);
    const FX=[-.027,-.0092,.0092,.027],LEN=[1.02,1.18,1.12,.96];
    for(let k=0;k<4;k++){const fx=FX[k],l=LEN[k];let a,b2;
      if(grip===2){a=[fx*1.12,-.09-.036*l,-.004];b2=[fx*1.22,-.09-.064*l,-.01]}
      else if(grip){a=[fx,-.09-.018*l,.03*l];b2=[fx*.95,-.09-.004*l,.058*l]}else{a=[fx*1.05,-.09-.035*l,.01];b2=[fx*1.08,-.09-.06*l,.028]}
      let fd=SD.cap(x,y,z,fx,-.083,0,a[0],a[1],a[2],.0102,.0094);fd=SD.smin(fd,SD.sph(x,y,z,a[0],a[1],a[2],.0106),.004);fd=SD.smin(fd,SD.cap(x,y,z,a[0],a[1],a[2],b2[0],b2[1],b2[2],.0094,.0078),.004);
      if(toad)fd=SD.smin(fd,SD.sph(x,y,z,b2[0],b2[1],b2[2],.015),.006);
      d=SD.smin(d,fd,k===0||k===3?.01:.008)}
    const t=grip===2?[[.036,-.035,.014],[.044,-.056,.04],[.026,-.072,.054]]:grip?[[.036,-.035,.014],[.052,-.06,.045],[.035,-.08,.066]]:[[.036,-.035,.012],[.06,-.065,.03],[.06,-.09,.045]];
    d=SD.smin(d,SD.cap(x,y,z,t[0][0],t[0][1],t[0][2],t[1][0],t[1][1],t[1][2],.015,.012),.012);
    d=SD.smin(d,SD.cap(x,y,z,t[1][0],t[1][1],t[1][2],t[2][0],t[2][1],t[2][2],.012,.0105),.006);
    d=SD.smin(d,SD.cap(x,y,z,0,.02,0,0,-.02,0,.034,.038),.02);
    return d};
  const col=(x,y,z)=>{let c=FU;const xs=x*side;if(z>.012&&y<-.02)c=mixc(FU,PAD,.85);
    if(y<-.085){const g=Math.abs(((xs+.04)/.0204)%1-.5);if(g<.12)c=mixc(c,[0,0,0],.35)}
    if(y<-.13||(grip&&z>.05&&y<-.09))c=mixc(c,NL,.55);return furGrain(x,y,z,c,.2)};
  return part(`hand-${sp.id}-${side}-${grip|0}`,()=>sculpt(f,col,[-.09,-.18,-.04,.09,.07,.1],.0045),skinMat(sp));
}

/* ---------- arms with two-bone IK ---------- */
const L1=.27,L2=.255;
function sleeve(len,r0,r1,mat){const pts=[];for(let k=0;k<=10;k++){const t=k/10;pts.push(new THREE.Vector2((r0+(r1-r0)*t)*(1+.05*Math.sin(t*Math.PI)),-len*t))}
  pts.unshift(new THREE.Vector2(0,0));pts.push(new THREE.Vector2(0,-len));pts.reverse();return sh(new THREE.Mesh(new THREE.LatheGeometry(pts,24),mat))}
function makeArm(s,sp,coat,acc){
  const shirt=rimify(M('#ffffff',{map:clothTex(sp.shirt||'#d9cfb8'),roughness:.9,envMapIntensity:.1}),.08),fur=plainSkin(sp);
  const sh_=new THREE.Group();sh_.position.set(s*.218,.5,0);
  sh_.add(sph(.058,shirt,0,0,0,20));sh_.add(sleeve(L1,.054,.046,shirt));
  const el=new THREE.Group();el.position.y=-L1;sh_.add(el);
  const roll=torus(.047,.017,shirt,0,-.01,0);roll.rotation.x=Math.PI/2;el.add(roll);
  el.add(sph(.042,fur,0,0,0,18));el.add(sleeve(L2,.042,.033,fur));
  const paw=new THREE.Group();paw.position.y=-L2;el.add(paw);
  const rest=handPart(sp,s,0),grip=handPart(sp,s,1);paw.add(rest,grip);grip.visible=false;
  let fanH=null;if(s<0){fanH=handPart(sp,s,2);fanH.visible=false;paw.add(fanH)}
  return{sh:sh_,el,paw,rest,grip,fanH,s};
}
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_c=new THREE.Vector3(),_d=new THREE.Vector3(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_m=new THREE.Matrix4(),DOWN=new THREE.Vector3(0,-1,0);
function handQ(F,Pn,out){ // fingers along F, palm facing Pn (both in body space)
  const Y=_a.copy(F).normalize().negate(),Z=_b.copy(Pn).addScaledVector(Y,-Pn.dot(Y)).normalize(),X=_c.crossVectors(Y,Z);
  _m.makeBasis(X,Y,Z);return out.setFromRotationMatrix(_m);
}
function ikArm(arm,T,pole,HQ){
  const S=arm.sh.position,d=_a.subVectors(T,S),dist=Math.min(Math.max(d.length(),.06),L1+L2-.002),dn=d.normalize();
  const cosA=clamp((L1*L1+dist*dist-L2*L2)/(2*L1*dist),-1,1),A=Math.acos(cosA);
  const n=_b.crossVectors(dn,pole).normalize(),perp=_c.crossVectors(n,dn);
  const u=_d.copy(dn).multiplyScalar(Math.cos(A)).addScaledVector(perp,Math.sin(A)).normalize();
  arm.sh.quaternion.setFromUnitVectors(DOWN,u);
  const E=_b.copy(S).addScaledVector(u,L1),f=_c.copy(S).addScaledVector(dn,dist).sub(E).normalize();
  f.applyQuaternion(_q.copy(arm.sh.quaternion).invert());arm.el.quaternion.setFromUnitVectors(DOWN,f);
  _q2.copy(arm.sh.quaternion).multiply(arm.el.quaternion).invert();arm.paw.quaternion.copy(_q2).multiply(HQ);
}
// poses, in body space: hand target, fingers direction, palm normal
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const POSE={
  holdL:{T:V(-.06,.36,.38),F:V(.35,1,.05),P:V(.15,-.1,-1)},
  restL:{T:V(-.16,.31,.44),F:V(.35,-.15,1),P:V(0,-1,.1)},
  restR:{T:V(.16,.31,.44),F:V(-.35,-.15,1),P:V(0,-1,.1)},
  reachR:{T:V(.05,.33,.68),F:V(0,-.2,1),P:V(0,-1,0)},
  grabR:{T:V(-.01,.45,.35),F:V(-.2,1,.3),P:V(-1,0,-.3)},
  raiseR:{T:V(.2,.84,.1),F:V(-.1,1,.3),P:V(-1,0,0)}
};
const POLE_L=V(-1,-1.2,-.6).normalize(),POLE_R=V(1,-1.2,-.6).normalize();

/* ---------- build ---------- */
function seatedChair(root){
  const n0=root.children.length;root.add(box(.52,.05,.46,MAT.wood,0,.46,-.08));
  for(const x of[-.22,.22])root.add(box(.05,.8,.05,MAT.wood,x,.85,-.3));
  root.add(box(.5,.08,.04,MAT.wood,0,1.22,-.3));
  for(const y of[.75,.95])root.add(box(.46,.05,.03,MAT.wood,0,y,-.3));
  for(const[x,z]of[[-.22,-.29],[.22,-.29],[-.22,.12],[.22,.12]])root.add(cyl(.022,.019,.46,MAT.wood,x,.23,z,8));
  root.children.slice(n0).forEach(o=>o.userData.chair=true);
}
function buildChar(sp){
  if(sp.model&&typeof RIG!=='undefined'&&RIG.protos[sp.id])return buildRigChar(sp);
  const c={sp,root:new THREE.Group(),eyes:[],brows:[],jaw:new THREE.Group(),phase:Math.random()*6,pouch:null,
    a:{blink:2+Math.random()*3,blinking:0,talk:0,tell:0,tellType:null,lean:0,leanT:0,raise:0,flinch:0,laugh:0,dead:false,
       reach:0,grab:0,mood:'neutral',moodT:0,idle:3+Math.random()*4,idleType:null,idleT:0,lid:-.4,brow:0,browY:0,pup:1}};
  const coat=rimify(M('#ffffff',{map:clothTex(sp.coat),roughness:.85,envMapIntensity:.12}),.08);
  const acc=M(sp.accent,{metalness:.6,roughness:.35,envMapIntensity:.6});
  seatedChair(c.root);
  const body=new THREE.Group();body.position.set(0,.5,-.08);c.root.add(body);c.body=body;
  const torso=bodyPart(sp);body.add(torso);c.torso=torso;
  for(let k=0;k<3;k++)body.add(sph(.011,acc,.045+k*.012,.15+k*.07,.15-k*.004,12));
  const belt=torus(.19,.016,M('#2a1a10',{roughness:.5}),0,.055,.0);belt.rotation.x=Math.PI/2;belt.scale.set(1,.8,1);body.add(belt);
  body.add(box(.045,.035,.012,MAT.brass,0,.055,.155));

  c.armL=makeArm(-1,sp,coat,acc);c.armR=makeArm(1,sp,coat,acc);body.add(c.armL.sh,c.armR.sh);
  if(sp.id==='raccoon'){const tm=M('#ffffff',{map:stripeTex('#2a2a2e','#8a8a92',10),roughness:.9});
    body.add(taperTube([new THREE.Vector3(.1,.05,-.2),new THREE.Vector3(.3,0,-.28),new THREE.Vector3(.42,-.12,-.18),new THREE.Vector3(.45,-.3,0)],.07,.55,tm,32))}
  if(sp.id==='otter')body.add(taperTube([new THREE.Vector3(.08,.0,-.2),new THREE.Vector3(.28,-.06,-.25),new THREE.Vector3(.38,-.2,-.1),new THREE.Vector3(.4,-.38,.08)],.065,.8,plainSkin(sp),28));
  const head=new THREE.Group();head.position.set(0,.63,.035);head.rotation.order='YXZ';body.add(head);c.head=head;head.add(c.jaw);
  HEADS[sp.id](head,c,sp);
  if(sp.hat==='neckerchief')HATS.neckerchief(head,0,sp,body);
  else if(HATS[sp.hat])HATS[sp.hat](hatGroup(head,HAT_FIT[sp.id]),0,sp,body);
  if(sp.female){const ch=torus(.072,.009,M(sp.id==='toad'?'#efe8dc':'#141012',{roughness:sp.id==='toad'?.25:.6,envMapIntensity:.6}),0,.6,.025);ch.rotation.x=Math.PI/2-.15;body.add(ch);
    body.add(sph(.014,M('#e0b23c',{metalness:.9,roughness:.25}),0,.585,.1,12))}
  // the fan of cards sits in the left paw; its pivot follows the hand every frame
  const fanPivot=new THREE.Group();body.add(fanPivot);const fan=new THREE.Group();fan.position.set(0,.06,0);fanPivot.add(fan);fanPivot.rotation.x=-.35;c.fanPivot=fanPivot;c.fan=fan;
  c.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  c.HQ={L:new THREE.Quaternion(),R:new THREE.Quaternion(),t:new THREE.Quaternion()};
  pose(c);return c;
}
const _T=new THREE.Vector3(),_F=new THREE.Vector3(),_P=new THREE.Vector3(),_qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),ANCHOR=new THREE.Vector3(0,-.062,.03);
function blendPose(A,B,k,T,F,P){T.lerpVectors(A.T,B.T,k);F.lerpVectors(A.F,B.F,k);P.lerpVectors(A.P,B.P,k)}
const _LT=new THREE.Vector3(),_LF=new THREE.Vector3(),_LP=new THREE.Vector3();
function ease3(st,T,F,P,k){if(!st.T){st.T=T.clone();st.F=F.clone();st.P=P.clone();return}
  st.T.lerp(T,k);st.F.lerp(F,k).normalize();st.P.lerp(P,k).normalize()}
function pose(c,dt){
  const a=c.a,t=performance.now()/1000,rub=a.idleType==='rub'&&a.idleT>0?Math.sin(t*11)*.03:0,br=Math.sin(t*1.7+c.phase)*.004;
  const k=dt?1-Math.exp(-dt*10):1;c.sm=c.sm||{L:{},R:{}};let lg=2,rg=0;
  if(c.custom){const o=c.custom(c,t);_LT.copy(o.L.T);_LF.copy(o.L.F);_LP.copy(o.L.P);_T.copy(o.R.T);_F.copy(o.R.F);_P.copy(o.R.P);lg=o.L.g?1:0;rg=o.R.g?1:0}
  else{
    // left paw holds the fan, with a slow breathing drift and a small turn when glancing at the cards
    const look=a.idleType==='cards'&&a.idleT>0?1:0;
    _LT.copy(POSE.holdL.T);_LT.y+=br+look*.035+Math.sin(t*.7+c.phase)*.006;_LT.x+=rub+Math.sin(t*.53+c.phase)*.006;_LT.z-=look*.03;
    _LF.copy(POSE.holdL.F);_LP.copy(POSE.holdL.P);
    // Liar's Dice: no cards to hold, so the left paw rests on the table like the right one
    if(typeof S!=='undefined'&&S.mode==='dice'){_LT.copy(POSE.restL.T);_LT.y+=br;_LF.copy(POSE.restL.F);_LP.copy(POSE.restL.P);lg=0}
    // right paw: rest -> grab from the fan -> reach to the pile -> up with the revolver
    blendPose(POSE.restR,POSE.grabR,a.grab||0,_T,_F,_P);
    if(a.reach>0){_T.lerp(POSE.reachR.T,a.reach);_F.lerp(POSE.reachR.F,a.reach);_P.lerp(POSE.reachR.P,a.reach)}
    if(a.raise>0){_T.lerp(POSE.raiseR.T,a.raise);_F.lerp(POSE.raiseR.F,a.raise);_P.lerp(POSE.raiseR.P,a.raise)}
    _T.x-=rub;_T.y+=Math.sin(t*.9+c.phase*2)*.004;
    rg=a.raise>.3||(a.grab||0)>.55||(a.reach||0)>.2?1:0;
  }
  ease3(c.sm.L,_LT,_LF,_LP,k);ease3(c.sm.R,_T,_F,_P,a.raise>.5?Math.min(1,k*1.4):k);
  if(c.rig){ikBones(c,c.armL,c.sm.L.T,POLE_L,handQ(c.sm.L.F,c.sm.L.P,c.HQ.L));ikBones(c,c.armR,c.sm.R.T,POLE_R,handQ(c.sm.R.F,c.sm.R.P,c.HQ.R));
    if(lg===2){c.armL.paw.localToWorld(_T.copy(ANCHOR));c.body.worldToLocal(_T);c.fanPivot.position.copy(_T)}return}
  ikArm(c.armL,c.sm.L.T,POLE_L,handQ(c.sm.L.F,c.sm.L.P,c.HQ.L));
  ikArm(c.armR,c.sm.R.T,POLE_R,handQ(c.sm.R.F,c.sm.R.P,c.HQ.R));
  c.armR.grip.visible=!!rg;c.armR.rest.visible=!rg;
  if(c.armL.fanH)c.armL.fanH.visible=lg===2;c.armL.grip.visible=lg===1;c.armL.rest.visible=lg===0;
  if(lg===2){c.body.updateMatrixWorld(true);c.armL.paw.localToWorld(_T.copy(ANCHOR));c.body.worldToLocal(_T);c.fanPivot.position.copy(_T)}
}
function setMood(c,m,sec){if(!c||c.a.dead)return;c.a.mood=m;c.a.moodT=sec||2.5}
const MOODS={
  neutral:{lid:-.4,brow:0,browY:0,pup:1},angry:{lid:-.1,brow:.5,browY:-.012,pup:.85},scared:{lid:-1,brow:-.45,browY:.02,pup:.6},
  smug:{lid:-.05,brow:-.1,browY:0,pup:1,asym:1},happy:{lid:-.3,brow:-.3,browY:.012,pup:1.1},sad:{lid:-.18,brow:-.55,browY:0,pup:1}
};
const IDLES={crow:'tilt',toad:'croak',walrus:'harrumph',raccoon:'rub',otter:'wiggle',goat:'chew',cat:'tilt'};
const _v=new THREE.Vector3();
function charUpdate(c,t,dt,target){
  if(c.rig)return rigCharUpdate(c,t,dt,target);
  const a=c.a,k=1-Math.exp(-dt*12),ks=1-Math.exp(-dt*4);
  c.body.position.y=.5+Math.sin(t*1.7+c.phase)*.004;c.torso.scale.x=1+Math.sin(t*1.7+c.phase)*.006;
  a.moodT-=dt;if(a.moodT<0)a.mood='neutral';
  const md=MOODS[a.dead?'neutral':a.mood];
  a.idle-=dt;a.idleT-=dt;
  if(a.idle<0&&!a.dead&&a.raise<.01){a.idle=5+Math.random()*7;a.idleType=Math.random()<.65?IDLES[c.sp.id]:'cards';a.idleT=a.idleType==='chew'?2.2:a.idleType==='croak'?1.4:1.1;
    if(typeof charSound==='function')charSound(c,a.idleType)}
  const idling=a.idleT>0?a.idleType:null;
  a.blink-=dt;
  if(a.blink<0){a.blinking=.12;a.blink=a.tellType==='blink'&&a.tell>0?.16:2+Math.random()*3.5}
  a.blinking-=dt;
  const lidT=a.dead||a.blinking>0?1.45:md.lid;a.lid+=(lidT-a.lid)*(a.blinking>0?.6:k);
  a.brow+=(md.brow-a.brow)*k;a.browY+=(md.browY-a.browY)*k;a.pup+=(md.pup-a.pup)*k;
  c.eyes.forEach(e=>{e.lid.rotation.x=a.lid;e.pup.scale.set(e.ps[0]*a.pup,e.ps[1]*a.pup,e.ps[2])});
  c.brows.forEach(b=>{b.m.rotation.z=b.s*a.brow;b.m.position.y=b.y0+a.browY+(md.asym&&b.s<0?.014:0)});
  a.talk-=dt;a.laugh-=dt;
  let jw=0;if(a.talk>0||a.laugh>0)jw=Math.abs(Math.sin(t*(a.laugh>0?22:15)))*.3;
  if(idling==='chew')jw=(Math.sin(t*9)*.5+.5)*.12;if(idling==='harrumph')jw=Math.sin(Math.min(1,(1.1-a.idleT)/1.1)*Math.PI)*.18;
  c.jaw.rotation.x+=(jw*(c.sp.id==='toad'?.6:1)-c.jaw.rotation.x)*.5;
  if(c.pouch){const s=idling==='croak'?1+Math.max(0,Math.sin((1.4-a.idleT)*Math.PI*3))*.7:1;c.pouch.scale.copy(c.pouch.userData.s0).multiplyScalar(s)}
  a.tell-=dt;
  let yaw=0,pitch=0,roll=0;
  if(target&&!a.dead){_v.copy(target);c.root.worldToLocal(_v);yaw=clamp(Math.atan2(_v.x,_v.z),-1,1);pitch=clamp(-Math.atan2(_v.y-1.3,Math.hypot(_v.x,_v.z))*.6,-.3,.35)}
  if(idling==='cards'){yaw=-.15;pitch=.45}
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
  a.flinch-=dt;
  const lt=a.dead?1:a.flinch>0?-.22:a.leanT+(idling==='wiggle'?Math.sin(t*6)*.04:0);
  a.lean+=(lt-a.lean)*(a.dead?1-Math.exp(-dt*2.5):ks);c.body.rotation.x=a.lean;
  pose(c,dt);
  if(c.gun&&c.holdGun){c.armR.paw.localToWorld(c.gun.position.set(0,-.07,.03));c.head.getWorldPosition(_v);_v.y+=.15;c.gun.lookAt(_v)}
}
function placeChar(c,seat){c.root.position.set(seat[0],0,seat[1]);c.root.lookAt(0,0,0);scene.add(c.root)}
function headPos(c,out){c.head.getWorldPosition(out);out.y+=.15;return out}

/* ---------- first-person paws ---------- */
// L: the group origin is where the fan pivots; the palm sits just behind the cards and the thumb presses on the front.
// R: a pinching hand that comes in to take cards and throw them.
const FP_ANCHOR=new THREE.Vector3(0,-.062,.028);
function buildPaws(sp){
  const coat=rimify(M('#ffffff',{map:clothTex(sp.coat),roughness:.85}),.08),acc=M(sp.accent,{metalness:.5,roughness:.4});
  const make=(s,variant,F,Pn)=>{const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);
    const hm=handPart(sp,s,variant);inner.add(hm);
    const sl=sleeve(.36,.034,.046,plainSkin(sp));sl.rotation.x=Math.PI;inner.add(sl);
    const shirt=rimify(M('#ffffff',{map:clothTex(sp.shirt||'#d9cfb8'),roughness:.9}),.08);const roll=torus(.05,.018,shirt,0,.42,0);roll.rotation.x=Math.PI/2;inner.add(roll);
    handQ(F,Pn,inner.quaternion);
    if(variant===2)inner.position.copy(FP_ANCHOR).applyQuaternion(inner.quaternion).negate();
    g.scale.setScalar(.6);return g};
  return{L:make(-1,2,new THREE.Vector3(.38,1,0),new THREE.Vector3(0,0,1)),R:make(1,1,new THREE.Vector3(-.35,1,-.25),new THREE.Vector3(0,0,-1))};
}
// sculpting takes a moment per character; do it ahead of time, one part per frame
function prewarmChars(list){let i=0;const next=()=>{if(i>=list.length)return;const sp=list[i++];try{const c=buildChar(sp);buildPaws(sp)}catch(e){console.error(e)}setTimeout(next,30)};setTimeout(next,50)}
