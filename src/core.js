// Pure replacement engine. No dependency on the host SDK or DOM.
export const uid=()=>globalThis.crypto?.randomUUID?.()??`${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const clone=v=>JSON.parse(JSON.stringify(v));
export const isImage=i=>i?.type==='IMAGE'&&typeof i.image?.url==='string';
export const key=a=>a?.image?.url??null;
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
export function asset(a){
 const i=a?.image,g=a?.grid;
 if(!i||typeof i.url!=='string'||!/^https?:\/\//i.test(i.url)||!positive(i.width)||!positive(i.height)||typeof i.mime!=='string'||!g||!positive(g.dpi)||!Number.isFinite(g.offset?.x)||!Number.isFinite(g.offset?.y))throw Error('Invalid image reference or grid. Pick an image from Owlbear Rodeo.');
 return {name:String(a.name||'Untitled image').slice(0,300),image:{url:i.url,width:i.width,height:i.height,mime:i.mime},grid:{dpi:g.dpi,offset:{x:g.offset.x,y:g.offset.y}},...(typeof a.layer==='string'?{layer:a.layer}: {})};
}
export const row=(from=null,to=null)=>({id:uid(),from,to});
export const table=(name='New table')=>({id:uid(),name,mode:'fit',rows:[]});
export const fresh=()=>{const t=table('Replacements');return {version:1,active:t.id,tables:[t]};};
export const active=s=>s.tables.find(t=>t.id===s.active)??s.tables[0];
export function uniqueAssets(items){const m=new Map();for(const i of items){try{const a=asset(i);if(!m.has(key(a)))m.set(key(a),a);}catch{}}return [...m.values()];}
export function validate(t){
 const map=new Map(), conflicts=new Set();let incomplete=0,noop=0;
 for(const r of t.rows){if(!r.from||!r.to){incomplete++;continue;}const a=key(r.from),b=key(r.to);if(a===b){noop++;continue;}if(map.has(a)&&key(map.get(a))!==b)conflicts.add(a);else map.set(a,r.to);}
 return {map,conflicts,incomplete,noop};
}
export function match(items,t){const v=validate(t);if(v.conflicts.size)throw Error('Conflicting source rules. Each source image must have only one destination.');return items.filter(i=>isImage(i)&&v.map.has(key(i)));}
// All replacements are computed from original images, never cascaded.
export function replacement(i,to,mode='fit'){
 const old=i.image, g=i.grid, n=to.image, ng=to.grid;
 if(!positive(old.width)||!positive(old.height)||!positive(g?.dpi)||!Number.isFinite(g.offset?.x)||!Number.isFinite(g.offset?.y)||!Number.isFinite(i.scale?.x)||!Number.isFinite(i.scale?.y))throw Error(`Invalid geometry on ${i.name||i.id}`);
 if(mode==='asset')return {image:clone(n),grid:clone(ng),scale:clone(i.scale)};
 // Fit: preserve the original anchor and world-space rectangle. Uniform mode preserves width and new aspect ratio.
 const x=old.width/n.width, y=old.height/n.height, d=ng.dpi/g.dpi;
 return {image:clone(n),grid:{dpi:ng.dpi,offset:{x:g.offset.x/x,y:g.offset.y/y}},scale:{x:i.scale.x*x*d,y:i.scale.y*(mode==='uniform'?x:y)*d}};
}
export function plan(items,t){const v=validate(t);if(v.conflicts.size)throw Error('Conflicting source rules. Resolve highlighted rows before applying.');return match(items,t).map(i=>({id:i.id,patch:replacement(i,v.map.get(key(i)),t.mode)}));}
export function directPlan(items,to,mode){return items.filter(i=>isImage(i)&&key(i)!==key(to)).map(i=>({id:i.id,patch:replacement(i,to,mode)}));}
export function applyPatch(i,p){i.image=clone(p.image);i.grid=clone(p.grid);i.scale=clone(p.scale);}
export function capture(t,items){const known=new Set(t.rows.filter(r=>r.from).map(r=>key(r.from)));let added=0;for(const a of uniqueAssets(items)){if(known.has(key(a)))continue;const empty=t.rows.find(r=>!r.from&&!r.to);if(empty)empty.from=a;else t.rows.push(row(a));known.add(key(a));added++;}return added;}
// Conservative pairing: only unique normalized names are automatically paired.
export function normalName(n){return n.toLowerCase().replace(/\.(png|webp|jpe?g|gif|svg|avif)$/i,'').split(/[^a-z0-9]+/).filter(w=>w&&!['snow','snowy','snowcovered','winter','summer','autumn','fall','spring','normal','green','frozen','seasonal'].includes(w)).join('');}
export function pair(t,assets){let paired=0,unmatched=0;const unused=uniqueAssets(assets).filter(a=>!t.rows.some(r=>key(r.to)===key(a)));const candidates=t.rows.filter(r=>r.from&&!r.to);for(const a of unused){const n=normalName(a.name);const matches=candidates.filter(r=>!r.to&&normalName(r.from.name)===n);if(n&&matches.length===1&&unused.filter(b=>normalName(b.name)===n).length===1){matches[0].to=a;paired++;}else{t.rows.push(row(null,a));unmatched++;}}return {paired,unmatched};}
export function flip(t){for(const r of t.rows)[r.from,r.to]=[r.to,r.from];}
export function parseTable(raw){if(!raw||!Array.isArray(raw.rows)||raw.rows.length>10000)throw Error('Invalid replacement table.');const t=table(String(raw.name||'Imported table').slice(0,120));t.mode=['fit','uniform','asset'].includes(raw.mode)?raw.mode:'fit';t.rows=raw.rows.map(r=>{const from=r.from?asset(r.from):null,to=r.to?asset(r.to):null;const result=row(from,from&&to&&key(from)===key(to)?null:to);if(result.to&&r.review===true)result.review=true;return result;});return t;}
export function importTables(raw){if(raw?.format!=='token-swap'||raw.version!==1)throw Error('Not a Token Swap v1 export.');const list=raw.tables;if(!Array.isArray(list)||!list.length||list.length>100)throw Error('Invalid table list.');return list.map(parseTable);}
