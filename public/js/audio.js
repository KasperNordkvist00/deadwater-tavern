// audio.js: everything you hear. An original tavern waltz, room ambience, sound effects and gibberish voices, all synthesized live.
const AUD={ctx:null,levels:{music:.22,sfx:.85,amb:.45},duck:1,muted:false,tension:0};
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
  AUD.musicOut=bus(AUD.levels.music*AUD.duck,.45);
  AUD.mfilt=ac.createBiquadFilter();AUD.mfilt.type='lowpass';AUD.mfilt.frequency.value=5200;AUD.music=ac.createGain();AUD.music.connect(AUD.mfilt).connect(AUD.musicOut);
  AUD.sfx=bus(AUD.levels.sfx,.28);AUD.amb=bus(AUD.levels.amb,.2);
  // shared noise buffer
  const nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=Math.random()*2-1;AUD.noise=nb;
  let l=0;const bb=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),bd=bb.getChannelData(0);for(let i=0;i<bd.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;bd[i]=l*3.5}AUD.brown=bb;
  startMusic();startAmbience();
}
function setLevel(k,v){AUD.levels[k]=v;saveAudio();if(!ac)return;const n={music:AUD.musicOut,sfx:AUD.sfx,amb:AUD.amb}[k];n.gain.setTargetAtTime(k==='music'?v*AUD.duck:v,ac.currentTime,.05)}
// during a match the music sits far back; the menu gets it at full level
function musicDuck(on){AUD.duck=on?.35:1;if(ac)AUD.musicOut.gain.setTargetAtTime(AUD.levels.music*AUD.duck,ac.currentTime,.8)}
function setMuted(m){AUD.muted=m;saveAudio();if(ac)AUD.master.gain.setTargetAtTime(m?0:1,ac.currentTime,.05)}
const mtof=m=>440*Math.pow(2,(m-69)/12);
function env(g,t,a,peak,d,sus,rel,end){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setTargetAtTime(peak*sus,t+a,d);g.gain.setTargetAtTime(0,end,rel)}
function nsrc(t,dur,buf){const s=ac.createBufferSource();s.buffer=buf||AUD.noise;s.start(t,Math.random()*1.5,dur+.1);return s}

/* ---------- instruments ---------- */
function accordion(t,midi,dur,vol,out){
  const g=ac.createGain(),f=ac.createBiquadFilter(),trem=ac.createGain(),lfo=ac.createOscillator(),lg=ac.createGain();
  f.type='lowpass';f.frequency.value=1900+midi*8;f.Q.value=.8;lfo.frequency.value=5.4;lg.gain.value=.13;lfo.connect(lg).connect(trem.gain);
  f.connect(trem).connect(g).connect(out||AUD.music);env(g,t,.035,vol,.25,.8,.06,t+dur);
  for(const[type,det,mul,lv]of[['sawtooth',-7,1,.42],['sawtooth',6,1,.42],['square',0,.5,.2],['triangle',3,2,.12]]){
    const o=ac.createOscillator(),og=ac.createGain();o.type=type;o.frequency.value=mtof(midi)*mul;o.detune.value=det;og.gain.value=lv;o.connect(og).connect(f);o.start(t);o.stop(t+dur+.4)}
  lfo.start(t);lfo.stop(t+dur+.4);
}
function fiddle(t,midi,dur,vol){
  const g=ac.createGain(),f=ac.createBiquadFilter(),f2=ac.createBiquadFilter(),o=ac.createOscillator(),vib=ac.createOscillator(),vg=ac.createGain();
  o.type='sawtooth';o.frequency.value=mtof(midi);vib.frequency.value=5.8;vg.gain.setValueAtTime(0,t);vg.gain.linearRampToValueAtTime(mtof(midi)*.012,t+.25);vib.connect(vg).connect(o.frequency);
  f.type='bandpass';f.frequency.value=1500;f.Q.value=.9;f2.type='lowpass';f2.frequency.value=3800;o.connect(f).connect(f2).connect(g).connect(AUD.music);
  env(g,t,.09,vol,.4,.85,.1,t+dur);o.start(t);vib.start(t);o.stop(t+dur+.5);vib.stop(t+dur+.5);
}
function bass(t,midi,dur,vol){
  const g=ac.createGain(),o=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter();o.type='triangle';o2.type='sine';o.frequency.value=o2.frequency.value=mtof(midi);
  f.type='lowpass';f.frequency.value=700;o.connect(f);o2.connect(f);f.connect(g).connect(AUD.music);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.start(t);o2.start(t);o.stop(t+dur);o2.stop(t+dur);
}
function kick(t,vol){const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(42,t+.14);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.3);o.connect(g).connect(AUD.music);o.start(t);o.stop(t+.32)}
function brush(t,vol,dur){const s=nsrc(t,dur||.09),f=ac.createBiquadFilter(),g=ac.createGain();f.type='highpass';f.frequency.value=4500;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+(dur||.09));s.connect(f).connect(g).connect(AUD.music)}

/* ---------- the tune: "Deadwater Waltz", D minor, 3/4 ---------- */
const CHORDS={Dm:[38,[50,53,57]],Gm:[43,[55,58,62]],A7:[45,[52,55,57,61]],F:[41,[53,57,60]],C:[36,[48,52,55]],Bb:[46,[50,53,58]]};
const PROG=['Dm','Dm','Gm','Dm','A7','A7','Dm','Dm','F','C','Gm','Dm','Bb','A7','Dm','Dm'];
const MEL=[[[0,1,69],[1,1,74],[2,1,72]],[[0,2,69],[2,1,65]],[[0,1,67],[1,1,70],[2,1,74]],[[0,2,72],[2,1,69]],
  [[0,1,73],[1,1,76],[2,1,73]],[[0,2,69],[2,1,67]],[[0,1,65],[1,1,64],[2,1,62]],[[0,3,62]],
  [[0,1,72],[1,1,77],[2,1,76]],[[0,2,76],[2,1,72]],[[0,1,70],[1,1,74],[2,1,72]],[[0,2,69],[2,1,65]],
  [[0,1,74],[1,1,72],[2,1,70]],[[0,1,69],[1,1,67],[2,1,64]],[[0,1.5,65],[1.5,.5,64],[2,1,61]],[[0,3,62]]];
const BEAT=60/104;
function startMusic(){
  let step=0,next=ac.currentTime+.4;
  AUD.drone=null;
  setInterval(()=>{
    if(!ac)return;
    while(next<ac.currentTime+.2){
      const bar=Math.floor(step/3)%16,beat=step%3,loop=Math.floor(step/48),ch=CHORDS[PROG[bar]],tense=AUD.tension>.5;
      const sw=beat===1?.04:0,t=next+sw;
      if(!tense){
        if(beat===0){bass(t,ch[0],BEAT*.95,.32);kick(t,.18)}
        else{ch[1].forEach(n=>accordion(t,n,BEAT*.42,.045));brush(t,.05)}
        const lead=loop%2===0?null:(loop%4===1?'acc':'fiddle');
        if(lead)MEL[bar].forEach(([b,d,n])=>{if(b>=beat&&b<beat+1){const tt=next+(b-beat)*BEAT;lead==='acc'?accordion(tt,n,d*BEAT*.92,.075):fiddle(tt,n+(loop%4===1?0:12)-12+12,d*BEAT*.95,.06)}});
      }else if(beat===0&&bar%2===0){bass(t,38,BEAT*2.8,.22)}
      next+=BEAT;step++;
    }
  },40);
}
function setTension(on){
  AUD.tension=on?1:0;if(!ac)return;const t=ac.currentTime;
  AUD.mfilt.frequency.setTargetAtTime(on?420:5200,t,.25);
  if(false&&on&&!AUD.drone){const g=ac.createGain();g.gain.value=0;g.connect(AUD.music);const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=260;f.connect(g);
    const os=[38,45,50.05].map(m=>{const o=ac.createOscillator();o.type='sine';o.frequency.value=mtof(m);o.connect(f);o.start();return o});
    g.gain.setTargetAtTime(.12,t,.6);AUD.drone={g,os}}
  if(!on&&AUD.drone){const d=AUD.drone;AUD.drone=null;d.g.gain.setTargetAtTime(0,t,.4);setTimeout(()=>d.os.forEach(o=>o.stop()),2500)}
}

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
  witch:{f:270,type:'triangle',rasp:.02,vib:7,rate:.085},chick:{f:430,type:'square',rasp:.25,vib:14,rate:.055},robot:{f:120,type:'square',rasp:0,vib:0,rate:.07}};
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
