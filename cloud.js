/* Authenticated cloud persistence. No Gmail tokens or raw email bodies are stored. */
const cloud=(()=>{
let db=null,owner='',revision=null,queue=Promise.resolve(true),generation=0,failed=false,pending=0;
const indicator=()=>document.getElementById('cloud-status');
function show(message,kind){const node=indicator();if(node){node.textContent=message;node.dataset.status=kind||''}const reload=document.getElementById('cloud-reload');if(reload)reload.hidden=kind!=='error'}
function reset(){generation++;db=null;owner='';revision=null;queue=Promise.resolve(true);failed=false;pending=0;show('Not connected')}
async function open(client,id){reset();db=client;owner=id;const g=generation;show('Loading workspace…','busy');
let {data,error}=await client.from('campus_workspaces').select('trusted,notices,tasks,sync_history,revision').eq('user_id',id).maybeSingle();
if(error)throw error;
if(!data){const created=await client.from('campus_workspaces').insert({user_id:id}).select('trusted,notices,tasks,sync_history,revision').single();
if(created.error){if(created.error.code!=='23505')throw created.error;const existing=await client.from('campus_workspaces').select('trusted,notices,tasks,sync_history,revision').eq('user_id',id).single();if(existing.error)throw existing.error;data=existing.data}else data=created.data}
if(g!==generation||owner!==id)throw Error('Session changed');
revision=data.revision;show('Cloud workspace connected','ok');return {trusted:data.trusted,notices:data.notices,tasks:data.tasks,sync_history:data.sync_history||[]};
}
function save(snapshot){if(!db||!owner||revision===null||failed){show('Changes not saved. Reload workspace to recover.','error');return Promise.resolve(false)}
const id=owner,g=generation,client=db,copy=JSON.parse(JSON.stringify({trusted:snapshot.trusted,notices:snapshot.notices,tasks:snapshot.tasks,sync_history:snapshot.sync_history||[]}));pending++;show('Saving changes…','busy');
queue=queue.then(async()=>{if(g!==generation||failed)return false;try{const {data,error}=await client.from('campus_workspaces').update(copy).eq('user_id',id).eq('revision',revision).select('revision').maybeSingle();if(error)throw error;if(!data)throw Error('Workspace changed in another session');if(g!==generation)return false;revision=data.revision;return true}catch(e){if(g===generation){failed=true;show('Save failed or another session changed the workspace. Reload to recover.','error');toast('Cloud save failed. Your latest changes are not saved.')}return false}}).finally(()=>{if(g===generation){pending--;if(!pending&&!failed)show('All changes saved','ok')}});return queue}
return{open,save,reset,flush:()=>queue,hasError:()=>failed};
})();