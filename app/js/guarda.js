// The person's own photos, videos and songs stay on the device between visits. Only copies for editing; nothing is sent anywhere.
const DB='nwd-flux-midia';let p=null;
const open=()=>p||=new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}).catch(e=>{p=null;throw e});
const run=async(mode,fn)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('m',mode),q=fn(t.objectStore('m'));t.oncomplete=()=>ok(q?.result);t.onerror=t.onabort=()=>no(t.error||Error('guarda'))})};
export const put=(id,file)=>run('readwrite',s=>s.put({file,name:file.name,type:file.type},id));
export const get=id=>run('readonly',s=>s.get(id));
export const clear=()=>run('readwrite',s=>s.clear());
/** Drops whatever no saved project uses any more, in any account of this device. */
export async function tidy(used){const k=await run('readonly',s=>s.getAllKeys()),old=k.filter(id=>!used(id));if(old.length)await run('readwrite',s=>{for(const id of old)s.delete(id)})}
