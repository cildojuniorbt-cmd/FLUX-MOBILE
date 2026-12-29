// Bridge to the iPhone and iPad app (repository nexus-flux, folder mobile/ios). In a browser there is no bridge and everything here stands aside.
const h=self.webkit?.messageHandlers?.flux;
export const NATIVO=!!(self.FLUX_NATIVO&&h);
/** Ask the app for something; resolves with its answer. */
export const pedir=(cmd,o={})=>h.postMessage({cmd,...o});
/** Bytes as text, the form in which the bridge carries them. */
export const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=32768)s+=String.fromCharCode.apply(null,u8.subarray(i,i+32768));return btoa(s)};
