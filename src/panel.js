import SDK from '@owlbear-rodeo/sdk';
import {active, asset, capture, clone, flip, fresh, importTables, isImage, key, normalName, pair, row, table, uniqueAssets, validate} from './core.js';
import {scope,read,write,edit} from './store.js';
import {apply,selected,ready} from './host.js';
import {demo,demoAssets} from './demo.js';
const root=document.querySelector('#app');const preview=window.parent===window;let OBR,scene=[],selection=[],sceneReady=false,busy=false,status='',filter='',chooser=null,drag=null,undoable=false,redoable=false,refreshSeq=0;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const img=a=>`<img src="${esc(a.image.url)}" alt="" loading="lazy" draggable="false">`;
const btn=(id,label,disabled=false,cls='',title='')=>`<button data-action="${id}" class="${cls}" ${disabled?'disabled':''} title="${esc(title)}">${label}</button>`;
function state(){return read();}function t(){return active(state());}
function save(fn){edit(fn);render();}
function message(s){status=s;render();}
function counts(items){const m=new Map();for(const i of items)if(isImage(i))m.set(key(i),(m.get(key(i))??0)+1);return m;}
function cell(r,side,v,c){const a=r[side],conflict=side==='from'&&a&&v.conflicts.has(key(a));return `<button class="cell ${a?'filled':''} ${conflict?'conflict':''}" data-cell="${r.id}:${side}" ${a?'draggable="true"':''} title="${esc(a?.name??'Choose image')}">${a?`${img(a)}<span class="cell-name">${esc(a.name)}${side==='from'?`<small>${c.get(key(a))??0} in scene</small>`:''}</span>`:'<span class="plus">+</span><span>Choose image</span>'}</button>`;}
function render(){let s;try{s=state();}catch(e){root.textContent=e.message;return;}const a=active(s),v=validate(a),sc=counts(scene),sel=counts(selection),n=[...v.map.keys()].reduce((sum,k)=>sum+(sc.get(k)||0),0),ns=[...v.map.keys()].reduce((sum,k)=>sum+(sel.get(k)||0),0),nt=[...v.map.keys()].reduce((sum,k)=>sum+(sel.has(k)?sc.get(k)||0:0),0);const disabled=busy||!sceneReady||!!v.conflicts.size;
 const search=filter.toLowerCase();const rows=a.rows.filter(r=>!search||[r.from?.name,r.to?.name].some(n=>n?.toLowerCase().includes(search)));
 const oldFocus=document.activeElement?.id,caret=document.activeElement?.selectionStart,scroll=document.querySelector('.rules')?.scrollTop??0,assetScroll=document.querySelector('.asset-grid')?.scrollTop??0;
 root.innerHTML=`<header><div class="brand"><img src="./swap.svg" alt=""><div><h1>Token Swap</h1><p>${preview?'Interactive local preview · sample forest':'Reusable image replacement tables'}</p></div></div><span class="tag">${v.map.size} rules</span></header>
 <section class="toolbar"><select id="tables" aria-label="Active table">${s.tables.map(x=>`<option value="${x.id}" ${x.id===a.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${btn('new','+ Table',busy)}${btn('rename','Rename',busy)}${btn('duplicate','Duplicate',busy)}${btn('delete-table','Delete',busy,'quiet')}</section>
 <section class="actions"><div class="section-label">BUILD RULES</div><div class="flex">${btn('capture','+ Selected types',busy||!selection.some(isImage),'','Add one row per distinct selected image')}${btn('capture-scene','+ Scene types',busy||!sceneReady,'','Add every distinct scene image')}${btn('bulk-from','+ Source library',busy)}${btn('bulk-to','+ Target library',busy)}</div><p class="hint">Pick targets in bulk to auto-pair matching names (e.g. Pine 01 / Snowy Pine 01). Drag a filled cell within its column to rearrange.</p></section>
 <section class="rule-area"><div class="rule-top"><input id="filter" type="search" placeholder="Filter rules…" value="${esc(filter)}" aria-label="Filter rules">${btn('flip','⇄ Flip all',busy||!a.rows.length,'','Reverse the entire table')}${btn('add','+ Rule',busy)}</div><div class="column-head"><span>FROM · SOURCE</span><span></span><span>TO · REPLACEMENT</span><span></span></div><div class="rules">${rows.map(r=>`<div class="rule-row">${cell(r,'from',v,sc)}<button class="icon" data-flip="${r.id}" title="Reverse this rule" aria-label="Reverse this rule">⇄</button>${cell(r,'to',v,sc)}<button class="icon remove" data-remove="${r.id}" title="Remove rule" aria-label="Remove rule">×</button></div>`).join('')||`<div class="empty">${filter?'No matching rules.':'No rules yet. Select some trees and click + Selected types, or add a rule manually.'}</div>`}</div><div class="rule-foot"><span>${a.rows.length} rows · ${v.incomplete} incomplete${v.noop?` · ${v.noop} identical`:''}${v.conflicts.size?` · ${v.conflicts.size} conflicting sources`:''}</span><button data-action="add" class="link">+ Add row</button></div></section>
 <section class="bottom"><div class="flex space"><label for="mode">Image sizing</label><select id="mode"><option value="fit" ${a.mode==='fit'?'selected':''}>Keep exact footprint</option><option value="uniform" ${a.mode==='uniform'?'selected':''}>Keep width / new aspect</option><option value="asset" ${a.mode==='asset'?'selected':''}>Use replacement grid</option></select></div><div class="apply-grid">${btn('apply-selection',`Apply selection <b>${ns}</b>`,disabled||!ns,'primary')}${btn('apply-types',`Selected types <b>${nt}</b>`,disabled||!nt)}${btn('apply-scene',`Whole scene <b>${n}</b>`,disabled||!n,'primary')}</div><div class="flex">${btn('direct','Replace selection with…',busy||!selection.some(isImage))}${btn('select-matches','Select matches',disabled||!n)}${btn('undo','↶ Scene undo',busy||!sceneReady||!undoable,'','Undo the most recent scene action, not necessarily a Token Swap action')}${btn('redo','↷ Scene redo',busy||!sceneReady||!redoable,'','Redo the most recently undone scene action')}</div><div class="flex foot">${btn('import','Import JSON',busy)}${btn('export','Export table',busy)}${btn('export-all','Export all',busy)}${btn('refresh','Refresh scene',busy)}<input type="file" id="import-file" accept=".json,application/json" hidden></div><p class="status" role="status">${esc(v.conflicts.size?'Resolve conflicting sources before applying.':sceneWarning||status||`${selection.filter(isImage).length} selected images · ${scene.filter(isImage).length} scene images. Incomplete rules are ignored.`)}</p></section>${chooser?chooserHTML():''}`;
 const ruleList=root.querySelector('.rules'),assetList=root.querySelector('.asset-grid');if(ruleList)ruleList.scrollTop=scroll;if(assetList)assetList.scrollTop=assetScroll;
 if(oldFocus==='filter'){const el=document.getElementById('filter');el?.focus();if(typeof caret==='number')try{el.setSelectionRange(caret,caret);}catch{}}
}
function chooserHTML(){const a=t(),r=a.rows.find(r=>r.id===chooser.id);const other=r?.[chooser.side==='from'?'to':'from'];const list=uniqueAssets([...selection.filter(isImage),...scene.filter(isImage),...(preview?demoAssets:[]),...a.rows.flatMap(r=>[r.from,r.to]).filter(Boolean)]);const q=chooser.query.toLowerCase();const filtered=list.filter(x=>!q||x.name.toLowerCase().includes(q));chooser.assets=filtered;return `<div class="overlay"><div class="dialog" role="dialog" aria-modal="true" aria-label="Choose image"><div class="flex space"><h2>${chooser.direct?'Replace selection with…':'Choose '+(chooser.side==='from'?'source':'replacement')}</h2>${btn('close-chooser','×')}</div><div class="flex">${btn('picker','Browse Owlbear library…',busy,'primary')}${btn('clear-cell','Clear cell',busy||chooser.direct||!r?.[chooser.side])}</div><input id="asset-search" type="search" placeholder="Search scene & saved images…" value="${esc(chooser.query)}"><p class="hint">${other?`Other column: ${esc(other.name)} · `:''}${filtered.length} available image types</p><div class="asset-grid">${filtered.map((x,i)=>`<button data-asset="${i}" class="asset">${img(x)}<span>${esc(x.name)}</span></button>`).join('')||'<p>No matches. Browse your library instead.</p>'}</div></div></div>`;}
let sceneWarning='';
async function refresh(){
 const seq=++refreshSeq;
 const warnings=[];
 async function safe(label,fn,fallback){
  try{return await waitFor(Promise.resolve().then(fn),label,8000);}
  catch(e){warnings.push(e.message);console.warn('Token Swap:',label,e);return fallback;}
 }
 const readyNow=await safe('Scene readiness',()=>OBR.scene.isReady(),false);
 if(seq!==refreshSeq)return;
 if(!readyNow){sceneReady=false;scene=[];selection=[];undoable=false;redoable=false;sceneWarning=warnings.join(' | ')||'Open a scene to enable replacement.';render();return;}
 const items=await safe('Read scene items',()=>OBR.scene.items.getItems(),null);
 if(seq!==refreshSeq)return;
 if(!Array.isArray(items)){sceneReady=false;scene=[];selection=[];undoable=false;redoable=false;sceneWarning=warnings.join(' | ')||'Scene items response was not an array.';render();return;}
 scene=items;sceneReady=true;sceneWarning='';render();
 const ids=await safe('Read selection',()=>OBR.player.getSelection(),[]);
 if(seq!==refreshSeq)return;
 const chosen=new Set(Array.isArray(ids)?ids:[]);
 selection=scene.filter(i=>chosen.has(i.id));
 sceneWarning=warnings.join(' | ');render();
 // Live host returns invalid canUndo/canRedo payloads. Do not poll these APIs.
 // The native actions themselves remain available, and are explicitly scene-wide.
 const history=OBR.scene.history;
 undoable=typeof history?.undo==='function';
 redoable=typeof history?.redo==='function';
 if(preview&&history){undoable=await history.canUndo();redoable=await history.canRedo();}
 if(seq!==refreshSeq)return;
 sceneWarning=warnings.join(' | ');render();
}

async function pick(multiple,search=''){if(preview){const list=demoAssets.filter(x=>!search||normalName(x.name)===normalName(search));if(multiple)return demoAssets.filter(x=>search==='source'?!x.name.startsWith('Snowy'):x.name.startsWith('Snowy'));return list.length?[list[0]]:[];}return (await OBR.assets.downloadImages(multiple,search))??[];}
async function useAsset(a){const c=chooser;if(!c)return;chooser=null;if(c.direct){await apply(OBR,'selection',{target:asset(a),items:c.items});await refresh();}else save(t=>{const r=t.rows.find(r=>r.id===c.id);if(r)r[c.side]=asset(a);});}
function download(all){const s=state(),a=active(s);const blob=new Blob([JSON.stringify({format:'token-swap',version:1,tables:all?s.tables:[a]},null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=(all?'token-swap-tables':a.name.replace(/[^a-z0-9_-]+/gi,'-'))+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function task(fn){if(busy)return;busy=true;render();try{await fn();}catch(e){status=errorText(e);}finally{busy=false;render();}}
root.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled||busy)return;const d=b.dataset;if(d.cell){const [id,side]=d.cell.split(':');chooser={id,side,query:''};render();document.getElementById('asset-search')?.focus();return;}if(d.flip){save(t=>{const r=t.rows.find(r=>r.id===d.flip);if(r)[r.from,r.to]=[r.to,r.from];});return;}if(d.remove){save(t=>t.rows=t.rows.filter(r=>r.id!==d.remove));return;}if(d.asset!==undefined){const a=chooser?.assets[Number(d.asset)];if(a)task(()=>useAsset(a));return;}const x=d.action;if(!x)return;
 if(x==='refresh'){task(refresh);return;}
 if(x==='import'){document.querySelector('#import-file').click();return;}
 if(x==='close-chooser'){chooser=null;render();return;}
 if(x==='clear-cell'){const c=chooser;chooser=null;save(t=>{const r=t.rows.find(r=>r.id===c.id);if(r)r[c.side]=null;});return;}
 if(x==='direct'){chooser={direct:true,query:'',items:selection.slice()};render();return;}
 if(x==='new'||x==='rename'){const name=window.prompt(x==='new'?'New table name':'Rename table',x==='new'?'New table':t().name);if(name?.trim())save((a,s)=>{if(x==='new'){const n=table(name.trim());s.tables.push(n);s.active=n.id;}else a.name=name.trim();});return;}
 if(x==='duplicate'){save((a,s)=>{const n=clone(a);n.id=table().id;n.name+=' copy';s.tables.push(n);s.active=n.id;});return;}
 if(x==='delete-table'){if(window.confirm(`Delete “${t().name}”?`))save((a,s)=>{s.tables=s.tables.filter(x=>x.id!==a.id);if(!s.tables.length)s.tables=[table('Replacements')];s.active=s.tables[0].id;});return;}
 if(x==='add'){save(t=>t.rows.push(row()));return;}if(x==='flip'){save(flip);return;}
 if(x==='capture'||x==='capture-scene'){task(async()=>{const items=x==='capture'?await selected(OBR):await OBR.scene.items.getItems();const n=edit(t=>capture(t,items.filter(isImage)));message(`Added ${n} unique source types.`);});return;}
 if(x==='bulk-from'||x==='bulk-to'){task(async()=>{const assets=await pick(true,preview&&x==='bulk-from'?'source':'');if(!assets.length)return;if(x==='bulk-from'){const n=edit(t=>capture(t,assets));message(`Added ${n} source types.`);}else{const p=edit(t=>pair(t,assets));message(`${p.paired} paired by name · ${p.unmatched} unmatched targets. Drag unmatched cells into the correct rows.`);}});return;}
 if(x==='picker'){task(async()=>{const c=chooser,r=t().rows.find(r=>r.id===c?.id),other=r?.[c.side==='from'?'to':'from'];const results=await pick(false,other?.name??'');if(results.length)await useAsset(results[0]);});return;}
 if(x.startsWith('apply-')){task(async()=>{const mode=x.slice(6);if(mode==='scene'&&!window.confirm(`Apply “${t().name}” to all matching scene images?`))return;const n=await apply(OBR,mode);status=`Replaced ${n} images. Undo is available in scene history.`;await refresh();});return;}
 if(x==='select-matches'){task(async()=>{await ready(OBR);const v=validate(t());await OBR.player.select((await OBR.scene.items.getItems()).filter(i=>isImage(i)&&v.map.has(key(i))).map(i=>i.id),true);await refresh();});return;}
 if(x==='undo'||x==='redo'){task(async()=>{await ready(OBR);await waitFor(OBR.scene.history[x](),`Scene ${x}`);status=`Scene ${x} requested.`;await refresh();});return;}
 if(x==='export'||x==='export-all'){download(x==='export-all');return;}
});
root.addEventListener('input',e=>{if(e.target.id==='filter'){filter=e.target.value;render();}if(e.target.id==='asset-search'&&chooser){chooser.query=e.target.value;const pos=e.target.selectionStart;render();const el=document.getElementById('asset-search');el?.focus();try{el.setSelectionRange(pos,pos);}catch{}}});
root.addEventListener('change',e=>{const el=e.target;if(el.id==='tables'){save((a,s)=>s.active=el.value);filter='';render();}if(el.id==='mode')save(t=>t.mode=el.value);if(el.id==='import-file'&&el.files?.[0]){const f=el.files[0];task(async()=>{if(f.size>8*1024*1024)throw Error('Import is too large.');const tables=importTables(JSON.parse(await f.text()));save((a,s)=>{s.tables.push(...tables);s.active=tables[0].id;});message(`Imported ${tables.length} table(s). Existing tables were kept.`);});}});
root.addEventListener('dragstart',e=>{const el=e.target.closest('[data-cell]');if(!el||busy)return;drag=el.dataset.cell;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move';});root.addEventListener('dragover',e=>{const el=e.target.closest('[data-cell]');if(el&&drag&&drag.split(':')[1]===el.dataset.cell.split(':')[1]){e.preventDefault();el.classList.add('drop');}});root.addEventListener('dragleave',e=>e.target.closest('[data-cell]')?.classList.remove('drop'));root.addEventListener('drop',e=>{const el=e.target.closest('[data-cell]');if(!el||!drag)return;e.preventDefault();const [id,side]=drag.split(':'),[to,side2]=el.dataset.cell.split(':');drag=null;if(side!==side2||id===to)return;save(t=>{const a=t.rows.find(r=>r.id===id),b=t.rows.find(r=>r.id===to);if(a&&b)[a[side],b[side]]=[b[side],a[side]];});});root.addEventListener('dragend',()=>{drag=null;document.querySelectorAll('.drop').forEach(el=>el.classList.remove('drop'));});
window.addEventListener('storage',e=>{if(e.key?.startsWith('token-swap:v1:'))render();});window.addEventListener('keydown',e=>{if(e.key==='Escape'&&chooser){chooser=null;render();}});
function stage(s){root.textContent=s;window.tokenSwapStage=s;}
function errorText(e){if(typeof e==='string')return e;if(typeof e?.message==='string')return e.message;try{return JSON.stringify(e)||String(e);}catch{return String(e);}}
function waitFor(p,label,ms=12000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error(label+' timed out.')),ms);Promise.resolve(p).then(v=>{clearTimeout(timer);resolve(v);},e=>{clearTimeout(timer);reject(new Error(label+': '+(errorText(e))));});});}
async function init(){
 if(preview){OBR=demo;}else{
  OBR=SDK;
  stage('Connecting to Owlbear Rodeo…');
  if(!OBR.isAvailable)throw Error('Missing Owlbear connection information (obrref). Reopen the extension from your room.');
  await waitFor(new Promise(resolve=>OBR.onReady(resolve)),'Owlbear SDK handshake');
 }
 stage('Loading player…');
 scope(await waitFor(OBR.player.getId(),'Read player ID'));
 if(await waitFor(OBR.player.getRole(),'Read player role')!=='GM'){root.textContent='Token Swap is available to the GM.';return;}
 stage('Loading saved tables…');
 const s=read();write(s);
 stage('Reading scene…');
 render();
 refresh().catch(e=>{sceneWarning=errorText(e);render();});
 OBR.scene.items.onChange(()=>refresh().catch(e=>message(e.message)));
 OBR.scene.onReadyChange(()=>refresh().catch(e=>message(e.message)));
 OBR.player.onChange(()=>refresh().catch(e=>message(e.message)));
 window.tokenSwapStage='Ready';
}
window.tokenSwapStage='Starting panel';
init().catch(e=>{window.tokenSwapStage='Failed';root.textContent='Token Swap could not start (v1.0.5): '+(e?.message??String(e));console.error('Token Swap initialization',e);});
