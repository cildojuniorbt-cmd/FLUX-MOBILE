// Pictures, imported files, waveforms.
import {measure} from './sync.js';import * as Gu from './guarda.js';import {soundOnly} from './mp4som.js';import {nota} from './diag.js';
export const M={};
const IMG=['maria','fabrica','obra','cidade','show','rua','aereo1','aereo2','serra','mar','duna'];
for(const n of IMG){const el=new Image();el.decoding='async';M[n]={type:'img',el,url:`img/${n}.jpg`,ok:false};el.onload=()=>{M[n].ok=true;M[n].w=el.naturalWidth;M[n].h=el.naturalHeight;dispatchEvent(new Event('flux-media'))};el.src=M[n].url}
export const url=s=>M[s]?.poster||M[s]?.url||'';
const wave=(seed,burst,col)=>{let d='',x=0,r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;for(x=0;x<900;x+=3){const e=burst?Math.max(.05,Math.sin(x/47+seed)*Math.sin(x/19)):.45+.35*Math.sin(x/61);const h=2+36*e*(.35+.65*rnd());d+=`M${x} ${(40-h)/2}v${h.toFixed(1)}`}return `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='900' height='40' preserveAspectRatio='none'><path d='${d}' stroke='${col}' stroke-width='1.600'/></svg>`).replace(/'/g,'%27')}')`};
export const WAVE={dlg:wave(7,1,'#CDB462'),mus:wave(31,0,'#5CC2A1')};
export const level=(tr,t)=>{const b=tr==='A1'?Math.max(.08,Math.sin(t*2.1)*Math.sin(t*5.3)):.5+.2*Math.sin(t*3.1);return Math.min(1,Math.max(.03,b*(.72+.28*Math.sin(t*31+tr.charCodeAt(1)))))};
/** Bring a file of the person's own in. Resolves to {id, dur, type}. */
/** Import a file and keep a copy on the device, so that the project still opens next time. */
export async function load(file,lim){const r=await read(file,null,lim);Gu.put(r.id,file).catch(()=>dispatchEvent(new Event('flux-cheio')));return r}
/** Bring back the media saved on the device that the projects ask for. Resolves to the number that could not be found. */
export async function restore(ids){let miss=0;for(const id of ids){if(M[id]||!/^m[a-z0-9]{3,8}$/.test(id)||id==='maria')continue;try{const r=await Gu.get(id);if(!r)throw 0;await read(r.file instanceof File?r.file:new File([r.file],r.name,{type:r.type}),id);dispatchEvent(new Event('flux-media'))}catch(e){miss++}}return miss}
function read(file,old,lim=1800){return new Promise((res,rej)=>{const id=old||'m'+Math.random().toString(36).slice(2,8),u=URL.createObjectURL(file),type=file.type.startsWith('image')?'img':file.type.startsWith('audio')?'aud':'vid';
  if(type==='img'){const el=new Image();el.onload=()=>{// phone photos are huge: keep a copy sized for editing, so that dozens of them fit in memory
    const W=el.naturalWidth,H=el.naturalHeight,k=Math.min(1,lim/Math.max(W,H)),mk=(z)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(W*z));c.height=Math.max(1,Math.round(H*z));const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(el,0,0,c.width,c.height);return c};const big=mk(k),sm=mk(Math.min(1,240/Math.min(W,H)));URL.revokeObjectURL(u);M[id]={type,el:big,sm,url:'',poster:sm.toDataURL('image/jpeg',.75),ok:true,w:W,h:H};res({id,dur:5,type})};el.onerror=()=>rej(Error('formato'));el.src=u;return}
  const el=document.createElement(type==='aud'?'audio':'video');el.playsInline=true;el.preload='auto';el.setAttribute('playsinline','');const to=setTimeout(()=>{if(el.readyState>=1&&el.videoWidth&&done){nota('video sem quadro',el.readyState);el.onseeked=null;done()}else rej(Error('demorou'))},20000);
  const done=()=>{clearTimeout(to);const m=M[id]={type,el,url:u,file,ok:true,w:el.videoWidth,h:el.videoHeight};if(type==='vid')try{const c=document.createElement('canvas');const z=240/Math.min(m.w,m.h);c.height=Math.round(m.h*z);c.width=Math.round(m.w*z)||160;c.getContext('2d').drawImage(el,0,0,c.width,c.height);m.poster=c.toDataURL('image/jpeg',.8);m.sm=c}catch(e){}res({id,dur:isFinite(el.duration)?el.duration:5,type})};
  el.onloadedmetadata=()=>{if(type==='aud')done();else el.currentTime=Math.min(.1,el.duration/2)};el.onseeked=()=>{el.onseeked=null;if(type==='vid')done()};el.onerror=()=>{clearTimeout(to);rej(Error('formato '+(el.error?.code||'')))};el.src=u;el.load()/* the iPhone does not start loading by itself */})}

/* ---------- sound analysis: real waveforms and automatic sync ---------- */
export const RATE=8000;
/** Mono sound of an imported file at 8 kHz, decoded once. Rejects when the file has no sound the browser can read. */
/** Decoded sound of a file and how many seconds to skip at its start. Big videos give only their sound, never the whole file. */
export async function decoded(m,rate){const AC=window.OfflineAudioContext||window.webkitOfflineAudioContext,f=m.file||await (await fetch(m.url)).blob();if(m.type==='vid'){/* the iPhone also refuses the sound of its own .MOV files when given whole */const r=await soundOnly(f);if(r)try{return {d:await new AC(2,1,rate).decodeAudioData(r.buf),skip:r.skip}}catch(e){nota('som separado falhou',e)}if(f.size>2.5e8)throw Error('grande')}return {d:await new AC(2,1,rate).decodeAudioData(await f.arrayBuffer()),skip:0}}
export function sound(id){const m=M[id];return m.snd??=(async()=>{let d,skip;try{({d,skip}=await decoded(m,44100))}catch(e){throw Error('som')}const n=Math.ceil((d.duration-skip)*RATE),o=new Float32Array(n),k=d.sampleRate/RATE,s0=Math.round(skip*d.sampleRate),ch=Array.from({length:Math.min(2,d.numberOfChannels)},(_,i)=>d.getChannelData(i).subarray(s0));for(let i=0;i<n;i++){let s=0,c=0;for(let j=Math.floor(i*k),e=Math.min(d.length-s0,Math.floor((i+1)*k));j<e;j++){for(const x of ch)s+=x[j];c++}o[i]=c?s/c/ch.length:0}return o})()}
/** Picture of the real waveform, for the timeline. */
export async function wave2(id,col){const m=M[id];if(m.wave)return;try{const x=await sound(id),w=Math.min(6000,Math.max(200,Math.round(x.length/RATE*40))),c=document.createElement('canvas');c.width=w;c.height=48;const g=c.getContext('2d'),s=x.length/w;let pk=.02;const P=[];for(let i=0;i<w;i++){let p=0;for(let j=Math.floor(i*s),e=Math.floor((i+1)*s);j<e;j++)p=Math.max(p,Math.abs(x[j]));P.push(p);pk=Math.max(pk,p)}g.fillStyle=col;P.forEach((p,i)=>{const h=Math.max(1,p/pk*46);g.fillRect(i,24-h/2,.8,h)});m.wave=`url('${c.toDataURL()}')`;m.peaks=P.map(p=>p/pk);dispatchEvent(new Event('flux-media'))}catch(e){m.mudo=true}}
/** Seconds to add to a moment of recording A to find the same moment in recording B. */
export async function align(a,b){const [x,y]=await Promise.all([sound(a),sound(b)]);// in the background when the browser allows it, otherwise right here
  try{return await new Promise((res,rej)=>{const w=new Worker(new URL('sync-worker.js',import.meta.url),{type:'module'});w.onmessage=e=>{w.terminate();e.data.error?rej(Error(e.data.error)):res(e.data)};w.onerror=()=>{w.terminate();rej(Error('worker'))};w.postMessage({a:x,b:y})})}
  catch{await new Promise(r=>setTimeout(r,60));return measure(x,y)}}

/** Waveforms one at a time, so that a phone never has several videos in memory together. */
let fila=Promise.resolve();export const waves=(id,col)=>fila=fila.then(()=>M[id]&&wave2(id,col)).catch(()=>{});
