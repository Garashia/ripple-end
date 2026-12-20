/* Height/vertical-velocity wave tank. One 60 Hz update per two physics ticks.
   Equal cells in both world directions keep incident and reflected rings circular. */
const Sea=(()=>{
  'use strict';
  const {min,max,abs,sqrt,floor,sin,cos}=Math;
  const NX=181,NZ=171,S=5,CX=90,CZ=29,N=NX*NZ;
  class Surface{
    constructor(){
      this.h=new Float32Array(N);this.v=new Float32Array(N);
      this.foam=new Float32Array(N);this.loss=new Float32Array(N);
      this.pixels=new Uint8Array(N*4);
      for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){
        const edge=min(i,j,NX-1-i,NZ-1-j);
        this.loss[j*NX+i]=.979-.26*max(0,1-edge/10)**2
      }
    }
    press(x,z,force,r=.54){
      const a=CX+x*S,b=CZ+z*S,w=r*S,t=w*1.9;
      for(let j=max(1,Math.ceil(b-t));j<=min(NZ-2,b+t);j++)
        for(let i=max(1,Math.ceil(a-t));i<=min(NX-2,a+t);i++){
          const d=((a-i)**2+(b-j)**2)/(w*w),n=j*NX+i;
          const u=Math.exp(-d*1.65);
          // Displace a central cavity, with a lip of displaced water around it.
          this.v[n]+=(d*1.7-1)*u*force;
          this.foam[n]=min(1,this.foam[n]+u*abs(force)*1.2)
        }
    }
    height(x,z){
      const a=CX+x*S,b=CZ+z*S,i=floor(a),j=floor(b);
      if(i<0||j<0||i>=NX-1||j>=NZ-1)return 0;
      const n=i+j*NX,h=this.h,tx=a-i,tz=b-j;
      return ((h[n]*(1-tx)+h[n+1]*tx)*(1-tz)+(h[n+NX]*(1-tx)+h[n+NX+1]*tx)*tz)
    }
    step(){
      const h=this.h,v=this.v,f=this.foam;
      for(let j=1;j<NZ-1;j++)for(let n=j*NX+1,end=n+NX-2;n<end;n++){
        const lap=h[n-1]+h[n+1]+h[n-NX]+h[n+NX]-4*h[n];
        v[n]=(v[n]+lap*.378-h[n]*.0016)*this.loss[n];
        f[n]=min(1,max(f[n]*.934,abs(lap)*.96+abs(v[n])*.73-.11))
      }
      for(let i=0;i<N;i++)h[i]=max(-1.5,min(1.5,h[i]+v[i]));
    }
    pack(){
      const a=this.h,p=this.pixels;
      for(let i=0;i<N;i++){
        const x=i%NX,j=i*4;
        if(i<NX||i>=N-NX||!x||x===NX-1){p[j]=p[j+1]=p[j+2]=128;p[j+3]=0;continue}
        p[j]=max(0,min(255,128+(a[i+1]-a[i-1])*405));
        p[j+1]=max(0,min(255,128+(a[i+NX]-a[i-NX])*405));
        p[j+2]=max(0,min(255,128+a[i]*252));p[j+3]=this.foam[i]*255;
      }
      return p
    }
  }
  const VS='#version 300 es\n'+
  'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}';
  const FS='#version 300 es\n'+
  `precision highp float;
uniform vec4 view,sea,air;
uniform sampler2D horizon,noiseTex,swell;
out vec4 pixel;
float sat(float x){return clamp(x,0.,1.);}
vec3 tint(vec3 c){
  if(air.z<.5)return c;
  float l=dot(c,vec3(.2,.6,.2));
  if(air.z<1.5)return c*vec3(1.,.85,.89)+vec3(.23,.005,.072)*(1.-l);
  return c*vec3(.65,.8,1.)+vec3(.041,.015,.13)*l;
}
vec2 fine(vec2 uv){return texture(noiseTex,uv/256.).rg-.5;}
void main(){
 vec2 uv=vec2(gl_FragCoord.x/view.x,1.-gl_FragCoord.y/view.y);
 float x=uv.x,y=uv.y,t=sea.w,top=view.z;
 float lens=smoothstep(1.1,2.,view.x/view.y);
 float skyX=mix(.623,.5,smoothstep(.51,1.,air.x))+(x-.5)*air.x+lens*(.12*tanh(6.3*(x-.61))-.24*(x-.5));
 if(y<top){
   float skyY=mix(air.y,.845,y/top);
   vec3 c=texture(horizon,vec2(skyX,skyY)).rgb;
   c=mix(c,vec3(.92,.972,1.),.048);
   pixel=vec4(tint(c),1.);return;
 }
 float d=(y-top)/(1.-top),D=(y-view.w)/(sea.x-view.w);
 float k=(1.+D*sea.z)/(1.+sea.z);
 vec2 p=vec2((x-.5)*16./sea.y,21.6*D)/k;
 vec2 grid=(p*5.+vec2(90.5,29.5))/vec2(181.,171.);
 vec4 water=texture(swell,grid);
 vec3 wave=(water.xyz*255.-128.)/127.;
 float side=smoothstep(7.93,8.14,abs(p.x));
 float inside=(1.-side)*smoothstep(-.18,.05,p.y)*(1.-smoothstep(21.55,21.84,p.y));
 vec2 q=vec2((x-.5)*view.x/view.y*38.,d*97.)/(d+.34);
 vec2 n1=fine(q*.48+vec2(t*.53,-t*.33));
 vec2 n2=fine(q*1.63+vec2(-t*.48,t*.5)+n1*.79);
 vec2 n3=fine(q*5.7+vec2(t*1.03,t*.74)+n2);
 vec2 n4=fine(q*9.+vec2(-t*1.21,t*.9));
 vec2 nn=n1*.14+n2*.27+n3*.24+n4*.16;
 float tilt=nn.y+wave.y*.47;
 vec2 offset=nn*vec2(.151,.64)*(.11+sqrt(d)) +wave.xy*vec2(.085,.26);
 vec2 ref=vec2(skyX,.845-.77*pow(d,.70))+offset*smoothstep(.0,.032,d);
 vec3 mirror=textureLod(horizon,ref,1.25+1.45*d).rgb;
 vec3 blue=mix(vec3(.27,.69,.92),vec3(.047,.318,.667),smoothstep(.0,.97,d));
 blue+=vec3(.02,.08,.1)*sin(.43*p.x+sin(.48*p.y)+t*.15);
 vec3 c=mix(mirror,blue,.16+.47*sqrt(d)+.13*inside);
 c=mix(c,vec3(.065,.348,.674),inside*(.082+.16*max(0.,1.-d*3.)));
 c+=vec3(.25,.47,.50)*tilt*(.28+.54*sqrt(d));
 // Refracted filaments under the surface
 vec2 f=p*vec2(2.2,1.78)+nn*.54+wave.xy*.29;
 vec2 w=f;
 w+=sin(f.yx*1.57+t*.61)+.34*cos(f*1.42+f.yx-.58*t);
 float net=abs(sin(w.x)+sin(w.y+.6*cos(w.x-t*.52))+.45*cos(w.y*.67+w.x));
 c+=vec3(.10,.23,.245)*pow(max(0.,1.-net*.9),9.)*smoothstep(.25,1.,d);
 // Glints stretching away from the low summer sun
 float dx=skyX-.787+.13*nn.x+.08*wave.x;
 float light=exp(-abs(dx)/(d*.11+.017));
 float spark=smoothstep(.094,.167,nn.x*.5+nn.y+n4.y*.23);
 c+=light*vec3(.95,.62,.46)*(.23+spark*2.35)*(1.-.56*d);
 c+=vec3(.84,.91,1.)*smoothstep(.236,.33,nn.x+nn.y*.78+n4.x*.12)*(.45+.28*light);
 c+=vec3(.99,.81,.94)*.21*exp(-d*17.);
 // Fresnel-like wave crests and entrained bubbles
 float ridge=length(wave.xy);
 c+=vec3(.52,.83,1.)*(.33*ridge+.12*wave.z+.27*smoothstep(.27,.74,ridge)+water.a*.64);
 c+=vec3(.44,.62,.72)*smoothstep(.46,.82,abs(wave.y)+ridge*.4+nn.x*.18);
 c+=vec3(.03,.09,.12)*air.w;
 float shade=1.-.23*smoothstep(.79,1.,d);
 pixel=vec4(tint(c)*shade,1.);
}
`;
  function gpu(cv,img){
    const gl=cv.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
    if(!gl)throw Error('no GL');
    const program=gl.createProgram();
    for(const [stage,text] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){
      const s=gl.createShader(stage);gl.shaderSource(s,text);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program,s)
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc=k=>gl.getUniformLocation(program,k);
    const locView=loc('view'),locSea=loc('sea'),locAir=loc('air');
    function texture(unit,k,wrap){
      const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);
      gl.uniform1i(loc(k),unit);
      for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,wrap?gl.REPEAT:gl.CLAMP_TO_EDGE);
      for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,a,gl.LINEAR);
    }
    texture(0,'horizon',false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    texture(1,'noiseTex',true);
    const pattern=noise();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,pattern);
    texture(2,'swell',false);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NX,NZ,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    return (cam,t,water,stage,energy)=>{
      gl.viewport(0,0,cv.width,cv.height);
      gl.uniform4f(locView,cv.width,cv.height,cam.horizon,cam.far);
      gl.uniform4f(locSea,cam.near,cam.width/cam.w,cam.r,t);
      gl.uniform4f(locAir,cam.skyWidth,cam.skyTop,stage,energy);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,NX,NZ,gl.RGBA,gl.UNSIGNED_BYTE,water.pack());
      gl.drawArrays(gl.TRIANGLES,0,3)
    }
  }
  function noise(){
    let r=90349;const map=new Uint8Array(256*256*4);
    for(let i=0;i<map.length;i++){r=(Math.imul(r,1664525)+1013904223)>>>0;map[i]=r>>>24}
    return map
  }
  // The same tank drives a software refraction pass when WebGL is unavailable.
  function cpu(cv,img){
    const g=cv.getContext('2d',{alpha:false}),off=document.createElement('canvas');
    const tmp=document.createElement('canvas'),s=tmp.getContext('2d',{willReadFrequently:true});
    const C=1024,H=427;tmp.width=C;tmp.height=H;s.drawImage(img,0,0,C,H);
    const sky=s.getImageData(0,0,C,H).data,hash=noise();
    const row=new Float32Array(NX*3);
    let a,W,L,raw,pix,map,hot,skyHeight,depth,rays;
    function prepare(cam,quality){
      W=max(1,Math.floor(min(cv.width,782)*quality));
      L=max(1,Math.floor(min(cv.height*(1-cam.horizon),526)*quality));
      off.width=W;off.height=L;a=off.getContext('2d');raw=a.createImageData(W,L);
      pix=raw.data;map=new Float32Array(W*L);hot=new Float32Array(W*L);
      depth=new Float32Array(L);rays=new Uint8Array(W*L);
      for(let y=0;y<L;y++){
        const Y=cam.horizon+(1-cam.horizon)*y/L,D=(Y-cam.far)/(cam.near-cam.far),k=(1+D*cam.r)/(1+cam.r);
        const mz=21.6*D/k;
        depth[y]=max(0,min(NZ-1.001,mz*S+CZ));
        for(let x=0;x<W;x++){
          const mx=(x/W-.5)*cam.w*16/(k*cam.width);
          map[y*W+x]=max(0,min(NX-1.001,mx*S+CX));
          hot[y*W+x]=Math.exp(-abs(cam.skyCenter+(x/W-.5)*cam.skyWidth-.787)/(.027+y/L*.102));
          const p=mx*2.18,q=mz*1.8;
          const caustic=abs(sin(p+sin(q*1.58))+.82*sin(q+cos(p*1.69))+.45*cos(q*.67+p));
          rays[y*W+x]=max(0,1-caustic)**7*62*(y/L)**2
        }
      }
      skyHeight=Math.ceil(cv.height*cam.horizon);
    }
    let last='';
    return (cam,t,water,stage,energy,quality=1)=>{
      const key=cv.width+','+cv.height+','+quality;
      if(last!==key){prepare(cam,quality);last=key}
      const wave=water.pack();
      const w=img.naturalWidth,h=img.naturalHeight;
      g.drawImage(img,w*(cam.skyCenter-.5*cam.skyWidth),h*cam.skyTop,w*cam.skyWidth,h*(.845-cam.skyTop),0,0,cv.width,skyHeight+1);
      for(let y=0;y<L;y++){
        const d=y/L,d1=sqrt(d),by=H*(.845-.77*d**.7),q=t*1.2+y*.4;
        const s=sin(q+cos(y*.13-t*.85)),factor=.21+.54*d1;
        const vert=1-.18*d**4,haze=10*Math.exp(-26*d);
        // Interpolate in depth just once per scanline to avoid rectangular
        // highlights and keep the software path inexpensive.
        const level=depth[y]|0,fz=depth[y]-level;
        for(let k=0;k<NX;k++){
          const j=(level*NX+k)*4,next=j+NX*4;
          row[3*k]=(wave[j]*(1-fz)+wave[next]*fz-128)/127;
          row[3*k+1]=(wave[j+1]*(1-fz)+wave[next+1]*fz-128)/127;
          row[3*k+2]=(wave[j+3]*(1-fz)+wave[next+3]*fz)*.68
        }
        for(let x=0;x<W;x++){
          const i=y*W+x,j=i*4,col=map[i]|0,wi=3*col,fx=map[i]-col;
          const dx=row[wi]*(1-fx)+row[wi+3]*fx,dz=row[wi+1]*(1-fx)+row[wi+4]*fx;
          const foam=row[wi+2]*(1-fx)+row[wi+5]*fx;
          const u0=x/7+.7*s+3,n=u0|0,frac=u0-n,hidx=((y*407+n)&65535)*4;
          const noise=(hash[hidx]*(1-frac)+hash[(hidx+4)&262143]*frac-128)*.0043*s+(hash[((i*29)&65535)*4+1]-128)*.001;
          const u=cam.skyCenter+(x/W-.5)*cam.skyWidth+noise*.025+dx*.09;
          const o=4*(clampI(u*C,C)+clampI(by+(noise*.105*d1+dz*.21)*H,H)*C);
          const rim=min(1,dx*dx+dz*dz);
          const shine=(noise>.44?(noise-.44)*655:0)+hot[i]*(49+max(0,noise)*463)+foam+rim*159;
          const f=noise*28+dz*34+energy*11+haze+rays[i]*(.52+noise+.13*s);
          pix[j]=(sky[o]*(1-factor)+(70-56*d)*factor+shine+f+(stage===1?36:0))*vert;
          pix[j+1]=(sky[o+1]*(1-factor)+(182-94*d)*factor+shine+f*1.6+(stage===1?-16:0))*vert;
          pix[j+2]=(sky[o+2]*(1-factor)+(242-67*d)*factor+shine+f*1.65)*vert;
          pix[j+3]=255;
        }
      }
      a.putImageData(raw,0,0);g.drawImage(off,0,skyHeight,cv.width,cv.height-skyHeight);
      if(stage){g.fillStyle=stage===1?'rgba(255,94,141,.16)':'rgba(24,39,126,.23)';g.fillRect(0,0,cv.width,cv.height)}
    }
    function clampI(a,len){return a<0?0:a>=len?len-1:a|0}
  }

  return {Surface,gpu,cpu,FS,VS,noise}
})();
if(typeof module!=='undefined')module.exports=Sea;
