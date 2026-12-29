import {measure} from './sync.js';
onmessage=({data:{a,b}})=>{try{postMessage(measure(a,b))}catch(e){postMessage({error:String(e)})}};
