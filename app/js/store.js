// State, undo history, persistence and the clip model. Times are in seconds from the start of the sequence.
import {who} from './conta.js';import {NATIVO} from './nativo.js';
export const FPS=24;
export const uid=()=>Math.random().toString(36).slice(2,9);
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const p2=n=>String(n).padStart(2,'0');
export const tc=t=>{const f=Math.round(Math.max(0,t)*FPS),s=Math.floor(f/FPS);return `${p2(Math.floor(s/3600))}:${p2(Math.floor(s/60)%60)}:${p2(s%60)}:${p2(f%FPS)}`};
export const TRACKS=[['M1','Motion',30],['T1','Título',30],['V2','Sobreposição',58],['V1','Vídeo',66],['A1','Diálogo',56],['A2','Trilha',56]];
export const base=()=>({x:0,y:0,scale:100,rot:0,op:100,fin:0,fout:0,speed:100,vol:0,exp:0,con:0,sat:0,tem:0,vig:0,lut:0,lutA:100,fx:0,fxA:60,ck:0,ckTol:30,ckSoft:15});
export const grade=()=>({w:{lift:[0,0,0],gamma:[0,0,0],gain:[0,0,0],offset:[0,0,0]},cur:{l:[0,.25,.5,.75,1],r:[0,.25,.5,.75,1],g:[0,.25,.5,.75,1],b:[0,.25,.5,.75,1]},lev:[0,100,100]});
export const mkClip=(tr,start,dur,src,name,o={})=>({id:uid(),tr,start,dur,off:0,src,name,p:{},k:{},...o});
export const prop=(c,n)=>c.p[n]??base()[n];
export const gradeOf=c=>({...grade(),...(c.g||{})});

/** The sample interview once ran for 2h15; a phone only needs the stretch where everything happens (100 seconds). */
function short(p){const a=5000,b=5100;p.clips=p.clips.filter(c=>c.tr!=='A2'&&c.start<b-.1&&c.start+c.dur>a+.1);for(const c of p.clips){const s=Math.max(a,c.start),e=Math.min(b,c.start+c.dur);c.off=(c.off||0)+s-c.start;c.start=s-a;c.dur=e-s}for(let t=0;t<100;t+=28.8)p.clips.push(mkClip('A2',t,Math.min(28.8,100-t),'horizonte','Horizonte.mp3',{p:{vol:-12}}));p.t=clamp((p.t||0)-a,0,99);return p}
const SAMPLE=new Set(['maria','fabrica','obra','cidade','show','rua','aereo1','aereo2','serra','mar','duna','dlg','mus','txt','mot']);
function demo(){
  const S=[['maria','Scene 04_Take 02.mov'],['fabrica','Scene 05_Take 01.mov'],['obra','Entrevista_Obra.mov'],['cidade','Cidade_Drone.mov'],['rua','Centro_Historico.mov'],['aereo1','Rodovia_Aerea.mov']];
  const c=[]; const T=8140;
  for(let t=0,i=0;t<T;i++){ if(Math.abs(t-5040)<.1){t=5060.25;continue} const d=Math.min(20,(t<5040?5040:T)-t); const s=S[(i*7+(i>>2))%6]; c.push(mkClip('V1',t,d,s[0],s[1])); t+=d }
  const hero=mkClip('V1',5040,20.25,'maria','Scene 04_Take 02.mov',{hero:1,k:{scale:[{t:12.75,v:100},{t:19.6,v:112}]}}); c.push(hero);
  const nx=c.find(x=>x.tr==='V1'&&Math.abs(x.start-5060.25)<.1); if(nx){nx.t={type:1,dur:1};nx.src='obra';nx.name='Entrevista_Obra.mov'}
  c.push(mkClip('T1',5044,16.25,'txt','Abertura',{text:'Maria Silva',sub:'Engenheira',st:0,col:'#FFFFFF',p:{x:-44,y:33}}));
  c.push(mkClip('V2',5044,13.5,'aereo2','Aerial_Establish.mov',{p:{x:33,y:-29,scale:27}}));
  c.push(mkClip('M1',5061.5,5,'mot','Motion',{text:'Capacete classe A',sub:'Proteção certificada',st:6,p:{x:-34,y:-26}}));c.push(mkClip('M1',5070,6,'mot','Motion',{text:'Inscreva-se',sub:'NWD Obras',st:0,p:{x:0,y:32}}));
  for(let t=0;t<T;t+=60)if(t!==5040)c.push(mkClip('A1',t,Math.min(59.5,T-t),'dlg','Dialogue_Wide.wav')); c.push(mkClip('A1',5040,20.4,'dlg','Dialogue_CloseUp.wav')); c.push(mkClip('A1',5061,38.5,'dlg','Dialogue_Wide.wav'));
  for(let t=0;t<T;t+=420)c.push(mkClip('A2',t,Math.min(419,T-t),'mus','Score_Orchestral.wav',{p:{vol:-12}}));
  return short({id:'maria',name:'Entrevista Maria Silva',when:'Ontem',cover:'obra',asp:'16:9',t:5052+8/24,clips:c,selId:hero.id});
}
function small(id,name,when,cover,asp,list){let t=0;const c=[];for(const [s,d,tr] of list){c.push(mkClip('V1',t,d,s,s[0].toUpperCase()+s.slice(1)+'_01.mov',tr?{t:{type:tr,dur:.8}}:{}));t+=d} c.push(mkClip('T1',.6,4,'txt','Título',{text:name,sub:'',st:{doc:3,clipe:9,curta:4}[id]??2,col:'#FFFFFF',p:{x:id==='doc'?-44:0,y:id==='doc'?20:0},...(id==='clipe'?{text:'ao vivo',sub:'oficial'}:{})}));const [m,n]={doc:['horizonte','Horizonte'],clipe:['baile','Baile'],curta:['memoria','Memória']}[id];c.push(mkClip('A2',0,t,m,n+'.mp3',{p:{fout:1}}));return {id,name,when,cover,asp,t:1.5,clips:c,hdr:1}}
export const seed=()=>[...(NATIVO?[]:[demo()]),small('doc','Documentário Obra','12/12/2026','cidade','16:9',[['cidade',7],['obra',6,1],['fabrica',7,3],['aereo1',6,4]]),small('clipe','Videoclipe Oficial','08/12/2026','show','9:16',[['show',5],['serra',5,2],['show',4,7],['mar',6,8]]),small('curta','Curta Metragem','04/12/2026','rua','16:9',[['rua',8],['duna',7,1],['mar',6,6]])];

const KEY='nwd-flux-mobile-2';
const defaults={theme:'dark',accent:'gold',proxy:true,proxyRes:'540p',cache:0,res:'1080p',haptic:true,guides:true,snap:true};
export const S={doc:'termos',route:'home',tab:'edit',tool:null,side:'in',lc:'Todos',seg:'wheels',ch:'l',lib:'mod',play:false,loop:false,z:26,projects:[],pid:null,sel:null,t:0,exports:[],job:null,settings:{...defaults},mute:{},hide:{},lockd:{},solo:{},mix:{V1:0,A1:0,A2:0,M:0},q:'',ex:{res:'1080p',fps:30,fmt:NATIVO?'MP4 HEVC':'MP4 H.264',q:'Alta'},undo:[],redo:[],seen:true,au:null,draft:null,ac:'Todos',models:[]};
// projects saved by the first test version: same clips, new libraries
function old(){const d=JSON.parse(localStorage.getItem('nwd-flux-mobile-1')||'null');if(!d?.projects)return null;const L=[0,1,2,10,6,13,16,15,14,23,25,33,34],X=[0,1,6,7,3,9,10,11,8,7],Y=[0,1,7,2,4,5,11,14,9],Z=[0,2,3,1];for(const p of d.projects)for(const c of p.clips){if(c.p.lut)c.p.lut=L[c.p.lut]||0;if(c.p.fx)c.p.fx=X[c.p.fx]||0;for(const k of ['t','tO'])if(c[k])c[k].type=Y[c[k].type]||1;if(c.tr==='T1'){const [a,b]=String(c.text).split(' — ');c.st=Z[c.st]??2;c.text=a;c.sub=b||'';delete c.p.fin;delete c.p.fout}}return d}
// each account keeps its own projects on the device
const box=w=>KEY+(w?':'+w:'');let W='';
export function load(w){W=w;S.projects=[];S.exports=[];S.models=[];S.pid=null;try{let d=JSON.parse(localStorage.getItem(box(w)));if(!d){d=JSON.parse(localStorage.getItem(KEY))||old();if(w&&d){localStorage.setItem(box(w),JSON.stringify(d));localStorage.removeItem(KEY);localStorage.removeItem('nwd-flux-mobile-1')}}if(d?.projects?.length){S.projects=d.projects.map(p=>p.id==='maria'&&p.clips.some(c=>c.start>7000)&&p.clips.every(c=>SAMPLE.has(c.src))?short(p):p);S.exports=d.exports||[];S.models=d.models||[];S.settings={...defaults,...d.settings};if(!['4K','1080p','720p'].includes(S.settings.res))S.settings.res=/^4K/.test(S.settings.res)?'4K':'1080p'}}catch(e){}if(!S.projects.length)S.projects=seed()}
/** Whether any account of this device still has a project or model with this media. */
export const uses=id=>{try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(KEY)&&localStorage.getItem(k).includes(id))return true}}catch(e){return true}return false};
export const drop=()=>{try{for(const k of [box(W),KEY,'nwd-flux-mobile-1'])localStorage.removeItem(k)}catch(e){}};
load(who());
export const fresh=()=>({...defaults});
let st; export const save=()=>{clearTimeout(st);st=setTimeout(flush,500)};
export const flush=()=>{if(S.route==='gate')return;try{const c=cur();if(c){c.t=S.t;c.selId=S.sel}localStorage.setItem(box(W),JSON.stringify({projects:S.projects,exports:S.exports,settings:S.settings,models:S.models}))}catch(e){}};
addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>document.hidden&&flush());

export const cur=()=>S.pid==='~'?S.draft:S.projects.find(p=>p.id===S.pid);
export const sel=()=>cur()?.clips.find(c=>c.id===S.sel);
export const total=(p=cur())=>p?p.clips.reduce((m,c)=>Math.max(m,c.start+c.dur),0):0;
export const at=(tr,t=S.t)=>cur()?.clips.find(c=>c.tr===tr&&t>=c.start-1e-4&&t<c.start+c.dur-1e-4);
export const onTrack=tr=>cur().clips.filter(c=>c.tr===tr).sort((a,b)=>a.start-b.start);
/** Remember the project before a change; one call is one undo step. */
export function snap(){S.undo.push(JSON.stringify(cur().clips));if(S.undo.length>40)S.undo.shift();S.redo=[]}
export function step(from,to){if(!from.length)return false;to.push(JSON.stringify(cur().clips));cur().clips=JSON.parse(from.pop());if(!sel())S.sel=at('V1')?.id||null;save();return true}

/** Value of a property at time t, following keyframes when it has them. */
export function val(c,n,t=S.t){const k=c.k[n];if(!k?.length)return prop(c,n);const r=t-c.start;if(r<=k[0].t)return k[0].v;for(let i=1;i<k.length;i++)if(r<=k[i].t){const a=k[i-1],b=k[i];let u=(r-a.t)/(b.t-a.t||1);u=u*u*(3-2*u);return a.v+(b.v-a.v)*u}return k[k.length-1].v}
export const keyNear=(c,n,t=S.t)=>c.k[n]?.find(k=>Math.abs(k.t-(t-c.start))<.06);
export function setVal(c,n,v){if(c.k[n]?.length){const k=keyNear(c,n);if(k)k.v=v;else{c.k[n].push({t:clamp(S.t-c.start,0,c.dur),v});c.k[n].sort((a,b)=>a.t-b.t)}}else c.p[n]=v}
export function toggleKey(c,n){const k=keyNear(c,n);if(k){c.k[n]=c.k[n].filter(x=>x!==k);if(!c.k[n].length){c.p[n]=k.v;delete c.k[n]}return false}const v=val(c,n);(c.k[n]??=[]).push({t:clamp(S.t-c.start,0,c.dur),v});c.k[n].sort((a,b)=>a.t-b.t);return true}
export function fade(c,t=S.t){const r=t-c.start,i=prop(c,'fin'),o=prop(c,'fout');return clamp(Math.min(i?r/i:1,o?(c.dur-r)/o:1),0,1)}

export function split(){let c=sel();if(!c||S.t<=c.start+.05||S.t>=c.start+c.dur-.05)c=at('V1');if(!c||S.t<=c.start+.05||S.t>=c.start+c.dur-.05)return null;if(S.lockd[c.tr])return null;snap();const r=S.t-c.start,b=JSON.parse(JSON.stringify(c));b.id=uid();b.start=S.t;b.dur=c.dur-r;b.off=c.off+r*prop(c,'speed')/100;b.p.fin=0;c.p.fout=0;delete b.t;delete c.tO;if(c.t)c.t.dur=Math.min(c.t.dur,r);if(b.tO)b.tO.dur=Math.min(b.tO.dur,b.dur);for(const n in c.k){const v=val(c,n);b.k[n]=[{t:0,v},...c.k[n].filter(k=>k.t>r).map(k=>({t:k.t-r,v:k.v}))];c.k[n]=[...c.k[n].filter(k=>k.t<r),{t:r,v}]}c.dur=r;cur().clips.push(b);S.sel=b.id;save();return b}
/** Set a transition on one side of a clip. A cut holds a single transition: an In removes the Out before it, and the other way round. */
export function setTr(c,side,type){const L=onTrack(c.tr),i=L.indexOf(c),q=L[i-1],n=L[i+1],k=side==='in'?'t':'tO';if(!type){delete c[k];return}c[k]={type,dur:Math.min(c[k]?.dur||1,c.dur/2)};if(side==='in'&&q&&Math.abs(q.start+q.dur-c.start)<.05)delete q.tO;if(side==='out'&&n&&Math.abs(n.start-c.start-c.dur)<.05)delete n.t}
export const gap=(c,start,dur=c.dur)=>!cur().clips.some(o=>o!==c&&o.tr===c.tr&&start<o.start+o.dur-1e-3&&start+dur>o.start+1e-3);
/** Move a clip; when it passes the middle of its neighbour the two change places. */
export function moveTo(c,s){s=Math.max(0,s);const L=onTrack(c.tr),i=L.indexOf(c),n=L[i+1],p=L[i-1];
  if(n&&s+c.dur>n.start+n.dur/2){const g=c.start;n.start=g;c.start=g+n.dur;return true}
  if(p&&s<p.start+p.dur/2){c.start=p.start;p.start=c.start+c.dur;return true}
  c.start=clamp(s,p?p.start+p.dur:0,n?n.start-c.dur:1e9);return false}
/** Clear a stretch of a track, trimming or splitting whatever is there. */
export function carve(tr,a,b){const p=cur(),add=[];p.clips=p.clips.filter(c=>{const e=c.start+c.dur;if(c.tr!==tr||e<=a+1e-3||c.start>=b-1e-3)return true;const sp=prop(c,'speed')/100;if(e>b+.05){const n=JSON.parse(JSON.stringify(c));n.id=uid();n.off=c.off+(b-c.start)*sp;n.start=b;n.dur=e-b;delete n.t;delete n.lk;add.push(n)}if(c.start<a-.05){c.dur=a-c.start;delete c.tO;return true}return false});p.clips.push(...add)}
/** Place sound S under video V so that the same instant plays together. lag = moment in the sound minus moment in the video's own sound. */
export function place(v,src,name,lag,srcDur,old){const p=cur(),sp=prop(v,'speed')/100;let off=v.off+lag,st=v.start;if(off<0){st=v.start-off/sp;off=0}const dur=Math.min(v.start+v.dur-st,(srcDur-off)/sp);if(dur<.2)return null;if(old)p.clips=p.clips.filter(c=>c!==old);const free=['A1','A2'].find(t=>!p.clips.some(c=>c.tr===t&&c.start<st+dur-1e-3&&c.start+c.dur>st+1e-3))||'A1';carve(free,st,st+dur);const c=mkClip(free,st,dur,src,name,{off,p:{speed:prop(v,'speed')},lk:uid()});v.lk=c.lk;v.mu=true;p.clips.push(c);return c}
export function closeGap(tr,start,dur){for(const c of cur().clips)if(c.tr===tr&&c.start>=start-1e-3)c.start-=dur}
