/* ===== Original module: Workspace.js ===== */
/* Personal Intranet · clean Archive and Timeline + Notes.
   Existing archive, timeline and retired Almanac keys are never deleted. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(key)||'null');return v===null?fallback:v;}catch{return fallback;}};
const save=(key,value)=>{localStorage.setItem(key,JSON.stringify(value));window.showSaved?.();};
const uid=(prefix='note')=>globalThis.crypto?.randomUUID?.() || `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
const iso=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const el=(tag,cls='',txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;};
const btn=(txt,title,callback,cls='')=>{const b=el('button',cls,txt);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.addEventListener('click',callback);return b;};
const summary=text=>String(text||'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
const dateLabel=value=>{const d=new Date(/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value+'T12:00:00':value||0);return Number.isNaN(d.getTime())?'date unknown':d.toLocaleDateString('en-US',{month:'2-digit',day:'2-digit',year:'2-digit'});};
const when=ts=>{const d=new Date(ts||0);return Number.isNaN(d.getTime())?'recently':d.toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});};
const escHtml=s=>{const e=el('div');e.textContent=s||'';return e.innerHTML.replace(/\n/g,'<br>');};
function safeHtml(html){
 const tpl=document.createElement('template');tpl.innerHTML=html||'';
 const allowed=new Set(['B','STRONG','EM','I','U','S','P','DIV','BR','UL','OL','LI','BLOCKQUOTE','H2','H3','H4','SPAN','A']);
 const walk=node=>{[...node.childNodes].forEach(child=>{
  if(child.nodeType===8){child.remove();return;}
  if(child.nodeType!==1)return;
  if(!allowed.has(child.tagName)){const text=document.createTextNode(child.textContent||'');child.replaceWith(text);return;}
  [...child.attributes].forEach(a=>child.removeAttribute(a.name));
  walk(child);
 });};
 // Preserve sanitized hyperlinks explicitly.
 const links=[...tpl.content.querySelectorAll('a')].map(a=>({node:a,href:a.getAttribute('href')||''}));
 walk(tpl.content);
 links.forEach(({node,href})=>{if(node.isConnected||tpl.content.contains(node)){if(/^(https?:\/\/|mailto:)/i.test(href))node.setAttribute('href',href);}});
 return tpl.innerHTML;
}
const ACT_KEY='pi-activity-v1',ARCHIVE_KEY='pi-archive-v1',LEGACY_KEY='pi-archive-workspace-v1',NOTES_KEY='pi-reflections-notes-v1';
const routes={home:'Home.html',database:'Database.html',aquarium:'Aquarium.html',week:'Week.html',month:'Month.html',archive:'Patterns.html',almanac:'Almanac.html',compass:'Alignment.html',alignment:'Alignment.html',longform:'Longform.html',neopets:'neopets.html'};
function initArchive(){
 if(!$('archiveApp'))return;
 const dayList=$('dayArchiveList'), itemList=$('itemArchiveList'), recentList=$('piRecentActivityList');
 function renderArchive(){
  const records=read(ARCHIVE_KEY,[]);const all=Array.isArray(records)?records:[];
  const days=all.filter(r=>r?.recordType==='day').sort((a,b)=>String(b.originalDate||'').localeCompare(String(a.originalDate||'')));
  const items=all.filter(r=>r?.recordType!=='day').sort((a,b)=>String(b.archivedAt||'').localeCompare(String(a.archivedAt||'')));
  $('archiveDayCount').textContent=String(days.length);$('archiveItemCount').textContent=String(items.length);
  dayList.replaceChildren();itemList.replaceChildren();
  if(!days.length)dayList.append(el('p','pi-muted','Your past days will collect here automatically.'));
  days.forEach(record=>{
   const card=el('article','pi-history-record');
   const top=el('div','pi-history-head');
   const toggle=btn('▸','Show archived day',()=>{const open=card.classList.toggle('expanded');toggle.textContent=open?'▾':'▸';},'pi-mini-icon');
   const title=el('strong','',record.displayLabel||dateLabel(record.originalDate));
   const count=el('small','',`${(record.items||[]).length} items`);
   const del=btn('×','Delete archived day permanently',()=>{
    if(!confirm('Permanently delete this archived day?'))return;
    save(ARCHIVE_KEY,read(ARCHIVE_KEY,[]).filter(x=>x.id!==record.id));renderArchive();
   },'pi-mini-icon');
   top.append(toggle,title,count,del);
   const body=el('div','pi-history-body');
   (Array.isArray(record.items)?record.items:[]).forEach((entry,i)=>{
    const row=el('label','pi-history-entry');const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=!!entry.done;
    checkbox.addEventListener('change',()=>{const all=read(ARCHIVE_KEY,[]);const match=all.find(x=>x.id===record.id);if(match?.items?.[i]){window.PISetCompletedV14(match.items[i],checkbox.checked);save(ARCHIVE_KEY,all);row.classList.toggle('done',checkbox.checked);}});
    row.classList.toggle('done',checkbox.checked);row.append(checkbox,el('span','',entry.text||''));body.append(row);
    if(entry.kind==='note'){
     const details=String(entry.details||'').trim();
     if(details&&!String(entry.text||'').endsWith('\n\n'+details))body.append(el('div','pi-history-text',details));
     (Array.isArray(entry.subtasks)?entry.subtasks:[]).forEach((sub,j)=>{
      const line=el('label','pi-history-entry');line.style.marginLeft='1rem';
      const check=el('input');check.type='checkbox';check.checked=!!sub.done;
      line.classList.toggle('done',check.checked);
      check.addEventListener('change',()=>{const all=read(ARCHIVE_KEY,[]);const match=all.find(x=>x.id===record.id);const target=match?.items?.[i]?.subtasks?.[j];if(target){window.PISetCompletedV14(target,check.checked);save(ARCHIVE_KEY,all);line.classList.toggle('done',check.checked);}});
      line.append(check,el('span','',sub.text||''));body.append(line);
     });
    }
   });card.append(top,body);dayList.append(card);
  });
  if(!items.length)itemList.append(el('p','pi-muted','Archived thoughts and completed items will appear here.'));
  items.forEach((record, itemIndex)=>{
   // Like Day Archive, Archived Items open on demand. Keep a short preview
   // for identification so dozens of long entries remain easy to scan.
   const card=el('article','pi-history-record pi-archived-item');
   const head=el('div','pi-history-head pi-archived-item-head');
   const detailsId=`pi-archived-item-details-${itemIndex}`;
   const toggle=btn('▸','Expand archived item',()=>{
     const expanded=card.classList.toggle('expanded');
     toggle.textContent=expanded?'▾':'▸';
     toggle.title=expanded?'Collapse archived item':'Expand archived item';
     toggle.setAttribute('aria-label',toggle.title);
     toggle.setAttribute('aria-expanded',String(expanded));
   },'pi-mini-icon');
   toggle.setAttribute('aria-expanded','false');
   toggle.setAttribute('aria-controls',detailsId);
   const heading=el('div','pi-archived-item-heading');
   const source=summary([record.source,record.context].filter(Boolean).join(' · '))||'Archived item';
   heading.append(el('strong','',source));
   const preview=String(record.text||'').replace(/\s+/g,' ').trim();
   if(preview)heading.append(el('span','pi-archived-item-preview',preview));
   const del=btn('×','Delete archived item permanently',()=>{
    if(!confirm('Permanently delete this archived item?'))return;
    save(ARCHIVE_KEY,read(ARCHIVE_KEY,[]).filter(x=>x.id!==record.id));renderArchive();
   },'pi-mini-icon');
   head.append(toggle,heading,del);
   const body=el('div','pi-history-body');body.id=detailsId;
   body.append(el('div','pi-history-text',record.text||''));
   const attachments=window.PILongformAttachments;
   if(record.source==='Longform'&&attachments&&attachments.has(attachments.normalize(record.metadata))){
     const collection=el('div','lf-archive-attachments');
     body.append(collection);
     attachments.mount(collection,{get:()=>attachments.normalize(record.metadata)});
   }
   const meta=el('small','pi-muted','archived '+dateLabel(record.archivedAt));
   body.append(meta);
   card.append(head,body);itemList.append(card);
  });
  const a=$('archiveSummary');if(a)a.textContent=`${days.length} day snapshots · ${items.length} archived items`;
 }
 function renderActivity(){
  const entries=read(ACT_KEY,[]);const list=Array.isArray(entries)?entries:[];
  recentList.replaceChildren();$('piActivityCount').textContent=String(list.length);
  if(!list.length){recentList.append(el('p','pi-muted','New notes from across your intranet will appear here, alongside other item changes.'));return;}
  list.forEach(item=>{
   const a=el('a','pi-activity-entry');a.href=routes[item.page]||'Home.html';
   a.append(el('span','pi-activity-action',item.action||'Updated item'),el('span','pi-activity-text',item.text||''),el('small','pi-muted',`${item.page==='database'?'Home':item.page==='almanac'?'Timeline & Notes':item.page==='compass'?'Alignment':item.page||'Intranet'} · ${when(item.timestamp)}`));recentList.append(a);
  });
 }
 window.addEventListener('storage',e=>{if(e.key===ARCHIVE_KEY)renderArchive();if(e.key===ACT_KEY)renderActivity();});
 window.addEventListener('pi-activity-updated',renderActivity);
 renderArchive();renderActivity();
}

/* Shared Compass / Timeline note system (V20.9).
   All existing pi-* storage keys and legacy Timeline milestones stay readable.
   Category notes and checklist lines share a single renderer and move behavior. */
function initUnifiedWorkspace(mode){
 const compass=mode==='compass';
 const root=$(compass?'piCompass':'piReflections'); if(!root)return;
 const KEY=compass?'pi-compass-v1':NOTES_KEY;
 const MAIN='__current__', TIMELINE='__timeline__', GOALS='__goals__', GROUNDING='__grounding__', INSIGHT='__insight__';
 const FOLDER_PREFIX='folder:';const folderDest=id=>FOLDER_PREFIX+id;
 const topSides=['goals','mindset'];
 const shelfName=side=>({goals:'Goals',mindset:'Mindset',insight:'Insight & Reflections',grounding:'Grounding'})[side]||'Goals';
 const cols=compass
   ? [{id:'insight',title:'Insight & Reflections',list:$('piCompassInsightsList'),count:$('piCompassInsightsCount')},
      {id:'grounding',title:'Grounding',list:$('piCompassGroundingList'),count:$('piCompassGroundingCount')}]
   : [{id:'timeline',title:'Timeline',list:$('piTimelineList'),count:$('piTimelineCount')},
      {id:'notes',title:'Saved Notes',list:$('piSavedNoteList'),count:$('piNoteCount')}];
 const shelves=compass?{goals:$('piCompassGoalsShelf'),mindset:$('piCompassMindsetShelf')}:null;
 const titleField=$(compass?'piCompassTitle':'piNoteTitle'),
       editor=$(compass?'piCompassEditor':'piNoteEditor'),
       sectionField=$(compass?'piCompassSection':'piNoteSection'),
       dateField=$(compass?'piCompassDate':'piNoteDate'),
       saveButton=$(compass?'piCompassSave':'piSaveNote'),
       imageField=$(compass?'piCompassImageUrl':'piNoteImageUrl'),
       linkField=$(compass?'piCompassLinkUrl':'piNoteLinkUrl');
 const defaults=()=>compass?
   [{id:'insight-readings',name:'Readings & Rituals',side:'insight',collapsed:false},
    {id:'grounding-everyday',name:'Everyday Joy',side:'grounding',collapsed:false}]:
   [{id:'general',name:'General',side:'notes',collapsed:false},
    {id:'patterns',name:'Patterns',side:'notes',collapsed:false}];
 const destinations=()=>[
   ...(compass?[
     ...state.folders.map(f=>({id:folderDest(f.id),label:shelfName(f.shelf)+' · '+f.name,side:f.shelf})),
     {id:INSIGHT,label:'Insight & Reflections · main column',side:'insight'},
     {id:GROUNDING,label:'Grounding · main column',side:'grounding'}]:[
     {id:TIMELINE,label:'Timeline · main column',side:'timeline'},
     {id:MAIN,label:'Saved Notes · main column',side:'notes'}]),
   ...cols.flatMap(c=>state.sections.filter(s=>s.side===c.id).map(s=>({id:s.id,label:c.title+' · '+s.name,side:c.id})))
 ];
 // One-time, non-destructive adaptation of the existing Compass data. The
 // original snapshot is also retained under pi-alignment-merge-backup-v1.
 // Critically, the live key stays pi-compass-v1 so the existing cloud-sync
 // and multi-device conflict protection continue working unchanged.
 function normalise(data){
   if(!data||!Array.isArray(data.entries)||!Array.isArray(data.sections))data={sections:defaults(),entries:[],folders:[]};
   if(compass){
     data.folders=Array.isArray(data.folders)?data.folders.filter(f=>f&&typeof f.id==='string').map(f=>({...f,name:String(f.name||'Folder'),description:String(f.description||'')})):[];
     if(data.alignmentLayoutVersion!==1){
       const snapshot=JSON.stringify(data);
       try{if(!localStorage.getItem('pi-alignment-merge-backup-v1'))localStorage.setItem('pi-alignment-merge-backup-v1',snapshot);}catch(e){console.warn('Alignment backup could not be saved',e);}
       data.folders.forEach(f=>{f.shelf=topSides.includes(f.shelf)?f.shelf:'goals';});
       const ensure=(name,shelf)=>{
         let found=data.folders.find(f=>f.name===name&&f.shelf===shelf);
         if(!found){found={id:'migrated-'+shelf+'-'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-'),name,description:'',shelf};data.folders.push(found);}
         return folderDest(found.id);
       };
       // Existing Goals category sections become folders, with their notes intact.
       data.sections=data.sections.filter(section=>{
         if(section.side!=='goals')return true;
         const folder={id:'from-section-'+section.id,name:section.name||'Goals',description:'',shelf:'goals'};
         if(!data.folders.some(f=>f.id===folder.id))data.folders.push(folder);
         try {
           const key='pi-personal-item-colors-v1';const colors=JSON.parse(localStorage.getItem(key)||'{}');
           const original=colors['workspace-section:'+section.id];
           if(original&&!colors['compass-folder:'+folder.id]){colors['compass-folder:'+folder.id]=original;localStorage.setItem(key,JSON.stringify(colors));}
         }catch(e){console.warn('Section colors were left unchanged',e);}
         data.entries.forEach(n=>{if(n.sectionId===section.id)n.sectionId=folderDest(folder.id);});
         return false;
       });
       const isExistingAffirmation=n=>/^(i am financially free|my work brings me freedom,? fun,? and abundance)\b/i.test(String(n.title||'').trim());
       for(const n of data.entries){
         if(n.sectionId===MAIN)n.sectionId=ensure('From Currently','goals');
         if(n.sectionId===GOALS)n.sectionId=isExistingAffirmation(n)?ensure('Affirmations & Scripts','mindset'):ensure('Unsorted Goals','goals');
       }
       if(!data.sections.some(section=>section.side==='insight'))data.sections.push({id:'insight-readings',name:'Readings & Rituals',side:'insight',collapsed:false});
       data.alignmentLayoutVersion=1;
     }
     data.folders.forEach(f=>{if(!['goals','mindset','insight','grounding'].includes(f.shelf))f.shelf='goals';});
     for(const section of data.sections){
       if(section.side==='goals')section.side='insight';
       if(!['insight','grounding'].includes(section.side))section.side='insight';
       if(typeof section.collapsed!=='boolean')section.collapsed=false;
     }
     // A missing destination must never make an existing note disappear.
     for(const n of data.entries){
       if(!n.sectionId)n.sectionId=INSIGHT;
       if(String(n.sectionId).startsWith(FOLDER_PREFIX)&&!data.folders.some(f=>folderDest(f.id)===n.sectionId))n.sectionId=INSIGHT;
       if(n.sectionId===MAIN||n.sectionId===GOALS)n.sectionId=INSIGHT;
     }
   }else{
     if(!data.sections.length)data.sections=defaults();
     data.sections.forEach(section=>{if(!section.side)section.side='notes';if(!['timeline','notes'].includes(section.side))section.side='notes';if(typeof section.collapsed!=='boolean')section.collapsed=false;});
     data.entries.forEach(n=>{if(!n.sectionId)n.sectionId=data.sections[0].id;});
   }
   return data;
 }
 const oldState=read(KEY,null);
 let state=normalise(oldState);
 if(compass&&oldState?.alignmentLayoutVersion!==1)save(KEY,state);
 let selected=null,dragging=null,dragSection=null,dragSub=null;
 function persist(){save(KEY,state);}
 function sideOf(id){if(compass&&String(id||'').startsWith(FOLDER_PREFIX))return state.folders.find(f=>folderDest(f.id)===id)?.shelf||'insight';if(id===MAIN)return compass?'insight':'notes';if(id===GOALS)return 'goals';if(id===INSIGHT)return 'insight';if(id===GROUNDING)return 'grounding';if(id===TIMELINE)return 'timeline';return state.sections.find(s=>s.id===id)?.side||cols[0].id;}
 function isLine(n){return n.noteType==='line';}
 function inTimeline(n){return !compass && sideOf(n.sectionId)==='timeline';}
 function timelineDate(n){return String(n.date||n.createdAt||'9999-12-31').slice(0,10);}
 function byTimelineDate(a,b){return timelineDate(b).localeCompare(timelineDate(a));} // Newest first, oldest last.
 function isExpanded(n){return n.wsExpanded!==undefined?Boolean(n.wsExpanded):(compass&&n.sectionId===MAIN?Boolean(n.currentExpanded):Boolean(n.expanded));}
 function setExpanded(n,x,legacy){n.wsExpanded=x;n.currentExpanded=x;n.expanded=x;commit(n,legacy);renderAll();}
 function created(n){return n.createdAt||n.date||iso();}
 function dateOnly(n){ const v=String(created(n));return /^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):iso(); }
 function shortDate(d){return d?dateLabel(d):'';}
 function legacyItems(){if(compass)return[];const all=read(LEGACY_KEY,[]);return Array.isArray(all)?all.filter(x=>x&&x.zone==='timeline'):[];}
 function legacyById(id){return legacyItems().find(n=>n.id===id);}
 function commit(n,legacy){
   if(!legacy){persist();return;}
   const old=read(LEGACY_KEY,[]);if(!Array.isArray(old))return;
   const at=old.findIndex(x=>x.id===n.id&&x.zone==='timeline');if(at<0)return;
   old[at]={...old[at],...n,zone:'timeline'};save(LEGACY_KEY,old);
 }
 function migrateLegacy(n,destination){
   const raw=localStorage.getItem(KEY), old=localStorage.getItem(LEGACY_KEY);
   const rows=read(LEGACY_KEY,[]);if(!Array.isArray(rows))return false;
   if(!rows.some(row=>row.zone==='timeline'&&row.id===n.id))return false;
   const entry={...n,id:uid('moved-timeline'),legacyId:n.id,legacySource:'timeline',sectionId:destination};
   delete entry.zone;
   try {
     state.entries.unshift(entry);
     persist();
     save(LEGACY_KEY,rows.filter(row=>!(row.zone==='timeline'&&row.id===n.id)));
     return true;
   }catch(e){
     state.entries=state.entries.filter(x=>x.id!==entry.id);
     try{raw===null?localStorage.removeItem(KEY):localStorage.setItem(KEY,raw);old===null?localStorage.removeItem(LEGACY_KEY):localStorage.setItem(LEGACY_KEY,old);}catch{}
     alert('The note could not be moved; the original is preserved.');console.error(e);return false;
   }
 }
 function movingId(n,legacy){return(legacy?'legacy:':'entry:')+n.id;}
 function findSelected(){if(!selected)return null;const legacy=selected.startsWith('legacy:');const id=selected.slice(legacy?7:6);const n=legacy?legacyById(id):state.entries.find(x=>x.id===id);return n?{n,legacy}:null;}
 function move(n,legacy,dest,before=null){
   if(!destinations().some(x=>x.id===dest))return;
   if(legacy){if(!migrateLegacy(n,dest))return;}else{
     const at=state.entries.findIndex(x=>x.id===n.id);if(at<0)return;
     state.entries.splice(at,1);
     if(compass&&(dest===MAIN||dest.startsWith(FOLDER_PREFIX))&&n.sectionId!==dest){n.currentSide=sideOf(n.sectionId);n.lastSectionId=n.sectionId;}
     n.sectionId=dest;
     const target=before?state.entries.findIndex(x=>x.id===before):-1;
     state.entries.splice(target<0?state.entries.length:target,0,n);
     persist();
   }
   selected=null;dragging=null;dragSub=null;renderAll();
 }
 function moveSection(s,targetSide){if(s.side===targetSide)return;if(compass&&topSides.includes(targetSide)){convertSectionToFolder(s,targetSide);return;}s.side=targetSide;persist();renderAll();}
 function convertSectionToFolder(s,shelf){
   if(!compass||!topSides.includes(shelf))return;
   const f={id:'section-folder-'+s.id,name:s.name||'Folder',description:'',shelf};
   if(!state.folders.some(x=>x.id===f.id))state.folders.push(f);
   state.entries.forEach(n=>{if(n.sectionId===s.id)n.sectionId=folderDest(f.id);});
   state.sections=state.sections.filter(x=>x.id!==s.id);
   persist();renderAll();
 }
 function moveFolder(f,shelf,beforeId=null){
   if(!compass||!['goals','mindset','insight','grounding'].includes(shelf))return;
   const from=state.folders.indexOf(f);if(from<0)return;
   state.folders.splice(from,1);f.shelf=shelf;
   const index=beforeId?state.folders.findIndex(x=>x.id===beforeId):-1;
   if(index>=0)state.folders.splice(index,0,f);else state.folders.push(f);
   persist();renderAll();
 }
 function shiftWithin(list,item,delta){const at=list.indexOf(item);const next=at+delta;if(at<0||next<0||next>=list.length)return false;[list[at],list[next]]=[list[next],list[at]];return true;}
 function reorderEntry(n,delta){const siblings=state.entries.filter(x=>x.sectionId===n.sectionId);if(!shiftWithin(siblings,n,delta))return;const indices=state.entries.map((x,i)=>x.sectionId===n.sectionId?i:-1).filter(i=>i>=0);indices.forEach((at,i)=>state.entries[at]=siblings[i]);persist();renderAll();}
 function reorderFolder(f,delta){const siblings=state.folders.filter(x=>x.shelf===f.shelf);if(!shiftWithin(siblings,f,delta))return;const indices=state.folders.map((x,i)=>x.shelf===f.shelf?i:-1).filter(i=>i>=0);indices.forEach((at,i)=>state.folders[at]=siblings[i]);persist();renderAll();}

 function addSection(side){
   const s={id:uid('ws-section'),name:'New section',side,collapsed:false};
   state.sections.push(s);persist();renderAll();
   requestAnimationFrame(()=>document.querySelector(`[data-ws-section="${s.id}"] .pi-section-name`)?.focus());
 }
 function deleteNote(n,legacy){
   if(!confirm('Delete this note and its checklist items?'))return;
   if(legacy){const a=read(LEGACY_KEY,[]);save(LEGACY_KEY,a.filter(x=>!(x.zone==='timeline'&&x.id===n.id)));}
   else{state.entries=state.entries.filter(x=>x.id!==n.id);persist();}
   renderAll();
 }
 function archiveNote(n,legacy){
   if(!confirm('Archive this note and its checklist items?'))return;
   const key=ARCHIVE_KEY,old=localStorage.getItem(key),prev=localStorage.getItem(legacy?LEGACY_KEY:KEY);
   const rows=read(key,[]);if(!Array.isArray(rows)){alert('Archive format could not be read. Nothing changed.');return;}
   const text=[n.title,n.text,...(n.subtasks||[]).map(s=>(s.done?'☑ ':'☐ ')+s.text)].filter(Boolean).join('\n');
   const record={id:uid('archived'),recordType:'item',source:compass?'Alignment':'Timeline',context:sideOf(n.sectionId),text,archivedAt:new Date().toISOString(),metadata:{noteType:n.noteType||'category',subtasks:n.subtasks||[],createdAt:created(n),completedAt:n.completedAt||null}};
   try {
     save(key,[record,...rows]);
     if(legacy){const list=read(LEGACY_KEY,[]);save(LEGACY_KEY,list.filter(x=>!(x.zone==='timeline'&&x.id===n.id)));}
     else{state.entries=state.entries.filter(x=>x.id!==n.id);persist();}
     renderAll();
   }catch(e){try{old===null?localStorage.removeItem(key):localStorage.setItem(key,old);prev===null?localStorage.removeItem(legacy?LEGACY_KEY:KEY):localStorage.setItem(legacy?LEGACY_KEY:KEY,prev);}catch{}alert('Archive not completed. Your note was preserved.');console.error(e);}
 }
 function createSub(n,legacy,value){const text=String(value||'').trim();if(!text)return;
   n.subtasks=Array.isArray(n.subtasks)?n.subtasks:[];
   n.subtasks.push({id:uid('sub'),text,done:false,createdAt:new Date().toISOString(),completedAt:null});commit(n,legacy);renderAll();
 }
 function moveSub(n,legacy,sub,target,otherParent=null){
   if(!destinations().some(d=>d.id===target)&&!otherParent)return;
   const oldSubs=Array.isArray(n.subtasks)?n.subtasks:[];
   if(!oldSubs.some(x=>x.id===sub.id))return;
   if(otherParent){
     const {n:other,legacy:otherLegacy}=otherParent;
     if(other.id===n.id)return;
     other.subtasks=Array.isArray(other.subtasks)?other.subtasks:[];
     other.subtasks.push({...sub});
     commit(other,otherLegacy);
   }else{
     state.entries.unshift({id:uid('line'),title:sub.text,text:'',html:'',noteType:'line',done:!!sub.done,createdAt:sub.createdAt||new Date().toISOString(),completedAt:sub.completedAt||null,sectionId:target,expanded:false});
     persist();
   }
   n.subtasks=oldSubs.filter(x=>x.id!==sub.id);commit(n,legacy);dragSub=null;renderAll();
 }
 function makeMenu(items,title='Note actions'){
   const menu=el('details','pi-ws-menu');
   const s=el('summary','','⋮');s.title=title;s.setAttribute('aria-label',title);
   const panel=el('div','pi-ws-menu-panel');
   items.forEach(action=>{
     if(action===null){panel.append(el('div','pi-ws-menu-divider'));return;}
     const b=btn(action[0],action[0],()=>{menu.open=false;action[1]();},'pi-ws-action');
     panel.append(b);
   });menu.append(s,panel);
   // Float menus above scrolling columns so destination choices do not clip.
   menu.addEventListener('toggle',()=>{
     if(!menu.open)return;
     const rect=s.getBoundingClientRect(), width=235;
     const spaceBelow=window.innerHeight-rect.bottom;
     panel.style.position='fixed';
     panel.style.left=Math.max(6,Math.min(rect.right-width,window.innerWidth-width-6))+'px';
     panel.style.top=(spaceBelow>260?rect.bottom+5:Math.max(6,rect.top-325))+'px';
   });
   return menu;
 }
 function attachDrop(target,destination,before=null,parent=null){
   // A folder dialog reuses its list element when another folder is opened.
   // Update the target destination, rather than stacking stale drop handlers.
   if(target.dataset.wsDropBound){target.dataset.wsDropBound=destination;return;}
   target.dataset.wsDropBound=destination;
   target.addEventListener('dragover',ev=>{
     if(!dragging&&!dragSub&&!dragSection&&!dragFolder)return;
     ev.preventDefault();ev.stopPropagation();target.classList.add('pi-drop-ready');
   });
   target.addEventListener('dragleave',ev=>{if(!target.contains(ev.relatedTarget))target.classList.remove('pi-drop-ready');});
   target.addEventListener('drop',ev=>{
     if(!dragging&&!dragSub&&!dragSection&&!dragFolder)return;ev.preventDefault();ev.stopPropagation();target.classList.remove('pi-drop-ready');
     const dest=target.dataset.wsDropBound||destination;
     if(dragFolder&&compass){const next=sideOf(dest);moveFolder(dragFolder,['goals','mindset','insight','grounding'].includes(next)?next:'insight');dragFolder=null;return;}
     if(dragSection&&compass){const next=sideOf(dest);if(topSides.includes(next))convertSectionToFolder(dragSection,next);else moveSection(dragSection,next);dragSection=null;return;}
     if(dragSub){const {n,sub,legacy}=dragSub;moveSub(n,legacy,sub,dest,parent);return;}
     const {n,legacy}=dragging;move(n,legacy,dest,before);
   });
   target.addEventListener('click',ev=>{
     if(!selected||ev.target.closest('button,input,select,[contenteditable="true"],a,summary'))return;
     const chosen=findSelected();if(chosen)move(chosen.n,chosen.legacy,target.dataset.wsDropBound||destination,before);
   });
 }
 function editableTitle(n,legacy){
   const heading=el('div','pi-card-title pi-ws-title',n.title||'Untitled');heading.contentEditable='true';heading.spellcheck=true;heading.dataset.placeholder='Title';
   heading.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();heading.blur();}});
   heading.addEventListener('blur',()=>{n.title=heading.innerText.trim()||'Untitled';commit(n,legacy);});
   return heading;
 }
 function makeChecklist(n,legacy){
   const zone=el('div','pi-ws-subtasks');
   (Array.isArray(n.subtasks)?n.subtasks:[]).forEach(sub=>{
     const line=el('div','pi-ws-subrow');line.dataset.subtaskId=sub.id;
     const grip=btn('⠿','Drag to another category or column',()=>{},'pi-mini-icon pi-move-handle');
     grip.draggable=true;grip.addEventListener('dragstart',e=>{e.stopPropagation();dragSub={n,sub,legacy};dragging=null;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',sub.id);});
     grip.addEventListener('dragend',()=>{dragSub=null;});
     const check=el('input');check.type='checkbox';check.checked=!!sub.done;check.setAttribute('aria-label','Complete '+sub.text);
     check.onchange=()=>{sub.done=check.checked;sub.completedAt=check.checked?new Date().toISOString():null;commit(n,legacy);renderAll();};
     const input=el('input','pi-ws-subtext');input.type='text';input.value=sub.text||'';input.setAttribute('aria-label','Checklist line');
     input.onchange=()=>{sub.text=input.value;commit(n,legacy);};
     input.onkeydown=e=>{if(e.key==='Enter')input.blur();};
     const stamp=el('span','pi-ws-stamp',shortDate(sub.completedAt||sub.createdAt));stamp.title=sub.completedAt?'Completed':'Created';
     const opt=destinations().map(d=>['Move to '+d.label,()=>moveSub(n,legacy,sub,d.id)]);
     const menu=makeMenu([...opt,null,['Delete line',()=>{if(!confirm('Delete this checklist line?'))return;n.subtasks=n.subtasks.filter(x=>x.id!==sub.id);commit(n,legacy);renderAll();}]],'Checklist actions');
     line.classList.toggle('is-done',!!sub.done);line.append(grip,check,input,stamp,menu);zone.append(line);
   });
   const addRow=el('div','pi-ws-addsub');
   const input=el('input');input.type='text';input.placeholder='. . .';input.setAttribute('aria-label','New checklist line');
   const add=btn('+','Add checklist line',()=>createSub(n,legacy,input.value),'pi-workspace-quiet');
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();createSub(n,legacy,input.value);}};
   addRow.append(input,add);zone.append(addRow);
   return zone;
 }
 function makeNote(n,legacy=false,isCurrent=false){
   const line=isLine(n),open=isCurrent?Boolean(n.currentExpanded):isExpanded(n);
   const card=el('article',`pi-note-card pi-ws-note ${isCurrent?'pi-current-tile pi-ws-current-tile':''} ${line?'pi-ws-line':'pi-ws-category'}`);
   card.dataset.itemId=n.id;card.dataset.noteType=line?'line':'category';card.classList.toggle('is-expanded',open);
   card.classList.toggle('pi-move-selected',selected===movingId(n,legacy));
   const head=el('div','pi-note-card-head pi-ws-note-head');
   // This card already owns a complete movement/actions menu. Do not install a duplicate from the older global UI.
   head.dataset.piCrossReady='true';
   const moveBtn=btn('⠿','Move note: drag or click, then choose a destination',()=>{selected=selected===movingId(n,legacy)?null:movingId(n,legacy);renderAll();},'pi-mini-icon pi-move-handle');
   moveBtn.draggable=true;moveBtn.addEventListener('dragstart',e=>{dragging={n,legacy};dragSub=null;e.dataTransfer.setData('text/plain',n.id);e.dataTransfer.effectAllowed='move';});moveBtn.addEventListener('dragend',()=>{dragging=null;});
   // Timeline is chronological rather than manually reorderable. Movement to
   // another column is still available under ⋮.
   if(!inTimeline(n))head.append(moveBtn);
   if(line){const check=el('input');check.type='checkbox';check.checked=Boolean(n.done);check.setAttribute('aria-label','Complete '+(n.title||'checklist note'));
     check.onchange=()=>{n.done=check.checked;n.completedAt=check.checked?new Date().toISOString():null;commit(n,legacy);renderAll();};head.append(check);card.classList.toggle('is-done',Boolean(n.done));
   }
   head.append(editableTitle(n,legacy));
   if(inTimeline(n)){
     const stamp=el('time','pi-ws-header-date',shortDate(n.date||n.createdAt));
     stamp.dateTime=timelineDate(n);
     stamp.title='Milestone date';
     head.append(stamp);
   }
   const fold=btn(open?'▾':'▸',open?'Collapse note':'Expand note',()=>{if(isCurrent){n.currentExpanded=!open;commit(n,legacy);renderAll();}else setExpanded(n,!open,legacy);},'pi-mini-icon pi-ws-note-toggle');
   fold.setAttribute('aria-expanded',String(open));
   const menuItems=[...destinations().filter(d=>d.id!==n.sectionId).map(d=>['Move to '+d.label,()=>move(n,legacy,d.id)]),null,
     [line?'Convert to category note':'Convert to checklist line',()=>{n.noteType=line?'category':'line';commit(n,legacy);renderAll();}],
     ...(!line?[[(n.showDetails===false?'Show':'Hide')+' details field',()=>{n.showDetails=n.showDetails===false;commit(n,legacy);renderAll();}],
       [(n.showChecklist===false?'Show':'Hide')+' checklist field',()=>{n.showChecklist=n.showChecklist===false;commit(n,legacy);renderAll();}]]:[]),
     ...(compass?[['Move earlier ↑',()=>reorderEntry(n,-1)],['Move later ↓',()=>reorderEntry(n,1)]]:[]),
     ['Archive',()=>archiveNote(n,legacy)],['Delete',()=>deleteNote(n,legacy)]];
   const menu=makeMenu(menuItems,'Note actions and movement');
   head.append(fold,menu);card.append(head);
   head.addEventListener('click',e=>{if(e.target.closest('button,input,select,[contenteditable],a,summary,details'))return;fold.click();});
   if(open){
     const body=el('div','pi-ws-note-body');
     const meta=el('div','pi-ws-meta');meta.append(el('span','',`Created ${shortDate(created(n))}`));
     if(n.completedAt)meta.append(el('span','',`Completed ${shortDate(n.completedAt)}`));
     body.append(meta);
     if(!line){
       if(n.showDetails!==false){const desc=el('div','pi-note-card-body pi-ws-details');desc.contentEditable='true';desc.spellcheck=true;desc.dataset.placeholder='. . .';desc.innerHTML=safeHtml(n.html||escHtml(n.text||''));
         desc.onblur=()=>{n.html=safeHtml(desc.innerHTML);n.text=desc.innerText.trim();commit(n,legacy);};body.append(desc);}
       if(n.showChecklist!==false)body.append(makeChecklist(n,legacy));
     }else if(n.html||n.text){
       const desc=el('div','pi-note-card-body pi-ws-details');desc.contentEditable='true';desc.spellcheck=true;desc.dataset.placeholder='. . .';desc.innerHTML=safeHtml(n.html||escHtml(n.text||''));
       desc.onblur=()=>{n.html=safeHtml(desc.innerHTML);n.text=desc.innerText.trim();commit(n,legacy);};body.append(desc);
     }
     if(n.imageUrl&&/^https?:\/\//i.test(n.imageUrl)){const pic=el('img','pi-note-image');pic.src=n.imageUrl;pic.alt=n.title||'Attached image';pic.loading='lazy';body.append(pic);}
     if(n.linkUrl&&/^https?:\/\//i.test(n.linkUrl)){const link=el('a','pi-note-link','open link ↗');link.href=n.linkUrl;link.rel='noopener noreferrer';link.target='_blank';body.append(link);}
     card.append(body);
   }
   if(isCurrent){card.classList.add('pi-current-tile');card.style.setProperty('--ws-tile-index',String((state.entries.indexOf(n)+4)%4));}
   attachDrop(card,n.sectionId,n.id,line?null:{n,legacy});
   return card;
 }
 function makeSection(s){
   const wrap=el('section','pi-notes-section pi-ws-section');wrap.dataset.wsSection=s.id;
   const head=el('div','pi-notes-section-head pi-ws-section-head');
   const drag=btn('⠿','Drag section to another column',()=>{},'pi-mini-icon pi-move-handle');drag.draggable=true;
   drag.addEventListener('dragstart',e=>{dragSection=s;e.dataTransfer.setData('text/plain',s.id);e.dataTransfer.effectAllowed='move';});drag.addEventListener('dragend',()=>dragSection=null);
   const title=el('div','pi-section-name',s.name);title.contentEditable='true';title.spellcheck=true;
   title.onblur=()=>{s.name=title.innerText.trim()||'Section';persist();renderPicker();};title.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();title.blur();}};
   const count=el('small','pi-muted pi-ws-header-count',String(state.entries.filter(x=>x.sectionId===s.id).length));
   const fold=btn(s.collapsed?'▸':'▾',s.collapsed?'Expand section':'Collapse section',()=>{s.collapsed=!s.collapsed;persist();renderAll();},'pi-mini-icon');
   const menu=makeMenu([['Add category note',()=>addBlank(s.id,'category')],['Add checklist note',()=>addBlank(s.id,'line')],
     ...cols.filter(c=>c.id!==s.side).map(c=>['Move section to '+c.title,()=>moveSection(s,c.id)]),
     ...(compass?topSides.map(side=>['Move section to '+shelfName(side)+' folders',()=>convertSectionToFolder(s,side)]):[]),
     ...state.sections.filter(x=>x.side===s.side&&x!==s).map(other=>['Move notes into '+other.name,()=>{state.entries.forEach(n=>{if(n.sectionId===s.id)n.sectionId=other.id;});state.sections=state.sections.filter(x=>x!==s);persist();renderAll();}]),null,
     ['Delete section',()=>{const entries=state.entries.filter(x=>x.sectionId===s.id);if(entries.length&&!confirm('Move the notes to the main column and remove this section?'))return;
       entries.forEach(n=>n.sectionId=compass?(s.side==='grounding'?GROUNDING:INSIGHT):s.side==='timeline'?TIMELINE:MAIN);state.sections=state.sections.filter(x=>x.id!==s.id);persist();renderAll();}]],'Section options');
   if(s.side==='timeline'){drag.draggable=false;drag.removeAttribute('title');drag.style.display='none';}
   head.append(drag,title,count,fold,menu);
   head.onclick=e=>{if(e.target.closest('button,input,[contenteditable],summary,details'))return;s.collapsed=!s.collapsed;persist();renderAll();};
   const body=el('div','pi-notes-section-body pi-ws-section-body');body.hidden=!!s.collapsed;
   if(!s.collapsed){const sectionNotes=state.entries.filter(n=>n.sectionId===s.id);
     if(s.side==='timeline')sectionNotes.sort(byTimelineDate);
     sectionNotes.forEach(n=>body.append(makeNote(n)));
     if(!body.children.length)body.append(el('p','pi-muted','Move a note here or add one from the menu.'));
   }
   attachDrop(body,s.id);attachDrop(head,s.id);
   head.addEventListener('dragover',e=>{if(dragSection&&dragSection!==s&&s.side!=='timeline'){e.preventDefault();e.stopPropagation();head.classList.add('pi-drop-ready');}});
   head.addEventListener('drop',e=>{if(dragSection&&dragSection!==s&&s.side!=='timeline'){e.preventDefault();e.stopPropagation();dragSection.side=s.side;const from=state.sections.indexOf(dragSection);state.sections.splice(from,1);state.sections.splice(state.sections.indexOf(s),0,dragSection);dragSection=null;persist();renderAll();}});
   wrap.append(head,body);return wrap;
 }
 function addBlank(dest,kind){
   const n={id:uid('ws-note'),title:'Untitled',text:'',html:'',subtasks:[],noteType:kind,createdAt:new Date().toISOString(),completedAt:null,done:false,sectionId:dest,expanded:kind==='category',currentExpanded:false};
   state.entries.unshift(n);persist();renderAll();requestAnimationFrame(()=>document.querySelector(`.pi-ws-note[data-item-id="${n.id}"] .pi-ws-title`)?.focus());
 }
 function renderColumn(c){
   const root=c.list;root.replaceChildren();root.classList.add('pi-ws-column');
   const main=compass?(c.id==='insight'?INSIGHT:GROUNDING):(c.id==='timeline'?TIMELINE:MAIN);
   if(main){
     const rows=state.entries.filter(x=>x.sectionId===main);
     if(c.id==='timeline'){
       [...rows.map(n=>({n,legacy:false})),...legacyItems().map(n=>({n,legacy:true}))]
         .sort((a,b)=>byTimelineDate(a.n,b.n))
         .forEach(({n,legacy})=>root.append(makeNote(n,legacy)));
     }else rows.forEach(n=>root.append(makeNote(n)));
   }
   if(compass)state.folders.filter(f=>f.shelf===c.id).forEach(f=>root.append(folderTile(f)));
   state.sections.filter(s=>s.side===c.id).forEach(s=>root.append(makeSection(s)));
   if(!root.children.length)root.append(el('p','pi-muted','Add a section or move a folder or note here.'));
   if(c.count)c.count.textContent=String(state.entries.filter(n=>sideOf(n.sectionId)===c.id).length+(c.id==='timeline'?legacyItems().length:0));
   attachDrop(root,main);
 }
 // Alignment reuses Compass's cloud-synced folders for both top shelves and lower columns.
 const folderDialog=compass?$('piCompassFolderDialog'):null;
 let activeFolder=null,dragFolder=null;
 const folderNotes=f=>state.entries.filter(n=>n.sectionId===folderDest(f.id));
 function closeFolder(){if(folderDialog?.open)folderDialog.close();activeFolder=null;}
 function openFolder(f){if(!folderDialog)return;activeFolder=f.id;renderFolder();if(!folderDialog.open)folderDialog.showModal();}
 function renderFolder(){
   if(!folderDialog||!activeFolder)return;
   const f=state.folders.find(x=>x.id===activeFolder);if(!f){closeFolder();return;}
   const name=$('piCompassFolderName'),desc=$('piCompassFolderDescription');
   if(document.activeElement!==name)name.value=f.name;
   if(document.activeElement!==desc)desc.value=f.description||'';
   const notes=folderNotes(f),list=$('piCompassFolderNotes');
   $('piCompassFolderCount').textContent=notes.length+' note'+(notes.length===1?'':'s');
   list.replaceChildren();notes.forEach(n=>list.append(makeNote(n)));
   if(!notes.length)list.append(el('p','pi-muted','This folder is ready for its first note.'));
   attachDrop(list,folderDest(f.id));
 }
 function createFolder(shelf='goals'){
   const title=prompt('Name this '+shelfName(shelf)+' folder','New folder');if(!title?.trim())return;
   const f={id:uid('alignment-folder'),name:title.trim().slice(0,90),description:'',shelf};
   state.folders.push(f);persist();renderAll();openFolder(f);
 }
 function removeFolder(f){
   if(!confirm('Remove folder "'+f.name+'"? Its notes will be kept.'))return;
   const contents=folderNotes(f);
   if(contents.length){
     const top=topSides.includes(f.shelf);
     let dest=top?'':f.shelf==='grounding'?GROUNDING:INSIGHT;
     if(top){
       let spare=state.folders.find(x=>x!==f&&x.shelf===f.shelf&&x.name==='Unsorted '+shelfName(f.shelf));
       if(!spare){spare={id:uid('alignment-rehome'),name:'Unsorted '+shelfName(f.shelf),description:'Notes retained from a removed folder',shelf:f.shelf};state.folders.push(spare);}
       dest=folderDest(spare.id);
     }
     contents.forEach(n=>n.sectionId=dest);
   }
   state.folders=state.folders.filter(x=>x.id!==f.id);
   if(activeFolder===f.id)closeFolder();persist();renderAll();
 }
 function folderTile(f){
   const tile=el('article','pi-current-folder pi-alignment-folder');tile.dataset.wsFolder=f.id;
   const head=el('div','pi-current-folder-head');
   const grip=btn('⠿','Drag folder to reorder or move',()=>{},'pi-mini-icon pi-move-handle');
   grip.draggable=true;grip.addEventListener('dragstart',e=>{dragFolder=f;dragging=null;dragSection=null;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',f.id);});
   grip.addEventListener('dragend',()=>{dragFolder=null;});
   const menu=makeMenu([
     ['Open folder',()=>openFolder(f)],['Add note',()=>{addBlank(folderDest(f.id),'category');openFolder(f);}],
     ['Move earlier ↑',()=>reorderFolder(f,-1)],['Move later ↓',()=>reorderFolder(f,1)],
     ...['goals','mindset','insight','grounding'].filter(side=>side!==f.shelf).map(side=>['Move to '+shelfName(side),()=>moveFolder(f,side)]),
     ['Rename folder',()=>{const name=prompt('Folder name',f.name);if(name?.trim()){f.name=name.trim().slice(0,90);persist();renderAll();}}],
     ['Edit description',()=>openFolder(f)],
     ['Icon & color…',()=>window.PIFolderAppearance?.open({
       name:f.name,icon:f.icon,color:f.iconColor,
       onSave:({icon,color})=>{f.icon=icon;f.iconColor=color;persist();renderAll();}
     })],null,['Delete folder (keep notes)',()=>removeFolder(f)]
   ],'Folder options and movement');
   head.append(grip,menu);
   const title=btn('','Open folder '+f.name,()=>openFolder(f),'pi-current-folder-open');
   const symbol=el('span','pi-current-folder-symbol');
   if(window.PIFolderAppearance)window.PIFolderAppearance.apply(symbol,f);
   else symbol.textContent=f.icon||'✧';
   title.append(symbol,el('strong','pi-current-folder-title',f.name));
   const desc=el('p','pi-current-folder-description',f.description||'. . .');
   const count=el('small','pi-current-folder-count',folderNotes(f).length+' note'+(folderNotes(f).length===1?'':'s'));
   tile.append(head,title,desc,count);
   tile.addEventListener('dragover',e=>{if(dragging||dragSub||dragFolder||dragSection){e.preventDefault();e.stopPropagation();tile.classList.add('pi-drop-ready');}});
   tile.addEventListener('dragleave',e=>{if(!tile.contains(e.relatedTarget))tile.classList.remove('pi-drop-ready');});
   tile.addEventListener('drop',e=>{tile.classList.remove('pi-drop-ready');
     if(dragFolder){e.preventDefault();e.stopPropagation();if(dragFolder.id!==f.id)moveFolder(dragFolder,f.shelf,f.id);dragFolder=null;return;}
     if(dragSection){e.preventDefault();e.stopPropagation();if(topSides.includes(f.shelf))convertSectionToFolder(dragSection,f.shelf);else moveSection(dragSection,f.shelf);dragSection=null;return;}
     if(dragging||dragSub){e.preventDefault();e.stopPropagation();if(dragSub){const {n,sub,legacy}=dragSub;moveSub(n,legacy,sub,folderDest(f.id));}else{const {n,legacy}=dragging;move(n,legacy,folderDest(f.id));}}
   });
   tile.addEventListener('click',e=>{if(e.target.closest('button,summary,details,input'))return;const chosen=findSelected();if(chosen)move(chosen.n,chosen.legacy,folderDest(f.id));else openFolder(f);});
   return tile;
 }
 if(compass&&folderDialog){
   $('piCompassAddGoalFolder').addEventListener('click',()=>createFolder('goals'));
   $('piCompassAddMindsetFolder').addEventListener('click',()=>createFolder('mindset'));
   $('piCompassFolderClose').addEventListener('click',closeFolder);
   folderDialog.addEventListener('close',()=>{activeFolder=null;});
   $('piCompassFolderName').addEventListener('change',e=>{const f=state.folders.find(x=>x.id===activeFolder);if(!f)return;f.name=e.target.value.trim().slice(0,90)||'Folder';persist();renderAll();});
   $('piCompassFolderDescription').addEventListener('change',e=>{const f=state.folders.find(x=>x.id===activeFolder);if(!f)return;f.description=e.target.value.slice(0,500);persist();renderAll();});
   $('piCompassFolderAddNote').addEventListener('click',()=>{const f=state.folders.find(x=>x.id===activeFolder);if(f)addBlank(folderDest(f.id),'category');});
 }
 function renderShelves(){
   if(!shelves)return;
   topSides.forEach(side=>{
     const holder=shelves[side],scroll=holder.scrollLeft;
     holder.replaceChildren();holder.classList.add('pi-current-rail','pi-ws-current-rail');
     const folders=state.folders.filter(f=>f.shelf===side);
     folders.forEach(f=>holder.append(folderTile(f)));
     if(!folders.length)holder.append(el('p','pi-muted pi-alignment-shelf-empty','Add a folder to get started.'));
     holder.scrollLeft=scroll;
     const count=$(side==='goals'?'piCompassGoalsShelfCount':'piCompassMindsetShelfCount');
     if(count)count.textContent=String(folders.length);
     if(!holder.dataset.alignmentDropBound){
       holder.dataset.alignmentDropBound='true';
       holder.addEventListener('dragover',e=>{if(dragFolder||dragSection){e.preventDefault();holder.classList.add('pi-drop-ready');}});
       holder.addEventListener('dragleave',e=>{if(!holder.contains(e.relatedTarget))holder.classList.remove('pi-drop-ready');});
       holder.addEventListener('drop',e=>{holder.classList.remove('pi-drop-ready');if(dragFolder){e.preventDefault();moveFolder(dragFolder,side);dragFolder=null;}else if(dragSection){e.preventDefault();convertSectionToFolder(dragSection,side);dragSection=null;}});
     }
   });
 }
 function renderPicker(){
   const value=sectionField.value;sectionField.replaceChildren();
   const groups=compass?[
     {side:'goals',title:'Goals folders'},{side:'mindset',title:'Mindset folders'},
     {side:'insight',title:'Insight & Reflections'},{side:'grounding',title:'Grounding'}]:
     [{side:'timeline',title:'Timeline'},{side:'notes',title:'Saved Notes'}];
   const items=destinations();groups.forEach(group=>{
     const optgroup=document.createElement('optgroup');optgroup.label=group.title;
     items.filter(item=>item.side===group.side).forEach(d=>{const o=el('option','',d.label);o.value=d.id;optgroup.append(o);});
     if(optgroup.children.length)sectionField.append(optgroup);
   });
   sectionField.value=items.some(d=>d.id===value)?value:(compass?(state.folders[0]?folderDest(state.folders[0].id):INSIGHT):MAIN);
 }
 function renderAll(){renderPicker();renderShelves();cols.forEach(renderColumn);if(compass&&folderDialog?.open)renderFolder();}
 // Opt-in type picker that keeps the existing title, rich editor and date inputs.
 const formRow=sectionField.closest('.pi-workspace-form-row');
 let typeField=$(compass?'piCompassNoteType':'piTimelineNoteType');
 if(formRow&&!typeField){
   const label=el('label','pi-ws-type-label','Type');typeField=el('select');typeField.id=compass?'piCompassNoteType':'piTimelineNoteType';
   [['line','Checklist line'],['category','Category note']].forEach(([v,t])=>{const option=el('option','',t);option.value=v;typeField.append(option);});
   typeField.value='category';label.append(typeField);formRow.prepend(label);formRow.classList.add('pi-ws-three-fields');
 }
 function submit(destination=null){
   const title=titleField.value.trim(),text=editor.innerText.trim(),html=safeHtml(editor.innerHTML);
   if(!title&&!text){titleField.focus();return;}
   const kind=typeField?.value==='line'?'line':'category';
   const target=destination||sectionField.value||(compass?MAIN:MAIN);
   const n={id:uid('ws-note'),title:title||text.split('\n')[0].slice(0,90)||'Untitled',text:kind==='line'&&(!title)?'':text,
     html:kind==='line'&&(!title)?'':html,noteType:kind,subtasks:[],createdAt:new Date().toISOString(),done:false,completedAt:null,
     sectionId:target,date:dateField.value||iso(),expanded:kind==='category',currentExpanded:false,
     imageUrl:imageField.value.trim(),linkUrl:linkField.value.trim()};
   // A standalone checklist line uses the composer text as its label if no separate title.
   if(kind==='line'&&!title&&text)n.title=text.replace(/\s+/g,' ').slice(0,180);
   state.entries.unshift(n);persist();titleField.value='';editor.innerHTML='';imageField.value='';linkField.value='';renderAll();titleField.focus();
 }
 saveButton.onclick=()=>submit();
 editor.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();submit();}};
 if(compass){
   $('piCompassAddInsightSection').onclick=()=>addSection('insight');
   $('piCompassAddGroundingSection').onclick=()=>addSection('grounding');
   const expand=$('piWritingExpand'),panel=$('piAlignmentWritingPanel');
   if(expand&&panel){expand.onclick=()=>{const open=panel.classList.toggle('is-writing-expanded');document.body.classList.toggle('pi-writing-is-expanded',open);expand.textContent=open?'⤡':'⤢';expand.title=open?'Collapse writing':'Expand writing';expand.setAttribute('aria-label',expand.title);expand.setAttribute('aria-expanded',String(open));if(open)editor.focus();};
     document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('is-writing-expanded'))expand.click();});}
 }else{
   $('piAddNoteSection').onclick=()=>addSection('notes');
   $('piAddTimelineSection').onclick=()=>addSection('timeline');
   $('piMoveToTimeline').onclick=()=>submit(TIMELINE);
 }
 dateField.value=iso();
 window.addEventListener('storage',event=>{
   if(event.key===KEY||(!compass&&event.key===LEGACY_KEY)){state=normalise(read(KEY,null));renderAll();}
 });
 window.addEventListener('focus',()=>{state=normalise(read(KEY,null));renderAll();});
 renderAll();
}
function initReflections(){initUnifiedWorkspace('timeline');}
function initCompass(){initUnifiedWorkspace('compass');}

document.addEventListener('DOMContentLoaded',()=>{initArchive();initReflections();initCompass();});
})();
;
