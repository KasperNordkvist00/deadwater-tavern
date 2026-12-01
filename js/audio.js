// audio.js: everything you hear. Room ambience, sound effects and gibberish voices, all synthesized live (no music).
const AUD={ctx:null,levels:{sfx:.85,amb:.45},muted:false,tension:0};
try{const s=JSON.parse(localStorage.getItem('dt-audio2')||'null');if(s){Object.assign(AUD.levels,s.levels||{});AUD.muted=!!s.muted}}catch(e){}
function saveAudio(){try{localStorage.setItem('dt-audio2',JSON.stringify({levels:AUD.levels,muted:AUD.muted}))}catch(e){}}
let ac=null;
function audio(){try{if(!ac)initAudio();if(ac.state==='suspended')ac.resume()}catch(e){ac=null}}
function initAudio(){
  ac=AUD.ctx=new (window.AudioContext||window.webkitAudioContext)();
  const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.connect(ac.destination);
  AUD.master=ac.createGain();AUD.master.gain.value=AUD.muted?0:1;AUD.master.connect(comp);
  // reverb: a generated room impulse
  const len=ac.sampleRate*2.6,ir=ac.createBuffer(2,len,ac.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)*(i<ac.sampleRate*.01?i/(ac.sampleRate*.01):1)}
  AUD.rev=ac.createConvolver();AUD.rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.5;AUD.rev.connect(rg).connect(AUD.master);
  const bus=(lv,send)=>{const g=ac.createGain();g.gain.value=lv;g.connect(AUD.master);if(send){const s=ac.createGain();s.gain.value=send;g.connect(s).connect(AUD.rev)}return g};
  AUD.sfx=bus(AUD.levels.sfx,.28);AUD.amb=bus(AUD.levels.amb,.2);
  // shared noise buffer
  const nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;AUD.noise=nb;
  let l=0;const bb=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),bd=bb.getChannelData(0);for(let i=0;i<bd.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;bd[i]=l*3.5}AUD.brown=bb;
  startAmbience();
}
function setLevel(k,v){AUD.levels[k]=v;saveAudio();if(!ac)return;const n={sfx:AUD.sfx,amb:AUD.amb}[k];if(n)n.gain.setTargetAtTime(v,ac.currentTime,.05)}
function setMuted(m){AUD.muted=m;saveAudio();if(ac)AUD.master.gain.setTargetAtTime(m?0:1,ac.currentTime,.05)}
const mtof=m=>440*Math.pow(2,(m-69)/12);
function env(g,t,a,peak,d,sus,rel,end){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(peak*sus,t+a,d);g.gain.setTargetAtTime(0,end,rel)}
function nsrc(t,dur,buf){const s=ac.createBufferSource();s.buffer=buf||AUD.noise;s.start(t,Math.random()*1.5,dur+.1);return s}

// the table goes tense when the revolver comes up (used to darken the music; kept for the game to call)
function setTension(on){AUD.tension=on?1:0}

/* ---------- ambience: rain, crowd, waves, glasses, creaks, thunder ---------- */
function loopNoise(buf,filt,freq,q,vol){const s=ac.createBufferSource();s.buffer=buf;s.loop=true;const f=ac.createBiquadFilter();f.type=filt;f.frequency.value=freq;f.Q.value=q||.7;
  const g=ac.createGain();g.gain.value=vol;s.connect(f).connect(g).connect(AUD.amb);s.start();return{f,g}}
function startAmbience(){
  // a real tavern: the fire crackles, wood settles, glasses clink across the room. No looping hum.
  (function crackle(){setTimeout(()=>{if(ac){const t=ac.currentTime,n=1+rnd(4);for(let k=0;k<n;k++){const d=.01+Math.random()*.03;
    burst(t+k*Math.random()*.12,d,.06+Math.random()*.12,'bandpass',800+Math.random()*2600,1.2,AUD.amb)}}crackle()},120+Math.random()*700)})();
  (function pop(){setTimeout(()=>{if(ac){const t=ac.currentTime;burst(t,.06,.22,'lowpass',1400,1,AUD.amb);burst(t+.02,.12,.05,'bandpass',500,2,AUD.amb)}pop()},4000+Math.random()*9000)})();
  (function settle(){setTimeout(()=>{if(ac){const t=ac.currentTime;burst(t,.18,.05,'lowpass',260,1,AUD.amb);burst(t+.05,.05,.03,'bandpass',900,6,AUD.amb)}settle()},15000+Math.random()*20000)})();
  const rnd2=(a,b)=>a+Math.random()*(b-a);
  // an occasional glass clink across the room
  (function clink(){setTimeout(()=>{if(ac){const t=ac.currentTime,base=rnd2(2200,3000);for(const[m,v]of[[1,.025],[1.51,.014]]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=base*m;
    g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0005,t+.5);o.connect(g).connect(AUD.amb);o.start(t);o.stop(t+.55)}}clink()},rnd2(9000,20000))})();
  // distant thunder now and then
  if(false)(function thunder(){setTimeout(()=>{if(ac){const t=ac.currentTime,s=nsrc(t,5,AUD.brown),f=ac.createBiquadFilter(),g=ac.createGain();f.type='lowpass';f.frequency.value=150;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.35,t+.8);g.gain.exponentialRampToValueAtTime(.001,t+5);s.connect(f).connect(g).connect(AUD.amb)}thunder()},rnd2(60000,120000))})();
}

/* ---------- sound effects ---------- */
function burst(t,dur,vol,type,freq,q,out){if(!ac)return;const s=nsrc(t,dur),f=ac.createBiquadFilter(),g=ac.createGain();f.type=type||'lowpass';f.frequency.value=freq||8000;f.Q.value=q||.7;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f).connect(g).connect(out||AUD.sfx)}
function ping(t,freq,dur,vol,type,slide){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain();o.type=type||'sine';o.frequency.setValueAtTime(freq,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(AUD.sfx);o.start(t);o.stop(t+dur+.02)}
const T=()=>ac?ac.currentTime:0;
const sCard=()=>{if(!ac)return;const t=T();burst(t,.06,.35,'bandpass',3200,1.2);burst(t+.01,.03,.15,'highpass',6000)};
const sShuffle=()=>{if(!ac)return;for(let i=0;i<14;i++)burst(T()+i*.04,.05,.22,'bandpass',2800+Math.random()*1500,1)};
const sClick=()=>{if(!ac)return;const t=T();ping(t,3400,.03,.18,'square');burst(t,.04,.8,'bandpass',2500,3);ping(t+.005,900,.06,.15,'triangle')};
const sCock=()=>{if(!ac)return;const t=T();burst(t,.03,.5,'bandpass',1800,4);burst(t+.07,.03,.6,'bandpass',2600,4)};
const sSpin=()=>{if(!ac)return;for(let i=0;i<10;i++)burst(T()+i*.055*(1+i*.1),.02,.3,'bandpass',3000,5)};
const sBang=()=>{if(!ac)return;const t=T();burst(t,1.6,1.5,'lowpass',3500);ping(t,90,.5,.9,'sine',.4);burst(t,.12,1,'highpass',2000);
  burst(t+.25,1.2,.25,'lowpass',900);burst(t+.6,1.4,.12,'lowpass',500);setTimeout(()=>{const t2=T();ping(t2,2800,.12,.03,'sine')},60)};
const sBeat=r=>{if(!ac)return;const t=T();ping(t,62,.18,.6,'sine',.7);ping(t+.17*(r||1),54,.16,.42,'sine',.7)};
const sSlam=()=>{if(!ac)return;const t=T();burst(t,.2,.8,'lowpass',700);ping(t,95,.2,.5,'sine',.5);burst(t+.02,.08,.3,'bandpass',2600,2)};
const sThud=()=>{if(!ac)return;const t=T();burst(t,.07,.35,'lowpass',900);burst(t,.03,.18,'bandpass',3000,1.5)};
const sTurn=()=>{if(!ac)return;const t=T();ping(t,660,.25,.045,'triangle');ping(t+.09,880,.3,.04,'triangle')};
const sBlip=()=>{if(!ac)return;ping(T(),520,.08,.06,'triangle',1.3)};
const sSting=()=>{if(!ac)return;const t=T();[62,65,69,74].forEach((m,k)=>ping(t+k*.07,mtof(m+12),.6,.05,'triangle'))};
const sDoom=()=>{if(!ac)return;const t=T();[50,49,46].forEach((m,k)=>ping(t+k*.28,mtof(m),.7,.12,'sawtooth'))};

/* ---------- voices: species gibberish ---------- */
const VOICE={crow:{f:330,type:'square',rasp:.35,vib:0,rate:.07},toad:{f:150,type:'sawtooth',rasp:.08,vib:22,rate:.09},walrus:{f:82,type:'sawtooth',rasp:.15,vib:0,rate:.12},
  raccoon:{f:215,type:'sawtooth',rasp:.05,vib:0,rate:.065},otter:{f:360,type:'triangle',rasp:0,vib:6,rate:.06},goat:{f:250,type:'sawtooth',rasp:.05,vib:11,rate:.11},cat:{f:330,type:'triangle',rasp:0,vib:5,rate:.075},bunny:{f:290,type:'triangle',rasp:0,vib:4,rate:.08},
  witch:{f:270,type:'triangle',rasp:.02,vib:7,rate:.085},chick:{f:430,type:'square',rasp:.25,vib:14,rate:.055},robot:{f:120,type:'square',rasp:0,vib:0,rate:.07},pug:{f:200,type:'sawtooth',rasp:.2,vib:9,rate:.075}};
const VOWELS=[[800,1200],[400,2000],[300,2300],[500,900],[350,700],[650,1700]];
function speak(id,text){
  return; // characters speak in their speech bubbles only
  if(!ac||!VOICE[id])return;const v=VOICE[id],n=clamp(Math.ceil(text.length/3.2),2,9);let t=T()+.02;
  const out=ac.createGain();out.gain.value=.5;out.connect(AUD.sfx);
  for(let k=0;k<n;k++){
    const d=v.rate*(.8+Math.random()*.6),o=ac.createOscillator(),g=ac.createGain(),vw=VOWELS[rnd(VOWELS.length)];
    o.type=v.type;const f0=v.f*(.85+Math.random()*.35)*(k===n-1&&/\?/.test(text)?1.3:1);o.frequency.setValueAtTime(f0,t);o.frequency.linearRampToValueAtTime(f0*(.9+Math.random()*.2),t+d);
    if(v.vib){const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=v.vib;lg.gain.value=f0*.06;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+d+.05)}
    const mix=ac.createGain();mix.gain.value=1;
    for(const[fr,q]of[[vw[0],6],[vw[1],8]]){const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=fr*(v.f<150?.8:1.1);bp.Q.value=q;o.connect(bp).connect(mix)}
    mix.connect(g).connect(out);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.9,t+.015);g.gain.setValueAtTime(.9,t+d*.7);g.gain.linearRampToValueAtTime(0,t+d);
    o.start(t);o.stop(t+d+.05);
    if(v.rasp)burst(t,d,v.rasp*.4,'bandpass',vw[1],3,out);
    t+=d+.012+Math.random()*.03;
  }
}
function charSound(c,type){
  if(!ac||!c||!c.root.parent)return;const t=T();
  if(type==='croak'){for(let k=0;k<2;k++){const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(70,t+k*.35);
    const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=32;lg.gain.value=25;l.connect(lg).connect(o.frequency);f.type='lowpass';f.frequency.value=500;
    o.connect(f).connect(g).connect(AUD.sfx);g.gain.setValueAtTime(0,t+k*.35);g.gain.linearRampToValueAtTime(.12,t+k*.35+.04);g.gain.linearRampToValueAtTime(0,t+k*.35+.28);
    o.start(t+k*.35);l.start(t+k*.35);o.stop(t+k*.35+.3);l.stop(t+k*.35+.3)}}
  if(type==='harrumph')speak('walrus','hrmm');
  if(type==='tilt')speak('crow','k');
  
}
// dice rattling inside a leather cup, then the cup slapping down
const sDice=(ms)=>{if(!ac)return;const t=T(),n=Math.round((ms||700)/45);for(let i=0;i<n;i++)burst(t+i*.045+Math.random()*.02,.03,.16,'bandpass',1500+Math.random()*1400,2);burst(t+n*.045,.09,.4,'lowpass',500)};
const sDie=()=>{if(!ac)return;const t=T();burst(t,.025,.14,'bandpass',2400+Math.random()*900,2.5)};
