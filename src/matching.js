// Deterministic, one-to-one maximum-weight matching. No host or DOM dependencies.
const modifiers=new Set('snow snowy snowed snowcovered winter summer autumn fall spring green frozen frosted frosty seasonal iced icy normal variant version asset token prop'.split(' '));
function features(name){
 const raw=String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/\.(png|webp|jpe?g|gif|svg|avif|webm)$/i,'').replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase();
 const words=raw.match(/[a-z]+|\d+/g)||[];
 const parts=words.filter(w=>!modifiers.has(w)).map(w=>/^\d+$/.test(w)?String(Number(w)):w);
 return {raw:words.join(''),parts,base:parts.join(''),numbers:parts.filter(w=>/^\d+$/.test(w)).join(','),letters:parts.filter(w=>!/^\d+$/.test(w)).join('')};
}
function dice(a,b){if(a===b)return 1;if(!a||!b)return 0;if(a.length<2||b.length<2)return 0;const m=new Map();for(let i=0;i<a.length-1;i++){const k=a.slice(i,i+2);m.set(k,(m.get(k)||0)+1);}let n=0;for(let i=0;i<b.length-1;i++){const k=b.slice(i,i+2),v=m.get(k)||0;if(v){n++;m.set(k,v-1);}}return 2*n/(a.length+b.length-2);}
function score(a,b){if(!a.base||!b.base)return 0;if(a.base===b.base&&a.numbers===b.numbers)return 1;const as=new Set(a.parts),bs=new Set(b.parts);let shared=0;for(const k of as)if(bs.has(k))shared++;const tokens=2*shared/(as.size+bs.size||1);let s=.55*dice(a.letters,b.letters)+.30*tokens+.15*dice(a.base,b.base);if(a.numbers&&b.numbers&&a.numbers!==b.numbers)s*=.28;else if(a.numbers&&a.numbers===b.numbers)s=Math.min(.96,s+.12);return Math.min(.99,s);}
export function similarity(a,b){return score(features(a),features(b));}
// Hungarian algorithm, minimizing 1-score; O(n^3), O(n^2) storage.
function assign(weights,n,m=n){const u=new Float64Array(n+1),v=new Float64Array(m+1),p=new Int32Array(m+1),way=new Int32Array(m+1);for(let i=1;i<=n;i++){p[0]=i;let j0=0;const minv=new Float64Array(m+1).fill(Infinity),used=new Uint8Array(m+1);do{used[j0]=1;const i0=p[j0];let delta=Infinity,j1=0;for(let j=1;j<=m;j++)if(!used[j]){const cur=1-weights[(i0-1)*m+j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<delta){delta=minv[j];j1=j;}}for(let j=0;j<=m;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minv[j]-=delta;j0=j1;}while(p[j0]!==0);do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0!==0);}const out=new Int32Array(n);for(let j=1;j<=m;j++)if(p[j])out[p[j]-1]=j-1;return out;}
// Compare the actual image reference, not the name or scene item ID.
export function sameAsset(a,b){const x=a?.image?.url,y=b?.image?.url;return typeof x==='string'&&x===y;}
export function pairSets(from,to,method='name'){
 if(!from.length||from.length!==to.length)throw Error('Select the same number of sources and targets.');
 const n=from.length;
 if(method==='order')return from.map((a,i)=>{const invalid=sameAsset(a,to[i]);return {from:a,to:to[i],score:null,review:invalid,invalid};});
 const af=from.map(a=>features(a.name)),bf=to.map(a=>features(a.name));const weights=new Float64Array(n*n);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)weights[i*n+j]=sameAsset(from[i],to[j])?-1000000:score(af[i],bf[j]);
 const order=assign(weights,n);
 return from.map((a,i)=>{const j=order[i],s=weights[i*n+j];let alternative=0;for(let k=0;k<n;k++){if(k!==j)alternative=Math.max(alternative,weights[i*n+k]);if(k!==i)alternative=Math.max(alternative,weights[k*n+j]);}return {from:a,to:to[j],score:s,review:s<.65||alternative>s-.08,invalid:sameAsset(a,to[j])};});
}
// Assign an arbitrary-sized candidate pool to empty rows, with one dummy per source.
// Missing or very weak matches stay empty. Existing complete rules are never overwritten.
export function fillTargets(rows,candidates,{excludeSources=false,minScore=.45}={}){
 const pending=rows.filter(r=>r.from&&(!r.to||sameAsset(r.from,r.to)));
 const used=new Set(rows.filter(r=>r.from&&r.to&&!sameAsset(r.from,r.to)).map(r=>r.to.image?.url));
 const sourceKeys=new Set(rows.filter(r=>r.from).map(r=>r.from.image?.url));
 const pool=new Map();
 for(const a of candidates){const k=a?.image?.url;if(typeof k!=='string'||used.has(k)||(excludeSources&&sourceKeys.has(k)))continue;pool.set(k,a);}
 const targets=[...pool.values()];const n=pending.length,m=targets.length+n;
 if(!n||!targets.length)return [];
 const af=pending.map(r=>features(r.from.name)),bf=targets.map(a=>features(a.name));
 const weights=new Float64Array(n*m);
 for(let i=0;i<n;i++)for(let j=0;j<targets.length;j++){const s=sameAsset(pending[i].from,targets[j])?-1000000:score(af[i],bf[j]);weights[i*m+j]=s>=minScore?s:-1000000;}
 const order=assign(weights,n,m),out=[];
 for(let i=0;i<n;i++){const j=order[i],s=weights[i*m+j];if(j>=targets.length||s<minScore)continue;let alternative=0;for(let k=0;k<targets.length;k++)if(k!==j)alternative=Math.max(alternative,weights[i*m+k]);for(let k=0;k<n;k++)if(k!==i)alternative=Math.max(alternative,weights[k*m+j]);out.push({id:pending[i].id,to:targets[j],score:s,review:s<.78||alternative>s-.08});}
 return out;
}
export function toggleRange(order,visible,index,anchor,shift,limit=Infinity){
 const k=visible[index];if(k===undefined)return order.slice();
 if(!shift||anchor===null||anchor<0||anchor>=visible.length){if(order.includes(k))return order.filter(x=>x!==k);return order.length<limit?[...order,k]:order.slice();}
 const keys=visible.slice(Math.min(anchor,index),Math.max(anchor,index)+1);const seen=new Set(order);const result=order.slice();for(const x of keys)if(!seen.has(x)&&result.length<limit){seen.add(x);result.push(x);}return result;
}
