// Timeline: native scrolling, only the visible clips exist in the page (a two-hour project has hundreds).
import {S,TRACKS,cur,sel,total,tc,val,keyNear,toggleKey,snap,moveTo,gap,onTrack,clamp,save,prop} from './store.js';
import {url,WAVE,M} from './media.js';import {ico} from './icons.js';import {MOTIONS} from './motion.js';
export const HD=78;let el,inn,ph,PX=200,quiet=-1,hook;
export const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
export const buzz=(ms=12)=>{if(S.settings.haptic)try{navigator.vibrate?.(ms)}catch(e){}};
export const tlHTML=()=>`<div class="tlw"><div class="tl" tabindex="0" aria-label="Linha do tempo"><div class="tin"></div></div><div class="ph"></div><div class="zm"><button class="ic" data-a="zoom" data-v="0.7" aria-label="Afastar">${ico('minus',18)}</button><button class="ic" data-a="zoom" data-v="1.4" aria-label="Aproximar">${ico('plus',18)}</button><button class="ic" data-a="addMedia" aria-label="Importar mídia" style="color:var(--acT)">${ico('film',18)}</button></div></div>`;
export function mount(root,h){hook=h;el=root.querySelector('.tl');inn=root.querySelector('.tin');ph=root.querySelector('.ph');el.addEventListener('scroll',onScroll,{passive:true});gestures();size();reveal()}
/** Bring the selected clip's track into view when the timeline is short. */
export function reveal(){const s=sel(),r=inn.querySelector('.trk.'+(s?s.tr:'V1'));if(!r)return;const top=r.offsetTop-34,bot=r.offsetTop+r.offsetHeight+10-el.clientHeight;if(el.scrollTop<bot)el.scrollTop=Math.min(bot,top);else if(el.scrollTop>top)el.scrollTop=top}
export function size(){if(!el?.isConnected)return;const w=el.clientWidth;PX=Math.round(HD+(w-HD)*.58);ph.style.left=PX+'px';draw();follow(true)}
let last=0;
function onScroll(){const x=el.scrollLeft;if(Math.abs(x-quiet)<2){vis();return}quiet=-1;if(S.play){hook.stop()}S.t=clamp(x/S.z,0,Math.max(0,total()-1/24));const s=Math.floor(S.t);if(s!==last){last=s;buzz(3)}vis();hook.time()}
export function follow(force){if(!el?.isConnected)return;const x=S.t*S.z;if(force||Math.abs(el.scrollLeft-x)>.5){quiet=x;el.scrollLeft=x;quiet=el.scrollLeft}vis()}
let A=0,B=0;
function vis(){const x=el.scrollLeft,w=el.clientWidth;if(x<A||x+w>B)draw();else labels()}
// clip names stay readable while the clip slides under the track column
function labels(){const x=el.scrollLeft+HD;for(const n of inn.querySelectorAll('.clip')){const o=x-n.offsetLeft,b=n.querySelector('b'),m=Math.max(0,n.offsetWidth-70);b.style.transform=o>0?`translateX(${Math.min(o,m)}px)`:''}}
export function draw(){if(!el?.isConnected)return;const p=cur(),x=el.scrollLeft,w=el.clientWidth||400,pad=w;A=Math.max(0,x-pad);B=x+w+pad;const t0=(A-PX)/S.z,t1=(B-PX)/S.z;
  inn.style.width=PX+Math.max(1,total())*S.z+(w-PX)+'px';
  const st=[.25,.5,1,2,4,10,20,30,60,120,300,600].find(s=>s*S.z>=84)||900;let r='';for(let t=Math.max(0,Math.floor(t0/st)*st);t<=Math.min(t1,total()+st);t+=st){r+=`<span style="left:${PX+t*S.z}px">${tc(t)}</span>`;for(let i=0;i<10;i++)r+=`<i style="left:${PX+(t+st*i/10)*S.z}px;height:${i?i===5?8:5:11}px"></i>`}
  let h=`<div class="rul">${r}</div>`;const s=sel();
  for(const [k,,H] of TRACKS){const a=k[0]==='A',ic=n=>ico(n,13);h+=`<div class="trk ${k} ${s?.tr===k?'on':''}" style="height:${H}px"><button class="hd" data-a="track" data-v="${k}" aria-label="Opções da faixa ${k}"><span>${k}<em><i class="${S.hide[k]?'off':''}">${ic(a?'vol':'eye')}</i><i class="${S.lockd[k]?'act':'off'}">${ic('lock')}</i>${k==='T1'||k==='M1'?'':`<i class="${S.solo[k]?'act':'off'}">${ic('solo')}</i>`}</em></span></button>`;
    for(const c of p.clips)if(c.tr===k&&c.start<t1&&c.start+c.dur>t0)h+=clip(c,H,t0,t1);h+='</div>'}
  inn.innerHTML=h+'<div class="tail"></div>';labels()}
function clip(c,H,t0,t1){const x=PX+c.start*S.z,w=Math.max(3,c.dur*S.z-1),on=c.id===S.sel,a=c.tr[0]==='A';let b='';
  if(c.tr!=='T1'&&c.tr!=='M1'&&w>12){const s=H-20,m=M[c.src];b=a&&m?`<span class="fs" style="background-image:${m.wave||WAVE.mus};background-repeat:no-repeat;background-size:${(m.el.duration||m.dur||60)*S.z/(prop(c,'speed')/100)}px 100%;background-position:${-c.off*S.z/(prop(c,'speed')/100)}px 0;opacity:${S.hide[c.tr]?.25:1}"></span>`:a?`<span class="fs" style="background-image:${WAVE[c.src]||WAVE.mus};background-size:900px 100%;opacity:${S.hide[c.tr]?.25:1}"></span>`:m?`<span class="fs" style="background-image:url('${url(c.src)}');background-size:${Math.round(s*16/9)}px 100%"></span>`:''}
  let k='';if(w>30){const ts=new Set();for(const n in c.k)for(const q of c.k[n])ts.add(q.t.toFixed(3));for(const t of ts)k+=`<i class="kf" style="left:${t*S.z}px"></i>`}
  const nm=c.tr==='T1'?c.text||'Título':c.tr==='M1'?MOTIONS[c.st]?.[0]||'Motion':M[c.src]||a&&WAVE[c.src]?c.name:c.name+' (mídia ausente)';
  return `<button class="clip ${on?'sel':''}" data-c="${c.id}" style="left:${x}px;width:${w}px">${b}${c.t?`<i class="trm" style="width:${Math.min(w,c.t.dur*S.z)}px"><em>In</em></i>`:''}${c.tO?`<i class="trm out" style="width:${Math.min(w,c.tO.dur*S.z)}px"><em>Out</em></i>`:''}<b><u>${c.tr}</u>${c.lk?`<em class="lk">${ico('link',12)}</em>`:''}${esc(nm)}</b>${k}${on&&!S.lockd[c.tr]?'<i class="hnd l" data-h="l"></i><i class="hnd r" data-h="r"></i>':''}</button>`}
export function zoom(f,c){const z=clamp(S.z*f,.5,240);if(z===S.z)return;S.z=z;draw();follow(true)}
function gestures(){let pr=null,tm=0,mode='',pin=0;const T=new Map();
  const end=()=>{clearTimeout(tm);if(mode==='move'&&pr?.c.lk){const c=pr.c,d=c.start-pr.s0;for(const o of cur().clips)if(o!==c&&o.lk===c.lk&&Math.abs(d)>1e-4)o.start=Math.max(0,o.start+d)}if(mode==='trim'||mode==='move'){save();hook.edit()}else if(mode==='hold'&&pr){const c=pr.c;if(S.t>=c.start&&S.t<=c.start+c.dur){const n=c.tr[0]==='A'?'vol':'scale';snap();const on=toggleKey(c,n);buzz(20);save();hook.edit();hook.toast(on?'Keyframe criado no cabeçote':'Keyframe removido')}else hook.toast('Leve o cabeçote até o clipe para criar um keyframe')}mode='';pr=null;inn.querySelector('.drag')?.classList.remove('drag')};
  el.addEventListener('pointerdown',e=>{const n=e.target.closest('.clip');if(!n||e.button)return;const c=cur().clips.find(x=>x.id===n.dataset.c);if(!c)return;const h=e.target.dataset.h;pr={c,x:e.clientX,y:e.clientY,s:c.start,s0:c.start,d:c.dur,o:c.off,h,id:e.pointerId};
    if(h){mode='trim';snap();try{el.setPointerCapture(e.pointerId)}catch(_){ }e.preventDefault();return}
    tm=setTimeout(()=>{if(!pr||S.lockd[c.tr])return;mode='hold';S.sel=c.id;buzz(25);draw();hook.sel();inn.querySelector('.sel')?.classList.add('drag');try{el.setPointerCapture(pr.id)}catch(_){ }},420)});
  el.addEventListener('pointermove',e=>{if(!pr)return;const dx=e.clientX-pr.x;if(!mode){if(Math.hypot(dx,e.clientY-pr.y)>9)clearTimeout(tm);return}const c=pr.c,dt=dx/S.z,sp=prop(c,'speed')/100,m=M[c.src],lim=m&&m.type!=='img'&&isFinite(m.el.duration)?m.el.duration/sp:1e9;
    if(mode==='hold'&&Math.abs(dx)>8){mode='move';snap()}
    if(mode==='move'){const was=c.start;if(moveTo(c,pr.s+dt)){pr.x=e.clientX;pr.s=c.start;buzz(15)}if(c.start!==was)hook.dirty()}
    if(mode==='trim'){const L=onTrack(c.tr),i=L.indexOf(c),sn=v=>S.settings.snap&&Math.abs(v-S.t)*S.z<9?S.t:v;if(pr.h==='l'){const lo=Math.max(i>0?L[i-1].start+L[i-1].dur:0,m&&m.type!=='img'?pr.s-pr.o/sp:0),s=clamp(sn(pr.s+dt),lo,pr.s+pr.d-.1);c.start=s;c.dur=pr.d-(s-pr.s);c.off=Math.max(0,pr.o+(s-pr.s)*sp)}else{const hi=L[i+1]?L[i+1].start:1e9;c.dur=clamp(sn(pr.s+pr.d+dt),pr.s+.1,Math.min(hi,pr.s+lim-pr.o/sp))-pr.s}hook.dirty()}
    if(mode){draw();inn.querySelector('.sel')?.classList.add('drag')}});
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',()=>{if(mode==='trim'||mode==='move')end();else{clearTimeout(tm);if(!mode)pr=null}});
  el.addEventListener('contextmenu',e=>e.preventDefault());
  el.addEventListener('touchmove',e=>{if(mode&&e.cancelable)e.preventDefault();if(e.touches.length===2){if(e.cancelable)e.preventDefault();clearTimeout(tm);const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pin)zoom(d/pin);pin=d}},{passive:false});
  el.addEventListener('touchend',()=>{pin=0;if(mode)end()},{passive:true});
  el.addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoom(Math.exp(-e.deltaY*.004))}},{passive:false})}
