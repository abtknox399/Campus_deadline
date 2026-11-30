/* Deterministic candidate extraction. All results require student review. */
const intelligence=(()=>{
const context=/\b(due|deadline|submit|submission|last date|register|registration|exam|review|seminar|payment|scheduled|viva|quiz|assessment|practical|workshop|assignment)\b/i;
const negated=/\b(cancelled|canceled|postponed indefinitely|no longer required|not required|previous deadline|old deadline|original deadline)\b/i;
function referenceDay(ms){if(!Number.isFinite(ms)||ms<=0)return null;const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(ms));const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return new Date(Date.UTC(+p.year,+p.month-1,+p.day))}
function relative(s,ms){const base=referenceDay(ms);if(!base)return [];let out=[];for(const m of s.matchAll(/\b(today|tomorrow|day after tomorrow)\b/gi)){const d=new Date(base);d.setUTCDate(d.getUTCDate()+({'today':0,'tomorrow':1,'day after tomorrow':2}[m[0].toLowerCase()]));out.push(d.toISOString().slice(0,10))}return [...new Set(out)]}
function category(s){for(const [pattern,value] of [[/\b(exam|quiz|assessment|viva|practical)\b/i,'Assessment'],[/\b(register|registration)\b/i,'Registration'],[/\b(payment|fee)\b/i,'Payment'],[/\b(project|review)\b/i,'Project'],[/\b(seminar|workshop)\b/i,'Event'],[/\b(assignment|submit|submission)\b/i,'Assignment']])if(pattern.test(s))return value;return 'Other'}
function urgency(date,now=Date.now()){if(!date)return 'Needs date';const d=referenceDay(now);if(!d)return 'Unscheduled';const gap=Math.round((Date.parse(date+'T00:00:00Z')-d.getTime())/86400000);return gap<0?'Past date':gap<=2?'High':gap<=7?'Medium':'Normal'}
function candidates(subject,body,receivedAt){const clean=String(body||'').split(/\n(?:On .+wrote:|[- ]*Forwarded message[- ]*|From:)/i)[0].split('\n').filter(x=>!x.trim().startsWith('>')).join('\n');const lines=(subject+'\n'+clean).split(/\n|(?<=[.!?;])\s+/).map(x=>x.trim()).filter(Boolean);let result=[];
for(const line of lines){if(!context.test(line)||negated.test(line))continue;const explicit=dates(line),rel=relative(line,receivedAt),ds=[...new Set([...explicit,...rel])];if(!ds.length)continue;
const date=ds.length===1?ds[0]:'';const ex=extract('',date&&rel.length?line.replace(/\b(day after tomorrow|tomorrow|today)\b/gi,date):line);const relativeUsed=rel.length>0;const title=(lines.length>2?line.replace(/^[•*-]\s*/,'').slice(0,180):subject)||subject;
const item={title,date,time:date?ex.time:'',evidence:line.slice(0,1200),confidence:ds.length!==1?'Multiple dates — verify':relativeUsed?'Relative date — verify email date':'Candidate date',category:category(line)==='Other'?category(subject):category(line),priority:urgency(date),receivedAt:Number.isFinite(receivedAt)?receivedAt:null};
if(!result.some(x=>x.date===item.date&&x.time===item.time&&x.category===item.category&&x.evidence===item.evidence))result.push(item)}
// Multiple dates in one sentence remain unresolved instead of guessing associations.
if(!result.length){const ex=extract(subject,clean);result=[{title:subject,date:'',time:'',evidence:ex.evidence,confidence:'Needs manual review',category:category(subject+' '+clean),priority:'Needs date',receivedAt:Number.isFinite(receivedAt)?receivedAt:null}]}
return result.slice(0,12)}
return{candidates,category,urgency,relative};
})();