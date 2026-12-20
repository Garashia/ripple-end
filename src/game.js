/* Ripple End. Units are metres on the water plane. z increases toward the bat. */
const Tide = (() => {
  'use strict';
  const {min,max,abs,sin,cos,PI,hypot,sign}=Math;
  const clamp=(v,a,b)=>max(a,min(b,v));
  const B=8, Z=21.6, P=20, R=.285, DT=1/120;
  const chapters=[
    {name:'八月の水面',line:'ひとつ消すたび、空が近くなる。',rows:[
      '001111100','011121110','111111111','112111211','111111111','011000110']},
    {name:'夕映えの記憶',line:'あの日のチャイムが、水の底で鳴った。',rows:[
      '111000111','121101121','111111111','011121110','001111100','011101110','110000011']},
    {name:'空の向こう側',line:'世界の終わりに、もう一度、夏が来た。',rows:[
      '111121111','110111011','101111101','012101210','101111101','110111011','011121110']}
  ];
  function build(stage){
    const list=[];
    chapters[stage].rows.forEach((row,j)=>[...row].forEach((kind,i)=>{
      if(kind==='0')return;
      list.push({id:list.length,x:(i-4)*1.705,z:2.19+j*1.62,hx:.788,hz:.67,h:.546,
        row:j,col:i,core:kind==='2',alive:true});
    }));
    return list;
  }
  // Ray against the four edges and four rounded corners of a dilated block.
  // Using the exact contact normal prevents phantom corner hits at high speed.
  function sweep(x,z,u,v,b,r,dt){
    x-=b.x;z-=b.z;
    const a=b.hx,c=b.hz;
    if(abs(x)>a+r+abs(u)*dt||abs(z)>c+r+abs(v)*dt)return null;
    let best=null;
    const test=(t,nx,nz)=>{
      if(t>=-1e-7&&t<=dt+1e-7&&(!best||t<best.t)&&u*nx+v*nz<-.000001)best={t:max(0,t),nx,nz};
    };
    if(u){const s=-sign(u),t=(s*(a+r)-x)/u;if(abs(z+t*v)<=c)test(t,s,0)}
    if(v){const s=-sign(v),t=(s*(c+r)-z)/v;if(abs(x+t*u)<=a)test(t,0,s)}
    if(!best){
      const speed=u*u+v*v;
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const px=x-sx*a,pz=z-sz*c,k=px*u+pz*v;
        const d=k*k-speed*(px*px+pz*pz-r*r);
        if(k>=0||d<0)continue;
        const t=(-k-Math.sqrt(d))/speed,nx=(px+t*u)/r,nz=(pz+t*v)/r;
        if(sx*nx>=-1e-6&&sz*nz>=-1e-6)test(t,nx,nz);
      }
    }
    return best
  }
  class Game{
    constructor(onEvent=()=>{},wide=false){
      this.emit=onEvent;this.wide=wide;this.start(0,0)
    }
    start(index,score=this.score){
      this.stage=index;this.score=this.entry=score;this.blocks=build(index);
      this.remaining=this.blocks.length;this.lives=3;this.charge=0;this.combo=0;this.streak=0;
      this.pulse=null;this.count=0;this.t=0;this.paused=false;this.blocksAtLastReturn=this.remaining;
      this.bat={x:0,z:P,hx:this.wide?1.94:1.62,hz:.305,vx:0};
      this.goal=0;this.ready();
    }
    ready(){
      this.state='ready';this.combo=0;this.wallRun=0;this.misses=0;
      const n=(this.stage+3-this.lives)%2?-1:1;
      this.ball={x:this.bat.x,z:P-.66,u:.264*n,v:-Math.sqrt(1-.264**2)};
    }
    aim(x){this.goal=clamp(x,-B+this.bat.hx,B-this.bat.hx)}
    speed(){return 11.4+1.05*this.stage+min(4.25,this.count*.081)+min(1,this.combo*.07)}
    action(){
      if(this.paused)return;
      if(this.state==='ready'){
        this.state='play';this.emit('serve',this.ball.x,this.ball.z);return
      }
      if(this.state!=='play'||this.charge<100||this.pulse)return;
      const {x,z}=this.ball;
      const nearest=this.blocks.filter(b=>b.alive).map(b=>({b,r:hypot(x-b.x,z-b.z)})).sort((a,b)=>a.r-b.r);
      if(!nearest.length)return;
      const maxR=max(4.8,nearest[0].r+1.7);
      this.charge=0;this.pulse={x,z,r:0,maxR,list:nearest.slice(0,7).filter(o=>o.r<=maxR)};
      this.emit('pulse',x,z)
    }
    break(b,byPulse=false){
      if(!b.alive||this.remaining<=0)return;
      b.alive=false;this.remaining--;this.count++;
      this.combo++;this.streak=max(this.combo,this.streak);
      const reward=(b.core?250:100)+min(12,this.combo-1)*25;
      this.score+=reward;
      if(!byPulse)this.charge=min(100,this.charge+(b.core?32:13));
      this.emit('break',b.x,b.z,{b,byPulse,reward,combo:this.combo,power:this.speed()/12});
      if(!this.remaining){
        this.pulse=null;this.state='bloom';this.delay=this.stage===chapters.length-1?2.56:1.93;
        this.emit('finish',b.x,b.z)
      }
    }
    paddle(){
      const o=this.ball,p=this.bat;
      const pos=clamp((o.x-p.x)/p.hx,-1,1);
      let a=pos*1.09+clamp(p.vx*.009,-.21,.21)+o.u*.095;
      a=clamp(a,-1.16,1.16);
      if(abs(a)<.105)a=(sign(a)||sign(o.u)||1)*.105;
      // Give isolated fragments a slightly magnetic return, and escape
      // repeated empty vertical corridors without moving the player's bat.
      if(this.blocksAtLastReturn===this.remaining)this.misses++;else this.misses=0;
      this.blocksAtLastReturn=this.remaining;
      if(this.remaining<=3||this.misses>=3){
        let aim=a,d=Infinity;
        for(const b of this.blocks)if(b.alive){
          const k=Math.atan2(b.x-o.x,o.z-b.z),diff=abs(k-a);
          if(diff<d){aim=k;d=diff}
        }
        if(d<.48||this.misses>=2||this.remaining===1)a=aim;
      }
      o.u=sin(a);o.v=-cos(a);this.combo=0;this.wallRun=0;
      this.emit('bat',o.x,o.z,{pos})
    }
    move(dt){
      const o=this.ball,p=this.bat;
      for(let iter=0;dt>1e-8&&iter<8&&this.state==='play';iter++){
        const speed=this.speed(),u=o.u*speed,v=o.v*speed;
        let hit=null;
        const near=(t,nx,nz,type,b)=>{
          if(t>=-1e-7&&t<=dt+1e-7&&(!hit||t<hit.t-1e-7))hit={t:max(0,t),nx,nz,type,b}
        };
        if(u)near((sign(u)*(B-R)-o.x)/u,-sign(u),0,'wall');
        if(v<0)near((R-o.z)/v,0,1,'wall');
        if(v>0&&o.z<=p.z-p.hz){
          const h=sweep(o.x,o.z,u,v,p,R,dt);
          if(h)near(h.t,h.nx,h.nz,'bat');
          // A fast transverse bat can enter a glancing impact between steps.
          if(o.z>p.z-p.hz-R&&abs(o.x-p.x)<p.hx+.65*R)near(0,0,-1,'bat');
        }
        for(const b of this.blocks)if(b.alive){
          const h=sweep(o.x,o.z,u,v,b,R,dt);
          if(h)near(h.t,h.nx,h.nz,'block',b)
        }
        const t=hit?min(hit.t,dt):dt;
        o.x+=u*t;o.z+=v*t;dt-=t;
        if(!hit)break;
        const {nx,nz,type,b}=hit;
        if(type==='bat'){
          o.z=min(o.z,p.z-p.hz-R);this.paddle()
        }else{
          const dot=o.u*nx+o.v*nz;
          o.u-=2*dot*nx;o.v-=2*dot*nz;
          if(type==='block'){
            this.wallRun=0;this.break(b)
          }else{
            this.emit('wall',o.x,o.z,{nx,nz});
            if(++this.wallRun>4){o.v=.69;this.wallRun=0}
          }
          // Prevent grazing reflections from locking into a horizontal loop.
          const a=clamp(abs(o.v),.415,.99998);
          o.v=(sign(o.v)||1)*a;o.u=(sign(o.u)||1)*Math.sqrt(max(0,1-a*a));
        }
        o.x=clamp(o.x+nx*.00008,-B+R,B-R);o.z=max(R,o.z+nz*.00008)
      }
      if(o.z>Z+R&&this.state==='play'){
        this.state='sink';this.delay=.72;this.combo=0;this.lives--;
        this.emit('miss',o.x,Z)
      }
    }
    step(dt){
      if(this.paused)return;
      this.t+=dt;
      if(this.pulse){
        const q=this.pulse;q.r+=dt*17;
        while(q.list.length&&q.list[0].r<=q.r)this.break(q.list.shift().b,true);
        if(q.r>q.maxR)this.pulse=null;
      }
      if(this.state==='bloom'||this.state==='sink'){
        this.delay-=dt;
        if(this.delay<=0){
          if(this.state==='bloom')this.state=this.stage===chapters.length-1?'end':'clear';
          else if(this.lives<=0){if(!this.pulse)this.state='over'}
          else this.ready();
        }
        return
      }
      if(this.state!=='ready'&&this.state!=='play')return;
      const p=this.bat,old=p.x;
      p.x+=clamp((this.goal-p.x)*(1-Math.exp(-34*dt)),-52*dt,52*dt);
      p.vx+=( (p.x-old)/dt-p.vx )*(1-Math.exp(-17*dt));
      if(this.state==='ready'){
        this.ball.x=p.x;
        this.ball.u=clamp(((this.stage+3-this.lives)%2?-1:1)*.264-p.x*.079,-.62,.62);
        this.ball.v=-Math.sqrt(1-this.ball.u**2);
      }else this.move(dt)
    }
  }
  return {Game,B,Z,P,R,DT,clamp,build,chapters,sweep}
})();
if(typeof module!=='undefined')module.exports=Tide;
