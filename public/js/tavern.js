// tavern.js: the tavern building around the card table, a 3D model loaded in the background.
// Until it arrives (or if it fails to load) the hand-built room from scene.js and life.js stays up.
// The model was converted from USDZ, merged by material and slimmed (see tools/ in the repo history).
const TAVERN={ready:false,root:null};
(function(){
  if(!THREE.GLTFLoader)return;
  const S=1.5;// the model is built at real-life size; our chunky characters and 4-seat table need roomier halls
  // the spot under the model's candle chandelier, where the card table goes (model metres)
  const CX=.49,CZ=-.26,FLOOR=.02;
  new THREE.GLTFLoader().load('models/tavern.glb?v=1',g=>{
    const t=g.scene;t.scale.setScalar(S);t.position.set(-CX*S,-FLOOR*S,-CZ*S);
    t.traverse(o=>{if(!o.isMesh)return;o.castShadow=false;o.receiveShadow=true;
      const ms=Array.isArray(o.material)?o.material:[o.material];
      ms.forEach(m=>{m.envMapIntensity=.22;if(m.roughness<.6)m.roughness=.6;m.metalness=Math.min(m.metalness||0,.2);
        if(m.emissiveMap){m.emissive=new THREE.Color(0xffffff);m.emissiveIntensity=1.6}})});
    // swap: hide the hand-built room, wall candles, fireplace, bar, side table and regulars; keep the WANTED board
    const board=WALL_BOARD.group;
    DECOR.children.forEach(c=>{if(c!==board)c.visible=false});
    LAMP_G.visible=false;
    DECOR.add(t);TAVERN.root=t;TAVERN.ready=true;
    // the WANTED board hangs on the half-timbered wall to the left of the table
    board.position.set(-2.12,1.95,.25);board.rotation.y=Math.PI/2;board.scale.setScalar(1.25);
    // warm light around the hall (the model's candles and fire are only painted on)
    const L=(x,y,z,c,i,d)=>{const l=new THREE.PointLight(c,i,d,1.6);l.position.set(x,y,z);DECOR.add(l);return l};
    TAVERN.fire=L(-.95,.7,-2.7,0xff7a2a,1.8,7);// the hearth ahead and to the left
    L(1.6,2.4,1.6,0xffb066,.7,6);L(-1.6,2.4,1.4,0xffb066,.6,6);L(1.2,2.4,-1.8,0xffa850,.6,6);
    // the model has no roof: a dark ceiling closes it in
    const ceil=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshBasicMaterial({color:0x0d0805}));ceil.rotation.x=Math.PI/2;ceil.position.y=4.15;DECOR.add(ceil);
    try{R.compile(scene,cam)}catch(e){}
  },undefined,e=>console.warn('tavern model',e));
  // the hearth flickers
  TICK.interval(()=>{if(TAVERN.fire){const t=performance.now()/1000;TAVERN.fire.intensity=1.6+Math.sin(t*7.3)*.12+Math.sin(t*12.1)*.08}},60);
})();
