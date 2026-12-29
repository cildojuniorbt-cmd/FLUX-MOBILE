// The person's account: the Conta Nexus, on Firebase (project nexus-cockpit-b870a), the same one of the site, the Cockpit and the Center.
// NWD Cérebro decides who may use what; this app only asks about its own code. Guide: docs/LICENCAS.md in the NWD-CEREBRO repository.
// Real sign-in is on only at the addresses listed in `enderecos`. Anywhere else, such as the test link, the account is a test one, only on this
// device, with no password and no licence check. This configuration is public by nature: the Firestore rules protect the data. No secrets here.
export const CODIGO='nexus-flux',SITE='https://nexusworksdigital.com.br';
const SERVIDOR={enderecos:['nexusworksdigital.com.br'],sdk:'https://www.gstatic.com/firebasejs/10.14.1/',app:{apiKey:'AIzaSyAoatrFI3jaP6ZDgTTPJH_faAvHXOj1-Dk',authDomain:'nexus-cockpit-b870a.firebaseapp.com',projectId:'nexus-cockpit-b870a'}};
const cfg=()=>self.FLUX_TESTE||SERVIDOR,KEY='nwd-flux-conta';let c=null,F=null,lic=null;
try{c=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
const put=()=>{try{c?localStorage.setItem(KEY,JSON.stringify(c)):localStorage.removeItem(KEY)}catch(e){}};
export const online=()=>cfg().enderecos.includes(location.hostname);
export const account=()=>c;
export const licence=()=>lic;
export const valid=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
export const who=()=>c?.id||c?.email||'';
/* the test account */
export async function login(nome,email){c={nome:nome.trim(),email:email.trim().toLowerCase(),desde:new Date().toISOString()};put();return c}
export const guest=()=>{c={guest:true};put()};

/* ---------- Conta Nexus ---------- */
let loading=null;
/** Loads Firebase once. It starts when the sign-in screen opens, because phones block the Google window when it does not open right at the tap. */
export const load=()=>loading||=(async()=>{const b=cfg().sdk,[a,u,f,n]=await Promise.all(['app','auth','firestore','functions'].map(x=>import(`${b}firebase-${x}.js`))),app=a.initializeApp(cfg().app),auth=u.getAuth(app);auth.languageCode='pt-BR';return F={u,f,n,app,auth,db:f.getFirestore(app)}})().catch(e=>{loading=null;throw e});
export const ready=()=>!!F;
const por={'google.com':'google','apple.com':'apple',password:'email'};
const take=(u,nome)=>{c={id:u.uid,nome:nome||u.displayName||(c?.id===u.uid&&c.nome)||(u.email||'').split('@')[0]||'Você',email:u.email||'',por:por[u.providerData?.[0]?.providerId]||'email',desde:c?.id===u.uid&&c.desde||new Date().toISOString()};put();return c};
export async function oauth(p){if(!F)await load();const {u,auth}=F,x=p==='apple'?new u.OAuthProvider('apple.com'):new u.GoogleAuthProvider();if(p==='apple'){x.addScope('email');x.addScope('name')}return take((await u.signInWithPopup(auth,x)).user)}
export async function password(email,senha,nome){if(!F)await load();const {u,auth}=F,m=email.trim().toLowerCase();if(!nome)return take((await u.signInWithEmailAndPassword(auth,m,senha)).user);const r=(await u.createUserWithEmailAndPassword(auth,m,senha)).user;await u.updateProfile(r,{displayName:nome.trim()}).catch(()=>{});return take(r,nome.trim())}
export async function forgot(email){if(!F)await load();await F.u.sendPasswordResetEmail(F.auth,email.trim().toLowerCase())}
/** Who is already signed in on this device; null when nobody is. */
export async function resume(){if(!F)await load();const u=await new Promise((ok,no)=>{const off=F.u.onAuthStateChanged(F.auth,x=>{off();ok(x)},no)});if(u)return take(u);if(c?.id){c=null;put()}return null}
/** The person shows up in the Cérebro. The record is shared by every Nexus product: when it exists, only the last visit changes. */
async function register(){const {f,db}=F,r=f.doc(db,'usuarios',c.id),s=await f.getDoc(r),t=f.serverTimestamp();if(s.exists())await f.updateDoc(r,{ultimoAcesso:t});else await f.setDoc(r,{email:c.email,nome:c.nome,plataforma:'flux-mobile',criadoEm:t,ultimoAcesso:t});return s.exists()&&s.data().bloqueado===true}

/* ---------- licence: a copy, in plain JavaScript, of sdk/nexus-licenca.ts from NWD-CEREBRO; keep both the same ---------- */
const REGIAO='southamerica-east1',OFFLINE_DIAS=3,DIA=86400000,ck=(uid,code)=>`nexus-licenca:${uid}:${code}`;
export function avaliar(code,fontes,agora){const v=Object.values(fontes??{}).filter(f=>f.expiraEm===null||f.expiraEm>agora);if(!v.length)return {code,liberado:false,ate:null,origem:null,emTeste:false};const m=v.find(f=>f.expiraEm===null)??v.reduce((a,b)=>a.expiraEm>=b.expiraEm?a:b);return {code,liberado:true,ate:m.expiraEm,origem:m.origem,emTeste:m.origem==='teste'}}
function lerCache(uid,code,agora){try{const s=JSON.parse(localStorage.getItem(ck(uid,code))??'null');if(!s||!s.liberado)return null;return Math.min(s.conferidoEm+OFFLINE_DIAS*DIA,s.ate??Infinity)>agora?{...s,offline:true}:null}catch{return null}}
const semCache=(uid,code)=>{try{localStorage.removeItem(ck(uid,code))}catch{}};
async function conferir(code){const uid=c.id,agora=Date.now();try{const {f,n,db,app}=F,ler=async()=>{const s=await f.getDoc(f.doc(db,'acessos',uid,'itens',code));return s.exists()?s.data().fontes??{}:{}};
  let fontes=await ler(),atual=avaliar(code,fontes,agora),testeAcabou=!!fontes[`teste_${code}`]&&!atual.liberado;
  if(!atual.liberado&&!fontes[`teste_${code}`])try{const r=await n.httpsCallable(n.getFunctions(app,REGIAO),'iniciarTeste')({code});if(r.data.ativo){fontes=await ler();atual=avaliar(code,fontes,agora)}else testeAcabou=true}catch{/* no free trial for this product */}
  const l={...atual,testeAcabou,offline:false};if(l.liberado)try{localStorage.setItem(ck(uid,code),JSON.stringify({...l,conferidoEm:agora}))}catch{}else semCache(uid,code);return l}catch(e){const k=lerCache(uid,code,agora);if(k)return k;throw e}}
/** Asks the Cérebro whether this account may use FLUX. Without internet, the last answer holds for up to 3 days. */
export async function check(){if(!c?.id)throw Error('sem conta');if(!F){try{await load()}catch(e){const k=lerCache(c.id,CODIGO,Date.now());if(k)return lic=k;throw e}}
  let preso=false;try{preso=await register()}catch(e){}if(preso){semCache(c.id,CODIGO);return lic={code:CODIGO,liberado:false,bloqueado:true}}return lic=await conferir(CODIGO)}
/** No answer from the server and no recent one on the device. */
export const failed=()=>{lic={code:CODIGO,liberado:false,erro:true}};
/** Leaves this device. The Conta Nexus and its licences stay as they are. */
export async function logout(){if(c?.id){semCache(c.id,CODIGO);if(F)await F.u.signOut(F.auth).catch(()=>{})}c=null;lic=null;put()}
