import {isImage, plan, directPlan, applyPatch, key} from './core.js';
import {read} from './store.js';
import {active} from './core.js';
export async function ready(OBR){if(await OBR.player.getRole()!=='GM')throw Error('Token Swap is GM-only.');if(!await OBR.scene.isReady())throw Error('Open a scene first.');}
export async function selected(OBR){const ids=await OBR.player.getSelection()??[];return ids.length?await OBR.scene.items.getItems(ids):[];}
export async function apply(OBR,scope='selection',options={}){
 await ready(OBR);const t=options.table??active(read());let items;
 if(scope==='scene')items=await OBR.scene.items.getItems();
 else if(scope==='types'){const chosen=options.items??await selected(OBR);const keys=new Set(chosen.filter(isImage).map(key));items=(await OBR.scene.items.getItems()).filter(i=>keys.has(key(i)));}
 else if(options.items){const ids=options.items.map(i=>i.id);items=ids.length?await OBR.scene.items.getItems(ids):[];}
 else items=await selected(OBR);
 const patches=options.target?directPlan(items,options.target,t.mode):plan(items,t);
 if(!patches.length){await OBR.notification.show('No matching images to replace.','INFO');return 0;}
 const byId=new Map(patches.map(p=>[p.id,p.patch]));const targets=items.filter(i=>byId.has(i.id));
 // One scene update, in-place, preserving item IDs and all non-image properties.
 await OBR.scene.items.updateItems(targets,draft=>{for(const i of draft){const p=byId.get(i.id);if(p)applyPatch(i,p);}});
 await OBR.notification.show(`Replaced ${patches.length} image${patches.length===1?'':'s'}. Use scene Undo to revert.`,'SUCCESS');return patches.length;
}
