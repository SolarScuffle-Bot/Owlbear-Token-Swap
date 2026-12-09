import {fresh,active} from './core.js';
let storageKey='token-swap:v1:preview';
export function scope(id){storageKey=`token-swap:v1:${id}`;}
export function read(){const raw=localStorage.getItem(storageKey);if(!raw)return fresh();const s=JSON.parse(raw);if(s.version!==1||!s.tables?.length)throw Error('Invalid saved table data.');return s;}
export function write(s){localStorage.setItem(storageKey,JSON.stringify(s));return s;}
export function edit(fn){const s=read();const result=fn(active(s),s);write(s);return result;}
