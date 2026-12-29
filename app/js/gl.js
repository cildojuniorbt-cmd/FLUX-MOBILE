// Picture engine. Every layer goes through one shader: framing, motion blur, grade, curves, LUT, chroma key, effect, transition.
// engine(canvas) is used twice: for the monitor, and for the small live previews in the transition and effect libraries.
import {M} from './media.js';import {S,at,val,prop,fade,gradeOf,onTrack,clamp} from './store.js';import * as Lu from './luts.js';
const VS=`attribute vec2 q;uniform vec4 m;uniform vec2 mv,asp;uniform vec4 crop;varying vec2 u,s;void main(){vec2 p=vec2(q.x*m.x*asp.x,q.y*m.y);p=vec2(p.x*m.z-p.y*m.w,p.x*m.w+p.y*m.z);vec2 o=vec2(p.x/asp.x,p.y)+mv;gl_Position=vec4(o,0.,1.);vec2 k=q*.5+.5;s=k;u=crop.xy+vec2(k.x,1.-k.y)*crop.zw;}`;
const FS=`precision highp float;varying vec2 u,s;uniform sampler2D tex,lut,cur;uniform float op,T,lutI,lutA,fx,fxA,ck,ckT,ckS,tr,tp,vig,role,vel,rad,spin,soft;uniform vec2 blur,asp,shift;uniform vec4 bas,crop;uniform vec3 lift,gam,gain,offs,lev;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*8.7)*.08;}
vec3 L(vec3 c){c=clamp(c,0.,1.);float b=c.b*24.,f=floor(b);vec2 g=c.rg*24.+.5;float y=(lutI*25.+g.y)/1100.;vec3 a=texture2D(lut,vec2((f*25.+g.x)/625.,y)).rgb,d=texture2D(lut,vec2((min(f+1.,24.)*25.+g.x)/625.,y)).rgb;return mix(a,d,b-f);}
vec3 at(vec2 p){vec2 q=(p-crop.xy)/crop.zw;q=1.-abs(1.-mod(q+2.,2.));return texture2D(tex,crop.xy+clamp(q,.002,.998)*crop.zw).rgb;}
vec3 leak(vec2 p,float t){float a=fbm(vec2(p.x*1.6-t*.9,p.y*.9+t*.35)),b=fbm(vec2(p.x*1.1+t*.6,p.y*1.4-t*.2)+9.);float k=smoothstep(.46,.98,a+.26*(1.-p.x))+.5*smoothstep(.55,1.,b+.2*p.x);return min(k,1.)*mix(vec3(.95,.2,.05),vec3(1.,.62,.26),smoothstep(.4,.95,k));}
void main(){vec2 z=crop.zw,p=u+shift*z;float A=op,gl=0.;
 if(fx==7.)gl=fxA*step(.55,h(vec2(floor(T*9.),2.)));if(tr==9.)gl=max(gl,vel);
 if(gl>0.){float r=h(vec2(floor(s.y*22.),floor(T*18.))),r2=h(vec2(floor(s.y*7.),floor(T*14.)));p.x+=((r-.5)*step(.8,r)*.16+(r2-.5)*step(.86,r2)*.22)*gl*z.x;}
 if(fx==6.)p.x+=(sin(s.y*190.+T*30.)*.0012+(h(vec2(floor(s.y*240.),floor(T*24.)))-.5)*.004+.03*smoothstep(.93,1.,sin(s.y*3.+T*.8))*(h(vec2(floor(s.y*120.),T))-.5))*fxA*z.x*2.;
 if(fx==10.&&s.x>.5)p.x=crop.x+(1.-s.x)*z.x;
 float bk=abs(blur.x)+abs(blur.y)+rad+spin+soft+(fx==9.?fxA:0.);vec3 c;
 if(bk>.002){vec3 a=vec3(0.);float j=h(s*vec2(811.,467.)),w=0.;vec2 d=(p-crop.xy)/z-.5;for(int i=0;i<18;i++){float f=(float(i)+j)/18.,g=f*2.3999*18.+j*6.28,r=sqrt(f);vec2 o=blur*(f-.5)-d*rad*f;o+=vec2(-d.y/asp.x,d.x*asp.x)*spin*(f-.5);o+=vec2(cos(g)/asp.x,sin(g))*r*.045*(soft+(fx==9.?fxA:0.));vec3 q=at(p+o*z);float k=1.+dot(q,q)*1.2;a+=q*k;w+=k;}c=a/w;}
 else if(fx==6.){c=vec3(0.);for(int i=0;i<5;i++){float f=float(i)*.0035*fxA*z.x;c.r+=at(p+vec2(f*1.6,0.)).r*.2;c.b+=at(p-vec2(f*1.6,0.)).b*.2;}c.g=at(p).g;}
 else c=at(p);
 if(gl>0.){float d=.016*gl*z.x;c.r=at(p+vec2(d,0.)).r;c.b=at(p-vec2(d,0.)).b;}
 if(fx==2.||fx==3.||fx==4.){vec3 a=vec3(0.);float j=h(s*vec2(511.,367.));for(int i=0;i<24;i++){float f=(float(i)+j)/24.,g=f*57.6+j*6.28;vec2 o=fx==4.?vec2((f-.5)*.9,0.):vec2(cos(g)/asp.x,sin(g))*sqrt(f)*(fx==2.?.05:.11);vec3 q=at(p+o*z);float y=max(q.r,max(q.g,q.b));float k=fx==4.?exp(-abs(f-.5)*7.):1.-f*.7;a+=q*smoothstep(fx==4.?.74:.52,1.,y)*k;}a/=24.;
  if(fx==2.)c=1.-(1.-c)*(1.-min(a*vec3(2.4,.55,.16)*fxA*1.7,.9));if(fx==3.)c=1.-(1.-c)*(1.-min(a*2.3*fxA,.9));if(fx==4.)c+=dot(a,vec3(.33))*vec3(.2,.52,1.)*7.*fxA;}
 if(ck>0.){float d=ck==1.?c.g-max(c.r,c.b):c.b-max(c.r,c.g);float a=1.-smoothstep(.45-ckT*.45,.45-ckT*.45+.02+ckS*.4,d);if(ck==1.)c.g=min(c.g,max(c.r,c.b)+.02);else c.b=min(c.b,max(c.r,c.g)+.02);A*=a;}
 c*=pow(2.,bas.x);c.r*=1.+bas.w*.22;c.b*=1.-bas.w*.22;c=(c-.42)*bas.y+.42;
 c=clamp(c,0.,1.);c=c+offs*.35;c=c+lift*(1.-c)*.5;c*=1.+gain*.8;c=pow(clamp(c,0.,1.),1./max(vec3(.2),1.+gam));
 c=pow(clamp((c-lev.x)/max(.02,lev.z-lev.x),0.,1.),vec3(1./lev.y));
 c=vec3(texture2D(cur,vec2(c.r*.996+.002,.5)).r,texture2D(cur,vec2(c.g*.996+.002,.5)).g,texture2D(cur,vec2(c.b*.996+.002,.5)).b);
 float y=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(y),c,bas.z);if(lutI>=0.)c=mix(c,L(c),lutA);y=dot(c,vec3(.2126,.7152,.0722));
 if(fx==8.){vec2 j=vec2(h(vec2(floor(T*18.),1.)),h(vec2(floor(T*18.),2.)));c=mix(c,vec3(y)*vec3(1.12,.94,.68)+(c-y)*.45,fxA*.8);c*=1.+(j.x-.5)*.09*fxA;float l=h(vec2(floor(s.x*220.+j.x*40.),floor(T*7.)));c+=step(.9965,l)*.22*fxA;c-=step(.72,n(s*vec2(26.,16.)+floor(T*12.)*7.3)-.12)*step(.93,j.y)*.5*fxA;c*=1.-.55*fxA*smoothstep(.34,.72,length((s-.5)*vec2(1.05,1.)));}
 if(fx==1.||fx==8.||fx==6.){vec2 g=s*vec2(asp.x,1.)*(fx==1.?290.:230.);float k=n(g+h(vec2(floor(T*24.),3.))*91.)+n(g*1.9+h(vec2(floor(T*24.),4.))*77.)-1.;c+=k*(fx==1.?.17:.13)*fxA*(.35+.65*(1.-abs(y*2.-.9)));}
 if(fx==6.){c=mix(c,(c-.5)*.86+.53,fxA);c*=1.-.07*fxA*(.5+.5*sin(s.y*900.));}
 if(fx==5.)c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(leak(s,T*.35)*fxA*.85,0.,1.));
 float v=vig+(fx==11.?fxA:0.);c*=1.-v*smoothstep(.22,.95,length((s-.5)*vec2(1.25,1.15)));
 if(fx==14.)c*=step(abs(s.y-.5),mix(.5,.5*asp.x/2.39,smoothstep(0.,1.,fxA)));
 if(tr>0.&&role>.5){float e=smoothstep(0.,1.,tp),k=1.;vec2 q=(s-.5)*vec2(asp.x,1.);
  if(tr==1.||tr==8.)k=e;if(tr==2.||tr==3.||tr==4.||tr==5.||tr==7.)k=smoothstep(.44,.56,tp);if(tr==6.)k=smoothstep(.32,.68,tp+(fbm(s*2.+3.)-.5)*.3);
  if(tr==9.)k=step(h(vec2(floor(s.y*12.),floor(T*12.)))*.7+.15,tp);
  if(tr==10.){float d=length(q),r=e*1.35*max(1.,asp.x*.62);k=1.-smoothstep(r-.16*(1.-e)-.02,r+.001,d);}
  if(tr==11.){float d=dot(q,normalize(vec2(1.,-.35))),r=mix(-1.3,1.3,e)*max(1.,asp.x*.6);k=1.-smoothstep(r-.05,r,d);c+=vec3(1.,.9,.7)*.55*smoothstep(.16,0.,abs(d-r+.03))*step(tp,.98);}
  if(tr==13.)k=smoothstep(1.-e*1.25,1.25-e*1.25+.02,1.-dot(at(u),vec3(.3,.6,.1))*.92);
  if(tr==14.){float d=fbm(q*2.6+4.)*.75+length(q-vec2(.25,-.1))*.42,r=e*1.45;k=smoothstep(r,r-.03,d);float g=smoothstep(r-.17,r-.01,d);c=mix(c,vec3(.98,.3,.05),g*g*g*step(tp,.985));c+=vec3(1.,.66,.3)*.9*smoothstep(.022,0.,abs(d-r+.02))*step(tp,.985);}
  A*=k;}
 if(tr==12.&&role<.5)c*=1.-.62*tp;
 if(tr==7.)c+=pow(vel,7.)*vec3(1.05,1.,.94)*1.15+c*vel*vel*.35;if(tr==6.)c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(leak(s,tp*1.6+2.)*vel*1.15+vel*.1*vec3(1.,.42,.16),0.,1.));
 if(tr==9.){c=mix(c,(c-.5)*1.25+.5,vel);c+=step(1.-vel*.06,h(vec2(floor(s.y*60.),floor(T*24.))))*vec3(.16,.2,.24);}
 gl_FragColor=vec4(clamp(c,0.,1.)*A,A);}`;
export function spline(p,x){const i=Math.min(3,Math.floor(x*4)),u=x*4-i,g=j=>p[clamp(j,0,4)],m=j=>{const a=g(j)-g(j-1),b=g(j+1)-g(j);return j<=0?b:j>=4?a:a*b<=0?0:2*a*b/(a+b)},a=g(i),b=g(i+1),u2=u*u,u3=u2*u;return clamp((2*u3-3*u2+1)*a+(u3-2*u2+u)*m(i)+(3*u2-2*u3)*b+(u3-u2)*m(i+1),0,1)}
const vec=w=>{const m=Math.hypot(w[0],w[1]),a=Math.atan2(w[1],w[0]),r=Math.PI/180;return [m*Math.cos(a+90*r)+w[2],m*Math.cos(a-150*r)+w[2],m*Math.cos(a-30*r)+w[2]]};
const ID=[0,.25,.5,.75,1],FLAT={l:ID,r:ID,g:ID,b:ID};
/** How each of the two pictures travels at moment p (0 to 1) of a transition. */
function move(type,p,over,dir){const e=p<.5?8*p**4:1-8*(1-p)**4,v=Math.min(1,p<.5?8*p**3:8*(1-p)**3),o={x:0,y:0,sx:0,sy:0,z:1,r:0,bx:0,by:0,rad:0,spin:0,soft:0,v:Math.sin(Math.PI*p)};
  if(type===2||type===3){const k=over?-(1-e)*1.6*dir:e*1.6*dir;if(type===2){o.sx=k;o.bx=v*.42}else{o.sy=k;o.by=v*.42}}
  if(type===12){const q=1-(1-p)**4;if(over)o.y=-(1-q)*2*dir;else{o.z=1-.14*q;o.soft=q*.35}}
  if(type===4){o.z=over?1+(1-e)*.9:1+e*1.5;o.rad=v*.42}if(type===5){o.r=(over?-(1-e):e)*1.25*dir;o.z=1+Math.sin(Math.PI*p)*.85;o.spin=v*.5}
  if(type===8)o.soft=Math.sin(Math.PI*p)*1.6;if(type===10&&!over)o.soft=p*.5;return o}
export function engine(cv,small){let gl=cv.getContext('webgl',{premultipliedAlpha:true,alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});if(!gl)return null;
  const tex=new Map();let U={},lt,lr=-1,ct,ck='';
  const mk=unit=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t};
  function setup(){tex.clear();lr=-1;ck='';const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())console.error(gl.getShaderInfoLog(o));return o},pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const q=gl.getAttribLocation(pr,'q');gl.enableVertexAttribArray(q);gl.vertexAttribPointer(q,2,gl.FLOAT,false,0,0);
    U={};for(let i=0,n=gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(pr,i).name;U[a]=gl.getUniformLocation(pr,a)}
    gl.uniform1i(U.tex,0);gl.uniform1i(U.lut,1);gl.uniform1i(U.cur,2);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);lt=mk(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array(3));ct=mk(2)}
  setup();cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{setup();dispatchEvent(new Event('flux-media'))});
  const curves=c=>{const key=c===FLAT?'-':JSON.stringify(c);if(key===ck)return;ck=key;gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,ct);const d=new Uint8Array(1024);for(let i=0;i<256;i++){const l=spline(c.l,i/255);d[i*4]=spline(c.r,l)*255;d[i*4+1]=spline(c.g,l)*255;d[i*4+2]=spline(c.b,l)*255;d[i*4+3]=255}gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,1,0,gl.RGBA,gl.UNSIGNED_BYTE,d)};
  const media=src=>{const m=M[src];if(!m?.ok||m.type==='aud')return null;let t=tex.get(src);if(!t){if(tex.size>(small?48:14)){const [k,o]=tex.entries().next().value;gl.deleteTexture(o.t);tex.delete(k)}t={t:mk(0),f:0}}else tex.delete(src);tex.set(src,t);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.t);const e=small&&m.sm||m.el;if(m.type==='vid'&&e===m.el?e.readyState>=2:!t.f||m.vivo){try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,e);t.f=1}catch(e){}}return m};
  const f=(n,v)=>gl.uniform1f(U[n],v),v3=(n,a)=>gl.uniform3f(U[n],a[0],a[1],a[2]);
  function layer(c,t,tr,tp,over,dir){if(c.fit){lay(c,t,tr,tp,over,dir,1);lay(c,t,tr,tp,over,dir,2)}else lay(c,t,tr,tp,over,dir,0)}
  // part 1: the same picture, blurred and darker, filling the frame; part 2: the whole picture on top
  function lay(c,t,tr,tp,over,dir,part){const m=media(c.src);if(!m)return;const W=cv.width,H=cv.height,p=n=>val(c,n,t),g=gradeOf(c),r=W/H,ma=m.w/m.h,mo=move(tr,tp,over,dir),fx=prop(c,'fx'),fa=p('fxA')/100;let z=part===1?mo.z*1.25:p('scale')/100*mo.z*(part?.96:1),mx=p('x')/50+mo.x,my=-p('y')/50+mo.y,ro=p('rot')*Math.PI/180+mo.r;
    if(fx===12)z*=1+Math.max(0,1-((t*2)%1)*3.2)**2*.09*fa;if(fx===13){z*=1+.05*fa;const q=t*1.7;mx+=(Math.sin(q*1.3)+Math.sin(q*2.9+1)*.5+Math.sin(q*6.1)*.18)*.018*fa;my+=(Math.sin(q*1.7+2)+Math.sin(q*3.7)*.5+Math.sin(q*7.3)*.18)*.02*fa;ro+=Math.sin(q*1.1+.5)*.008*fa}
    // stills drift a little, so that they play like a take
    const dr=m.type==='img'?1+.035*Math.sin((t-c.start)*.35):1,cw=part===2?1:(ma>r?r/ma:1)/dr/1.036,ch=part===2?1:(ma>r?1:ma/r)/dr/1.036,pn=c.pan||(c.src==='maria'&&r<1?[.2*(1-cw)+cw/2,.5]:[.5,.5]),cx=clamp(pn[0]-cw/2,0,1-cw),cy=clamp(pn[1]-ch/2,0,1-ch),zx=part===2&&ma<r?ma/r:1,zy=part===2&&ma>r?r/ma:1;
    gl.uniform4f(U.m,z*zx,z*zy,Math.cos(ro),Math.sin(ro));gl.uniform2f(U.mv,mx,my);gl.uniform2f(U.asp,r,1);gl.uniform4f(U.crop,cx,cy,cw,ch);gl.uniform2f(U.blur,mo.bx,mo.by);gl.uniform2f(U.shift,mo.sx,mo.sy);f('rad',mo.rad);f('spin',mo.spin);f('soft',mo.soft+(part===1?1.5:0));f('vel',tr?mo.v:0);f('role',over?1:0);f('tr',tr);f('tp',tp);
    if(lr!==Lu.rev&&Lu.data){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,lt);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,Lu.atlas);lr=Lu.rev}
    const li=prop(c,'lut'),ab=S.ab;f('op',p('op')/100*fade(c,t));f('T',t%61);f('lutI',ab||!li||lr<1||!Lu.NAMES[li]?-1:li-1);f('lutA',p('lutA')/100);f('fx',fx);f('fxA',fa);f('ck',prop(c,'ck'));f('ckT',p('ckTol')/100);f('ckS',p('ckSoft')/100);f('vig',ab?0:p('vig')/100+(part===1?.35:0));
    if(ab){gl.uniform4f(U.bas,0,1,1,0);for(const n of ['lift','gam','gain','offs'])v3(n,[0,0,0]);v3('lev',[0,1,1]);curves(FLAT)}
    else{gl.uniform4f(U.bas,p('exp')/50,1+p('con')/100,1+p('sat')/100,p('tem')/100);v3('lift',vec(g.w.lift));v3('gam',vec(g.w.gamma));v3('gain',vec(g.w.gain));v3('offs',vec(g.w.offset));v3('lev',[g.lev[0]/100,g.lev[1]/100,Math.max(g.lev[2]/100,g.lev[0]/100+.02)]);curves(c.g?g.cur:FLAT)}
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  const clear=()=>{gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)};
  // In: the clip arrives over the one before it. Out: the clip leaves and uncovers the one after it. With no neighbour it is black, or the track below.
  function track(k,t,A){const c=A?A.find(c=>c.tr===k&&t>=c.start-1e-4&&t<c.start+c.dur-1e-4):at(k);if(!c)return;const u=c.t?(t-c.start)/c.t.dur:1,e=c.start+c.dur,o=c.tO?(e-t)/c.tO.dur:1;if(u>=1&&o>=1)return layer(c,t,0,1,true,1);const L=A?A.filter(x=>x.tr===k):onTrack(k),i=L.indexOf(c),q=L[i-1],n=L[i+1];
    if(u<1){const a=c.t.type,b=clamp(u,0,1);if(q&&Math.abs(q.start+q.dur-c.start)<.05)layer(q,c.start-.001,a,b,false,1);layer(c,t,a,b,true,1)}
    else{const a=c.tO.type,b=clamp(o,0,1);if(n&&Math.abs(n.start-e)<.05)layer(n,n.start+.001,a,b,false,-1);layer(c,t,a,b,true,-1)}}
  const fake=(src,o={})=>({id:'',src,start:0,dur:999,p:{},k:{},...o});
  return {ok:()=>!gl.isContextLost()&&cv.isConnected,frame(){if(gl.isContextLost()||!cv.isConnected)return;clear();for(const k of ['V1','V2'])if(!S.hide[k])track(k,S.t)},
   clips(A,t){if(gl.isContextLost())return;clear();const ab=S.ab;S.ab=false;for(const k of ['V1','V2'])track(k,t,A);S.ab=ab},
   pair(a,b,type,p,out){if(gl.isContextLost())return;clear();const ab=S.ab;S.ab=false;const t=p*1.2+.01;if(!type)layer(fake(p<.5?a:b),t,0,1,true,1);else if(out){layer(fake(b),t,type,1-p,false,-1);layer(fake(a),t,type,1-p,true,-1)}else{layer(fake(a),t,type,p,false,1);layer(fake(b),t,type,p,true,1)}S.ab=ab},
   one(src,fx,t){if(gl.isContextLost())return;clear();const ab=S.ab;S.ab=false;layer(fake(src,{p:{fx,fxA:80}}),t,0,1,true,1);S.ab=ab}}}
