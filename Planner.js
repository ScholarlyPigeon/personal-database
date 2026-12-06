/* ===== Original module: Planner.js ===== */
/* Date dashboards. Calendar records deliberately share Database's canonical keys. */
(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const today = () => makeLocalIsoDate();
 const month = () => today().slice(0,7);
 const followingMonth = key => {
   const [year, mm] = key.split('-').map(Number);
   const date = new Date(year, mm, 1, 12);
   return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
 };
 const pastDay = key => /^pi-calendar-day-\d{4}-\d{2}-\d{2}$/.test(key) && key.slice(16)<today();
 const readRaw = (key, fallback=[]) => {
   const raw = localStorage.getItem(key);
   if (raw === null) return fallback;
   const value = JSON.parse(raw);
   if (!Array.isArray(value)) throw new Error('Saved list has an unexpected format.');
   return value;
 };
 const archiveForEdit = () => readRaw(ARCHIVE_STORAGE_KEY);
 const recordsForDay = (records,date) => records.filter(r=>r.recordType==='day'&&r.originalDate===date);
 // Old snapshots appended category details to the title. Recover the original
 // title for editing when the exact legacy suffix is present.
 const editableItem = item => {
   const copy={...item};
   const details=String(copy.details||'').trim();
   if(copy.kind==='note'&&details&&String(copy.text).endsWith('\n\n'+details))copy.text=copy.text.slice(0,-details.length-2);
   return copy;
 };
 const read = (key,fallback=[]) => {
   const active=readRaw(key,fallback);
   if(!pastDay(key))return active;
   const date=key.slice(16);
   return [...recordsForDay(archiveForEdit(),date).flatMap(r=>r.items||[]),...active].map(editableItem);
 };
 const write = (key,value) => {
   if(!pastDay(key)){localStorage.setItem(key,JSON.stringify(value));return;}
   const date=key.slice(16),records=archiveForEdit(),matches=recordsForDay(records,date);
   const existing=matches[0];
   const next=records.filter(r=>!matches.includes(r)||r===existing);
   if(existing){existing.items=value;existing.lastArchivedAt=new Date().toISOString();}
   else if(value.length)next.unshift({id:'day-'+date,recordType:'day',originalDate:date,displayLabel:'',items:value,archivedAt:new Date().toISOString()});
   // Commit the historical record first; never leave a second active copy.
   saveArchiveRecords(next,false);
   localStorage.removeItem(key);
 };
 const safe = fn => { try { return fn(); } catch(e) { console.error(e); alert('This change could not be saved. Your existing data is still available; please download a backup and check browser storage.'); } };
 const el = (tag,cls,text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
 const button = (text,title,fn) => {const b=el('button','planner-action',text);b.type='button';b.title=title;b.setAttribute('aria-label',title);b.onclick=()=>safe(fn);return b;};
 const labelMonth = key => new Date(key+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const datesOfMonth = key => {const d=new Date(key+'-01T12:00:00'), dates=[];while(makeLocalIsoDate(d).startsWith(key)){dates.push(makeLocalIsoDate(d));d.setDate(d.getDate()+1);}return dates;};
 function dayItems(date) {
   const current=readRaw('pi-calendar-day-'+date);
   const historical=readArchiveRecords().filter(r=>r.recordType==='day'&&r.originalDate===date).flatMap(r=>r.items||[]);
   return [...historical,...current];
 }
 // Completed months are discovered from retained day history and dated notes.
 // One key per month avoids duplicate snapshots on reload and across tabs.
 function archiveMonths() {
   const keys=new Set(readArchiveRecords().filter(r=>r.recordType==='day').map(r=>r.originalDate?.slice(0,7)).filter(Boolean));
   for(const key of Object.keys(localStorage)) {
     const match=key.match(/^pi-planner-month-(\d{4}-\d{2})(?:-draft)?$/);
     if(match)keys.add(match[1]);
   }
   keys.forEach(key=>{
     if(key>=month())return;
     const previous=JSON.parse(localStorage.getItem('pi-planner-archive-'+key)||'null');
     const snapshot={month:key,days:datesOfMonth(key).map(date=>({date,items:dayItems(date)})),notes:read('pi-planner-month-'+key),draft:localStorage.getItem('pi-planner-month-'+key+'-draft')||'',archivedAt:previous?.archivedAt||new Date().toISOString()};
     if(JSON.stringify(previous)===JSON.stringify(snapshot))return;
     localStorage.setItem('pi-planner-archive-'+key,JSON.stringify(snapshot));
   });
 }
 safe(archiveMonths);
 function archivePanel() {
   if(!$('archiveApp'))return;
   const section=el('section','panel planner-month-history');
   section.append(el('h2','','Month Archive'));
   const keys=Object.keys(localStorage).filter(k=>/^pi-planner-archive-\d{4}-\d{2}$/.test(k)).sort().reverse();
   if(!keys.length)section.append(el('p','','Completed months will appear here automatically.'));
   keys.forEach(key=>{
     const snapshot=JSON.parse(localStorage.getItem(key));
     const details=el('details');details.append(el('summary','',labelMonth(snapshot.month)));
     const link=el('a','small-button','Open calendar');link.href='Month.html?month='+snapshot.month;details.append(link);
     snapshot.days.filter(d=>d.items.length).forEach(d=>{details.append(el('h3','',d.date));d.items.forEach(i=>details.append(el('p','',`${i.done?'☑':'☐'} ${i.text}`)));});
     if(snapshot.notes.length)details.append(el('h3','','Notes'));
     snapshot.notes.forEach(i=>details.append(el('p','',`${i.checkable===false?'':i.done?'☑ ':'☐ '}${i.text}`)));
     if(snapshot.draft){details.append(el('h3','','Unfinished note'));details.append(el('p','',snapshot.draft));}
     section.append(details);
   });
   const grid=document.querySelector('.archive-v2-grid');
   // Keep the existing archive columns intact; month history opens on demand.
   const dialog=el('dialog','planner-history-dialog');
   dialog.append(button('Close','Close month archive',()=>dialog.close()),section);document.body.append(dialog);
   const open=button('Month Archive','Open month archive',()=>dialog.showModal());
   (document.getElementById('piArchiveModes')||document.querySelector('.patterns-header')).append(open);
 }
 safe(archivePanel);
 const kind=document.body.dataset.planner;
 if(!kind)return;
 let dateStamp=today(), currentMonth=kind==='next-month'?followingMonth(month()):month();
 const requested=new URLSearchParams(location.search).get('month');
 const historical=kind==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(requested||'')&&requested<month()?requested:null;
 const snapshot=historical?JSON.parse(localStorage.getItem('pi-planner-archive-'+historical)||'null'):null;
 const noteKey=()=>kind==='week'?'pi-planner-week-notes-v1':'pi-planner-month-'+(historical||currentMonth);
 const draftKey=()=>noteKey()+'-draft';
 let drag=null;
 const drafts=new Map();
 const dayDialog=el('dialog','planner-day-dialog');
 // Move entries from day categories to another category, a day, or outside the category.
 const moveNestedDayItem=(from,to)=>{
   if(!from?.key?.startsWith('pi-calendar-day-')||!to?.key?.startsWith('pi-calendar-day-'))return false;
   if(from.key===to.key&&from.parentId===to.parentId)return false;
   const source=read(from.key),dest=from.key===to.key?source:read(to.key);
   const src=source.find(x=>x.id===from.parentId&&x.kind==='note');
   const destParent=to.parentId?dest.find(x=>x.id===to.parentId&&x.kind==='note'):null;
   if(!src||!Array.isArray(src.subtasks)||(to.parentId&&!destParent))return false;
   const i=src.subtasks.findIndex(x=>x.id===from.itemId);if(i<0)return false;
   const entry=src.subtasks[i];const bucket=destParent?(destParent.subtasks ||= []):dest;
   if(bucket.some(x=>x.id===entry.id))return false;
   src.subtasks.splice(i,1);bucket.push(entry);
   const originals=new Map([from.key,to.key,ARCHIVE_STORAGE_KEY].map(key=>[key,localStorage.getItem(key)]));
   try {write(to.key,dest);if(from.key!==to.key)write(from.key,source);}catch(e){
     for(const [key,raw] of originals){if(raw===null)localStorage.removeItem(key);else localStorage.setItem(key,raw);}return false;
   }
   renderDays();if(dayDialog.open)fillDayDialog();showSaved();return true;
 };
 let plannerDragSource=null;
 document.addEventListener('dragstart',e=>{
   const line=e.target.closest?.('.planner-category-line');
   const group=line?.closest('.planner-category');
   if(historical||!group||!line?.dataset.piSubtaskId||!e.target.closest('.planner-category-drag')?.draggable)return;
   plannerDragSource={key:'pi-calendar-day-'+group.dataset.piDate,parentId:group.dataset.piCategoryId,itemId:line.dataset.piSubtaskId};
 },true);
 const plannerDest=target=>{
   const cat=target.closest?.('.planner-day-dialog .planner-category');
   if(cat)return {key:'pi-calendar-day-'+cat.dataset.piDate,parentId:cat.dataset.piCategoryId};
   const day=target.closest?.('.planner-day[data-date]');
   if(day)return {key:'pi-calendar-day-'+day.dataset.date};
   if(target.closest?.('.planner-day-dialog .planner-dialog-list')&&selectedDate)return {key:'pi-calendar-day-'+selectedDate};
   return null;
 };
 document.addEventListener('dragover',e=>{
   if(!plannerDragSource||!plannerDest(e.target))return;
   const dest=plannerDest(e.target);
   if(dest.key===plannerDragSource.key&&dest.parentId===plannerDragSource.parentId)return;
   e.preventDefault();e.dataTransfer.dropEffect='move';
 },true);
 document.addEventListener('drop',e=>{
   if(!plannerDragSource)return;
   const source=plannerDragSource;plannerDragSource=null;
   const dest=plannerDest(e.target);
   if(!dest||(dest.key===source.key&&dest.parentId===source.parentId))return;
   e.preventDefault();e.stopImmediatePropagation();safe(()=>moveNestedDayItem(source,dest));
 },true);
 document.addEventListener('dragend',()=>{plannerDragSource=null;},true);

 let selectedDate=null;
 document.body.append(dayDialog);
 const sortedEntries = entries => entries.slice().sort((a,b)=>Number(!!a.item.done)-Number(!!b.item.done));
 function getDayEntries(date){
   if(historical)return (snapshot?.days.find(d=>d.date===date)?.items||[]).map(item=>({item,index:-1,readonly:true}));
   const archived=readArchiveRecords().filter(r=>r.recordType==='day'&&r.originalDate===date).flatMap(r=>r.items||[]).map(item=>({item,index:-1,readonly:true}));
   if(date<today())return sortedEntries(read('pi-calendar-day-'+date).map((item,index)=>({item,index,readonly:false})));
   const active=read('pi-calendar-day-'+date).map((item,index)=>({item,index,readonly:false}));
   return sortedEntries([...archived,...active]);
 }
 function updateList(key,index,fn){
   const items=read(key);if(index<0||index>=items.length)return;
   fn(items,index);write(key,items);renderNotes();renderDays();if(dayDialog.open)fillDayDialog();showSaved();
 }
 // Do not dismiss Save / Cancel while an item is being edited. The editor
 // lives within the row, outside the options popup, and must remain usable
 // when the user taps the textarea or clicks elsewhere to reposition focus.
 function closeActionMenus(except=null){
   document.querySelectorAll('.planner-item.actions-open').forEach(node=>{
     if(node!==except && !node.classList.contains('is-editing')) node.classList.remove('actions-open');
   });
 }
 document.addEventListener('pointerdown',event=>{if(!event.target.closest('.planner-item-actions,.planner-more'))closeActionMenus();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeActionMenus();});
 // Home category notes are stored directly in pi-calendar-day-YYYY-MM-DD.
 // The planner edits those same records, never makes separate copies.
 const stamp = record => {
   if(record?.createdAt) {
     const d=new Date(record.createdAt);
     if(!Number.isNaN(d.getTime())) return [String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0'),String(d.getFullYear()).slice(-2)].join('/');
   }
   const m=String(record?.date||'').match(/^(\d{4})-(\d\d)-(\d\d)/);
   return m?`${m[2]}/${m[3]}/${m[1].slice(-2)}`:'';
 };
 const autoHeight = field => {field.style.height='auto';field.style.height=`${field.scrollHeight+2}px`;};
 function categoryRow(item,index,key,readonly){
   const wrap=el('section','planner-category'+(item.expanded===false?' is-closed':''));
   wrap.dataset.piCategoryId=item.id;wrap.dataset.piDate=key.replace('pi-calendar-day-','');
   const head=el('div','planner-category-head');
   const name=el('textarea','planner-category-name');
   name.rows=1;name.value=item.text||'';name.readOnly=readonly;
   name.setAttribute('aria-label','Category name');
   name.addEventListener('input',()=>autoHeight(name));
   name.addEventListener('change',()=>safe(()=>{
     if(readonly||!name.value.trim())return;
     updateList(key,index,items=>{items[index].text=name.value.trim();});
   }));
   head.append(name);
   const toggle=button(item.expanded===false?'▸':'▾','Expand or collapse category',()=>{
     if(readonly){wrap.classList.toggle('is-closed');toggle.textContent=wrap.classList.contains('is-closed')?'▸':'▾';toggle.setAttribute('aria-expanded',String(!wrap.classList.contains('is-closed')));return;}
     updateList(key,index,items=>{items[index].expanded=items[index].expanded===false;});
   });
   toggle.classList.add('planner-category-toggle');
   toggle.setAttribute('aria-expanded',String(item.expanded!==false));
   head.append(toggle);
   if(!readonly){
     const menu=el('details','planner-category-menu');
     const trigger=el('summary','','⋮');trigger.title='Category options';
     trigger.setAttribute('aria-label','Category options');
     const options=el('div','planner-category-menu-actions');
     options.append(button(item.showDetails===false?'Show Details':'Hide Details','Show or hide the category Details section',()=>{
       menu.open=false;
       updateList(key,index,items=>{items[index].showDetails=items[index].showDetails===false;});
     }));
     options.append(button(item.showChecklist===false?'Show Checklist':'Hide Checklist','Show or hide checklist without deleting entries',()=>{
       menu.open=false;
       updateList(key,index,items=>{items[index].showChecklist=items[index].showChecklist===false;});
     }));
     options.append(button('Archive','Archive this category note',()=>{
       menu.open=false;
       if(!confirm('Archive this category note?'))return;
       if(!archiveManualItem({text:[item.text,item.details,...(item.subtasks||[]).map(s=>'• '+s.text)].filter(Boolean).join('\n\n'),
         source:'Planner category',context:key,originalDate:item.date||key.replace('pi-calendar-day-',''),
         createdAt:item.createdAt||null,metadata:{...item}}))return;
       updateList(key,index,items=>items.splice(index,1));
     }));
     options.append(button('Delete','Delete this category note',()=>{
       menu.open=false;
       if(confirm('Delete this category note and its checklist?'))updateList(key,index,items=>items.splice(index,1));
     }));
     menu.append(trigger,options);head.append(menu);
   }
   wrap.append(head);
   const content=el('div','planner-category-content');
   if(item.expanded===false)content.hidden=true;
   wrap.append(content);
   const fold=el('div','planner-category-details');
   if(item.showDetails!==false){
     const detailsToggle=button(item.detailsExpanded===false?'▸ Details':'▾ Details','Show or collapse category details',()=>{
       if(readonly){fold.classList.toggle('is-folded');detailsToggle.textContent=fold.classList.contains('is-folded')?'▸ Details':'▾ Details';return;}
       updateList(key,index,items=>{items[index].detailsExpanded=items[index].detailsExpanded===false;});
     });
     detailsToggle.classList.add('planner-details-toggle');
     fold.append(detailsToggle);
     if(item.detailsExpanded===false)fold.classList.add('is-folded');
     const details=el('div','planner-details-input');
     details.contentEditable=readonly?'false':'true';details.spellcheck=true;
     details.setAttribute('role','textbox');details.setAttribute('aria-multiline','true');
     details.dataset.placeholder='Add details to this category…';
     details.innerHTML=window.PIInlineRich?.cleanHTML(item.detailsHtml || window.PIInlineRich.legacyHTML(item.details || '')) || '';
     details.setAttribute('aria-label','Freeform category details');
     if(!readonly)details.addEventListener('blur',()=>safe(()=>{
       const html=window.PIInlineRich?.cleanHTML(details.innerHTML) || '';
       const plain=details.innerText.trim();
       if(plain===String(item.details||'').trim() && html===String(item.detailsHtml||''))return;
       updateList(key,index,items=>{items[index].details=plain;items[index].detailsHtml=html;});
     }));
     fold.append(details);content.append(fold);
   }
   const list=el('div','planner-category-checklist');
   const subtasks=Array.isArray(item.subtasks)?item.subtasks:[];
   if(item.showChecklist!==false){
   let movedId=null;
   subtasks.forEach((sub,subindex)=>{
     const line=el('div','planner-category-line'+(sub.done?' is-done':''));
     line.dataset.piSubtaskId=sub.id;
     const drag=el('span','planner-category-drag','⋮⋮');drag.title='Drag to reorder checklist item';
     drag.setAttribute('aria-label',drag.title);drag.draggable=!readonly;
     drag.ondragstart=e=>{if(readonly)return;movedId=sub.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-pi-planner-subtask',JSON.stringify({key,parentId:item.id,itemId:sub.id}));e.dataTransfer.setData('text/plain',sub.id);};
     drag.ondragend=()=>{movedId=null;};
     line.ondragover=e=>{if(movedId&&movedId!==sub.id){e.preventDefault();e.dataTransfer.dropEffect='move';}};
     line.ondrop=e=>{if(readonly||!movedId||movedId===sub.id)return;e.preventDefault();e.stopPropagation();
       const sourceId=movedId;movedId=null;
       const after=e.clientY>line.getBoundingClientRect().top+line.getBoundingClientRect().height/2;
       safe(()=>updateList(key,index,items=>{
         const entries=items[index].subtasks||[];
         const from=entries.findIndex(i=>i.id===sourceId),to=entries.findIndex(i=>i.id===sub.id);
         if(from<0||to<0)return;
         const [entry]=entries.splice(from,1);
         const dest=entries.findIndex(i=>i.id===sub.id);
         entries.splice(dest+(after?1:0),0,entry);
       }));
     };
     const box=el('input');box.type='checkbox';box.checked=!!sub.done;box.disabled=readonly;
     box.setAttribute('aria-label','Complete '+(sub.text||'checklist item'));
     box.onchange=()=>safe(()=>updateList(key,index,items=>{const target=(items[index].subtasks||[]).find(x=>x.id===sub.id);if(target)window.PISetCompletedV14(target,box.checked);}));
     const field=el('textarea','planner-category-line-text');field.rows=1;field.value=sub.text||'';field.readOnly=readonly;
     field.setAttribute('aria-label','Checklist item text');field.addEventListener('input',()=>autoHeight(field));
     field.addEventListener('change',()=>safe(()=>{if(!readonly)updateList(key,index,items=>{const target=(items[index].subtasks||[]).find(x=>x.id===sub.id);if(target)target.text=field.value;});}));
     const date=el('span','planner-category-line-date',(sub.done && sub.completedAt ? `${stamp(sub)||'—'} · ✓ ${stamp({createdAt:sub.completedAt})}` : stamp(sub)||'—'));date.title=stamp(sub)?'Date added':'Date not recorded';
     line.append(drag,box,field,date);
     if(!readonly){
       const menu=el('details','planner-nested-tools');
       const summary=el('summary','','⋮');summary.title='Checklist item actions';summary.setAttribute('aria-label','Checklist item actions');
       const actions=el('div','planner-nested-options');
       actions.append(button('Archive','Archive this checklist item',()=>{
         if(!confirm('Archive this checklist item?'))return;
         const archiveItem={...sub};
         if(!archiveManualItem({text:archiveItem.text,source:'Calendar category',context:item.text,
              originalDate:archiveItem.date||null,createdAt:archiveItem.createdAt||null,metadata:archiveItem}))return;
         updateList(key,index,items=>{items[index].subtasks=(items[index].subtasks||[]).filter(x=>x.id!==sub.id);});
       }));
       actions.append(button('Delete','Delete this checklist item',()=>{
         updateList(key,index,items=>{items[index].subtasks=(items[index].subtasks||[]).filter(x=>x.id!==sub.id);});
       }));
       menu.append(summary,actions);line.append(menu);
     }
     list.append(line);
     requestAnimationFrame(()=>autoHeight(field));
   });
   content.append(list);
   if(!readonly){
     const addForm=el('form','planner-category-add');
     const field=el('textarea');field.rows=1;field.placeholder='Add a checklist item…';
     field.setAttribute('aria-label','New category checklist item');
     field.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();addForm.requestSubmit();}});
     const add=el('button','planner-action','+ Add');add.type='submit';
     addForm.append(field,add);
     addForm.onsubmit=e=>{e.preventDefault();e.stopPropagation();safe(()=>{
       const text=field.value.trim();if(!text)return;
       updateList(key,index,items=>{
         if(!Array.isArray(items[index].subtasks))items[index].subtasks=[];
         items[index].subtasks.push({id:archiveId('sub'),text,done:false,date:key.startsWith('pi-calendar-day-')?key.slice(16):today(),createdAt:new Date().toISOString()});
       });
     });};
     content.append(addForm);
   }
   } // /visible checklist; hidden subtasks stay in original storage.
   requestAnimationFrame(()=>autoHeight(name));
   return wrap;
 }
 function row(item,index,key,readonly=false,mode='full'){
   const r=el('div','planner-item'+(item.done?' is-done':''));
   if(item.id)r.dataset.piItemId=item.id;
   if(mode==='preview'){
     r.classList.add('planner-preview-item');
     r.append(el('span','planner-item-text',item.text));
     return r;
   }
   if(item.kind==='note')return categoryRow(item,index,key,readonly);
   if(!readonly){
     // Only the grip can initiate drag: selecting or clicking note text never moves it.
     const grip=el('span','planner-item-drag','⋮⋮');
     grip.draggable=true;grip.tabIndex=0;
     grip.title='Drag to reorder';grip.setAttribute('aria-label','Drag item to reorder');
     grip.ondragstart=e=>{
       drag={key,id:item.id,index,done:!!item.done};
       e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',item.id||'planner-item');
       r.classList.add('planner-dragging');
     };
     grip.ondragend=()=>{drag=null;r.classList.remove('planner-dragging');};
     r.append(grip);
   }
   if(item.checkable!==false){
     const c=el('input');c.type='checkbox';c.checked=!!item.done;c.disabled=readonly;
     c.setAttribute('aria-label','Complete: '+item.text);
     c.onchange=()=>safe(()=>updateList(key,index,a=>{window.PISetCompletedV14(a[index],c.checked);}));
     r.append(c);
   }
   const content=el('div','planner-item-text');
   const renderHtml=()=>window.PIInlineRich?.cleanHTML(item.html || window.PIInlineRich.legacyHTML(item.text||'')) || '';
   content.innerHTML=renderHtml();
   if(!readonly){
     content.contentEditable='true';content.spellcheck=true;
     content.setAttribute('role','textbox');content.setAttribute('aria-label','Edit item text directly');
     content.title='Click to edit; Enter to save, Shift+Enter for a new line';
     content.addEventListener('keydown',e=>{
       if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();content.blur();}
       if(e.key==='Escape'){e.preventDefault();content.innerHTML=renderHtml();content.blur();}
     });
     content.addEventListener('blur',()=>safe(()=>{
       const fresh=content.innerText.trim();
       const freshHtml=window.PIInlineRich?.cleanHTML(content.innerHTML) || '';
       if(!fresh){content.innerHTML=renderHtml();return;}
       if(fresh===(item.text||'') && freshHtml===(item.html||''))return;
       const list=read(key),actual=list.find(x=>x.id===item.id);
       if(!actual){content.innerHTML=renderHtml();return;}
       actual.text=fresh;actual.html=freshHtml;item.text=fresh;item.html=freshHtml;write(key,list);
       if(key.startsWith('pi-calendar-day-'))renderDays();
       if(typeof showSaved==='function')showSaved();
     }));
   }
   r.append(content);
   if(item.done&&item.completedAt){
     const meta=el('span','planner-v14-dates',`${stamp(item)||'—'} · ✓ ${stamp({createdAt:item.completedAt})}`);
     meta.title='Created date · completed date';r.append(meta);
   }
   if(readonly)return r;
   const more=button('⋮','Item options',()=>{const was=r.classList.contains('actions-open');closeActionMenus();r.classList.toggle('actions-open',!was);});
   more.classList.add('planner-more');more.setAttribute('aria-haspopup','true');r.append(more);
   const actions=el('div','planner-item-actions');
   const addAction=(label,title,fn)=>{const b=button(label,title,()=>{closeActionMenus();fn();});actions.append(b);};
   addAction('Archive','Archive item',()=>{
     if(!confirm('Archive this item?'))return;
     if(!archiveManualItem({text:item.text,source:'Planner',context:key,
       originalDate:item.date||key.replace('pi-calendar-day-',''),createdAt:item.createdAt||null,
       metadata:{...item}}))return;
     updateList(key,index,a=>a.splice(index,1));
   });
   addAction('Delete','Delete item',()=>{if(confirm('Delete this item?'))updateList(key,index,a=>a.splice(index,1));});
   r.append(actions);
   r.ondragover=e=>{
     if(drag?.key===key&&drag.id!==item.id&&drag.done===!!item.done){e.preventDefault();e.dataTransfer.dropEffect='move';r.classList.add('planner-drop-target');}
   };
   r.ondragleave=()=>r.classList.remove('planner-drop-target');
   r.ondrop=e=>{
     r.classList.remove('planner-drop-target');
     if(drag?.key!==key||drag.id===item.id||drag.done!==!!item.done)return;
     e.preventDefault();e.stopPropagation();
     const source=drag;drag=null;
     const after=e.clientY>r.getBoundingClientRect().top+r.getBoundingClientRect().height/2;
     safe(()=>{
       const list=read(key),from=list.findIndex(x=>x.id===source.id),to=list.findIndex(x=>x.id===item.id);
       if(from<0||to<0||!!list[from].done!==!!list[to].done)return;
       const [entry]=list.splice(from,1);
       const dest=list.findIndex(x=>x.id===item.id);
       list.splice(dest+(after?1:0),0,entry);
       write(key,list);renderNotes();renderDays();if(dayDialog.open)fillDayDialog();showSaved();
     });
   };
   return r;
 }
 function renderNotes(){
   const container=$('plannerNotes');container.replaceChildren();
   const items=read(noteKey());
   if(!items.length)container.append(el('p','planner-empty',historical?'No notes saved.':'A clear space for what matters.'));
   sortedEntries(items.map((item,index)=>({item,index}))).forEach(({item,index})=>container.append(row(item,index,noteKey(),false)));
 }
 function makeDayForm(date){
   const form=el('form','planner-day-form is-open');const input=el('textarea','planner-day-input');input.rows=2;input.dataset.date=date;input.setAttribute('aria-label','Add item for '+date);input.placeholder='Write an item…';input.value=drafts.get(date)??localStorage.getItem('pi-planner-day-draft-'+date)??'';
   input.oninput=()=>safe(()=>{drafts.set(date,input.value);localStorage.setItem('pi-planner-day-draft-'+date,input.value);});
   const kindPicker=el('select','planner-day-kind');
   kindPicker.setAttribute('aria-label','Add checklist line or category note');
   kindPicker.append(new Option('Checklist line','task'),new Option('Category note','note'));
   const add=el('button','planner-action planner-submit-add','+');add.type='submit';add.title='Save item';add.setAttribute('aria-label','Save item for '+date);form.append(kindPicker,input,add);
   form.onsubmit=e=>{e.preventDefault();safe(()=>{if(!input.value.trim())return;const key='pi-calendar-day-'+date,a=read(key);a.push({id:archiveId('task'),text:input.value.trim(),done:false,date:date,createdAt:new Date().toISOString(),...(kindPicker.value==='note'?{kind:'note',expanded:true,details:'',subtasks:[],showDetails:true}:{} )});write(key,a);input.value='';drafts.delete(date);localStorage.removeItem('pi-planner-day-draft-'+date);renderDays();if(dayDialog.open)fillDayDialog();showSaved();});};
   return form;
 }
 function fillDayDialog(){
   if(!selectedDate)return;
   const date=selectedDate, readonly=!!historical;
   const title=new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
   const close=button('×','Close day',()=>dayDialog.close());close.classList.add('planner-dialog-close');
   const header=el('div','planner-dialog-header');header.append(el('h2','',title),close);
   const list=el('div','planner-dialog-list');const entries=getDayEntries(date);
   if(!entries.length)list.append(el('p','planner-empty','Nothing planned for this day yet.'));
   entries.forEach(({item,index,readonly:entryReadonly})=>list.append(row(item,index,'pi-calendar-day-'+date,readonly||entryReadonly)));
   dayDialog.replaceChildren(header,list);
   if(!readonly){const form=makeDayForm(date);form.classList.add('planner-dialog-form');dayDialog.append(form);}
   else dayDialog.append(el('p','planner-dialog-readonly','Archived months are read only.'));
 }
 function openDay(date){
   document.querySelectorAll('.planner-day-input').forEach(n=>drafts.set(n.dataset.date,n.value));
   selectedDate=date;fillDayDialog();if(!dayDialog.open)dayDialog.showModal();
 }
 dayDialog.addEventListener('click',e=>{if(e.target===dayDialog)dayDialog.close();});
 function renderDays(){
   document.querySelectorAll('.planner-day-input').forEach(n=>drafts.set(n.dataset.date,n.value));
   const grid=$('plannerGrid');grid.replaceChildren();grid.classList.toggle('is-month',kind!=='week');
   let dates=[];
   if(kind==='week'){
     const d=new Date(dateStamp+'T12:00:00');for(let i=0;i<8;i++){dates.push(makeLocalIsoDate(d));d.setDate(d.getDate()+1);}
     const fmt={month:'short',day:'numeric'};
     $('plannerRange').textContent=new Date(dates[0]+'T12:00:00').toLocaleDateString(undefined,fmt)+' – '+new Date(dates[7]+'T12:00:00').toLocaleDateString(undefined,fmt);
     $('plannerHint').textContent='Today + 7 days';
   }else{
     dates=datesOfMonth(historical||currentMonth);$('plannerRange').textContent=labelMonth(historical||currentMonth);
     $('plannerHint').textContent=historical?'Archived month · calendar read only · notes editable':kind==='next-month'?'Upcoming month · shared with calendar':'Shared with Database';
     if(historical){const a=el('a','small-button','Current month');a.href='Month.html';$('plannerHint').append(' · ',a);}
     ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].forEach(d=>grid.append(el('div','planner-weekday',d)));
     const offset=new Date(dates[0]+'T12:00:00').getDay();
     for(let i=0;i<offset;i++){const empty=el('div','planner-blank');empty.setAttribute('aria-hidden','true');grid.append(empty);}
   }
   dates.forEach(date=>{
     const readonly=!!historical;
     const card=el('section','planner-day'+(date===today()?' is-today':'')+(date<today()?' is-past':''));card.dataset.date=date;
     const d=new Date(date+'T12:00:00');const h=el('h3');h.append(el('span','',d.toLocaleDateString(undefined,{weekday:'short'})),el('strong','',String(d.getDate())));if(date===today())h.append(el('span','planner-today','Today'));card.append(h);
    const list=el('div','planner-day-items');const entries=getDayEntries(date);
    // Month tiles are compact previews, not scrolling lists. The heading shows
    // the total item count; the pop-out shows every item in full.
    const previewLimit=kind!=='week'?2:entries.length;
    const shown=entries.slice(0,previewLimit);
    shown.forEach(({item})=>list.append(row(item,-1,'',true,'preview')));
    if(kind!=='week' && entries.length){
      const count=el('span','planner-month-total',`${entries.length} item${entries.length===1?'':'s'}`);
      count.title=`${entries.length} items on this date`;
      h.append(count);
    }
    card.append(list);
    if(kind!=='week'){
      card.append(el('span','planner-mobile-count',entries.length?`${entries.length} item${entries.length===1?'':'s'}`:''));
    }
     if(!readonly){const plus=button('+','Add item for '+date,()=>openDay(date));plus.classList.add('planner-add-toggle');card.append(plus);}
     const activate=e=>{if(e.target.closest('button,input,textarea,a'))return;openDay(date);};
     card.addEventListener('click',activate);card.setAttribute('tabindex','0');card.setAttribute('role','button');card.setAttribute('aria-label','Open '+date+' day details');card.addEventListener('keydown',e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDay(date);}});
     grid.append(card);
   });
   if(kind!=='week'){while((grid.children.length-7)%7)grid.append(el('div','planner-blank'));grid.style.setProperty('--month-weeks',(grid.children.length-7)/7);}
 }
 function restoreDraft(){
   const raw=localStorage.getItem(draftKey())||'';
   const looksHtml=/<(?:strong|b|em|i|u|s|strike|br|p|div|ul|ol|li|blockquote)(?:\s|>)/i.test(raw);
   $('plannerNoteInput').innerHTML=window.PIInlineRich?.cleanHTML(looksHtml?raw:window.PIInlineRich.legacyHTML(raw)) || '';
 }
 $('plannerComposer').hidden=false; // Historical calendar days stay read-only; month notes remain writable.
 $('plannerNoteInput').oninput=()=>safe(()=>localStorage.setItem(draftKey(),window.PIInlineRich?.cleanHTML($('plannerNoteInput').innerHTML) || ''));
 $('plannerComposer').onsubmit=e=>{e.preventDefault();safe(()=>{
   const field=$('plannerNoteInput'),text=field.innerText.trim();if(!text)return;
   const html=window.PIInlineRich?.cleanHTML(field.innerHTML) || '';
   const a=read(noteKey());a.unshift({id:archiveId('planner'),text,html,done:false,checkable:$('plannerCheckable').checked});
   write(noteKey(),a);field.innerHTML='';localStorage.removeItem(draftKey());renderNotes();showSaved();
 });};
 function refreshDate(){safe(()=>{
   if(today()===dateStamp)return;
   // Draft is already saved under the old month's key before rollover.
   archiveExpiredDayLists();archiveMonths();if(dayDialog.open)dayDialog.close();dateStamp=today();currentMonth=kind==='next-month'?followingMonth(month()):month();restoreDraft();renderNotes();renderDays();
 });}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDate();});
 setInterval(refreshDate,30000);
 window.addEventListener('storage',e=>{if(e.key&&(e.key.startsWith('pi-calendar-day-')||e.key===noteKey()||e.key===ARCHIVE_STORAGE_KEY))safe(()=>{if(document.activeElement?.matches('textarea'))return;renderNotes();renderDays();});});
 safe(()=>{restoreDraft();renderNotes();renderDays();});
})();
;
