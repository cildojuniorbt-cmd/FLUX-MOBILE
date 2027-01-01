// A short log that stays on the device. The person can send it when something goes wrong; it holds no names and no contents of files.
const K='nwd-flux-diag';let L=[];try{L=JSON.parse(localStorage.getItem(K))||[]}catch(e){}
export const nota=(...a)=>{L.push(new Date().toISOString().slice(5,19)+' '+a.map(x=>typeof x==='string'?x:x instanceof Error?x.name+': '+x.message:JSON.stringify(x)).join(' ').slice(0,260));L=L.slice(-70);try{localStorage.setItem(K,JSON.stringify(L))}catch(e){}};
export const limpa=()=>{L=[];try{localStorage.removeItem(K)}catch(e){}};
export const texto=()=>`NWD FLUX MOBILE ${self.FLUX_NATIVO?.versao||'web'}\n${navigator.userAgent}\nTela ${innerWidth}x${innerHeight} @${devicePixelRatio}\n\n${L.join('\n')||'Sem registros.'}`;
addEventListener('error',e=>nota('erro',e.message||'?',(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>nota('erro',e.reason instanceof Error?e.reason:String(e.reason)));
