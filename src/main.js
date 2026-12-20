(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const root=$('app'),court=$('game'),ctx=court.getContext('2d'),sky=new Image();
  const {Game,DT,chapters,clamp,B}=Tide, music=makeMusic(),key='ripple-end.score.1';
  const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v};
  const padded=n=>String(n).padStart(6,'0');
  const smallMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let waterCV=$('sea'),surface=new Sea.Surface(),fx=new Rain.Effects(surface);
  let best=0,before=0,sound=false,render,cam,seaDraw,pixelRatio=1,waterRatio=1,loaded=false;
  let firstFrame=true,then=0,acc=0,paintedAt=0,quality=1,slowFrames=0,software=false,seaAt=0;
  let mode='',held=new Set(),hand=null,comboAt=0;
  try{best=clamp(Number(localStorage.getItem(key))||0,0,99999999)}catch{}
  const game=new Game((kind,x,z,d)=>{
    fx.event(kind,x,z,d);music.event(kind,x,z,d);
    if(kind==='break'){
      comboAt=fx.time;
      if(game.score>best){best=game.score;try{localStorage.setItem(key,String(best))}catch{}}
    }
  });
  function resize(){
    const w=root.clientWidth,h=root.clientHeight;if(w<1||h<1)return;
    cam=new SkyCourt.Camera(w,h);render=SkyCourt.create(ctx,cam);
    game.wide=w/h<.85;game.bat.hx=game.wide?1.94:1.62;
    game.aim(game.goal);game.bat.x=clamp(game.bat.x,-B+game.bat.hx,B-game.bat.hx);
    pixelRatio=clamp(minimum(2,devicePixelRatio||1,Math.sqrt(2800000/(w*h))),.7,2);
    court.width=Math.round(w*pixelRatio);court.height=Math.round(h*pixelRatio);
    waterRatio=clamp(minimum(pixelRatio,Math.sqrt(1530000/(w*h)))*(software?1:quality),.52,2);
    waterCV.width=Math.round(w*waterRatio);waterCV.height=Math.round(h*waterRatio);
    firstFrame=true;
    function minimum(...args){return Math.min(...args)}
  }
  function fallback(){
    const c=document.createElement('canvas');c.id='sea';c.setAttribute('aria-hidden','true');
    waterCV.replaceWith(c);waterCV=c;software=true;seaDraw=Sea.cpu(c,sky);resize()
  }
  function init(){
    if(loaded)return;
    try{
      seaDraw=Sea.gpu(waterCV,sky);
      waterCV.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{once:true})
    }catch{fallback()}
    loaded=true;resize();$('loading').hidden=true;requestAnimationFrame(frame)
  }
  sky.onload=init;
  sky.onerror=()=>{text('loading','空を読み込めませんでした。もう一度開いてください。')};
  sky.src='assets/august.webp';
  const setSound=on=>{
    sound=music.set(on);$('audio').setAttribute('aria-pressed',String(sound));
    $('audio').setAttribute('aria-label',sound?'音をオフにする':'音をオンにする')
  };
  const reset=()=>{held.clear();hand=null};
  function pause(on){
    if(!loaded||!['play','ready','sink'].includes(game.state))return;
    reset();game.paused=on;then=performance.now();acc=0;music.quiet(on);
    update();firstFrame=true
  }
  function restart(stage,score){
    reset();surface=new Sea.Surface();fx=new Rain.Effects(surface);
    game.start(stage,score);before=score;
    mode='';acc=0;game.aim(0);music.quiet(false);update();firstFrame=true
  }
  function proceed(){
    if(game.paused){pause(false);return}
    switch(game.state){
      case 'over':restart(game.stage,before);break;
      case 'clear':restart(game.stage+1,game.score);break;
      case 'end':restart(0,0);break;
      default:if(loaded)game.action();
    }
  }
  $('fire').onclick=proceed;$('burst').onclick=proceed;
  $('pause').onclick=()=>pause(true);$('audio').onclick=()=>setSound(!sound);
  $('next').onclick=proceed;$('again').onclick=()=>restart(game.stage,before);
  const down=k=>held.has(k);
  function steer(dt){
    const dir=Number(down('ArrowRight')||down('KeyD'))-Number(down('ArrowLeft')||down('KeyA'));
    if(dir)game.aim(game.goal+dir*dt*22)
  }
  document.addEventListener('keydown',e=>{
    if(!loaded||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
    const k=e.code;
    if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){
      if(!game.paused)held.add(k);e.preventDefault();return
    }
    if(e.repeat)return;
    if(k==='KeyP'||k==='Escape'){pause(!game.paused);e.preventDefault()}
    if(k==='KeyM')setSound(!sound);
    if(k==='Space'||k==='Enter'){
      if(k==='Enter'&&e.target.closest('button'))return;
      e.preventDefault();proceed()
    }
  });
  document.addEventListener('keyup',e=>held.delete(e.code));
  const drag=e=>{
    if(!hand||hand.id!==e.pointerId||game.paused)return;
    const delta=e.clientX-hand.x;
    if(Math.abs(delta)>4||Math.abs(e.clientY-hand.y)>6)hand.moved=true;
    if(hand.moved){
      if(e.pointerType==='touch')game.aim(hand.goal+delta*1.18/cam.at(0,Tide.P).k);
      else game.aim(cam.pick(e.clientX))
    }
  };
  court.onpointerdown=e=>{
    if(!loaded||hand||e.button!==0||game.paused)return;
    e.preventDefault();court.setPointerCapture(e.pointerId);
    hand={id:e.pointerId,x:e.clientX,y:e.clientY,goal:game.goal,moved:false,mode:game.state}
  };
  court.onpointermove=e=>{
    if(!loaded||game.paused)return;
    if(hand)drag(e);
    else if(e.pointerType==='mouse'&&game.state==='play')game.aim(cam.pick(e.clientX))
  };
  court.onpointerup=e=>{
    if(hand&&hand.id===e.pointerId){
      if(!hand.moved&&hand.mode===game.state)proceed();
      hand=null
    }
  };
  court.onpointercancel=court.onlostpointercapture=e=>{if(hand&&hand.id===e.pointerId)hand=null};
  court.oncontextmenu=e=>e.preventDefault();
  function blur(){
    reset();if(game.state==='play')pause(true);
    if(document.hidden)music.quiet(true)
  }
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)blur();else{then=performance.now();if(!game.paused)music.quiet(false)}
  });
  window.addEventListener('resize',resize);new ResizeObserver(resize).observe(root);
  function panel(next){
    mode=next;
    const paused=next==='pause',lost=next==='over',won=next==='end',cleared=next==='clear',open=paused||won||lost||cleared;
    $('veil').hidden=!open;
    $('head').inert=$('panel').inert=open;
    $('fire').hidden=$('guide').hidden=next!=='ready';
    $('burst').hidden=next!=='play';$('pause').disabled=next==='bloom';
    if(open){
      const part=chapters[game.stage];
      text('epigraph',paused?'PAUSE':lost?'GAME OVER':won?'ALL CLEAR':'STAGE CLEAR');
      text('headline',paused?'一時停止':lost?'水面の向こうへ':won?'水鏡の終点':part.name);
      text('poem',paused?'球を返して、すべてのブロックを壊そう。':lost?'球が尽きました。この面の最初から再挑戦できます。':part.line);
      $('help').hidden=!paused;$('stats').hidden=paused;$('again').hidden=!paused;
      text('stats','SCORE　'+padded(game.score)+'　 /　 '+game.streak+' CHAIN');
      text('next',paused?'再開する':lost?'もう一度':won?'最初から遊ぶ':'次の水面へ');
      if(!paused)reset()
    }
    if(!open&&$('veil').contains(document.activeElement))document.activeElement.blur()
  }
  function update(){
    const next=game.paused?'pause':game.state;
    if(next!==mode)panel(next);
    text('stageNo','0'+(game.stage+1));text('stageTitle',chapters[game.stage].name);
    text('score',padded(game.score));text('record',padded(best));
    text('left',String(game.remaining).padStart(2,'0'));text('total',' / '+game.blocks.length);
    if($('life').dataset.count!==String(game.lives)){
      $('life').dataset.count=game.lives;$('life').setAttribute('aria-label','残機 '+game.lives);
      [...$('life').children].forEach((el,i)=>el.classList.toggle('lost',i>=game.lives))
    }
    const charged=game.charge>=100&&!game.pulse;
    if($('burst').dataset.value!==String(game.charge)){
      $('burst').dataset.value=game.charge;$('pressure').style.transform='scaleX('+game.charge*.01+')'
    }
    text('label',charged?'水圧解放':'水圧');text('percent',charged?'':game.charge+'%');
    $('burst').disabled=!charged;
    const show=mode==='play'&&game.combo>1&&fx.time-comboAt<1.55;
    $('combo').hidden=!show;if(show)text('streak',game.combo);
  }
  function frame(now){
    requestAnimationFrame(frame);
    if(document.hidden||!cam)return;
    if(!firstFrame&&(game.paused||(['end','over','clear'].includes(mode)))){then=now;return}
    if(!firstFrame&&game.state!=='play'&&now-paintedAt<1000/32)return;
    const raw=then?Math.max(0,(now-then)/1000):0;then=now;paintedAt=now;
    if(game.state==='play'&&raw>.039)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>=14&&quality>.6){
      quality*=.77;slowFrames=0;if(!software)resize()
    }
    if(!game.paused){
      const dt=Math.min(.086,raw);
      fx.slow=Math.max(0,fx.slow-dt);
      acc+=dt*(fx.slow>0&&!smallMotion.matches?.54:1);
      while(acc>=DT){
        steer(DT);game.step(DT);fx.update(DT,game);acc-=DT;
      }
      music.ambient(game.stage)
    }
    update();
    if(!software||firstFrame||now-seaAt>=31){
      seaDraw(cam,smallMotion.matches?1:fx.time,surface,game.stage,game.charge*.01,quality);
      seaAt=now
    }
    render.draw(game,fx,surface,smallMotion.matches,pixelRatio);firstFrame=false
  }
})();
