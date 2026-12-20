const Rain=(()=>{
  'use strict';
  const {min,max,PI,cos,sin}=Math;
  const colors=['#83f9ff','#ffbcd7','#bdb7ff','#ffdfb1','#f5fcff'];
  const rand=(lo,hi)=>lo+Math.random()*(hi-lo);
  class Effects{
    constructor(surface){
      this.sea=surface;
      this.clear()
    }
    clear(){
      this.time=0;this.stepId=0;this.streaks=[];this.drops=[];this.rings=[];this.crowns=[];
      this.words=[];this.flash=0;this.shake=0;this.slow=0;this.lastX=0;this.lastZ=0;this.echo=0;
      this.ambient=0;this.since=2;this.halo=0;this.group=null
    }
    wave(x,z,r=1,v=5,dur=1,tone=0){
      this.rings.push({x,z,r,v,dur,tone,t:0});
      if(this.rings.length>36)this.rings.shift()
    }
    puff(x,z,power,tone,count,crystal=false){
      const a0=rand(0,6.28);
      for(let j=0;j<count;j++){
        const a=j*2.39996+a0,v=rand(1.1,6.1)*power,up=rand(1.3,8.4)*power;
        const shard=crystal&&j%4===0,seed=Math.random();
        this.drops.push({x:x+cos(a)*.18,z:z+sin(a)*.18,h:shard?.52:.08,
          u:v*cos(a),v:v*sin(a),w:up,t:0,twist:rand(-10,10),theta:rand(-3,3),
          size:shard?rand(.11,.32):rand(.018,.07)*(1+power*.35),shard,
          star:!shard&&j%8===2,seed,tone:Math.random()<.57?tone:4});
      }
      if(this.drops.length>560)this.drops.splice(0,this.drops.length-560)
    }
    // The fastest part of the rim stretches into narrow streams. The tip
    // detaches at the apex and goes through the same water contact as a drop.
    jets(x,z,power,tone){
      const phase=rand(0,6.28),count=Math.round(6+power*2);
      for(let j=0;j<count;j++){
        const a=phase+(j+rand(-.2,.2))*Math.PI*2/count;
        const radial=rand(2.7,5.8)*Math.sqrt(power),up=rand(6.8,10.4)*Math.sqrt(power);
        this.drops.push({x:x+.23*cos(a),z:z+.23*sin(a),h:.06,u:cos(a)*radial,v:sin(a)*radial,
          w:up,t:0,jet:true,apex:up/19.2,twist:0,theta:0,seed:rand(0,.51),
          size:rand(.053,.091)*Math.sqrt(power),tone})
      }
    }
    event(name,x,z,detail={}){
      const tone=detail.b?(detail.b.core?3:[2,1,0,2,1,0,3][detail.b.row]):0;
      const s=this.sea;
      if(name==='wall'||name==='bat'||name==='serve'){
        const power=name==='wall'?.47:.74;
        s.press(x,z,power,.41);this.wave(x,z,.58,5,.75);this.puff(x,z,power,0,name==='wall'?11:20);
        if(name==='bat')this.shake=.03
      }
      if(name==='miss'){
        s.press(x,z,1.2,.88);this.wave(x,z,1.38,5,1.65,1);this.puff(x,z,1.1,1,31);
        this.streaks.length=0
      }
      if(name==='break'||name==='finish'||name==='pulse'){
        const huge=name==='finish',power=huge?2.05:name==='pulse'?1.52:min(1.32,.82+detail.combo*.038);
        this.lastX=x;this.lastZ=z;this.since=0;
        s.press(x,z,1.18*power,.72*power);
        this.wave(x,z,1.2*power,7.2,1.17*power,tone);
        this.wave(x,z,.79*power,5.32,1.24*power,4);
        this.crowns.push({x,z,t:0,size:power,tone,seed:rand(0,6.28)});
        this.puff(x,z,power,tone,Math.floor(41*power),true);
        this.puff(x,z,power*.83,0,Math.floor(17*power));
        this.jets(x,z,power,tone);
        this.flash=max(this.flash,huge?.85:name==='pulse'?.43:.066*power);
        this.shake=max(this.shake,min(.18,.058*power));
        if(name==='break'){
          // Show one running total for each expanding wave. Merge adjacent
          // impacts on a row when two score labels would occupy the same spot.
          let word=detail.byPulse?this.group:this.words.find(q=>
            !q.pulse&&q.t<.4&&Math.abs(q.x-x)<2.2&&Math.abs(q.z-z)<.82);
          if(!word||word.t>=.76){
            word={x,z,t:0,value:0,pulse:detail.byPulse};
            this.words.push(word);
            if(detail.byPulse)this.group=word
          }
          word.t=min(word.t,.14);word.value+=detail.reward;
          this.slow=max(this.slow,detail.byPulse?.023:.043);
        }else{
          this.halo=1;this.slow=huge?.48:.17;
          if(huge)this.echo=3;
          else this.group=null
        }
      }
    }
    update(dt,g){
      this.time+=dt;this.ambient-=dt;this.since+=dt;
      this.flash*=Math.exp(-dt*6.3);this.shake*=Math.exp(-dt*9.1);
      this.halo*=Math.exp(-dt*2.55);
      const o=g.ball,p=g.bat,s=this.sea;
      // The last wave lifts three successive curtains of spray, then leaves
      // the surface to settle as the court sinks out of sight.
      if(this.echo>0&&this.since>=(4-this.echo)*.214){
        const x=this.lastX,z=this.lastZ,j=4-this.echo,radius=j*1.86,count=18+j*9;
        this.echo--;
        this.wave(x,z,1.36/j,7.4+j*1.7,1.14,[0,1,4,0][j]);
        for(let i=0;i<count;i++){
          const a=i/count*Math.PI*2,r=radius+rand(-.23,.23);
          const u=x+r*cos(a),v=z+r*sin(a);
          s.press(u,v,.42/j,.44);
          this.puff(u,v,.79-j*.11,j%3,3)
        }
      }
      if(g.state==='play'){
        this.streaks.push({x:o.x,z:o.z,t:0});
        if(this.stepId%4===0)s.press(o.x,o.z,.105,.325);
        if(this.stepId%6===0)this.puff(o.x,o.z,.26,0,1)
      }
      if(g.state==='ready'&&this.stepId%118===0){
        s.press(o.x,o.z,.54,.45);this.wave(o.x,o.z,.98,4.7,1.82,4);
      }
      if(Math.abs(p.vx)>.6&&this.stepId%3===0){
        const end=p.x-Math.sign(p.vx)*p.hx;
        s.press(end,p.z,min(.23,Math.abs(p.vx)*.013),.38);this.puff(end,p.z,.42,0,2)
      }
      if(this.ambient<=0){
        this.ambient=rand(.23,.69);
        const x=rand(-14,14),z=rand(-2,23);s.press(x,z,.13,.35);
        this.wave(x,z,.27,2.5,1.24,4)
      }
      this.stepId++;
      if(this.stepId%2===0)s.step();
      for(const key of ['streaks','rings','words','crowns']){
        const arr=this[key];let n=0;
        for(const a of arr){
          a.t+=dt;
          const life=a.dur||(key==='streaks'?.286:key==='words'?.76:.54*a.size);
          if(a.t<life)arr[n++]=a
        }
        arr.length=n
      }
      let n=0;
      for(const a of this.drops){
        a.t+=dt;a.x+=a.u*dt;a.z+=a.v*dt;a.w-=19.2*dt;a.h+=a.w*dt;
        if(!a.jet){a.u*=.996;a.v*=.996;a.theta+=dt*a.twist}
        if(a.h>0){this.drops[n++]=a;continue}
        if(a.seed<.58){
          const power=min(.26,a.size*Math.abs(a.w)*.28);
          s.press(a.x,a.z,power,.235+a.size*.47);
          if((a.shard||a.jet)&&a.seed<.33)this.wave(a.x,a.z,.23,2.63,.6,4)
        }
      }
      this.drops.length=n;
    }
  }
  return {Effects,colors}
})();
if(typeof module!=='undefined')module.exports=Rain;
