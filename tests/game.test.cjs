'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=global.Tide=require('../src/game.js'),S=require('../src/water.js');
const F=global.Rain=require('../src/effects.js'), {Camera}=require('../src/scene.js');
const step=(g,seconds)=>{for(let n=0;n<Math.round(seconds/T.DT);n++)g.step(T.DT)};
test('ready, launch, pause, and aim at the edge of the court',()=>{
 const g=new T.Game();g.aim(99);step(g,.6);assert.equal(g.state,'ready');
 assert.ok(Math.abs(g.ball.x+g.bat.hx-T.B)<.0001);g.action();step(g,.1);
 assert.ok(g.ball.z<T.P-1);const prev=JSON.stringify(g.ball);
 g.paused=true;g.action();step(g,1);assert.equal(JSON.stringify(g.ball),prev);
});
test('a swept circle hits the face and the round corner without a square corner ghost',()=>{
 const b={x:0,z:0,hx:1,hz:.5};
 const a=T.sweep(0,5,0,-15,b,.25,1);assert.ok(Math.abs(a.t-4.25/15)<1e-6);
 assert.equal(a.nz,1);
 assert.equal(T.sweep(1.23,.9,0,-1,b,.25,.2),null);
 const h=T.sweep(1.18,1.6,0,-12,b,.25,.2);assert.ok(h.nx>0&&h.nz>0);assert.ok(Math.abs(Math.hypot(h.nx,h.nz)-1)<1e-6);
});
test('the bat can direct returns, and the rebound speed cannot become horizontal',()=>{
 for(const sign of [-1,1]){
   const g=new T.Game();g.action();Object.assign(g.ball,{x:sign*1.45,z:T.P-.62,u:0,v:1});
   step(g,.025);assert.ok(g.ball.v<-.395&&g.ball.u*sign>.5)
 }
});
test('using up three lives leads to a fresh retry of the same stage',()=>{
 const g=new T.Game();g.start(1,800);g.break(g.blocks[0]);
 for(let i=0;i<3;i++){
   g.action();Object.assign(g.ball,{x:6.7,z:19.21,u:0,v:1});step(g,1.25);
   assert.equal(g.lives,2-i);assert.equal(g.state,i<2?'ready':'over')
 }
 g.start(g.stage,g.entry);assert.equal(g.score,800);assert.equal(g.stage,1);assert.equal(g.lives,3);assert.equal(g.remaining,T.build(1).length)
});
test('wave spreads in order, cannot double-score, and a final wave wins before the last miss',()=>{
 const g=new T.Game();g.start(2,0);g.action();
 for(const b of g.blocks.slice(1))g.break(b);
 const score=g.score,b=g.blocks[1];g.break(b);assert.equal(g.score,score);
 g.lives=1;Object.assign(g.ball,{x:6,z:21.6,u:0,v:1});g.charge=100;g.action();
 assert.equal(g.charge,0);assert.equal(g.remaining,1);step(g,.25);assert.equal(g.state,'sink');
 step(g,4.5);assert.equal(g.state,'end');assert.equal(g.remaining,0);
});
test('complete the three layouts with real controls, with or without pressure',()=>{
 for(const burst of [true,false])for(const mobile of [true,false])for(const stage of [0,1,2]){
   const g=new T.Game(undefined,mobile);g.start(stage,0);let n=0;
   for(;n<60000&&!['clear','end','over'].includes(g.state);n++){
     if(g.state==='ready')g.action();
     const ball=g.ball;
     g.aim(ball.x*.88+.41*Math.sin(n/71));
     if(burst&&g.charge===100&&ball.z<12)g.action();
     g.step(T.DT);
     assert.ok(Math.abs(ball.x)<=T.B-T.R+.001&&ball.z>=T.R-.001);
     assert.ok(Math.abs(Math.hypot(ball.u,ball.v)-1)<1e-6);
   }
   assert.equal(g.state,stage===2?'end':'clear');assert.equal(g.remaining,0);
   assert.equal(g.count,g.blocks.length);assert.ok(g.score>=g.count*100);
 }
});
test('a travelling disturbance interferes, decays and remains bounded under repeated splashes',()=>{
 const s=new S.Surface();s.press(-2,10,1);s.press(2,10,1);
 let peak=0;
 for(let i=0;i<60;i++){
   s.step();peak=Math.max(peak,Math.abs(s.height(0,10)));
   assert.ok(Math.abs(s.height(-1,11)-s.height(1,11))<1e-5)
 }
 assert.ok(peak>.01);
 for(let i=0;i<600;i++)s.step();
 assert.ok(Math.abs(s.height(0,10))<.001);
 for(let i=0;i<70;i++){s.press(1,16,1.68);s.step()}
 assert.ok(s.h.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.5));
 assert.equal(s.pack().length,181*171*4)
});
test('falling droplets make secondary impacts, then expire',()=>{
 const sea=new S.Surface(),f=new F.Effects(sea),g=new T.Game();
 const push=sea.press.bind(sea);let count=0;
 sea.press=(...args)=>{count++;push(...args)};f.event('break',0,8,{combo:1,reward:100});
 f.drops[0].seed=.1;g.state='clear';f.ambient=100;
 for(let i=0;i<288;i++)f.update(T.DT,g);
 assert.ok(count>1);assert.ok(f.drops.length===0);
});
test('phone and desktop projection agree with paddle input',()=>{
 for(const [w,h] of [[320,568],[390,844],[844,390],[1440,900]]){
  const camera=new Camera(w,h);
  for(const x of [-8,-5,0,5,8]){
   const p=camera.at(x,T.P);assert.ok(p.x>=0&&p.x<=w);assert.ok(Math.abs(x-camera.pick(p.x))<1e-4);
  }
  assert.ok(camera.at(0,0).y>h*camera.horizon);assert.ok(camera.at(0,T.Z).y<h)
 }
});
test('one shockwave has one total, and the next shockwave starts at zero',()=>{
 const f=new F.Effects(new S.Surface());
 f.event('pulse',2,5);
 for(let j=1;j<=7;j++)f.event('break',j,7,{combo:j,reward:75+25*j,byPulse:true});
 assert.equal(f.words.length,1);
 assert.equal(f.words[0].value,1225);
 f.event('pulse',-3,5);
 f.event('break',-3,7,{combo:1,reward:100,byPulse:true});
 assert.deepEqual(f.words.map(w=>w.value),[1225,100]);
});
test('the final glass launches jets, sends three echoes, and settles before the end screen',()=>{
 const f=new F.Effects(new S.Surface()),g=new T.Game((...e)=>f.event(...e));
 g.start(2,0);
 for(const b of g.blocks.slice(1))b.alive=false;
 g.remaining=1;g.break(g.blocks[0]);
 assert.equal(g.state,'bloom');
 assert.ok(f.drops.some(d=>d.jet));
 const echoes=[f.echo];
 f.ambient=6;
 for(let i=0;i<310;i++){
   g.step(T.DT);f.update(T.DT,g);
   if(f.echo!==echoes.at(-1))echoes.push(f.echo);
   assert.ok(f.drops.length<=560)
 }
 assert.deepEqual(echoes,[3,2,1,0]);assert.equal(g.state,'end');
 assert.equal(f.drops.length,0);assert.equal(f.crowns.length,0);assert.equal(f.words.length,0);
 assert.ok(f.flash<.001)
});
