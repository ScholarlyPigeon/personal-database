/* V31 Longform resource collections. The note carries only metadata; uploaded
   files live in a private, per-user Supabase Storage folder. */
(() => {
  'use strict';
  const uid = () => globalThis.crypto?.randomUUID?.() || 'lf-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  function safeUrl(value) {
    try { const u=new URL(String(value||'').trim()); return ['http:','https:'].includes(u.protocol) ? u.href : ''; }
    catch { return ''; }
  }
  const str = (value,max=180) => String(value||'').trim().slice(0,max);
  const validPath = value => typeof value==='string' && /^[a-f0-9-]+\/[a-zA-Z0-9-]+\.(png|jpg|jpeg|webp|gif|avif)$/i.test(value);
  const empty=()=>({links:[],images:[]});
  let activeUploads=0;
  function normalize(record) {
    const a=record?.attachments;
    if (a && typeof a==='object') {
      return {
        links:(Array.isArray(a.links)?a.links:[]).filter(x=>x&&safeUrl(x.url)).map((x,i)=>({id:str(x.id)||'link-'+i,label:str(x.label)||'Linked reference',url:safeUrl(x.url)})),
        images:(Array.isArray(a.images)?a.images:[]).filter(x=>x&&(x.kind==='storage'?validPath(x.path):safeUrl(x.url))).map((x,i)=>({
          id:str(x.id)||'image-'+i,caption:str(x.caption),kind:x.kind==='storage'?'storage':'url',
          ...(x.kind==='storage'?{path:x.path}:{url:safeUrl(x.url)})
        }))
      };
    }
    // Never write a migration on read. The old single attachment is converted
    // at display/save time. A previously linked image gets a separate resource.
    const result=empty();
    if(safeUrl(record?.linkUrl))result.links.push({id:'legacy-link',label:'Linked reference',url:safeUrl(record.linkUrl)});
    if(safeUrl(record?.imageUrl))result.images.push({id:'legacy-image',kind:'url',url:safeUrl(record.imageUrl),caption:''});
    return result;
  }
  const has = a => !!(a?.links?.length || a?.images?.length);
  function assign(record,attachments) {
    const a=normalize({attachments});
    record.attachments=a;
    // Legacy URL fields remain usable by older readers and plain-note moves.
    record.imageUrl=a.images.find(x=>x.kind==='url')?.url||'';
    record.linkUrl=a.links[0]?.url||'';
    return record;
  }
  function n(tag,cls='',label) {
    const e=document.createElement(tag);if(cls)e.className=cls;if(label!==undefined)e.textContent=label;return e;
  }
  function b(label,title,fn,cls='lf-action') {
    const e=n('button',cls,label);e.type='button';e.title=title;e.setAttribute('aria-label',title);
    e.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();fn(ev);});return e;
  }
  function showDialog(title,body,actions) {
    const d=n('dialog','lf-attachment-dialog');d.setAttribute('aria-label',title);
    const head=n('div','lf-dialog-head');head.append(n('strong','',title),b('×','Close',()=>d.close(),'lf-close'));
    d.append(head,body);
    if(actions)d.append(actions);
    d.addEventListener('close',()=>d.remove(),{once:true});
    d.addEventListener('click',e=>{if(e.target===d)d.close();});
    document.body.append(d);d.showModal();return d;
  }
  function editFields(title,fields,onSave) {
    const form=n('form','lf-edit-form'),error=n('p','lf-form-error');error.setAttribute('role','alert');
    const values={};
    fields.forEach(f=>{
      const label=n('label','lf-field');label.append(n('span','',f.label));
      const input=n('input');input.type=f.type||'text';input.value=f.value||'';input.required=!!f.required;
      input.placeholder=f.placeholder||'';input.maxLength=f.type==='url'?8192:180;
      values[f.key]=input;label.append(input);form.append(label);
    });
    const submit=n('button','lf-submit','Save');submit.type='submit';form.append(error,submit);
    const d=showDialog(title,form);
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try {
        const data=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value.trim()]));
        if(fields.some(f=>f.type==='url'&&!safeUrl(data[f.key])))throw Error('Enter a valid https:// or http:// link.');
        onSave(data);d.close();
      } catch(e){error.textContent=e.message||'Unable to save. Try again.';}
    });
    form.querySelector('input')?.focus();
  }
  const blobCache=new Map();
  async function source(image) {
    if(image.kind==='url') {
      const url=safeUrl(image.url);if(!url)throw Error('Invalid image URL');return url;
    }
    if(!validPath(image.path))throw Error('Invalid private image reference');
    if(!window.PILongformFiles)throw Error('Cloud sign-in is unavailable');
    if(!blobCache.has(image.path)){
      const pending=window.PILongformFiles.download(image.path).then(blob=>URL.createObjectURL(blob)).catch(err=>{blobCache.delete(image.path);throw err;});
      blobCache.set(image.path,pending);
    }
    return blobCache.get(image.path);
  }
  // Blob URLs are kept only in memory for this page session, never synced.
  window.addEventListener('pagehide',e=>{if(!e.persisted){for(const p of blobCache.values())p.then(url=>URL.revokeObjectURL(url)).catch(()=>{});blobCache.clear();}});
  async function populateImage(img,image,fail) {
    try {
      img.referrerPolicy='no-referrer';
      img.addEventListener('error',()=>fail('Image unavailable'),{once:true});
      img.src=await source(image);
    } catch(e){fail(image.kind==='storage'?'Private image unavailable — check cloud sign-in':'Image unavailable');}
  }
  function viewer(images,index) {
    let current=index,token=0;
    const shell=n('div','lf-viewer'),nav=n('div','lf-viewer-nav'),stage=n('div','lf-viewer-stage'),label=n('span','lf-viewer-position'),caption=n('div','lf-viewer-caption');
    const prev=b('‹','Previous image',()=>{current--;draw();}),next=b('›','Next image',()=>{current++;draw();});
    const original=n('a','lf-original','Open full image');original.target='_blank';original.rel='noopener noreferrer';
    nav.append(prev,label,next,original);shell.append(nav,stage,caption);
    const dialog=showDialog('Image viewer',shell);dialog.classList.add('lf-image-viewer-dialog');
    const draw=async()=>{
      const t=++token,item=images[current];
      prev.disabled=current===0;next.disabled=current===images.length-1;
      label.textContent=(current+1)+' / '+images.length;caption.textContent=item.caption||'';
      stage.replaceChildren(n('span','lf-image-status','Loading image…'));
      original.removeAttribute('href');original.hidden=true;
      try{const url=await source(item);if(t!==token||!dialog.isConnected)return;
        const img=n('img');img.alt=item.caption||'Enlarged attachment';img.referrerPolicy='no-referrer';
        img.addEventListener('error',()=>stage.replaceChildren(n('span','lf-image-status','Image unavailable')),{once:true});
        img.src=url;stage.replaceChildren(img);original.href=url;original.hidden=false;
      }catch(e){if(t===token)stage.replaceChildren(n('span','lf-image-status','Image unavailable — check your cloud sign-in or image URL.'));}
    };
    dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'&&current>0){e.preventDefault();current--;draw();}if(e.key==='ArrowRight'&&current<images.length-1){e.preventDefault();current++;draw();}});
    draw();
  }
  function mount(root,{get,set=null,onBusy=()=>{},onChange=()=>{}}) {
    let busy=false,disposed=false,statusText='';
    const editable=typeof set==='function';
    root.classList.add('lf-attachments');
    const controller={refresh:draw,get busy(){return busy;},dispose(){disposed=true;},paste,upload};
    function value(){return normalize({attachments:get()});}
    function status(message){statusText=message;const el=root.querySelector('.lf-attachment-status');if(el)el.textContent=message;}
    function commit(next){
      if(disposed)throw Error('This attachment editor is no longer open.');
      set(next);onChange();draw();
    }
    function mutate(kind,id,fn){
      const next=value();const idx=next[kind].findIndex(x=>x.id===id);
      if(idx<0)throw Error('The attachment changed. Open the note again.');
      fn(next[kind],idx);commit(next);
    }
    function menu(kind,item,index,count) {
      const details=n('details','lf-item-menu'),sum=n('summary','','⋮');
      sum.setAttribute('aria-label',kind==='images'?'Image options':'Link options');
      const tray=n('div','lf-item-menu-panel');
      function action(label,fn){tray.append(b(label,label,()=>{details.open=false;try{fn();}catch(e){status(e.message);}}));}
      action(kind==='links'?'Edit name / URL':'Edit caption',()=>{
        if(kind==='links')editFields('Edit resource',[{key:'label',label:'Name',value:item.label,required:true},{key:'url',label:'URL',type:'url',value:item.url,required:true}],q=>mutate(kind,item.id,(arr,i)=>Object.assign(arr[i],{label:q.label,url:safeUrl(q.url)})));
        else editFields('Edit image caption',[{key:'caption',label:'Caption (optional)',value:item.caption}],q=>mutate(kind,item.id,(arr,i)=>arr[i].caption=q.caption));
      });
      if(index>0)action('Move earlier',()=>mutate(kind,item.id,(arr,i)=>{if(i>0)[arr[i-1],arr[i]]=[arr[i],arr[i-1]];}));
      if(index<count-1)action('Move later',()=>mutate(kind,item.id,(arr,i)=>{if(i<arr.length-1)[arr[i+1],arr[i]]=[arr[i],arr[i+1]];}));
      action('Remove',()=>{if(confirm('Remove this attachment from this note?'))mutate(kind,item.id,(arr,i)=>arr.splice(i,1));});
      details.append(sum,tray);
      // Native top-layer popover, avoiding the gallery scroll clipping.
      details.addEventListener('toggle',()=>{
        if(!('showPopover' in tray))return;
        if(!details.open){try{if(tray.matches(':popover-open'))tray.hidePopover();}catch{}tray.removeAttribute('popover');return;}
        tray.setAttribute('popover','manual');try{tray.showPopover();}catch{return;}
        const r=sum.getBoundingClientRect(),w=Math.min(180,innerWidth-16),h=tray.offsetHeight;
        tray.style.setProperty('left',Math.max(8,Math.min(innerWidth-w-8,r.right-w))+'px');
        tray.style.setProperty('top',(r.bottom+h+8<innerHeight?r.bottom+4:Math.max(8,r.top-h-4))+'px');
        tray.style.setProperty('width',w+'px');
      });
      return details;
    }
    function addLink(){
      editFields('Add resource',[{key:'label',label:'Display name',placeholder:'My Ireland itinerary',required:true},{key:'url',label:'URL',type:'url',placeholder:'https://…',required:true}],q=>{
        const next=value();next.links.push({id:uid(),label:q.label,url:safeUrl(q.url)});commit(next);
      });
    }
    function addUrl(){
      editFields('Add image URL',[{key:'url',label:'Direct image URL',type:'url',placeholder:'https://…',required:true},{key:'caption',label:'Caption (optional)'}],q=>{
        const next=value();next.images.push({id:uid(),kind:'url',url:safeUrl(q.url),caption:q.caption});commit(next);
      });
    }
    function addImageMenu(){
      const body=n('div','lf-add-image-choices');
      const d=showDialog('Add image',body);
      const input=n('input');input.type='file';input.accept='image/png,image/jpeg,image/webp,image/gif,image/avif';input.multiple=true;input.hidden=true;
      input.addEventListener('change',()=>{const files=Array.from(input.files||[]);d.close();upload(files);});
      body.append(b('Upload from device','Choose images from your device',()=>input.click(),'lf-submit'),input,
        b('Add image URL','Add a direct image link',()=>{d.close();addUrl();},'lf-action'),
        n('p','lf-paste-hint','Or paste a copied image or screenshot directly into the note.'));
      // Pasting while this dialog is open also works.
      d.addEventListener('paste',e=>{const files=clipboardFiles(e);if(files.length){e.preventDefault();e.stopImmediatePropagation();d.close();upload(files);}},true);
    }
    function clipboardFiles(event){
      const direct=Array.from(event.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));
      if(direct.length)return direct;
      return Array.from(event.clipboardData?.items||[]).filter(x=>x.kind==='file'&&x.type.startsWith('image/')).map(x=>x.getAsFile()).filter(Boolean);
    }
    function paste(event){
      if(!editable)return;
      const files=clipboardFiles(event);if(!files.length)return;
      event.preventDefault();event.stopImmediatePropagation();
      upload(files);
    }
    async function upload(files){
      if(!editable||disposed||!files.length)return;
      if(busy){status('An image upload is already in progress. Please wait.');return;}
      busy=true;activeUploads++;root.dataset.lfUploading='true';onBusy(true);let added=0;const errors=[];
      try {
        for(const [index,file] of files.entries()){
          try{
            status('Uploading image '+(index+1)+' of '+files.length+'…');
            if(!window.PILongformFiles)throw Error('Cloud sign-in or private image storage is not ready.');
            const path=await window.PILongformFiles.upload(file);
            const next=value();next.images.push({id:uid(),kind:'storage',path,caption:''});
            if(disposed)throw Error('The image was uploaded, but this note closed. The file remains in private storage.');
            commit(next);added++;
          }catch(e){errors.push(e.message||'Upload failed');}
        }
      }finally{
        busy=false;activeUploads--;delete root.dataset.lfUploading;onBusy(false);
        status([added?added+' image'+(added===1?'':'s')+' added.':'',...errors].filter(Boolean).join(' '));
      }
    }
    function draw(){
      if(disposed)return;
      const a=value();root.replaceChildren();
      if(a.links.length||editable){
        const resources=n('section','lf-resources');resources.append(n('strong','lf-section-label','Resources'));
        if(a.links.length){
          const list=n('div','lf-resource-list');
          a.links.forEach((item,i)=>{
            const row=n('div','lf-resource-row'),link=n('a','lf-resource-link');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
            const icon=n('span','lf-resource-icon','▤');icon.setAttribute('aria-hidden','true');
            const end=n('span','lf-external','↗');end.setAttribute('aria-hidden','true');
            link.append(icon,n('span','lf-resource-name',item.label),end);row.append(link);
            if(editable)row.append(menu('links',item,i,a.links.length));list.append(row);
          });
          resources.append(list);
        }
        if(editable)resources.append(b('+ Add link','Add a named resource link',addLink,'lf-add lf-add-link'));
        root.append(resources);
      }
      if(a.images.length||editable){
        const region=n('section','lf-images');region.append(n('strong','lf-section-label','Images'));
        if(a.images.length){
          const gallery=n('div','lf-gallery');gallery.dataset.imageCount=String(Math.min(a.images.length,3));
          gallery.tabIndex=0;gallery.setAttribute('role','region');gallery.setAttribute('aria-label','Image gallery — scroll horizontally for more images');
          a.images.forEach((item,i)=>{
            const slide=n('div','lf-slide'),thumb=b('','Expand '+(item.caption||'image '+(i+1)),()=>viewer(a.images,i),'lf-thumbnail');
            const img=n('img');img.alt=item.caption||'Attachment '+(i+1);img.loading='lazy';thumb.append(img);
            const load=()=>populateImage(img,item,msg=>{thumb.replaceChildren(n('span','lf-image-status',msg));});
            if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting)){observer.disconnect();load();}});observer.observe(thumb);}
            else load();
            slide.append(thumb);if(item.caption)slide.append(n('span','lf-caption',item.caption));
            if(editable)slide.append(menu('images',item,i,a.images.length));gallery.append(slide);
          });region.append(gallery);
        }
        if(editable){const footer=n('div','lf-image-footer');footer.append(b('+ Add image','Add or upload images',addImageMenu,'lf-add'),n('span','lf-paste-hint','Paste a screenshot · Click to enlarge'));region.append(footer);}
        root.append(region);
      }
      const message=n('div','lf-attachment-status',statusText);message.setAttribute('role','status');message.setAttribute('aria-live','polite');root.append(message);
    }
    if(editable)root.addEventListener('paste',paste,true);
    draw();return controller;
  }
  // Keep top-layer menus from covering unrelated UI after another click.
  document.addEventListener('pointerdown',e=>document.querySelectorAll('.lf-item-menu[open]').forEach(menu=>{if(!menu.contains(e.target)&&!e.target.closest('.lf-item-menu-panel'))menu.open=false;}));
  window.PILongformAttachments={normalize,assign,empty,has,mount,safeUrl,validPath,isUploading:()=>activeUploads>0};
})();
