// scene.js: renderer, post-processing, the tavern room, props, cards and revolvers
const $=id=>document.getElementById(id);
// Timers that keep their pace in a background tab: browsers slow a hidden page's own timers (to once a
// minute after a while), which froze the game for everyone when the host's window was behind another one.
// A small worker keeps the clock instead.
const TICK=(()=>{let w=null,n=0;const cb=new Map();
  try{w=new Worker(URL.createObjectURL(new Blob(["const t={};onmessage=e=>{const d=e.data;if(d.c==='t')t[d.id]=setTimeout(()=>{delete t[d.id];postMessage(d.id)},d.ms);else if(d.c==='i')t[d.id]=setInterval(()=>postMessage(d.id),d.ms)}"],{type:'text/javascript'})));
    w.onmessage=e=>{const f=cb.get(e.data);if(!f)return;if(f.once)cb.delete(e.data);try{f.fn()}catch(err){console.error(err)}};w.onerror=()=>{w=null}}catch(e){w=null}
  return{timeout(fn,ms){if(!w)return setTimeout(fn,ms);const id=++n;cb.set(id,{fn,once:true});w.postMessage({c:'t',id,ms:Math.max(0,ms|0)})},
    interval(fn,ms){if(!w)return setInterval(fn,ms);const id=++n;cb.set(id,{fn});w.postMessage({c:'i',id,ms})}}})();
const sleep=ms=>new Promise(r=>TICK.timeout(r,ms));
const rnd=n=>Math.floor(Math.random()*n);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,k)=>a+(b-a)*k;
const MOBILE=matchMedia('(pointer:coarse)').matches;

/* ---------- renderer ---------- */
const canvas=$('c');
const R=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio||1,MOBILE?1.5:2));
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;
R.outputEncoding=THREE.sRGBEncoding;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.0;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x070403);
scene.fog=new THREE.FogExp2(0x0e0604,.1);
const cam=new THREE.PerspectiveCamera(60,1,.05,30);scene.add(cam);
const pmrem=new THREE.PMREMGenerator(R);
scene.environment=pmrem.fromScene(new THREE.RoomEnvironment(),.04).texture;

/* ---------- post-processing: bloom + film grade ---------- */
const composer=new THREE.EffectComposer(R);
composer.addPass(new THREE.RenderPass(scene,cam));
const bloom=new THREE.UnrealBloomPass(new THREE.Vector2(256,256),.38,.5,.86);
composer.addPass(bloom);
const grade=new THREE.ShaderPass({
  uniforms:{tDiffuse:{value:null},time:{value:0},danger:{value:0},fade:{value:0},flash:{value:0}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float time,danger,fade,flash;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 c=vUv-.5;float d=length(c);
    vec3 col;col.r=texture2D(tDiffuse,vUv+c*.006*d).r;col.g=texture2D(tDiffuse,vUv).g;col.b=texture2D(tDiffuse,vUv-c*.006*d).b;
    col=pow(max(col,0.),vec3(1./2.2));
    col*=vec3(1.1,.97,.84);col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.08);
    float v=smoothstep(.9,.2,d*(1.+danger*.9));
    col*=mix(.28,1.,v);
    col=mix(col,vec3(.55,.03,.02)*length(col)*1.4,danger*(1.-v)*.85);
    col+=(h(vUv*vec2(1733.,977.)+fract(time))-.5)*.05;
    col=mix(col,vec3(1.,.95,.85),flash);
    col*=1.-fade;
    gl_FragColor=vec4(col,1.);}`
});
composer.addPass(grade);

/* ---------- helpers ---------- */
function M(c,o){return new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,envMapIntensity:.18},o||{}))}
function sh(o){o.castShadow=o.receiveShadow=true;return o}
function mesh(geo,mat,x,y,z){const o=sh(new THREE.Mesh(geo,mat));o.position.set(x||0,y||0,z||0);return o}
function box(w,h,d,m,x,y,z){return mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z)}
function cyl(rt,rb,h,m,x,y,z,seg){return mesh(new THREE.CylinderGeometry(rt,rb,h,seg||20),m,x,y,z)}
function sph(r,m,x,y,z,seg){return mesh(new THREE.SphereGeometry(r,seg||24,Math.round((seg||24)*.7)),m,x,y,z)}
function cone(r,h,m,x,y,z,seg){return mesh(new THREE.ConeGeometry(r,h,seg||16),m,x,y,z)}
function torus(r,t,m,x,y,z,arc){return mesh(new THREE.TorusGeometry(r,t,10,32,arc||Math.PI*2),m,x,y,z)}
function limb(a,b,r,m){const d=new THREE.Vector3().subVectors(b,a);const o=sh(new THREE.Mesh(new THREE.CylinderGeometry(r,r*.85,d.length(),12),m));
  o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o}
function canvasTex(w,h,draw,rep,srgb){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(srgb!==false)t.encoding=THREE.sRGBEncoding;t.anisotropy=R.capabilities.getMaxAnisotropy();
  if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const TCACHE={};
function furTex(base){const k='f'+base;return TCACHE[k]||(TCACHE[k]=canvasTex(256,256,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<3200;i++){x.strokeStyle=Math.random()<.5?'rgba(255,255,255,.06)':'rgba(0,0,0,.11)';x.lineWidth=1+Math.random()*.8;
    const X=Math.random()*w,Y=Math.random()*h,a=Math.PI/2+Math.random()*.7-.35;x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*7,Y+Math.sin(a)*7);x.stroke()}},[2,2]))}
function clothTex(base){const k='c'+base;return TCACHE[k]||(TCACHE[k]=canvasTex(128,128,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=3){x.fillStyle='rgba(0,0,0,.08)';x.fillRect(i,0,1,h);x.fillStyle='rgba(255,255,255,.04)';x.fillRect(0,i,w,1)}
  for(let i=0;i<500;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.08})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}},[4,4]))}
function woodTex(base,rep,vertical){return canvasTex(512,512,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<10;i++){const y=i*h/10;x.fillStyle=`rgba(${Math.random()<.5?'255,210,160':'0,0,0'},${Math.random()*.12})`;x.fillRect(0,y,w,h/10);
    x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,y,w,2);const off=Math.random()*w;x.fillRect(off,y,2,h/10)}
  for(let i=0;i<260;i++){x.strokeStyle=`rgba(0,0,0,${Math.random()*.16})`;x.lineWidth=1;x.beginPath();const y=Math.random()*h;x.moveTo(0,y);
    x.bezierCurveTo(w*.33,y+Math.random()*8-4,w*.66,y+Math.random()*8-4,w,y);x.stroke()}
  for(let i=0;i<6;i++){const X=Math.random()*w,Y=Math.random()*h;x.strokeStyle='rgba(0,0,0,.3)';for(let r=2;r<12;r+=3){x.beginPath();x.ellipse(X,Y,r*2.2,r*.8,0,0,7);x.stroke()}}
  if(vertical){/* rotate via texture */}},rep)}
function noiseTex(base,amt,rep){return canvasTex(256,256,(x,w,h)=>{x.fillStyle=base;x.fillRect(0,0,w,h);
  for(let i=0;i<9000;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'0,0,0'},${Math.random()*amt})`;x.fillRect(Math.random()*w,Math.random()*h,1.5,1.5)}},rep)}

/* ---------- materials ---------- */
const MAT={
  // flagstones with soft joints: no thin high-contrast lines, so nothing shimmers in the distance
  floor:M('#ffffff',{map:canvasTex(1024,1024,(x,w,h)=>{x.fillStyle='#2a1c14';x.fillRect(0,0,w,h);
    const rows=4;let y=0;for(let r=0;r<rows;r++){const rh=h/rows;let xx=-(r%2)*w/6;while(xx<w){const sw=w/3*(.7+Math.random()*.5);
      const g=x.createLinearGradient(xx,y,xx+sw,y+rh);const base=58+Math.random()*22;g.addColorStop(0,`rgb(${base+18},${base},${base-14})`);g.addColorStop(1,`rgb(${base+6},${base-10},${base-24})`);
      x.fillStyle=g;rr(x,xx+6,y+6,sw-12,rh-12,22);x.fill();xx+=sw}y+=rh}
    x.filter='blur(6px)';x.globalAlpha=.5;x.drawImage(x.canvas,0,0);x.filter='none';x.globalAlpha=1;
    for(let i=0;i<9000;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,220,190':'0,0,0'},${Math.random()*.05})`;x.fillRect(Math.random()*w,Math.random()*h,3,3)}},[4,4]),roughness:.85,envMapIntensity:.1}),
  wall:M('#ffffff',{map:woodTex('#3a1a10',[4,1.5]),roughness:.85}),
  wood:M('#ffffff',{map:woodTex('#5e2a16',[1,1]),roughness:.6}),
  polish:M('#ffffff',{map:woodTex('#6e3018',[3,.3]),roughness:.35,envMapIntensity:.45}),
  felt:M('#ffffff',{map:canvasTex(512,512,(x,w,h)=>{const g=x.createRadialGradient(w/2,h/2,40,w/2,h/2,w*.6);g.addColorStop(0,'#16573d');g.addColorStop(1,'#0b3a28');x.fillStyle=g;x.fillRect(0,0,w,h);
    for(let i=0;i<26000;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'0,0,0'},${Math.random()*.07})`;x.fillRect(Math.random()*w,Math.random()*h,1.4,1.4)}
    for(let i=0;i<14;i++){x.fillStyle='rgba(0,0,0,.05)';x.beginPath();x.ellipse(Math.random()*w,Math.random()*h,20+Math.random()*50,10+Math.random()*30,Math.random()*3,0,7);x.fill()}}),roughness:.97,envMapIntensity:.05}),
  brass:M('#c9973a',{metalness:.9,roughness:.32,envMapIntensity:.9}),
  iron:M('#2a2826',{metalness:.7,roughness:.45,envMapIntensity:.6}),
  steel:M('#5d6268',{metalness:.9,roughness:.3,envMapIntensity:.45}),
  grip:M('#3e2312',{roughness:.5,envMapIntensity:.2}),
  pewter:M('#8f8a80',{metalness:.8,roughness:.35,envMapIntensity:.7}),
  foam:M('#f1e6cf',{roughness:.9}),
  black:M('#141216',{roughness:.6}),
  white:M('#efe9dd',{roughness:.6})
};
MAT.wall.map.rotation=Math.PI/2;MAT.wall.map.center.set(.5,.5);

/* ---------- the room ---------- */
// DECOR holds the tavern around the table. At an online table it is turned so each player sees the room
// from the seat they really sit in (the table layer itself always puts you at the near side).
const DECOR=new THREE.Group();scene.add(DECOR);
const room=new THREE.Group();DECOR.add(room);
{
  const fl=new THREE.Mesh(new THREE.PlaneGeometry(12,12),MAT.floor);fl.rotation.x=-Math.PI/2;fl.receiveShadow=true;room.add(fl);
  // the wall box reaches below the floor: its bottom face used to sit exactly on the floor and the two fought (flicker)
  const walls=new THREE.Mesh(new THREE.BoxGeometry(10,4,10),MAT.wall);walls.material=MAT.wall.clone();walls.material.side=THREE.BackSide;walls.position.y=1.6;walls.receiveShadow=true;room.add(walls);
  for(let i=-2;i<=2;i++)room.add(box(10,.22,.26,MAT.wood,0,3.45,i*2));
  for(const x of[-4.85,4.85])for(const z of[-4.85,4.85])room.add(box(.26,3.6,.26,MAT.wood,x,1.8,z));
  // rug
  const rug=new THREE.Mesh(new THREE.CircleGeometry(2.4,48),M('#ffffff',{map:canvasTex(512,512,(x,w,h)=>{x.fillStyle='#4a1512';x.fillRect(0,0,w,h);
    x.strokeStyle='#b5822c';x.lineWidth=10;for(const r of[240,200,120]){x.beginPath();x.arc(w/2,h/2,r,0,7);x.stroke()}
    x.lineWidth=4;for(let a=0;a<24;a++){const t=a/24*Math.PI*2;x.beginPath();x.moveTo(w/2+Math.cos(t)*130,h/2+Math.sin(t)*130);x.lineTo(w/2+Math.cos(t)*195,h/2+Math.sin(t)*195);x.stroke()}
    for(let i=0;i<6000;i++){x.fillStyle=`rgba(0,0,0,${Math.random()*.15})`;x.fillRect(Math.random()*w,Math.random()*h,2,2)}}),roughness:1}));
  rug.rotation.x=-Math.PI/2;rug.position.y=.02;rug.receiveShadow=true;room.add(rug);
  // window with moonlight on the left wall
  const win=new THREE.Group();win.position.set(-4.93,1.9,-.6);win.rotation.y=Math.PI/2;room.add(win);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(1.4,1.1),new THREE.MeshBasicMaterial({color:0x2a4c86}));win.add(glass);
  const moon=new THREE.Mesh(new THREE.CircleGeometry(.12,24),new THREE.MeshBasicMaterial({color:0xdfe8ff}));moon.position.set(.35,.25,.012);win.add(moon);
  win.add(box(1.55,.08,.1,MAT.wood,0,.58,0),box(1.55,.08,.1,MAT.wood,0,-.58,0),box(.08,1.2,.1,MAT.wood,-.73,0,0),box(.08,1.2,.1,MAT.wood,.73,0,0),box(.05,1.1,.06,MAT.wood,0,0,0),box(1.4,.05,.06,MAT.wood,0,0,0));
  const moonL=new THREE.DirectionalLight(0x7f9fe0,.35);moonL.position.set(-6,3.5,-.6);moonL.target.position.set(0,.8,0);room.add(moonL,moonL.target);
  // bar counter and back shelf
  room.add(box(5.2,1.05,.6,MAT.polish,0,.525,-4.1),box(5.4,.06,.75,MAT.polish,0,1.08,-4.1));
  for(const y of[1.45,2.0,2.55])room.add(box(4.2,.05,.32,MAT.wood,0,y,-4.82));
  const gl=[['#1f6d3a',.8],['#7a3a10',.85],['#b08a2a',.7],['#2c4f78',.8],['#6d1f2a',.85]].map(([c,o])=>M(c,{roughness:.12,metalness:.1,envMapIntensity:.55,transparent:true,opacity:Math.min(.95,o+.12)}));
  for(let i=0;i<33;i++){const y=[1.45,2.0,2.55][i%3],hgt=.18+Math.random()*.16,x=-1.95+Math.floor(i/3)*.39+Math.random()*.05,m=gl[rnd(5)];
    room.add(cyl(.045,.05,hgt,m,x,y+.025+hgt/2,-4.8,14));room.add(cyl(.014,.024,.09,m,x,y+.025+hgt+.045,-4.8,10))}
  // ship's wheel and life ring
  const wheel=new THREE.Group();wheel.position.set(0,3.0,-4.92);room.add(wheel);
  wheel.add(torus(.42,.035,MAT.polish),torus(.1,.05,MAT.polish));
  for(let k=0;k<8;k++){const a=k/8*Math.PI*2,s=cyl(.018,.018,.62,MAT.polish,Math.cos(a)*.31,Math.sin(a)*.31,0,8);s.rotation.z=a+Math.PI/2;wheel.add(s);
    const hd=cyl(.025,.02,.14,MAT.polish,Math.cos(a)*.56,Math.sin(a)*.56,0,8);hd.rotation.z=a+Math.PI/2;wheel.add(hd)}
  const ringTex=canvasTex(256,32,(x,w,h)=>{for(let k=0;k<8;k++){x.fillStyle=k%2?'#efe6d4':'#b8322a';x.fillRect(k*w/8,0,w/8,h)}});
  const ring=torus(.36,.09,M('#ffffff',{map:ringTex,roughness:.6}),4.9,1.9,1.8);ring.rotation.y=Math.PI/2;room.add(ring);
  // barrels and crates
  for(const[x,z]of[[-4.1,-3.5],[-3.4,-4.0],[4.0,-3.4],[4.1,3.0],[-4.1,3.2]]){
    const b=new THREE.Group();b.position.set(x,0,z);b.rotation.y=Math.random()*6;room.add(b);
    const prof=[];for(let k=0;k<=10;k++){const t=k/10;prof.push(new THREE.Vector2(.34+Math.sin(t*Math.PI)*.07,t*.95))}
    b.add(sh(new THREE.Mesh(new THREE.LatheGeometry(prof,24),MAT.wood)));b.add(cyl(.34,.34,.02,MAT.wood,0,.945,0));
    for(const y of[.12,.4,.6,.85]){const t=torus(.345+Math.sin(y/.95*Math.PI)*.07,.012,MAT.iron,0,y,0);t.rotation.x=Math.PI/2;b.add(t)}}
  for(const[x,z,s]of[[3.4,-4.2,.55],[3.9,-4.3,.4],[-4.2,1.6,.5]]){const c=box(s,s,s,MAT.wood,x,s/2,z);c.rotation.y=Math.random();room.add(c)}
}

/* ---------- the table ---------- */
// the card table and what lies on it: kept apart from the room, which can be swapped for the tavern model
const TABLE_G=new THREE.Group();scene.add(TABLE_G);
const TABLE_Y=.8,TABLE_R=.95;// a smaller, cozier table (it was 1.15)
{
  const topTex=canvasTex(1024,1024,(x,w,h)=>{
    x.fillStyle='#6a2c17';x.fillRect(0,0,w,h);const pw=w/7;
    for(let i=0;i<7;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,190,140':'40,10,0'},${.05+Math.random()*.1})`;x.fillRect(i*pw,0,pw,h);
      for(let k=0;k<70;k++){x.strokeStyle=`rgba(30,8,0,${.05+Math.random()*.15})`;x.lineWidth=1+Math.random()*1.5;const X=i*pw+Math.random()*pw;x.beginPath();x.moveTo(X,0);
        x.bezierCurveTo(X+Math.random()*10-5,h*.33,X+Math.random()*10-5,h*.66,X+Math.random()*6-3,h);x.stroke()}
      x.fillStyle='rgba(15,4,0,.75)';x.fillRect(i*pw,0,3,h)}
    for(let k=0;k<160;k++){x.strokeStyle=`rgba(255,210,170,${Math.random()*.12})`;x.lineWidth=1;const X=Math.random()*w,Y=Math.random()*h,a=Math.random()*6.28,l=10+Math.random()*60;
      x.beginPath();x.moveTo(X,Y);x.lineTo(X+Math.cos(a)*l,Y+Math.sin(a)*l);x.stroke()}
    const g=x.createRadialGradient(w/2,h/2,w*.2,w/2,h/2,w*.52);g.addColorStop(0,'rgba(255,200,150,.07)');g.addColorStop(1,'rgba(0,0,0,.25)');x.fillStyle=g;x.fillRect(0,0,w,h);
    for(let k=0;k<6;k++){x.strokeStyle='rgba(20,5,0,.18)';x.lineWidth=3;x.beginPath();x.arc(Math.random()*w,Math.random()*h,18+Math.random()*10,0,7);x.stroke()}});
  MAT.felt=M('#ffffff',{map:topTex,roughness:.48,envMapIntensity:.35});
  TABLE_G.add(cyl(TABLE_R,TABLE_R,.05,MAT.felt,0,TABLE_Y-.025,0,72));
  const rim=torus(TABLE_R+.02,.06,MAT.polish,0,TABLE_Y-.01,0);rim.rotation.x=Math.PI/2;rim.geometry=new THREE.TorusGeometry(TABLE_R+.02,.06,20,120);TABLE_G.add(rim);
  const inlay=torus(.42,.006,MAT.brass,0,TABLE_Y+.003,.05);inlay.rotation.x=Math.PI/2;inlay.geometry=new THREE.TorusGeometry(.42,.006,6,96);inlay.receiveShadow=true;TABLE_G.add(inlay);
  TABLE_G.add(cyl(TABLE_R+.03,TABLE_R-.05,.12,MAT.polish,0,TABLE_Y-.11,0,72));
  const prof=[[.08,0],[.42,0],[.42,.05],[.2,.1],[.13,.25],[.11,.55],[.16,.62],[.16,.68],[0,.68]].map(([r,y])=>new THREE.Vector2(r,y));
  TABLE_G.add(sh(new THREE.Mesh(new THREE.LatheGeometry(prof,32),MAT.polish)));
  // props: mugs and coins between the seats
  const mug=(x,z)=>{const g=new THREE.Group();g.position.set(x,TABLE_Y,z);g.rotation.y=Math.random()*6;
    g.add(cyl(.045,.04,.12,MAT.pewter,0,.06,0),cyl(.041,.041,.012,MAT.foam,0,.115,0));const h=torus(.035,.008,MAT.pewter,.05,.06,0,Math.PI);h.rotation.z=-Math.PI/2;g.add(h);TABLE_G.add(g)};
  const coins=(x,z)=>{for(let k=0;k<4+rnd(5);k++)TABLE_G.add(cyl(.022,.022,.006,MAT.brass,x+(Math.random()-.5)*.006,TABLE_Y+.003+k*.0065,z,20))};
  mug(.58,.58);mug(-.61,-.56);coins(-.57,.58);coins(.6,-.56);coins(-.53,.63);
  const ash=cyl(.06,.05,.025,MAT.iron,.67,TABLE_Y+.012,-.45);TABLE_G.add(ash);
}

/* ---------- lamp, light cone and dust ---------- */
const LAMP_Y=2.35;
const LAMP_G=new THREE.Group();scene.add(LAMP_G);// the hanging lamp's metalwork (the tavern's chandelier replaces it)
const spot=new THREE.SpotLight(0xffb36a,3.3,9,.82,.7,1.3);spot.position.set(0,LAMP_Y-.05,0);spot.target.position.set(0,TABLE_Y,0);
spot.castShadow=true;spot.shadow.mapSize.set(MOBILE?1024:2048,MOBILE?1024:2048);spot.shadow.bias=-.0004;spot.shadow.normalBias=.02;spot.shadow.radius=3;scene.add(spot,spot.target);
const fill=new THREE.PointLight(0xff9a50,.28,6,2);fill.position.set(0,1.6,0);scene.add(fill);
scene.add(new THREE.HemisphereLight(0xffc890,0x1a0804,.13));
{
  for(let y=LAMP_Y+.2;y<3.45;y+=.07){const l=torus(.02,.006,MAT.iron,0,y,0);l.rotation.y=(y*14)%2>1?Math.PI/2:0;l.castShadow=false;LAMP_G.add(l)}
  const prof=[[.05,.22],[.1,.2],[.22,.08],[.36,-.04],[.38,-.06]].map(([r,y])=>new THREE.Vector2(r,y));
  const shade=mesh(new THREE.LatheGeometry(prof,32),M('#3d4a2c',{metalness:.6,roughness:.4,side:THREE.DoubleSide,envMapIntensity:.6}),0,LAMP_Y,0);shade.castShadow=false;LAMP_G.add(shade);
  const bulb=new THREE.Mesh(new THREE.SphereGeometry(.07,20,14),new THREE.MeshBasicMaterial({color:0xfff0c8}));bulb.position.y=LAMP_Y-.02;LAMP_G.add(bulb);
}
const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{col:{value:new THREE.Color(0xffb766)},str:{value:.11}},
  vertexShader:`varying float vH;varying vec3 vN;varying vec3 vV;void main(){vH=position.y/1.55+.5;vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vN=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform vec3 col;uniform float str;varying float vH;varying vec3 vN;varying vec3 vV;void main(){float f=pow(abs(dot(normalize(vN),normalize(vV))),2.);gl_FragColor=vec4(col*str*f*(.25+.75*vH),1.);}`});
const beam=new THREE.Mesh(new THREE.ConeGeometry(TABLE_R,1.55,48,1,true),beamMat);beam.position.y=TABLE_Y+.775;scene.add(beam);
const dust=(()=>{const n=MOBILE?160:320,p=new Float32Array(n*3);for(let i=0;i<n;i++){const a=Math.random()*6.28,r=Math.sqrt(Math.random())*1;p[i*3]=Math.cos(a)*r;p[i*3+1]=TABLE_Y+.1+Math.random()*1.4;p[i*3+2]=Math.sin(a)*r}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const tex=canvasTex(32,32,(x)=>{const gr=x.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'rgba(255,230,190,1)');gr.addColorStop(1,'rgba(255,230,190,0)');x.fillStyle=gr;x.fillRect(0,0,32,32)});
  const pts=new THREE.Points(g,new THREE.PointsMaterial({size:.011,map:tex,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffd9a8}));scene.add(pts);return pts})();
const sconces=[];
for(const[x,z,ry]of[[-4.92,-2.6,Math.PI/2],[-4.92,1.6,Math.PI/2],[4.92,-1.2,-Math.PI/2],[-1.9,-4.92,0],[1.9,-4.92,0],[-2.6,4.92,Math.PI],[.6,4.92,Math.PI]]){
  const g=new THREE.Group();g.position.set(x,1.85,z);g.rotation.y=ry;DECOR.add(g);
  g.add(box(.08,.2,.04,MAT.iron,0,0,0),box(.04,.04,.12,MAT.iron,0,-.06,.07),cyl(.03,.03,.12,MAT.white,0,.0,.12));
  const fl=new THREE.Mesh(new THREE.SphereGeometry(.022,10,8),new THREE.MeshBasicMaterial({color:0xffc070}));fl.scale.y=1.7;fl.position.set(0,.09,.12);g.add(fl);
  // only some candles cast real light (each light costs every frame, a lot on phones); the rest just glow
  let l=null;if([0,2,5].includes(sconces.length)){l=new THREE.PointLight(0xff9440,.5,4,1.6);l.position.set(0,.15,.25);g.add(l)}sconces.push({l,fl})}
const flashL=new THREE.PointLight(0xffd090,0,5,2);scene.add(flashL);
const smokeTex=canvasTex(256,256,(x,w,h)=>{for(let i=0;i<60;i++){const X=w/2+(Math.random()-.5)*w*.5,Y=h/2+(Math.random()-.5)*h*.5,R=20+Math.random()*60,g=x.createRadialGradient(X,Y,0,X,Y,R);
  g.addColorStop(0,'rgba(255,240,220,.08)');g.addColorStop(1,'rgba(255,240,220,0)');x.fillStyle=g;x.fillRect(0,0,w,h)}});
const smoke=[];
for(let i=0;i<(MOBILE?5:9);i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.4),new THREE.MeshBasicMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:.025+Math.random()*.03,color:0xc8b49a,fog:false}));
  m.position.set((Math.random()-.5)*2.6,1.05+Math.random()*.7,(Math.random()-.5)*2.6);m.userData={s:.02+Math.random()*.03,ph:Math.random()*6};m.renderOrder=2;scene.add(m);smoke.push(m)}

function sceneUpdate(t,dt){
  const a=dust.geometry.attributes.position;
  for(let i=0;i<a.count;i++){let y=a.getY(i)+dt*.02*(1+Math.sin(i))*.6;if(y>TABLE_Y+1.5)y=TABLE_Y+.1;a.setY(i,y);a.setX(i,a.getX(i)+Math.sin(t*.3+i)*dt*.01)}
  a.needsUpdate=true;
  // calm flame flicker: a few slow sines, never per-frame noise (which strobes on the floor)
  sconces.forEach((s,k)=>{const f=.92+Math.sin(t*2.3+k*3)*.03+Math.sin(t*5.1+k)*.02+Math.sin(t*.7+k*2)*.02;if(s.l)s.l.intensity=.5*f;s.fl.scale.set(f,1.7*f,f)});
  spot.intensity=3.3+Math.sin(t*2.1)*.04;flashL.intensity*=.8;
  smoke.forEach(m=>{m.quaternion.copy(cam.quaternion);m.rotateZ(m.userData.ph+t*.03);m.position.x+=Math.sin(t*m.userData.s*3+m.userData.ph)*dt*.03;m.position.y+=Math.cos(t*.2+m.userData.ph)*dt*.01});
}

/* ---------- cards ---------- */
const RANKS=['jack','queen','king','ace'];
const NAME={jack:'Jacks',queen:'Queens',king:'Kings',ace:'Aces',joker:'Joker',kraken:'Kraken'};
const LETTER={jack:'J',queen:'Q',king:'K',ace:'A',joker:'\u2605',kraken:'\u2742'};
const EMBLEM={jack:'hook',queen:'rose',king:'crown',ace:'anchor',joker:'skull',kraken:'kraken'};
const INK={jack:'#1d3f66',queen:'#a3241c',king:'#1b1410',ace:'#1b1410',joker:'#a3241c',kraken:'#0f5a55'};
function rr(x,X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath()}
function dot(x,cx,cy,r){x.beginPath();x.arc(cx,cy,r,0,Math.PI*2);x.fill()}
function drawIcon(x,r,col){
  const P=s=>new Path2D(s);
  if(r==='crown'){x.fillStyle=col||'#c8901e';x.fill(P('M5 31 7 11l8 10 5-13 5 13 8-10 2 20Z'));x.fillStyle=col||'#8a5d10';x.fillRect(5,31,30,4);x.fillStyle='#b8322a';dot(x,20,24,2.5);dot(x,13,27,1.5);dot(x,27,27,1.5)}
  if(r==='skull'){x.fillStyle=col||'#2f2926';dot(x,20,17,12);rr(x,13,24,14,10,3);x.fill();x.fillStyle='#f4ecdb';dot(x,15.5,17,3.4);dot(x,24.5,17,3.4);x.beginPath();x.moveTo(20,20);x.lineTo(18.5,23);x.lineTo(21.5,23);x.fill();x.strokeStyle='#f4ecdb';x.lineWidth=1.5;x.stroke(P('M17 30v4M20 30v4M23 30v4'))}
  if(r==='anchor'){x.strokeStyle=col||'#1d4f7a';x.lineWidth=3.4;x.lineCap='round';x.beginPath();x.arc(20,7,3.5,0,Math.PI*2);x.stroke();x.stroke(P('M20 11v24M12 16h16M7 24q2 11 13 11 11 0 13-11'))}
  if(r==='kraken'){x.fillStyle=col||'#0f5a55';dot(x,20,12,9);x.fillRect(11,12,18,6);x.strokeStyle=col||'#0f5a55';x.lineWidth=3.2;x.lineCap='round';
    for(const[a,b2,c2]of[[12,4,30],[16,10,36],[20,20,37],[24,30,36],[28,36,30]])x.stroke(P(`M${a} 17q${(b2-a)*.6} 8 ${b2-a} ${c2-17}q2 2 4 0`));
    x.fillStyle='#e8f4ef';dot(x,16,11,2.4);dot(x,24,11,2.4);x.fillStyle='#08201e';dot(x,16.5,11.5,1.2);dot(x,24.5,11.5,1.2)}
  if(r==='hook'){x.strokeStyle=col||'#3b4b5c';x.lineWidth=3.6;x.lineCap='round';x.stroke(P('M24 4v18a8 8 0 1 1-16 0v-3'));x.fillStyle=col||'#3b4b5c';dot(x,24,4,3);x.beginPath();x.moveTo(8,19);x.lineTo(4,24);x.lineTo(11,22);x.fill()}
  if(r==='rose'){x.fillStyle='#3d6b2a';x.fill(P('M19 22h2v14h-2zM20 30q-8-1-9-6q7 0 9 6zM20 28q8-1 9-6q-7 0-9 6z'));x.fillStyle=col||'#b8322a';
    for(let k=0;k<6;k++){const a=k/6*Math.PI*2;dot(x,20+Math.cos(a)*5,13+Math.sin(a)*5,5.2)}x.fillStyle='#7a1712';dot(x,20,13,4.2);x.fillStyle=col||'#c7443a';dot(x,20,13,2.2)}
  if(r==='wild'){x.fillStyle=col||'#b8322a';x.fill(P('M20 3l4.6 10.8L36 15l-8.6 7.6L30 34l-10-6-10 6 2.6-11.4L4 15l11.4-1.2Z'));x.fillStyle='#f4ecdb';dot(x,20,19,4.2);x.fillStyle='#1b1410';dot(x,20,19,2.2)}
}
const CTEX={};
function cardTex(r){
  if(CTEX[r])return CTEX[r];
  return CTEX[r]=canvasTex(384,538,(x,w,h)=>{
    x.clearRect(0,0,w,h);rr(x,2,2,w-4,h-4,30);
    if(r==='back'||r.startsWith('back:')){
      const bc=(typeof backColorsFor==='function'&&backColorsFor(r))||['#6a1712','#531009','#d9a441'];
      x.fillStyle=bc[0];x.fill();x.save();x.clip();x.strokeStyle=bc[1];x.lineWidth=9;
      for(let i=-h;i<w+h;i+=22){x.beginPath();x.moveTo(i,0);x.lineTo(i+h,h);x.stroke();x.beginPath();x.moveTo(i,h);x.lineTo(i+h,0);x.stroke()}
      x.restore();x.lineWidth=8;x.strokeStyle=bc[2];rr(x,4,4,w-8,h-8,28);x.stroke();rr(x,26,26,w-52,h-52,18);x.lineWidth=3;x.stroke();
      x.fillStyle=bc[1];dot(x,w/2,h/2,82);x.lineWidth=5;x.beginPath();x.arc(w/2,h/2,82,0,7);x.stroke();
      x.save();x.translate(w/2-66,h/2-66);x.scale(3.3,3.3);drawIcon(x,'anchor',bc[2]);x.restore();
    }else{
      const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#fbf5e8');g.addColorStop(1,'#eadfc6');x.fillStyle=g;x.fill();
      const ink=INK[r],em=EMBLEM[r];x.lineWidth=6;x.strokeStyle='#c4ae80';x.stroke();
      rr(x,46,64,w-92,h-128,14);x.lineWidth=3;x.strokeStyle=r==='joker'?'#a3241c':'#b89a5e';x.stroke();rr(x,54,72,w-108,h-144,10);x.lineWidth=1.5;x.stroke();
      // corner indices
      const corner=()=>{x.fillStyle=ink;x.font="400 64px 'Pirata One', Georgia, serif";x.textAlign='center';x.fillText(LETTER[r],32,70);
        x.save();x.translate(14,82);x.scale(.95,.95);drawIcon(x,em);x.restore()};
      corner();x.save();x.translate(w,h);x.rotate(Math.PI);corner();x.restore();
      // centre: emblem with the rank's big letter behind it
      x.globalAlpha=.12;x.fillStyle=ink;x.font="400 300px 'Pirata One', Georgia, serif";x.textAlign='center';x.fillText(LETTER[r],w/2,h/2+100);x.globalAlpha=1;
      x.save();x.translate(w/2-104,h/2-120);x.scale(5.2,5.2);drawIcon(x,em);if(r==='joker'){x.translate(0,-2);drawIcon(x,'wild','#e0b23c')}x.restore();
      x.fillStyle=ink;x.font="400 46px 'Pirata One', Georgia, serif";x.fillText(r==='joker'||r==='kraken'?NAME[r]:NAME[r].slice(0,-1),w/2,h-96);
    }
  });
}
const CARD_W=.1,CARD_H=.14;
const CARDG=new THREE.PlaneGeometry(CARD_W,CARD_H);
const CARD_EDGE=new THREE.BoxGeometry(CARD_W*.97,CARD_H*.98,.0011);
const EDGE_MAT=new THREE.MeshStandardMaterial({color:0xe9e0cc,roughness:.8});
// one shared material per face, so dealing and throwing cards never creates new materials mid-game
const CMAT={},CMATB={},CLIE={};
function cardMat(r,basic){const K=basic?CMATB:CMAT;return K[r]||(K[r]=basic?new THREE.MeshBasicMaterial({map:cardTex(r),alphaTest:.5,color:0xe6dcc6}):new THREE.MeshStandardMaterial({map:cardTex(r),alphaTest:.5,roughness:.55,envMapIntensity:.25}))}
function lieMat(r){return CLIE[r]||(CLIE[r]=new THREE.MeshStandardMaterial({map:cardTex(r),alphaTest:.5,roughness:.55,envMapIntensity:.25,emissive:new THREE.Color(0x8a0c0c)}))}
function cardMesh(r,basic,backKey){
  const g=new THREE.Group(),f=new THREE.Mesh(CARDG,cardMat(r,basic)),b=new THREE.Mesh(CARDG,cardMat(backKey||'back',basic));
  f.position.z=.0006;b.position.z=-.0006;b.rotation.y=Math.PI;f.castShadow=b.castShadow=!basic;g.add(f,b);
  if(!basic){const e=new THREE.Mesh(CARD_EDGE,EDGE_MAT);e.castShadow=true;g.add(e)}
  g.userData={rank:r,front:f};
  if(basic){const glow=new THREE.Mesh(new THREE.PlaneGeometry(CARD_W*1.08,CARD_H*1.06),new THREE.MeshBasicMaterial({color:0xffc04a,transparent:true,opacity:0}));glow.position.z=-.0012;g.add(glow);g.userData.glow=glow}
  return g;
}
function setCardFace(m,r,lie){m.userData.rank=r;m.userData.front.material=lie?lieMat(r):cardMat(r)}
function refreshCardTextures(){
  // re-draw card faces once the display font has loaded, and point every shared material at the new art
  for(const k in CTEX){CTEX[k].dispose();delete CTEX[k]}
  for(const K of[CMAT,CMATB,CLIE])for(const k in K){K[k].map=cardTex(k);K[k].needsUpdate=true}
  deckTop.material.map=cardTex('back');deckTop.material.needsUpdate=true;
}
// the deck: a stack whose height follows the cards left in it
const deckTop=new THREE.Mesh(CARDG,new THREE.MeshStandardMaterial({map:cardTex('back'),alphaTest:.5,roughness:.55,envMapIntensity:.25}));
function makeDeck(){
  const g=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(CARD_W*.97,1,CARD_H*.98),EDGE_MAT);body.castShadow=body.receiveShadow=true;
  const top=deckTop;top.rotation.x=-Math.PI/2;top.castShadow=true;g.add(body,top);g.userData={body,top};return g;
}
function setDeck(n){const h=Math.max(.0012,n*.0012);deck.userData.body.scale.y=h;deck.userData.body.position.y=h/2;deck.userData.top.position.y=h+.0004;deck.visible=n>0}
function setTableCard(r){tableCard.userData.front.material=cardMat(r);tableCard.children[1].material=cardMat(r);tableCard.visible=true}

/* ---------- revolver ---------- */
function makeGun(){
  const g=new THREE.Group(),S=MAT.steel,G=MAT.grip,B=MAT.brass;
  const barrel=cyl(.011,.012,.19,S,0,.016,.115,16);barrel.rotation.x=Math.PI/2;g.add(barrel);
  const rib=box(.008,.006,.18,S,0,.029,.11);g.add(rib);
  g.add(box(.004,.012,.006,S,0,.036,.2));
  const drum=new THREE.Group();drum.position.set(0,.004,0);g.add(drum);g.userData.drum=drum;
  const dc=cyl(.034,.034,.055,S,0,0,0,24);dc.rotation.x=Math.PI/2;drum.add(dc);
  for(let k=0;k<6;k++){const a=k/6*Math.PI*2,f=cyl(.007,.007,.056,MAT.iron,Math.cos(a)*.034,Math.sin(a)*.034,0,8);f.rotation.x=Math.PI/2;drum.add(f)}
  g.add(box(.024,.05,.1,S,0,.006,-.01));
  const gr=box(.026,.11,.04,G,0,-.065,-.068);gr.rotation.x=.38;g.add(gr);
  const cap=box(.028,.012,.042,B,0,-.115,-.088);cap.rotation.x=.38;g.add(cap);
  const hm=box(.008,.03,.018,S,0,.036,-.06);hm.rotation.x=-.5;g.add(hm);
  const guard=torus(.022,.004,S,0,-.03,.0,Math.PI);guard.rotation.y=Math.PI/2;guard.rotation.z=Math.PI;g.add(guard);
  g.add(box(.004,.02,.004,S,0,-.03,-.002));
  g.traverse(o=>{if(o.isMesh)o.castShadow=true});
  scene.add(g);return g;
}

/* ---------- tweening ---------- */
const anims=[];
const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
function tween(ms,fn,e){return new Promise(res=>anims.push({t0:performance.now(),ms,fn,res,e:e||ease}))}
function moveTo(o,p,q,ms){const p0=o.position.clone(),q0=o.quaternion.clone();return tween(ms,k=>{o.position.lerpVectors(p0,p,k);if(q)o.quaternion.copy(q0).slerp(q,k)})}
function runAnims(now){for(let k=anims.length-1;k>=0;k--){const a=anims[k],q=Math.min(1,(now-a.t0)/a.ms);a.fn(a.e(q));if(q>=1){anims.splice(k,1);a.res()}}}
// a hidden tab draws no frames; animations still finish so the game keeps up and is current when you look again
TICK.interval(()=>{if(document.hidden)runAnims(performance.now())},200);
