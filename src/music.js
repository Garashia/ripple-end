/* All sound is synthesized locally, on a user gesture. */
function makeMusic(){
  let ctx,master,echo,enabled=false,lastMusic=0,noteIndex=0,noise;
  const pitches=[0,2,4,7,9,12,14,16,19,21,24,26,28,31];
  const chord=[[50,57,64,66],[47,54,61,62],[43,50,57,59],[45,52,59,62]];
  const freq=n=>440*2**((n-69)/12);
  function init(){
    if(ctx)return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw Error('Web Audio not supported');
    ctx=new AC();master=ctx.createGain();master.gain.value=.34;
    const compress=ctx.createDynamicsCompressor();master.connect(compress);compress.connect(ctx.destination);
    echo=ctx.createDelay(1);echo.delayTime.value=.34;
    const feedback=ctx.createGain();feedback.gain.value=.27;
    const lp=ctx.createBiquadFilter();lp.frequency.value=3000;
    echo.connect(lp);lp.connect(feedback);feedback.connect(echo);feedback.connect(master);
    noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*1.5),ctx.sampleRate);
    const a=noise.getChannelData(0);for(let j=0;j<a.length;j++)a[j]=Math.random()*2-1
  }
  function tone(n,len,amp,wait=0,bend=0,attack=.006){
    if(!enabled)return;
    const t=ctx.currentTime+wait,o=ctx.createOscillator(),env=ctx.createGain();
    o.frequency.setValueAtTime(freq(n),t);
    if(bend)o.frequency.exponentialRampToValueAtTime(freq(n+bend),t+len*.74);
    env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(amp,t+attack);
    env.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(env);env.connect(master);env.connect(echo);o.start(t);o.stop(t+len+.025)
  }
  function splash(len,amp,f=2200){
    const sn=ctx.createBufferSource(),lp=ctx.createBiquadFilter(),env=ctx.createGain(),t=ctx.currentTime;
    sn.buffer=noise;lp.type='bandpass';lp.Q.value=.62;lp.frequency.setValueAtTime(f,t);
    lp.frequency.exponentialRampToValueAtTime(370,t+len);
    env.gain.setValueAtTime(.0001,t);env.gain.exponentialRampToValueAtTime(amp,t+.022);
    env.gain.exponentialRampToValueAtTime(.0001,t+len);
    sn.connect(lp);lp.connect(env);env.connect(master);sn.start(t);sn.stop(t+len)
  }
  function event(type,x,z,a){
    if(!enabled||!ctx)return;
    if(type==='serve'){tone(59,.45,.22,0,12);tone(76,1,.13,.07)}
    if(type==='wall')tone(71,.25,.1,0,5);
    if(type==='bat'){tone(50,.35,.27,0,4);tone(69,.43,.14,.022,5);splash(.19,.12)}
    if(type==='break'){
      const n=71+pitches[Math.min(pitches.length-1,a.combo-1)];
      tone(n,.91,.21);tone(n+12,.45,.065);tone(n-24,.23,.1,.014,9);splash(.39,.14,3250)
    }
    if(type==='finish'||type==='pulse'){
      const final=type==='finish';
      (final?[50,57,64,69,74,78,81,86,90]:[47,54,62,69,74,78]).forEach((n,i)=>tone(n,final?3.8:1.4,.22,i*(final?.107:.054)));
      tone(42,1.67,.41,0,-8);splash(1.32,.48,3800);
      if(final)lastMusic=ctx.currentTime+4
    }
    if(type==='miss'){tone(63,.89,.18,0,-17);splash(.74,.32,1030)}
  }
  return {
    event,
    set(on){
      try{
        if(on){
          init();ctx.resume().catch(()=>{});enabled=true;master.gain.setTargetAtTime(.34,ctx.currentTime,.02);
          tone(74,.98,.14);tone(81,1.35,.14,.115)
        }else if(ctx){enabled=false;master.gain.setTargetAtTime(0,ctx.currentTime,.018)}
      }catch{enabled=false}
      return enabled
    },
    quiet(on){if(ctx&&enabled)master.gain.setTargetAtTime(on?0:.34,ctx.currentTime,.08)},
    ambient(stage){
      if(!enabled||ctx.currentTime<lastMusic)return;
      const keys=chord[(noteIndex+stage)%chord.length];lastMusic=ctx.currentTime+3.84;
      keys.forEach((n,i)=>tone(n,5.2,.082,i*.175,0,.62));
      const ar=[1,3,2,0,3,2];
      ar.forEach((j,i)=>tone(keys[j]+12,1.33,.057,.48*i+.65));
      noteIndex++
    }
  }
}
