/* Personal deadline editing and screenshot analysis (Gemini, with in-browser OCR as a backup). */
(()=>{
'use strict';
const el=id=>document.getElementById(id),editor=el('deadline-dialog'),shot=el('screenshot-dialog'),form=el('deadline-form');
const categories=['Assignment','Assessment','Project','Registration','Payment','Event','Other'];
let editId='',editOwner='',editBusy=false,previewUrl='',file=null,fileHash='',shotOwner='',shotRun=0,worker=null,ocrLoading=null,ocrBusy=false,shotSaving=false;
function validDate(v){const m=/^(20\d{2})-(\d{2})-(\d{2})$/.exec(v);return !!m&&iso(+m[1],+m[2],+m[3])===v}
function taskFields(fd){const title=String(fd.get('title')||'').trim().slice(0,180),date=String(fd.get('date')||''),start=String(fd.get('startDate')||''),startDate=start===date?'':start,time=String(fd.get('time')||''),category=String(fd.get('category')||''),reminder=Number(fd.get('reminder'));if(!title||!validDate(date)||(startDate&&(!validDate(startDate)||startDate>date))||(time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))||!categories.includes(category)||![0,15,60,1440].includes(reminder))return null;return{title,date,startDate,time,category,reminder,course:String(fd.get('course')||'').trim().slice(0,100),notes:String(fd.get('notes')||'').trim().slice(0,1200),priority:intelligence.urgency(date)}}
function duplicate(tasks,fields,id){return tasks.some(t=>t.status==='approved'&&t.id!==id&&t.title.trim().toLowerCase()===fields.title.toLowerCase()&&t.date===fields.date&&t.time===fields.time)}
function openEditor(id){if(!workspaceOwner||cloud.hasError()||editor.open)return;const t=id?state.tasks.find(x=>x.id===id&&x.status==='approved'):null;if(id&&!t)return;editId=t?.id||'';editOwner=workspaceOwner;form.reset();for(const key of ['title','course','startDate','date','time','category','reminder','notes'])form.elements.namedItem(key).value=t?.[key]??({date:localDate(new Date()),category:'Assignment',reminder:1440}[key]??'');el('repeat-fields').hidden=!!t;form.elements.namedItem('repeat').value='none';form.elements.namedItem('occurrences').value='1';form.elements.namedItem('occurrences').disabled=true;el('deadline-dialog-title').textContent=t?'Edit deadline':'Add deadline';el('deadline-submit').textContent=t?'Save changes':'Add deadline';el('deadline-form-status').textContent='';editor.showModal();form.elements.namedItem('title').focus()}
form.elements.namedItem('repeat').onchange=()=>{const repeat=form.elements.namedItem('repeat').value;form.elements.namedItem('occurrences').disabled=repeat==='none';form.elements.namedItem('occurrences').value=repeat==='none'?'1':'4'};
function occurrences(fields,repeat,count){if(repeat==='none')return [fields];if(!['daily','weekly'].includes(repeat)||!Number.isInteger(count)||count<2||count>12)return null;const start=new Date(fields.date+'T12:00:00Z');return Array.from({length:count},(_,i)=>{let d=new Date(start);d.setUTCDate(d.getUTCDate()+i*(repeat==='daily'?1:7));let date=d.toISOString().slice(0,10);return {...fields,date,startDate:fields.startDate?schedule.addDays(fields.startDate,i*(repeat==='daily'?1:7)):'',priority:intelligence.urgency(date)}})}
form.onsubmit=async e=>{e.preventDefault();if(editBusy||!workspaceOwner||workspaceOwner!==editOwner||cloud.hasError())return;const fields=taskFields(new FormData(form));if(!fields){el('deadline-form-status').textContent='Enter a valid title, date and time. A start date must be before the due date.';return}if(duplicate(state.tasks,fields,editId)){el('deadline-form-status').textContent='An identical deadline already exists.';return}const editing=!!editId,t=state.tasks.find(x=>x.id===editId&&x.status==='approved');if(editing&&!t){el('deadline-form-status').textContent='This deadline no longer exists.';return}if(t){Object.assign(t,fields);if(!t.startDate)t.startTime=''}else {const repeat=form.elements.namedItem('repeat').value,count=Number(form.elements.namedItem('occurrences').value);const dates=occurrences(fields,repeat,count);if(!dates){el('deadline-form-status').textContent='Choose 2–12 occurrences.';return}if(dates.some(x=>duplicate(state.tasks,x,''))){el('deadline-form-status').textContent='One of these occurrences already exists.';return}const seriesId=dates.length>1?crypto.randomUUID():null;state.tasks.unshift(...dates.map(x=>({id:crypto.randomUUID(),sender:'Manual entry',source:'manual',evidence:'Added by the student.',status:'approved',seriesId,...x})))}editBusy=true;el('deadline-submit').disabled=true;el('deadline-form-status').textContent='Saving to your workspace…';const owner=editOwner;try{const ok=await save();if(workspaceOwner!==owner||!editor.open)return;if(ok){editor.close();go('calendar');toast(editing?'Deadline updated':'Deadline added')}else el('deadline-form-status').textContent='Cloud save failed. Reload your workspace before trying again.'}finally{editBusy=false;el('deadline-submit').disabled=false}};
function shotStatus(s){el('screenshot-status').textContent=s}
function syncControls(){el('screenshot-analyse').disabled=!file||ocrBusy||shotSaving;el('screenshot-extract').disabled=ocrBusy||shotSaving;el('screenshot-file').disabled=ocrBusy||shotSaving;el('screenshot-clear').disabled=shotSaving}
function stopWorker(){if(worker){const old=worker;worker=null;old.terminate().catch(()=>{})}}
function clearShot(){shotRun++;ocrBusy=false;shotSaving=false;stopWorker();file=null;fileHash='';if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=''}el('screenshot-preview').removeAttribute('src');el('screenshot-preview').hidden=true;el('screenshot-file').value='';el('screenshot-date').value='';el('screenshot-text').value='';el('screenshot-text-panel').hidden=true;el('screenshot-progress').hidden=true;el('screenshot-progress').value=0;shotStatus('Select a screenshot to begin.');syncControls()}
function openShot(){if(!workspaceOwner||cloud.hasError()||shot.open)return;shotOwner=workspaceOwner;clearShot();shot.showModal();el('screenshot-file').click()}
el('screenshot-file').onchange=()=>{const selected=el('screenshot-file').files?.[0];if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl='';file=null;fileHash='';el('screenshot-preview').hidden=true;el('screenshot-preview').removeAttribute('src');el('screenshot-text').value='';el('screenshot-text-panel').hidden=true;if(!selected){shotStatus('Select a screenshot to begin.')}else if(!['image/png','image/jpeg','image/webp'].includes(selected.type)||selected.size>10*1024*1024||!selected.size){el('screenshot-file').value='';shotStatus('Choose a PNG, JPEG or WebP image up to 10 MB.')}else{file=selected;previewUrl=URL.createObjectURL(file);el('screenshot-preview').src=previewUrl;el('screenshot-preview').hidden=false;shotStatus('Screenshot selected. Starting analysis…')}syncControls();if(file)void el('screenshot-analyse').onclick()};
function loadOCR(){if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);if(ocrLoading)return ocrLoading;ocrLoading=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';script.async=true;script.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('OCR unavailable'));script.onerror=()=>{script.remove();reject(Error('OCR download failed'))};document.head.append(script)}).catch(e=>{ocrLoading=null;throw e});return ocrLoading}
async function imageCanvas(f){const bitmap=await createImageBitmap(f);try{if(bitmap.width*bitmap.height>50000000)throw Error('Image too large');const ratio=Math.min(1,3000/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas}finally{bitmap.close()}}
/* Vercel rejects requests above 4.5 MB, so large screenshots are compressed to fit. */
async function encodeForUpload(canvas){
  const toBlob=(source,quality)=>new Promise(resolve=>source.toBlob(resolve,'image/jpeg',quality));
  let source=canvas;
  for(const [scale,quality] of [[1,.92],[1,.75],[.6,.8],[.4,.75]]){
    if(scale<1){source=document.createElement('canvas');source.width=Math.max(1,Math.round(canvas.width*scale));source.height=Math.max(1,Math.round(canvas.height*scale));source.getContext('2d').drawImage(canvas,0,0,source.width,source.height)}
    const blob=await toBlob(source,quality);
    if(blob&&blob.size<=3000000)return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Could not read image'));reader.readAsDataURL(blob)});
  }
  throw Error('Image too large');
}
const GEMINI_PROBLEMS={
  no_key:'the site has no Gemini key yet. The site owner needs to add GEMINI_API_KEY in Vercel and redeploy',
  key_rejected:'Google did not accept the site\'s Gemini key. The site owner needs to check it',
  model_missing:'the chosen Gemini model does not exist. The site owner needs to check GEMINI_MODEL',
  quota:'the Gemini usage limit is reached. Try again later',
  gemini_down:'Gemini is having problems. Try again in a few minutes',
  timeout:'Gemini took too long to answer. Try again',
  request_rejected:'Gemini refused the request',
  bad_reply:'Gemini\'s answer was incomplete. Try again',
  sign_in:'your sign-in could not be checked. Sign out and back in',
  too_fast:'too many screenshots were sent. Wait a minute'
};
let geminiProblem='';
async function readWithGemini(canvas,noticeDate){
  geminiProblem='';
  const token=await window.campusAccessToken?.();
  if(!token)throw Error('No session');
  const response=await fetch('/api/analyse-screenshot',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({image:await encodeForUpload(canvas),mimeType:'image/jpeg',noticeDate}),signal:AbortSignal.timeout(110000)});
  if(!response.ok){geminiProblem=GEMINI_PROBLEMS[(await response.json().catch(()=>({}))).reason]||'';throw Error('Gemini unavailable')}
  const {deadlines}=await response.json();
  if(!Array.isArray(deadlines))throw Error('Unexpected reply');
  const today=istToday();
  return deadlines.map(raw=>{const c=schedule.candidate(raw,today,noticeDate);return{...c,priority:intelligence.urgency(c.date),reader:'gemini'}});
}
async function readWithOCR(canvas,active){
  const engine=await loadOCR();if(!active())return '';
  const instance=await engine.createWorker('eng',1,{workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/worker.min.js',corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',logger:m=>{if(active()){el('screenshot-progress').value=Math.round((m.progress||0)*100);shotStatus(m.status==='recognizing text'?'Gemini is unavailable. Using the basic reader… '+Math.round((m.progress||0)*100)+'%':'Gemini is unavailable. Preparing the basic reader…')}}});
  try{
    if(!active())return '';
    worker=instance;
    const result=await instance.recognize(canvas);
    return String(result.data?.text||'').trim().slice(0,20000);
  }finally{if(worker===instance)worker=null;try{await instance.terminate()}catch{}}
}
el('screenshot-analyse').onclick=async()=>{
  if(!file||ocrBusy||!workspaceOwner||workspaceOwner!==shotOwner)return;
  const generation=++shotRun,owner=shotOwner,selected=file,noticeDate=el('screenshot-date').value;
  const active=()=>generation===shotRun&&workspaceOwner===owner&&shot.open;
  if(noticeDate&&!validDate(noticeDate)){shotStatus('Enter a valid notice date.');return}
  ocrBusy=true;syncControls();el('screenshot-progress').hidden=false;el('screenshot-progress').removeAttribute('value');el('screenshot-text-panel').hidden=true;
  let finish=null;
  try{
    shotStatus('Checking for an existing upload…');
    const hash=await crypto.subtle.digest('SHA-256',await selected.arrayBuffer());
    if(!active())return;
    fileHash=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
    const match=state.notices.find(n=>n.fileHash===fileHash),old=match?state.tasks.filter(t=>t.sourceId===match.id):[];
    // Notices read before Gemini are read again unless something was already approved.
    if(old.some(t=>t.status==='approved')||old.some(t=>t.status==='pending'&&t.reader==='gemini'&&t.triage==='ready')){shot.close();go(old.some(t=>t.status==='pending')?'review':'calendar');toast('Opened the existing imported notice');return}
    const canvas=await imageCanvas(selected);
    if(!active())return;
    let candidates=null;
    shotStatus('Reading your screenshot with Gemini…');
    try{candidates=await readWithGemini(canvas,noticeDate)}catch{}
    if(!active())return;
    if(candidates?.length){finish=()=>importCandidates('screenshot-'+fileHash,candidates)}
    else if(candidates){el('screenshot-text-panel').hidden=false;shotStatus('Gemini found no deadlines in this screenshot. Try a clearer image, or enter the notice text below.')}
    else{
      const text=await readWithOCR(canvas,active);
      if(!active())return;
      el('screenshot-text').value=text;el('screenshot-text-panel').hidden=!!text;
      if(text){shotStatus('Text recognised. Identifying deadlines…');finish=()=>importText(true)}
      else shotStatus('No readable text found. Try a clearer screenshot.');
    }
  }catch{if(active()){el('screenshot-text-panel').hidden=false;shotStatus('Could not read this image. Try a clearer screenshot or enter its text below.')}}
  finally{if(active()){ocrBusy=false;el('screenshot-progress').hidden=true;syncControls();if(finish&&!cloud.hasError())await finish()}}
};
el('screenshot-clear').onclick=clearShot;
/* Saves review candidates for the open screenshot. `noticeId` is used only for a new notice. */
async function importCandidates(noticeId,candidates){
  if(!workspaceOwner||workspaceOwner!==shotOwner||shotSaving||cloud.hasError())return;
  const owner=shotOwner,generation=shotRun,active=()=>workspaceOwner===owner&&generation===shotRun&&shot.open;
  const existing=state.notices.find(n=>n.id===noticeId||(fileHash&&n.fileHash===fileHash)),id=existing?.id||noticeId;
  const previous=state.tasks.filter(t=>t.sourceId===id);
  if(previous.some(t=>t.status==='approved')){shot.close();go(previous.some(t=>t.status==='pending')?'review':'calendar');toast('Opened the existing imported notice');return}
  shotSaving=true;syncControls();
  try{
    if(existing){state.tasks=state.tasks.filter(t=>t.sourceId!==id);if(fileHash)existing.fileHash=fileHash}
    else state.notices.unshift({id,sender:'Screenshot',subject:'Screenshot notice',fileHash});
    state.tasks.unshift(...candidates.map((c,i)=>({id:id+':'+i,sourceId:id,sender:'Screenshot',source:'screenshot',status:'pending',...c})));
    shotStatus('Saving review candidates…');
    const ok=await save();
    if(!active())return;
    if(ok){shotSaving=false;shot.close();go('review');toast(candidates.length+' deadline candidate(s) added for review')}
    else{el('screenshot-text-panel').hidden=false;shotStatus('Cloud save failed. Reload the workspace before retrying.')}
  }finally{if(generation===shotRun){shotSaving=false;syncControls()}}
}
/* Rule-based reading of plain text: used when Gemini is unavailable or the student types the notice. */
async function importText(fallback){
  if(!workspaceOwner||workspaceOwner!==shotOwner||shotSaving||ocrBusy||cloud.hasError())return;
  const text=el('screenshot-text').value.trim().slice(0,20000),d=el('screenshot-date').value,generation=shotRun;
  if(!text){shotStatus('Enter or recognise some notice text first.');return}
  if(d&&!validDate(d)){shotStatus('Enter a valid notice date.');return}
  try{
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text.replace(/\s+/g,' ').trim().toLowerCase()+'|'+d));
    if(generation!==shotRun||!shot.open)return;
    const candidates=intelligence.candidates('Screenshot notice',text,d?Date.parse(d+'T12:00:00+05:30'):NaN);
    if(fallback===true)for(const c of candidates)c.assumptions=[...(c.assumptions||[]),'Gemini was not used'+(geminiProblem?' because '+geminiProblem:'')+'. The basic reader was used instead, and it can miss date ranges and repeating deadlines.'];
    await importCandidates('screenshot-'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join(''),candidates);
  }catch{if(generation===shotRun&&shot.open){el('screenshot-text-panel').hidden=false;shotStatus('Could not create review candidates. Try again.')}}
}
el('screenshot-extract').onclick=()=>importText();
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-add-deadline'))openEditor('');if(b.dataset.editDeadline)openEditor(b.dataset.editDeadline);if(b.hasAttribute('data-screenshot'))openShot();if(b.dataset.closeDialog){const target=el(b.dataset.closeDialog);if(target===editor&&!editBusy||target===shot&&!shotSaving)target.close()}});
editor.addEventListener('cancel',e=>{if(editBusy)e.preventDefault()});shot.addEventListener('cancel',e=>{if(shotSaving)e.preventDefault()});shot.addEventListener('close',clearShot);editor.addEventListener('close',()=>{form.reset();editId='';editOwner=''});window.addEventListener('workspace-change',()=>{if(editor.open)editor.close();if(shot.open)shot.close();else clearShot()});window.addEventListener('workspace-clear',()=>{if(editor.open)editor.close();if(shot.open)shot.close()});
})();