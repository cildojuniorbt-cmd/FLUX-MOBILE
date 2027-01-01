// Real export. Every frame goes through the same picture engine and the same titles as the monitor, is encoded on the device (WebCodecs) and written
// to an MP4. The sound is mixed apart, sample by sample. In the iPhone app the file goes straight to the app, which adds the sound and saves to Photos.
import {M,decoded} from './media.js';import {S,val,prop,fade,clamp} from './store.js';import {engine} from './gl.js';import {draw} from './motion.js';import {NATIVO,pedir,b64} from './nativo.js';
import {Muxer,ArrayBufferTarget,StreamTarget} from './mp4-muxer.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms)),HZ=48000;
export const has=()=>typeof VideoEncoder!=='undefined';
/** Pixels of the video for a proportion ("16:9") and a resolution, named by the smaller side. */
export function pixels(asp,res){const [a,b]=asp.split(':').map(Number),s={'4K':2160,'1080p':1080,'720p':720}[res]||1080,e=x=>Math.round(x/2)*2;return a>=b?[e(s*a/b),s]:[s,e(s*b/a)]}
export const QUAL={'Máxima':1.6,'Alta':1,'Leve':.6};
/** Bits per second, sized for phones: in HEVC, 1080p at 30 frames takes about 38 MB a minute and 4K about 105 MB. H.264 needs more for the same look. */
export const bitrate=(asp,res,fps,fmt,q)=>{const [w,h]=pixels(asp,res);return Math.round(5e6*(w*h/2073600)**.75*(fps/30)**.6*(QUAL[q]||1)*(fmt.includes('HEVC')?1:1.6)/1e4)*1e4};
const good=new Map;
/** Does this encoder really work here? Some say they are supported, take the frames and never give anything back. */
async function alive(cfg){const k=[cfg.codec,cfg.width,cfg.height].join();if(good.has(k))return good.get(k);let n=0,bad=false,e=null;try{const c=document.createElement('canvas');c.width=cfg.width;c.height=cfg.height;const x=c.getContext('2d',{alpha:false});e=new VideoEncoder({output:()=>n++,error:()=>bad=true});e.configure(cfg);for(let i=0;i<8;i++){x.fillStyle=`rgb(${i*30},90,140)`;x.fillRect(0,0,c.width,c.height);const f=new VideoFrame(c,{timestamp:Math.round(i*1e6/cfg.framerate)});e.encode(f,{keyFrame:!i});f.close()}let done=false;e.flush().then(()=>done=true,()=>bad=true);for(const t=performance.now();!done&&!bad&&performance.now()-t<(n?6000:3500);)await wait(10);bad||=!done||!n}catch(z){bad=true}try{e?.close()}catch(z){}good.set(k,!bad);return !bad}
async function codec(w,h,fps,br,fmt){const px=w*h,H=px>2.1e6*1.1?[153,'33']:fps>31?[123,'2a']:[120,'28'],hv=[['hevc',`hvc1.1.6.L${H[0]}.B0`],...(NATIVO?[]:[['hevc',`hev1.1.6.L${H[0]}.B0`]])],av=[['avc','avc1.6400'+H[1]],['avc','avc1.4d00'+H[1]],['avc','avc1.4200'+H[1]]],o=[['vp9',px>2.3e6?'vp09.00.51.08':'vp09.00.41.08'],['av1','av01.0.12M.08']];
  for(const [m,c] of [...(fmt.includes('HEVC')?[...hv,...av]:[...av,...(NATIVO?hv:[])]),...(NATIVO?[]:o)]){const cfg={codec:c,width:w,height:h,bitrate:m==='avc'&&fmt.includes('HEVC')?Math.round(br*1.6):br,framerate:fps,latencyMode:'quality',...(m==='avc'?{avc:{format:'avc'}}:m==='hevc'?{hevc:{format:'hevc'}}:{})};try{if((await VideoEncoder.isConfigSupported(cfg)).supported&&await alive(cfg))return [m,cfg]}catch(e){}}throw Error('codec')}

/* ---------- titles: the same markup of the monitor, painted by the browser itself into a picture ---------- */
const FACE=[['Archivo','archivo',' font-weight:100 900;font-stretch:62% 125%;'],['Inter','inter',' font-weight:100 900;'],['Instrument Serif','serif',' font-weight:400;font-style:normal;'],['Instrument Serif','serif-i',' font-weight:400;font-style:italic;'],['JetBrains Mono','mono',' font-weight:100 800;']],fz={};
const face=async f=>fz[f]??=new Uint8Array(await (await fetch(`fontes/${f}.woff2`)).arrayBuffer()).reduce((s,b)=>s+String.fromCharCode(b),'');
export async function fonts(html){let css='';for(const [n,f,x] of FACE)if(html.includes(n==='Inter'?'font-family:Inter':n)&&(f!=='serif-i'||html.includes('italic')))css+=`@font-face{font-family:'${n}';src:url(data:font/woff2;base64,${btoa(await face(f))}) format('woff2');${x}}`;return css}
const wrap=document.createElement('div');
export const page=(html,css,W,H)=>{wrap.innerHTML=html;const x=[...wrap.childNodes].map(n=>new XMLSerializer().serializeToString(n)).join('');return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><foreignObject x="0" y="0" width="${W}" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml" style="position:relative;width:${W}px;height:${H}px;overflow:hidden;line-height:1.35"><style>${css}*{box-sizing:border-box}.ttl{position:absolute;display:block;font-size:${Math.min(W,H)/100}px;width:max-content;max-width:none;white-space:normal;line-height:1.2}.ttl.fr{width:auto}i{font-style:normal}</style>${x}</div></foreignObject></svg>`};
// decode() can hang on the iPhone after the first picture, so this waits for the load event, and tries again when it does not come
const once=(svg,ms)=>new Promise((ok,no)=>{const i=new Image(),to=setTimeout(()=>{i.onload=i.onerror=null;no(Error('titulo'))},ms);i.onload=()=>{clearTimeout(to);ok(i)};i.onerror=()=>{clearTimeout(to);no(Error('titulo'))};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)});
export const picture=async svg=>{for(let n=0;;n++)try{return await once(svg,3000)}catch(e){if(n>1)throw e}};
function painter(W,H){let last='',img=null,css='',cssK='',warm=0;return async list=>{if(!list.length)return null;const html=list.join('');if(html===last)return img;last=html;
  if(NATIVO&&self.FLUX_NATIVO.titulos){const r=await pedir('titulo',{html:page(html,'',W,H).replace(/^<svg[^>]*><foreignObject[^>]*>|<\/foreignObject><\/svg>$/g,''),w:W,h:H});img=new Image();img.src=r;await img.decode();return img}
  const k=['Archivo','Inter,','Instrument','italic','JetBrains'].map(n=>html.includes(n)).join();if(k!==cssK){cssK=k;css=await fonts(html);warm=0}const s=page(html,css,W,H);img=await picture(s);if(!warm){warm=1;for(let n=0;n<2;n++){await wait(60);img=await picture(s)}}return img}}

/* ---------- video files: put each one exactly on the moment the frame needs ---------- */
async function put(el,t){/* a hair past the start of the frame: containers round their times */t=clamp(t+.004,0,Math.max(0,(el.duration||1e9)-.02));if(Math.abs(el.currentTime-t)<.002&&el.readyState>=2&&!el.seeking)return;
  await new Promise((ok,no)=>{const to=setTimeout(()=>{fim();el.readyState>=2?ok():no(Error('video'))},8000),fim=()=>{clearTimeout(to);el.removeEventListener('seeked',a);el.removeEventListener('error',b)},a=()=>{fim();ok()},b=()=>{fim();no(Error('video'))};el.addEventListener('seeked',a);el.addEventListener('error',b);el.currentTime=t});
  for(let n=0;n<100&&el.readyState<2;n++)await wait(10)}
const where=(c,t)=>c.off+(t-c.start)*prop(c,'speed')/100;

/* ---------- sound ---------- */
/** Changes the speed and keeps the pitch (overlap-add with a search for the best match). */
export function stretch(x,sp){const n=1024,hop=n/2,look=256,len=Math.max(1,Math.floor(x.length/sp)),o=new Float32Array(len+n),w=new Float32Array(n);for(let i=0;i<n;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/n);let prev=0;for(let k=0;k*hop<len;k++){let b=Math.round(k*hop*sp);if(k){const want=prev+hop;let best=-1e9,at=b;for(let d=-look;d<=look;d+=4){const p=b+d;if(p<0||p+n>=x.length||want+n>=x.length)continue;let s=0,e=1e-6;for(let i=0;i<n;i+=8){s+=x[want+i]*x[p+i];e+=x[p+i]**2}s/=Math.sqrt(e);if(s>best){best=s;at=p}}b=at}for(let i=0;i<n;i++)o[k*hop+i]+=(x[b+i]||0)*(k?w[i]:i<hop?1:w[i]);prev=b}return o.subarray(0,len)}
const dec=new Map;
async function decode(id){if(dec.has(id))return dec.get(id);let d=null;const m=M[id];try{d=await decoded(m,HZ)}catch(e){}dec.set(id,d);return d}
const knee=v=>{const a=Math.abs(v);return a<.85?v:Math.sign(v)*(.85+.15*Math.tanh((a-.85)/.15))};
/** The whole mix as 16-bit stereo, or null when nothing sounds. `heard` says whether a track is on. */
export async function mix(clips,total,{heard,db,step=()=>{},stop=()=>false}){const L=clips.filter(c=>/^[AV]/.test(c.tr)&&!c.mu&&heard(c.tr)&&['vid','aud'].includes(M[c.src]?.type)),miss=[];dec.clear();const N=Math.ceil(total*HZ),out=new Int16Array(N*2),T=[];
  for(const c of L){step();if(stop())return null;const q=await decode(c.src),d=q?.d,sk=q?.skip||0;if(!d){if(M[c.src].type==='aud')miss.push(c.name);continue}const sp=clamp(prop(c,'speed')/100,.25,4);if(sp===1){T.push({c,d,off:c.off+sk,left:d.duration-sk-c.off});continue}
    const a=Math.max(0,Math.floor((c.off+sk)*d.sampleRate)),b=Math.min(d.length,Math.ceil((c.off+sk+c.dur*sp)*d.sampleRate));if(b<=a)continue;const ch=[0,Math.min(1,d.numberOfChannels-1)].map(i=>stretch(d.getChannelData(i).subarray(a,b),sp)),nb=new AudioBuffer({length:ch[0].length,numberOfChannels:2,sampleRate:d.sampleRate});ch.forEach((x,i)=>nb.copyToChannel(x,i));T.push({c,d:nb,off:0,left:nb.duration})}
  if(!T.length)return {pcm:null,miss};const PART=30;
  for(let a=0;a<total;a+=PART){step();if(stop())return null;const b=Math.min(total,a+PART),n=Math.max(1,Math.min(N,Math.round(b*HZ))-Math.round(a*HZ)),ac=new (self.OfflineAudioContext||self.webkitOfflineAudioContext)(2,n,HZ);
    for(const {c,d,off,left} of T){const s=Math.max(a,c.start),e=Math.min(b,c.start+Math.min(c.dur,left));if(e-s<.002)continue;const src=ac.createBufferSource(),g=ac.createGain(),P=Math.max(2,Math.ceil((e-s)/.04)),V=new Float32Array(P);for(let i=0;i<P;i++){const t=Math.min(s+(e-s)*i/(P-1),c.start+c.dur-1e-4);V[i]=clamp(db(c,t)*fade(c,t),0,4)}src.buffer=d;g.gain.setValueCurveAtTime(V,s-a,e-s);src.connect(g);g.connect(ac.destination);src.start(s-a,off+s-c.start,e-s)}
    const r=await ac.startRendering(),x=r.getChannelData(0),y=r.getChannelData(1),o=Math.round(a*HZ);for(let i=0;i<n;i++){out[(o+i)*2]=knee(x[i])*32767;out[(o+i)*2+1]=knee(y[i])*32767}}
  dec.clear();return {pcm:out,miss}}

/** Makes the file. Calls step(0..1) as it goes. Resolves {blob} in a browser and {nome} in the app; rejects with Error('cancelado') when job.stop is set. */
export async function make(p,o,job){const [W,H]=pixels(p.asp,o.res),fps=o.fps,total=p.clips.reduce((m,c)=>Math.max(m,c.start+c.dur),0),F=Math.max(1,Math.round(total*fps)),br=bitrate(p.asp,o.res,fps,o.fmt,o.q),chk=()=>{if(job.stop)throw Error('cancelado')};
  const clips=p.clips.filter(c=>!o.hide[c.tr]),V=clips.filter(c=>c.tr==='V1'||c.tr==='V2'),TT=clips.filter(c=>c.tr==='T1'||c.tr==='M1'),[kind,cfg]=await codec(W,H,fps,br,o.fmt),keys=new Set;let en=null,ae=null,fail=null,okEnd=false;
  if(NATIVO)await pedir('inicio',{w:W,h:H});
  try{const a=await mix(clips,total,{heard:o.heard,db:o.db,step:()=>{chk();job.step(0)},stop:()=>job.stop});chk();job.som=1;const pcm=a?.pcm;
    let aud=null;if(pcm&&!NATIVO&&typeof AudioEncoder!=='undefined')for(const [m,c] of [['aac','mp4a.40.2'],['opus','opus']]){const k={codec:c,sampleRate:HZ,numberOfChannels:2,bitrate:192000};try{if((await AudioEncoder.isConfigSupported(k)).supported){aud=[m,k];break}}catch(e){}}
    let chain=Promise.resolve();const target=NATIVO?new StreamTarget({chunked:true,chunkSize:2**20,onData:(d,pos)=>{const s=b64(d);chain=chain.then(()=>pedir('grava',{pos,b:s}))}}):new ArrayBufferTarget;
    const mx=new Muxer({target,fastStart:NATIVO?false:'in-memory',firstTimestampBehavior:'offset',video:{codec:kind,width:W,height:H,frameRate:fps},...(aud?{audio:{codec:aud[0],numberOfChannels:2,sampleRate:HZ}}:{})});
    // the file says which colours it uses; without this each player guesses
    const REC={primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false};en=new VideoEncoder({output:(c,m)=>{const k=m?.decoderConfig?.colorSpace;/* the iPhone reports the colours of the canvas, not those of the video it made */if(m?.decoderConfig&&(NATIVO||!(k?.primaries&&k.transfer&&k.matrix)))m={...m,decoderConfig:{...m.decoderConfig,colorSpace:REC}};mx.addVideoChunk(c,m)},error:e=>fail=e});en.configure(cfg);
    // some encoders (the iPhone's) hold several frames before letting the first one out: when the queue stands still, allow a longer one
    let lim=4;const room=async()=>{let q=en.encodeQueueSize,t=performance.now();while(q>lim&&!fail){await wait(2);const n=en.encodeQueueSize;if(n!==q){q=n;t=performance.now()}else if(performance.now()-t>200){lim+=3;return}}};
    const cv=document.createElement('canvas'),out=document.createElement('canvas');cv.width=out.width=W;cv.height=out.height=H;const g=engine(cv),x=out.getContext('2d',{alpha:false}),paint=painter(W,H);if(!g)throw Error('gl');
    // the neighbour of a transition stands still on its first or last frame; a copy lets both sides come from the same file
    const still=async(c,end)=>{const m=M[c.src];if(m?.type!=='vid')return c;const k=`~${c.id}${end?'f':'i'}`;if(!M[k]){await put(m.el,where(c,end?c.start+c.dur-1/fps:c.start));const s=document.createElement('canvas'),z=Math.min(1,Math.max(W,H)*1.1/Math.max(m.w,m.h));s.width=Math.round(m.w*z);s.height=Math.round(m.h*z);s.getContext('2d').drawImage(m.el,0,0,s.width,s.height);M[k]={type:'pose',el:s,ok:true,w:m.w,h:m.h};keys.add(k)}return {...c,src:k}};
    const T=job.med={},cr=k=>{const n=performance.now();T[k]=(T[k]||0)+n-cr.t;cr.t=n};cr.t=performance.now();let t0=0;for(let i=0;i<F;i++){T.quadro=i;chk();if(fail)throw fail;const t=Math.min(i/fps+1e-4,total-1e-3);let A=V.filter(c=>t>=c.start-.06&&t<c.start+c.dur+.06);const on=A.filter(c=>t>=c.start-1e-4&&t<c.start+c.dur-1e-4),used=new Map;
      for(const c of on){const Q=V.filter(q=>q.tr===c.tr),q=Q.find(q=>q!==c&&Math.abs(q.start+q.dur-c.start)<.05),n=Q.find(q=>q!==c&&Math.abs(q.start-c.start-c.dur)<.05);if(c.t&&q&&t-c.start<c.t.dur){const s=await still(q,1);A=A.filter(y=>y.id!==q.id).concat(s)}else if(c.tO&&n&&c.start+c.dur-t<c.tO.dur){const s=await still(n,0);A=A.filter(y=>y.id!==n.id).concat(s)}}
      for(const c of on){const m=M[c.src];if(m?.type!=='vid')continue;if(used.has(c.src)){/* the same file on both picture tracks at once */const w=where(c,t);if(Math.abs(w-used.get(c.src))<.01)continue;const k='~2'+c.id,s=M[k]?.el||document.createElement('canvas');s.width=m.w;s.height=m.h;const other=used.get(c.src);await put(m.el,w);s.getContext('2d').drawImage(m.el,0,0);await put(m.el,other);M[k]={type:'pose',vivo:1,el:s,ok:true,w:m.w,h:m.h};keys.add(k);A=A.map(y=>y.id===c.id?{...y,src:k}:y);continue}const w=where(c,t);await put(m.el,w);used.set(c.src,w)}
      cr('video');const L=[];for(const k of ['T1','M1']){const c=TT.find(c=>c.tr===k&&t>=c.start-1e-4&&t<c.start+c.dur-1e-4);if(c)L.push(draw(c,{t:t-c.start,dur:c.dur,x:val(c,'x',t),y:val(c,'y',t),sc:val(c,'scale',t)/100,rot:val(c,'rot',t),op:val(c,'op',t)/100}))}
      const im=await paint(L);cr('titulo');g.clips(A.sort((a,b)=>a.start-b.start),t);x.drawImage(cv,0,0);if(im)x.drawImage(im,0,0,W,H);
      cr('imagem');const fr=new VideoFrame(out,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});en.encode(fr,{keyFrame:i%(fps*2)===0});fr.close();await room();cr('codifica');await chain;cr('grava');
      if(performance.now()-t0>120){t0=performance.now();job.step((i+1)/F*.97);await wait(0)}}
    T.etapa='fechar video';await Promise.race([en.flush(),wait(30000).then(()=>{throw Error('gravador')})]);if(fail)throw fail;
    if(aud){ae=new AudioEncoder({output:(c,m)=>mx.addAudioChunk(c,m),error:e=>fail=e});ae.configure(aud[1]);for(let i=0;i<pcm.length/2;i+=HZ/10){chk();const n=Math.min(HZ/10,pcm.length/2-i);const d=new AudioData({format:'s16',sampleRate:HZ,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i/HZ*1e6),data:pcm.slice(i*2,(i+n)*2)});ae.encode(d);d.close();while(ae.encodeQueueSize>20)await wait(2)}await ae.flush();if(fail)throw fail}
    T.etapa='gravar video';mx.finalize();await chain;const info={w:W,h:H,kind,som:!!pcm&&(NATIVO||!!aud),miss:a?.miss||[]};
    if(!NATIVO){okEnd=true;job.step(1);return {...info,blob:new Blob([target.buffer],{type:'video/mp4'})}}
    T.etapa='som';if(pcm){const u=new Uint8Array(pcm.buffer),Z=2**20;for(let i=0;i<u.length;i+=Z){chk();await pedir('som',{b:b64(u.subarray(i,i+Z))})}}
    T.etapa='juntar';job.step(.99);const r=await pedir('fim',{nome:p.name});okEnd=true;job.step(1);return {...info,...r}
  }finally{for(const e of [en,ae])try{if(e&&e.state!=='closed')e.close()}catch(e){}for(const k of keys)delete M[k];if(NATIVO&&!okEnd)await pedir('desiste').catch(()=>{})}}
