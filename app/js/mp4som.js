// Takes only the sound out of a phone video (MP4 or MOV with AAC), reading just its pieces of the file. A 4K clip has hundreds of megabytes and a few of sound,
// and the phone closes the app when the whole file goes into memory. Resolves {buf, skip} (AAC in ADTS and the seconds to leave out at the start) or null.
const S4=(d,o)=>String.fromCharCode(d.getUint8(o),d.getUint8(o+1),d.getUint8(o+2),d.getUint8(o+3));
const big=(d,o)=>d.getUint32(o)*4294967296+d.getUint32(o+4);
function* kids(d,a,b){while(a+8<=b){let n=d.getUint32(a),h=8;if(n===1){n=big(d,a+8);h=16}else if(n===0)n=b-a;if(n<h||a+n>b)return;yield [S4(d,a+4),a+h,a+n];a+=n}}
const kid=(d,r,...path)=>{for(const p of path){if(!r)return null;let f=null;for(const k of kids(d,r[1],r[2]))if(k[0]===p){f=k;break}r=f}return r};
export async function soundOnly(file){try{let at=0,mv=null;for(let i=0;i<64&&at+8<=file.size;i++){const d=new DataView(await file.slice(at,at+16).arrayBuffer());let n=d.getUint32(0);const t=S4(d,4);if(n===1)n=big(d,8);else if(n===0)n=file.size-at;if(n<8)return null;if(t==='moov'){if(n>6e7)return null;mv=new DataView(await file.slice(at,at+n).arrayBuffer());break}at+=n}if(!mv)return null;
  const d=mv,root=['moov',8,d.byteLength];for(const k of kids(d,8,d.byteLength)){if(k[0]!=='trak')continue;const md=kid(d,k,'mdia'),hd=kid(d,md,'hdlr');if(!hd||S4(d,hd[1]+8)!=='soun')continue;
    const mh=kid(d,md,'mdhd'),sb=kid(d,md,'minf','stbl'),sd=kid(d,sb,'stsd'),sz=kid(d,sb,'stsz'),sc=kid(d,sb,'stsc'),co=kid(d,sb,'stco'),c6=kid(d,sb,'co64');if(!sd||!sz||!sc||!(co||c6)||S4(d,sd[1]+12)!=='mp4a')continue;
    const scale=d.getUint32(mh[1]+(d.getUint8(mh[1])?20:12));let es=-1;for(let i=sd[1]+16;i<sd[2]-4;i++)if(S4(d,i)==='esds'){es=i+8;break}if(es<0)continue;
    // descriptor 5 holds the two bytes that describe the AAC
    let p=es,cfg=null;const len=()=>{let n=0,b;do{b=d.getUint8(p++);n=n<<7|b&127}while(b&128);return n};if(d.getUint8(p++)===3){len();const f=d.getUint8(p+2);p+=3;if(f&128)p+=2;if(f&64)p+=1+d.getUint8(p);if(f&32)p+=2}else continue;if(d.getUint8(p++)!==4)continue;len();p+=13;if(d.getUint8(p++)!==5)continue;if(len()<2)continue;cfg=[d.getUint8(p),d.getUint8(p+1)];
    const obj=cfg[0]>>3,fq=(cfg[0]&7)<<1|cfg[1]>>7,ch=cfg[1]>>3&15;if(obj!==2||fq>12||!ch)continue;
    let skip=0;const el=kid(d,k,'edts','elst');if(el){const v=d.getUint8(el[1]),n=d.getUint32(el[1]+4);for(let i=0;i<n;i++){const o=el[1]+8+i*(v?20:12),mt=v?big(d,o+8):d.getInt32(o+4);if(mt>=0&&mt<4e9){skip=mt/scale;break}}}
    const fix=d.getUint32(sz[1]+4),n=d.getUint32(sz[1]+8),size=i=>fix||d.getUint32(sz[1]+12+i*4),NC=d.getUint32((co||c6)[1]+4),off=i=>c6?big(d,c6[1]+8+i*8):d.getUint32(co[1]+8+i*4),R=d.getUint32(sc[1]+4),run=i=>[d.getUint32(sc[1]+8+i*12),d.getUint32(sc[1]+12+i*12)];
    const C=[];let s=0;for(let r=0;r<R;r++){const [a,per]=run(r),z=r+1<R?run(r+1)[0]:NC+1;for(let c=a;c<z&&s<n;c++){const q=Math.min(per,n-s);let b=0;for(let i=0;i<q;i++)b+=size(s+i);C.push([off(c-1),b,s,q]);s+=q}}
    if(!s)return null;const out=new Uint8Array(C.reduce((a,c)=>a+c[1]+c[3]*7,0));let w=0;
    for(let i=0;i<C.length;i+=24){const B=await Promise.all(C.slice(i,i+24).map(c=>file.slice(c[0],c[0]+c[1]).arrayBuffer()));B.forEach((b,j)=>{const u=new Uint8Array(b),[,,s0,q]=C[i+j];let r=0;for(let x=0;x<q;x++){const z=size(s0+x),t=z+7;out.set([255,241,64|fq<<2|ch>>2,(ch&3)<<6|t>>11,t>>3&255,(t&7)<<5|31,252],w);out.set(u.subarray(r,r+z),w+7);w+=t;r+=z}})}
    return {buf:out.buffer,skip}}
  return null}catch(e){return null}}
