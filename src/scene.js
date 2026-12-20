/* Perspective stage. x and z are in the wave tank; h points above the water.
   All solid faces, bevels, wakes and fragments use the same projection. */
const SkyCourt=(()=>{
  'use strict';
  const {PI,abs,min,max,sin,cos,sqrt,hypot,atan2}=Math;
  const {clamp,B,Z}=Tide, tau=PI*2;
  const colors=[
    ['#b1ffff','#4be3f7','#1ca2dd','#1760b5','#d9ffff'],
    ['#ffeaf4','#ffb8dd','#f974b8','#b3438c','#fff9ff'],
    ['#f1e8ff','#c5adff','#9672eb','#6052a7','#fffaff'],
    ['#fffcdc','#ffdaac','#ff997f','#c95587','#fffdf0'],
    ['#c9eaff','#84bfff','#5587fa','#3046b0','#f3faff'],
    ['#cdfff7','#74f3dd','#22c9bd','#137dab','#f3fffd']
  ];
  class Camera{
    constructor(w,h){
      const ar=w/h,d=clamp((ar-.68)/.65,0,1);
      this.w=w;this.h=h;this.horizon=.238+.055*d;this.far=this.horizon+.052;
      this.near=.891+.029*d;this.width=min(w*(.963-.103*d),h*1.205);
      this.r=.236+d*.416;this.scale=this.width/16;this.vs=this.scale*(.67+.12*d);
      this.skyWidth=clamp(ar*(.845-(.025+.191*d))/(2.4*this.horizon),.565,1);
      const q=clamp((this.skyWidth-.51)/.49,0,1);
      this.skyCenter=.623-.123*q*q*(3-2*q);this.skyTop=.025+.191*d
    }
    at(x,z,h=0){
      const u=z/Z,k=1/(1+this.r*(1-u));
      return {x:this.w*.5+x*k*this.scale,y:this.h*(this.far+u*k*(this.near-this.far))-h*k*this.vs,k:k*this.scale}
    }
    pick(px){return (px-this.w*.5)/this.at(0,Tide.P).k}
  }
  function create(g,cam){
    let w,h,t,game,fx,water,still,ratio;
    const at=(x,z,h=0)=>cam.at(x,z,h);
    function path(points,close=true){
      g.beginPath();
      for(let i=0;i<points.length;i++)g[i?'lineTo':'moveTo'](points[i].x,points[i].y);
      if(close)g.closePath()
    }
    function fill(pts,color,stroke,weight=.75){
      path(pts);g.fillStyle=color;g.fill();
      if(stroke){g.lineWidth=weight;g.strokeStyle=stroke;g.stroke()}
    }
    function line(pts,color,weight=1){
      path(pts,false);g.strokeStyle=color;g.lineWidth=weight;g.stroke()
    }
    function oval(x,y,a,b,color,weight=0){
      if(a<=0||b<=0)return;
      g.beginPath();g.ellipse(x,y,a,b,0,0,tau);
      if(weight){g.lineWidth=weight;g.strokeStyle=color;g.stroke()}else{g.fillStyle=color;g.fill()}
    }
    function linear(x,y,X,Y,stops){
      const c=g.createLinearGradient(x,y,X,Y);
      for(let i=0;i<stops.length;i++){
        const k=stops[i];if(typeof k==='string')c.addColorStop(i/(stops.length-1),k);else c.addColorStop(k[0],k[1])
      }
      return c
    }
    function glow(x,y,rx,ry,hex,power=1){
      g.save();g.translate(x,y);g.scale(rx,ry);
      const a=g.createRadialGradient(0,0,0,0,0,1);
      a.addColorStop(0,hex);a.addColorStop(.36,hex+'87');a.addColorStop(1,hex+'00');
      g.globalAlpha*=power;g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore()
    }
    function star(x,y,r,color,rot=0,elong=1.3){
      g.save();g.translate(x,y);g.rotate(rot);
      g.beginPath();g.moveTo(0,-r*elong);g.quadraticCurveTo(.1*r,-.1*r,r,0);
      g.quadraticCurveTo(.1*r,.1*r,0,r*elong);g.quadraticCurveTo(-.1*r,.1*r,-r,0);
      g.quadraticCurveTo(-.1*r,-.1*r,0,-r*elong);g.fillStyle=color;g.fill();g.restore()
    }
    const pos=(x,z,y=0)=>at(x,z,y+clamp(water.height(x,z)*.33,-.118,.14));
    function loop(x,z,r,lift=0,n=64,start=0,arc=tau,wave=0){
      let pts=[];
      for(let i=0;i<=n;i++){
        const a=start+i/n*arc,q=r+wave*(.52*sin(a*12+t*2)+.22*sin(a*23-t*2.2));
        pts.push(pos(x+q*cos(a),z+q*sin(a),lift))
      }
      return pts
    }
    function field(){
      const tl=at(-B,0),tr=at(B,0),bl=at(-B,Z),br=at(B,Z);
      const shade=linear(0,tl.y,0,bl.y,['#436da634','#116dc338','#253f8d32','#3699cc32']);
      fill([tl,tr,br,bl],shade);
      g.save();g.globalCompositeOperation='screen';
      for(const a of [-B,B]){
        const side=Math.sign(a);
        const l=[at(a,0),at(a,Z)],outer=a+side*.113;
        fill([at(a,0),at(outer,0),at(outer,Z),at(a,Z)],'#c5fbff33');
        line(l,'#95f0ff50',6);line(l,'#e0ffffe6',1.45);
        line([at(outer,0),at(outer,Z)],'#ceffffbf',.79);
        for(let j=1;j<43;j++){
          const z=j*.5,size=j%10===0?.25:j%2===0?.117:.055;
          line([at(a,z),at(a-side*size,z)],'#e0ffff9c',j%10===0?1.65:.85)
        }
        for(const z of [0,5,10,15,20,Z]){
          const p=at(a,z),big=z===0||z===Z;
          glow(p.x,p.y,big?23:9,big?21:7,'#9beaff',big?.82:.58);
          if(big)star(p.x,p.y,6.1,'#fff',0);else oval(p.x,p.y,1.75,1.75,'#fff')
        }
        const p=at(a,((t*.21+.44*side+1)%1)*Z);
        glow(p.x,p.y,6,12,'#e1ffff',.91)
      }
      line([tl,tr],'#fff',1.6);
      line([at(-B-.12,-.14),at(B+.12,-.14)],'#ffffffb3',.8);
      g.setLineDash([2,7]);line([bl,br],'#dcffff83',1);g.setLineDash([]);
      for(const side of [-1,1]){
        const x=B*side;
        line([at(x-side*.65,Z),at(x,Z),at(x,Z-.74)],'#fff',1.6);
        line([at(x-side*.45,0),at(x,0),at(x,.56)],'#fff',1.6)
      }
      g.restore()
    }
    function waves(){
      for(const a of fx.rings){
        const age=a.t/a.dur,amp=a.r*(1-age)**1.6,r=.09+a.t*a.v;
        const p=at(a.x,a.z),small=a.r<.6,scale=clamp(p.k/44,.59,1.7);
        if(p.x+r*p.k<0||p.x-r*p.k>w||age>=.98)continue;
        const edge=loop(a.x,a.z,r,.014,small?36:88,0,tau,small?.013:.032);
        g.save();g.globalAlpha=min(1,amp*1.1);
        line(edge,'#175fba79',scale*(small?1.6:5.8));
        g.globalCompositeOperation='screen';
        line(edge,Rain.colors[a.tone]+'a3',scale*(small?1.9:4.2));
        line(edge,'#ecffff',scale*(small?.78:1.62));
        if(!small){
          line(loop(a.x,a.z,r*.87,0,72,0,tau,.03),'#c9f3ffcd',.95*scale);
          for(let i=0;i<4;i++){
            const angle=i*1.57+r*.53;
            line(loop(a.x,a.z,r+.122,.016,16,angle,.85,.02),'#fcffffd3',scale*1.25);
          }
        }
        g.restore()
      }
      if(game.pulse){
        const q=game.pulse,edge=loop(q.x,q.z,q.r,.07,128,0,tau,.075);
        g.save();g.globalCompositeOperation='screen';
        line(edge,'#8bceff78',18);line(edge,'#f9bfffbb',8);line(edge,'#fffde3',2.7);
        g.restore()
      }
    }
    function corners(x,z,l,b,c,H){
      return [[-l+c,-b],[l-c,-b],[l,-b+c],[l,b-c],[l-c,b],[-l+c,b],[-l,b-c],[-l,-b+c]].map(([a,d])=>at(x+a,z+d,H))
    }
    function shadow(x,z,l,b,k,ink){
      const p=at(x,z+.16);
      glow(p.x,p.y,k*l*1.43,k*b*.92,ink,.64)
    }
    function under(b,pad=false){
      const p=at(b.x,b.z),tone=pad?0:palette(b),c=colors[tone];
      shadow(b.x,b.z,b.hx,b.hz+.12,p.k,pad?'#082353':'#172f79');
      const base=at(b.x,b.z+b.hz),L=base.k*b.hx;
      const gradient=linear(base.x,base.y-2,base.x,base.y+p.k*.51,[c[2]+'a0',c[1]+'60',c[0]+'00']);
      const edge=[];
      for(let j=0;j<=11;j++){
        const x=b.x+b.hx*(j/5.5-1),z=b.z+b.hz;
        edge.push(at(x,z,-.68-.036*sin(23*x+5*t)-water.height(x,z)*.36))
      }
      fill([{x:base.x-L,y:base.y-2},{x:base.x+L,y:base.y-2},...edge.reverse()],gradient);
      line([at(b.x-b.hx,b.z+b.hz),at(b.x+b.hx,b.z+b.hz)],'#d3ffffbd',1)
    }
    const ramps=[[2,1,4,0,5,0],[1,3,1,2,4,0,2],[4,2,0,1,3,2,4]];
    function palette(b){
      const i=ramps[game.stage][b.row];
      if(b.core)return 3;
      if((b.col+b.row*2)%7===1&&i===0)return 4;
      if((b.col+b.row*2)%6===2&&i===4)return 2;
      return i
    }
    function block(b){
      const x=b.x,z=b.z,h=b.h+.086+clamp(water.height(x,z)*.27,-.146,.178)+.028*sin(t*1.47+x*.73-z*.37);
      const color=colors[palette(b)],p=at(x,z,h),k=p.k,wi=k*b.hx;
      const c=corners(x,z,b.hx,b.hz,.104,h-.054),top=corners(x,z,b.hx-.056,b.hz-.059,.084,h);
      const bot=corners(x,z,b.hx-.02,b.hz-.02,.1,.062),heel=corners(x,z,b.hx-.078,b.hz-.074,.075,.021);
      const Y=c[4].y,lx=c[6].x,rx=c[3].x;
      const base=linear(0,Y,0,bot[4].y+1,[[0,color[1]],[.13,color[2]],[.57,color[3]],[.81,color[2]],[1,color[1]]]);
      fill(heel,color[3],'#dcffffbb',.97);
      fill(bot,color[3]);
      const start=x>0?6:1;
      fill([bot[start],bot[start+1],c[start+1],c[start]],color[3],color[2],.85);
      for(let i=3;i<=5;i++){
        fill([c[i],c[i+1],bot[i+1],bot[i]],i===4?base:i===3?color[2]:color[1],color[4]+'ba',.64)
      }
      g.save();
      path([c[4],c[5],bot[5],bot[4]]);g.clip();
      g.globalAlpha=.42;
      fill([c[5],bot[5],{x:p.x+wi*.31,y:Y}],color[0]);
      fill([bot[4],{x:p.x-wi*.18,y:bot[5].y},c[4]],color[2]);
      line([bot[5],{x:p.x+wi*.45,y:Y}],color[4],k*.017);
      for(let j=0;j<3;j++){
        const xx=p.x+wi*(.61-.082*j);
        line([{x:xx,y:Y},{x:xx-wi*.17,y:bot[4].y}],color[0],k*(j===0?.036:.012))
      }
      g.restore();
      fill(c,color[0],color[4],.94);
      const light=linear(p.x-wi*.26,top[0].y-2,p.x+wi*.14,top[4].y+2,[[0,color[1]],[.33,color[0]],[.69,color[1]],[1,color[2]]]);
      fill(top,light,color[4],.82);
      g.save();path(top);g.clip();
      fill([top[7],top[0],top[1],top[2],{x:p.x+.23*wi,y:p.y+1},top[6]],'#ffffff46');
      fill([top[6],top[5],top[4],{x:top[4].x-.21*wi,y:top[4].y},top[7]],'#ffffff35');
      fill([top[1],top[2],top[3],{x:p.x+wi*.19,y:p.y}],color[4]+'3f');
      const q=linear(lx,0,rx,0,['#ffffff1a','#ffffff83','#ffffff08','#ffffffaf','#ffffff04']);
      g.fillStyle=q;g.fillRect(lx,top[0].y,rx-lx,top[4].y-top[0].y);
      const sx=p.x+wi*(2*((t*.11+b.col*.043-b.row*.062+1)%1)-1);
      line([{x:sx-wi*.5,y:top[4].y},{x:sx+wi*.38,y:top[0].y}],'#ffffff63',max(.8,k*.06));
      line([{x:sx-wi*.33,y:top[4].y},{x:sx+wi*.55,y:top[0].y}],'#ffffff65',max(.55,k*.018));
      g.restore();
      line([top[7],top[0],top[1]],'#ffffffeb',max(.9,k*.034));
      line([c[6],c[5],c[4],c[3]],'#ffffffed',max(1,k*.031));
      if(b.core){
        const r=k*.24;
        glow(p.x,p.y,r*1.83,r*1.47,'#fff8b6',.93);
        const a=at(x,z-.36,h),cc=at(x+.275,z,h),d=at(x,z+.36,h),e=at(x-.275,z,h);
        fill([a,cc,d,e],'#ffad8298','#fffdf2',1.18);
        star(p.x,p.y,r*.78,'white',0,.93)
      }
      const blink=sin(t*1.63+b.id*19.27);
      if(blink>.9){
        const a=top[1],r=(blink-.9)*k*2.34;
        glow(a.x,a.y,r*2.16,r*1.86,'#d4fcff',.63);
        star(a.x,a.y,r,'#fff',.06)
      }
    }
    function paddle(b){
      const {x,z,hx:a,hz:l}=b,k=at(x,z).k;
      const H=.47+min(.16,abs(water.height(x,z))*.19);
      const front=at(x,z+l,H),lower=at(x,z+l,.012),p=at(x,z,H);
      const base=corners(x,z,a-.049,l,.184,.045),c=corners(x,z,a,l,.2,H-.078),roof=corners(x,z,a-.049,l-.041,.17,H);
      const len=k*a;
      glow(p.x,lower.y,len*1.36,k*.58,'#77faff',.81);
      const strip=linear(0,c[4].y,0,lower.y,[[0,'#b0ffff'],[.14,'#58b4eb'],[.32,'#153e78'],[.69,'#18345b'],[.82,'#6cf4f8'],[1,'#eaffff']]);
      for(let i=2;i<7;i++){
        fill([c[i],c[i+1],base[i+1],base[i]],i===4?strip:'#5eb4d9','#aeffff',1)
      }
      fill(c,'#b4e8ff','#e1ffff',1.3);
      fill(roof,linear(0,roof[0].y,0,roof[4].y,['#92b6df','#f6feff','#bdffff','#60d5ff']),'#f5ffff',1);
      for(const s of [-1,1]){
        const pts=[at(x+s*(a-.51),z-.249,H+.002),at(x+s*(a-.24),z-.249,H+.002),at(x+s*(a-.077),z-.04,H+.002),at(x+s*(a-.077),z+.1,H+.002),at(x+s*(a-.21),z+.256,H+.002),at(x+s*(a-.62),z+.256,H+.002)];
        fill(pts,linear(0,roof[0].y,0,roof[4].y,['#ffe9ec','#ff9ac7','#c15dab']),'#fff6fc',.95);
        const q=at(x+s*(a-.166),z+.17,H+.062);
        glow(q.x,q.y,k*.33,k*.34,'#ffe1ef',.79);star(q.x,q.y,k*.129,'#fff');
        line([at(x+s*(a-.64),z+l,.243),at(x+s*(a-.23),z+l,.243)],'#f7faff',max(1,k*.028))
      }
      line([at(x-a+.3,z+l,H-.085),at(x+a-.3,z+l,H-.085)],'#f5ffff',1.4);
      const mid=at(x,z+l,.219);
      star(mid.x,mid.y,k*.116,'#fffeeb',0,1.05)
    }
    function ball(){
      const o=game.ball,ready=game.state==='ready',v=at(o.x,o.z),u=at(o.x,o.z,.4+.052*sin(t*2.66));
      const r=max(7.6,u.k*Tide.R*1.12);
      glow(v.x,v.y+4,r*1.67,r*.58,'#213969',.85);
      if(ready){
        g.save();g.globalCompositeOperation='screen';
        for(let j=0;j<15;j++){
          const step=.9+j*.41+(t*.87)%.41,a=at(o.x+o.u*step,o.z+o.v*step,.32);
          g.globalAlpha=.97*(1-j/16);
          oval(a.x,a.y,max(1.65,a.k*.047),max(1.65,a.k*.047),'#fff')
        }
        g.restore()
      }
      if(fx.streaks.length){
        const sticks=fx.streaks.map(q=>at(q.x,q.z,.39));sticks.push(u);
        g.save();g.globalCompositeOperation='screen';g.lineCap='round';
        for(let j=0;j<sticks.length-1;j++){
          const a=sticks[j],b=sticks[j+1],f=j/sticks.length;
          line([a,b],'#ffacce80',r*2.04*f+.15);line([a,b],'#fff9e3df',r*1.1*f+.22)
        }
        g.restore()
      }
      glow(u.x,u.y,r*2.67,r*2.67,'#fff5bc',.69);
      if(game.charge===100){
        const arc=r*(1.38+.13*sin(6*t));
        oval(u.x,u.y,arc,arc,'#fffeeaec',1.28);
        for(let i=0;i<3;i++){
          const angle=t*3+i*tau/3;
          star(u.x+arc*cos(angle),u.y+arc*sin(angle),r*.3,'#ffffea',angle)
        }
      }
      const a=g.createRadialGradient(u.x-r*.33,u.y-r*.47,0,u.x,u.y,r);
      for(const [n,c] of [[0,'#fff'],[.24,'#fff'],[.47,'#fffeed'],[.66,'#fff0aa'],[.82,'#ffad72'],[.94,'#ed6e94'],[1,'#fff']])a.addColorStop(n,c);
      oval(u.x,u.y,r,r,a);oval(u.x,u.y,r,r,'#fffce9',max(1.1,r*.075));
      star(u.x-r*.57,u.y-r*.72,r*.5,'#fff',.24)
    }
    function jet(a,tip,r,col){
      const age=a.t/a.apex,stay=clamp(1.14-age,0,1);
      if(stay>0&&!still){
        // Reconstruct the stream in world space behind its leading bead.
        const length=min(a.t,.36)*stay**.56;
        const pts=[tip];
        for(let i=1;i<=7;i++){
          const d=length*i/7;
          pts.push(at(a.x-a.u*d,a.z-a.v*d,max(0,a.h-(a.w-9.6*Tide.DT)*d-9.6*d*d)))
        }
        g.save();g.globalAlpha=stay**.53;
        line(pts,col+'7c',r*2.14);
        line(pts,'#89e0ffbc',r*1.25);
        line(pts,'#ffffffea',max(.83,r*.64));
        g.restore()
      }
      oval(tip.x,tip.y,r,r*1.12,'#80cef8d1');
      oval(tip.x,tip.y,r,r*1.12,'#fbffffdd',.85);
      oval(tip.x-r*.16,tip.y-r*.26,r*.66,r*.71,'#fff')
    }
    function particles(){
      for(const a of fx.drops){
        const p=at(a.x,a.z,a.h);
        if(p.x<-20||p.x>w+20||p.y<-24||p.y>h+24)continue;
        const r=max(.81,p.k*a.size),col=Rain.colors[a.tone];
        if(a.jet)jet(a,p,r,col);
        else if(a.shard){
          const v=a.theta,ct=cos(v),st=sin(v),m=.56*sin(v*1.15);
          const vertices=[[r*ct,0,-r*st],[-st*r*.58,r*m,-ct*r*.58],[-r*ct,0,r*st],[0,-r*.45,st*r*.3]];
          const pts=vertices.map(([x,y,z])=>at(a.x+x/p.k,a.z+z/p.k,a.h+y/p.k));
          fill([pts[0],pts[1],pts[2]],col+'de','#ffffffeb',.96);
          fill([pts[2],pts[3],pts[0]],'#e5ffffaa','#eeffffc4',.68)
        }else{
          const q=at(a.x-a.u*.019,a.z-a.v*.019,a.h-a.w*.019);
          line([q,p],col+'c9',r*1.3);
          oval(p.x,p.y,r*.76,r*.84,'#edffffe6');
          if(a.star)star(p.x,p.y,r*2.6,'#ffffffec',a.theta*.33)
        }
      }
    }
    function crowns(){
      for(const a of fx.crowns){
        const age=a.t/(.54*a.size),mid=Math.sin(PI*age)**.71;
        g.save();g.globalAlpha=max(.04,1-age*.94);
        let prev,foot;
        const R=(.35+1.78*age)*a.size;
        for(let j=0;j<=52;j++){
          const v=j/52*tau,n=cos(v),m=sin(v);
          const tooth=(.5+.5*cos(v*13+a.seed))**3;
          const H=(.29+.22*sin(v*6-a.seed)+tooth*(.99+.4*sin(v*5)))*mid*a.size;
          const r=R+(.08+tooth*.19)*mid;
          const tip=at(a.x+n*r,a.z+m*r,H);
          const base=at(a.x+n*R*.82,a.z+m*R*.82,0);
          if(prev){
            fill([prev,foot,base,tip],j%4?'#b7faff65':'#efffff86');
            line([prev,tip],'#f0ffffed',1.22);
            if(j%4===1)line([base,tip],'#efffffc2',1)
          }
          prev=tip;foot=base
        }
        g.restore()
      }
    }
    function ambience(){
      const density=still?23:min(96,Math.ceil(w/12));
      g.save();g.globalCompositeOperation='screen';
      for(let j=0;j<density;j++){
        const phase=j*236.95,v=.5+.5*sin(phase*2.3+t*1.1);
        const x=w*(.5+.54*sin(phase+.0017*t)),y=h*((j*.6357-t*(.005+.004*v)+5)%1);
        const r=(.59+v*1.56)*(j%6===1?1.99:1);
        g.globalAlpha=v*.72;
        if(j%4===1)star(x,y,r*2.55,'#f8ffff',.13);
        else oval(x,y,r,r,'#ffffffef')
      }
      g.restore()

    }
    function draw(model,effects,surface,motion=false,scale=1){
      game=model;fx=effects;water=surface;w=cam.w;h=cam.h;ratio=scale;
      still=motion;t=motion?3.2:fx.time;
      g.setTransform(ratio,0,0,ratio,0,0);
      g.clearRect(0,0,w,h);
      g.lineJoin='round';g.lineCap='round';
      g.save();
      if(!still&&fx.shake>.002)g.translate(fx.shake*cam.scale*sin(t*151),fx.shake*cam.scale*cos(t*103)*.58);
      const fade=1-clamp((fx.since-.18)/.89,0,1);
      const solid=['bloom','clear','end'].includes(game.state)?fade:1;
      g.save();g.globalAlpha=solid;
      if(solid>0)field();
      const open=game.blocks.filter(b=>b.alive);
      for(const b of open)under(b);
      if(solid>0)under(game.bat,true);
      g.restore();
      waves();
      for(const b of open)block(b);
      crowns();
      if(solid>0){g.save();g.globalAlpha=solid;paddle(game.bat);g.restore()}
      particles();
      if(game.state==='play'||game.state==='ready')ball();
      if(fx.halo>.01){
        g.save();g.globalCompositeOperation='screen';
        const p=at(fx.lastX,fx.lastZ,.62);
        glow(p.x,p.y,w*.65,h*.21,'#c7faff',fx.halo*.85);
        glow(p.x,p.y,w*.21,h*.55,'#fff7fb',fx.halo*.75);
        star(p.x,p.y,fx.halo*h*.25,'rgba(255,255,255,.62)',0,.76);
        g.restore()
      }
      g.restore();
      ambience();
      if(fx.flash>.004&&!still){
        g.fillStyle='rgba(255,253,251,'+fx.flash*.87+')';g.fillRect(0,0,w,h)
      }
      g.save();g.textAlign='center';g.lineWidth=2.4;
      g.shadowBlur=4;g.shadowColor='#345581';g.strokeStyle='#26548db3';g.fillStyle='#fffdfb';
      for(const a of fx.words){
        const p=at(a.x,a.z,(a.pulse?2.5:1.08)+a.t*1.48);
        const size=clamp(min(w*.038,h*.023),12,20)*(a.pulse?1.28:1);
        const label='+'+a.value;
        g.font='600 '+size+'px Georgia,serif';
        g.fillStyle=a.pulse?'#fff4b7':'#fffdfb';
        p.x=clamp(p.x,size*1.8,w-size*1.8);
        g.globalAlpha=clamp((.76-a.t)*2.86,0,1);
        g.strokeText(label,p.x,p.y);g.fillText(label,p.x,p.y)
      }
      g.restore()
    }
    return {draw}
  }
  return {Camera,create}
})();
if(typeof module!=='undefined')module.exports=SkyCourt;
