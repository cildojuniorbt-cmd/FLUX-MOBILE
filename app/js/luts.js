// LUT library: 36 looks plus up to eight .cube files of the person's own. One atlas serves the monitor and the thumbnails.
export const NAMES=['Original','Teal e Laranja','Película 250','Película 500 Noite','Cópia de Cinema','Blockbuster','Bleach Bypass','Thriller Frio','Verde Digital','Deserto','Neon Noturno','Suspense','Épico','Pele Perfeita','Creme','Hora Dourada','Viagem','Praia','Urbano','Editorial','Vlog Claro','Sabor','Café','Limpo','Natural Profundo','Luz do Dia','Floresta','Céu Azul','Slide Vivo','Anos 70','Anos 90','Instantâneo','Super 8 mm','Prata Clássica','Noir','Platina','Selênio'];
const r=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
export const CATS={Todos:null,Cinema:r(1,12),Criador:r(13,22),Natural:r(23,27),Vintage:r(28,32),'P&B':r(33,36),Meus:[]};
export const N=25,MAX=8,W=N*N,H=(36+MAX)*N;
export const atlas=document.createElement('canvas');atlas.width=W;atlas.height=H;const x=atlas.getContext('2d',{willReadFrequently:true});x.fillRect(0,0,W,H);
export let data=null,rev=0;const KEY='nwd-flux-cubes';let mine=[];
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function put(i,u){const im=x.createImageData(W,N);for(let b=0,k=0;b<N;b++)for(let g=0;g<N;g++)for(let q=0;q<N;q++,k+=3){const o=(g*W+b*N+q)*4;im.data[o]=u[k];im.data[o+1]=u[k+1];im.data[o+2]=u[k+2];im.data[o+3]=255}x.putImageData(im,0,(36+i)*N)}
const done=()=>{data=x.getImageData(0,0,W,H).data;rev++;dispatchEvent(new Event('flux-media'))};
const names=()=>{NAMES.length=37;mine.forEach(m=>NAMES.push(m.n));CATS.Meus=mine.map((_,i)=>37+i)};
try{mine=JSON.parse(localStorage.getItem(KEY))||[]}catch(e){}names();
const im=new Image();im.onload=()=>{x.drawImage(im,0,0);mine.forEach((m,i)=>put(i,un(m.d)));done()};im.src='img/luts36.png';
/** Read a .cube file (3D, any size, optional DOMAIN lines) and add it to the library. Returns its number. */
export async function importCube(file){if(mine.length>=MAX)throw Error(`Limite de ${MAX} LUTs seus`);const t=await file.text();let n=0,lo=[0,0,0],hi=[1,1,1];const v=[];for(const l of t.split(/\r?\n/)){const s=l.trim();if(!s||s[0]==='#')continue;if(/^LUT_1D/i.test(s))throw Error('Este é um LUT 1D; use um 3D');if(/^LUT_3D_SIZE/i.test(s)){n=+s.split(/\s+/)[1];continue}if(/^DOMAIN_MIN/i.test(s)){lo=s.split(/\s+/).slice(1).map(Number);continue}if(/^DOMAIN_MAX/i.test(s)){hi=s.split(/\s+/).slice(1).map(Number);continue}if(/^[-\d.]/.test(s)){const a=s.split(/\s+/);v.push(+a[0],+a[1],+a[2])}}
  if(!(n>=2&&n<=129)||v.length!==n*n*n*3||v.some(Number.isNaN))throw Error('Arquivo .cube incompleto ou inválido');
  const u=new Uint8Array(N*N*N*3),at=(r,g,b,c)=>v[(b*n*n+g*n+r)*3+c],P=(i,k)=>{const p=Math.min(1,Math.max(0,(i/(N-1)-lo[k])/(hi[k]-lo[k])))*(n-1),f=Math.min(n-2,Math.floor(p));return [f,p-f]};let k=0;
  for(let b=0;b<N;b++)for(let g=0;g<N;g++)for(let q=0;q<N;q++){const [r0,rf]=P(q,0),[g0,gf]=P(g,1),[b0,bf]=P(b,2);for(let c=0;c<3;c++){let s=0;for(let m=0;m<8;m++){const i=m&1,j=m>>1&1,l=m>>2;s+=(i?rf:1-rf)*(j?gf:1-gf)*(l?bf:1-bf)*at(r0+i,g0+j,b0+l,c)}u[k++]=Math.round(Math.min(1,Math.max(0,s))*255)}}
  mine.push({n:file.name.replace(/\.cube$/i,'').slice(0,28),d:b64(u)});put(mine.length-1,u);names();done();try{localStorage.setItem(KEY,JSON.stringify(mine))}catch(e){}return 36+mine.length}
/** The same look on a small 2D picture. */
export function apply(ctx,w,h,i){if(!data)return false;const d=ctx.getImageData(0,0,w,h),a=d.data,m=N-1;for(let p=0;p<a.length;p+=4){const R=a[p]/255*m,G=a[p+1]/255*m,B=a[p+2]/255*m,r0=Math.min(m-1,R|0),g0=Math.min(m-1,G|0),b0=Math.min(m-1,B|0),rf=R-r0,gf=G-g0,bf=B-b0;for(let c=0;c<3;c++){let s=0;for(let k=0;k<8;k++){const i1=k&1,j=k>>1&1,l=k>>2;s+=(i1?rf:1-rf)*(j?gf:1-gf)*(l?bf:1-bf)*data[(((i-1)*N+g0+j)*W+(b0+l)*N+r0+i1)*4+c]}a[p+c]=s}}ctx.putImageData(d,0,0);return true}
