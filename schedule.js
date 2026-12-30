/* Date ranges and repeating deadlines. Pure functions, used by the browser and the tests. */
const schedule=(()=>{
'use strict';
const WEEK=['MO','TU','WE','TH','FR','SA','SU'],DAY_NAMES=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const CATEGORIES=['Assignment','Assessment','Project','Registration','Payment','Event','Other'];
const OPEN_ENDED_LIMIT=12,SERIES_LIMIT=60;
const parse=d=>new Date(d+'T00:00:00Z'),format=d=>d.toISOString().slice(0,10);
const validDate=v=>typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(parse(v).getTime())&&format(parse(v))===v;
const validTime=v=>typeof v==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const addDays=(d,n)=>{const v=parse(d);v.setUTCDate(v.getUTCDate()+n);return format(v)};
const weekday=d=>(parse(d).getUTCDay()+6)%7;
const clean=(v,max)=>String(v??'').trim().slice(0,max);

// Months too short for the day (31 June) use their last day.
function addMonths(d,n){
  const v=parse(d),day=v.getUTCDate();
  v.setUTCDate(1);v.setUTCMonth(v.getUTCMonth()+n);
  const last=new Date(Date.UTC(v.getUTCFullYear(),v.getUTCMonth()+1,0)).getUTCDate();
  v.setUTCDate(Math.min(day,last));return format(v);
}

function normaliseRule(raw){
  const frequency=['daily','weekly','monthly'].includes(raw?.frequency)?raw.frequency:'';
  if(!frequency)return null;
  const whole=(v,min,max,fallback)=>Number.isInteger(v)&&v>=min&&v<=max?v:fallback;
  return {
    frequency,
    interval:whole(raw.interval,1,12,1),
    weekdays:frequency==='weekly'?WEEK.filter(d=>(raw.weekdays||[]).includes(d)):[],
    until:validDate(raw.untilDate??raw.until)?raw.untilDate??raw.until:'',
    count:whole(raw.count,1,366,0),
    except:(raw.exceptDates??raw.except??[]).filter(validDate).slice(0,60)
  };
}

/* Lists the dates of a series that are today or later. The rule's count runs from
   the first date of the series, so dates already past still use it up. */
function expand(rule,start,today){
  const days=rule.weekdays.length?rule.weekdays.map(d=>WEEK.indexOf(d)):[weekday(start)];
  const monday=addDays(start,-weekday(start)),ended=!!(rule.until||rule.count),limit=ended?SERIES_LIMIT:OPEN_ENDED_LIMIT;
  const dates=[];let made=0,past=0,truncated=false;
  scan:for(let step=0;step<1500;step++){
    const batch=rule.frequency==='daily'?[addDays(start,step*rule.interval)]:rule.frequency==='monthly'?[addMonths(start,step*rule.interval)]:days.map(d=>addDays(monday,step*rule.interval*7+d));
    for(const date of batch){
      if(date<start)continue;
      if(rule.until&&date>rule.until||rule.count&&made>=rule.count)break scan;
      if(rule.except.includes(date))continue;
      made++;
      if(date<today){past++;continue}
      if(dates.length>=limit){truncated=ended;break scan}
      dates.push(date);
    }
  }
  return {dates,past,truncated,openEnded:!ended};
}

function describe(rule){
  const n=rule.interval,every=(one,many)=>n===1?'Every '+one:'Every '+n+' '+many;
  if(rule.frequency==='daily')return every('day','days');
  if(rule.frequency==='monthly')return every('month','months');
  const names=rule.weekdays.map(d=>DAY_NAMES[WEEK.indexOf(d)]);
  return every('week','weeks')+(names.length?' on '+(names.length>1?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]):'');
}

function seriesNotes(series){
  const notes=[];
  if(series.openEnded&&series.dates.length)notes.push('No end date is stated, so approving adds the next '+series.dates.length+' dates.');
  if(series.truncated)notes.push('Only the first '+SERIES_LIMIT+' upcoming dates are added.');
  if(series.past)notes.push(series.past+' earlier date'+(series.past===1?' has':'s have')+' already passed and will not be added.');
  return notes;
}

/* Turns one item read by Gemini into a review candidate. A range keeps its last day in
   `date`, so overdue checks, reminders and sorting all use the closing date. */
function candidate(raw,today,noticeDate){
  const issues=[],assumptions=[];
  const kind=['single','range','recurring'].includes(raw?.kind)?raw.kind:'single';
  const start=validDate(raw?.startDate)?raw.startDate:'',end=validDate(raw?.endDate)?raw.endDate:'';
  const opening=validTime(raw?.startTime)?raw.startTime:'',closing=validTime(raw?.endTime)?raw.endTime:'';
  const item={title:clean(raw?.title,180)||'Academic notice',course:clean(raw?.course,100),venue:clean(raw?.venue,120),category:CATEGORIES.includes(raw?.category)?raw.category:'Other',date:'',time:'',startDate:'',startTime:'',endTime:'',recurrence:null,dates:[],evidence:clean(raw?.evidence,1200),reminder:1440};
  if(kind==='range'&&start!==end){
    if(!start||!end)issues.push('Could not read both the start and end dates.');
    else if(start>end)issues.push('The end date is before the start date.');
    Object.assign(item,{startDate:start,date:end,startTime:opening,time:closing});
    if(!closing)assumptions.push('No closing time is stated, so it stays open until the end of the last day.');
  }else{
    item.date=start||end;item.time=opening||closing;
    if(opening&&closing>opening)item.endTime=closing;
    if(kind==='recurring'){
      const rule=normaliseRule(raw?.recurrence);
      if(!rule)issues.push('Could not read how often this repeats.');
      else{
        if(!start)assumptions.push('No first date is stated, so the series starts from '+(noticeDate?'the notice date.':'today.'));
        const first=start||noticeDate||today;
        if(rule.frequency==='monthly'&&!start)issues.push('Could not read which day of the month this repeats on.');
        if(rule.frequency==='weekly'&&!start&&!rule.weekdays.length)issues.push('Could not read which weekday this repeats on.');
        const series=expand(rule,first,today);
        item.recurrence=rule;item.dates=series.dates;item.date=series.dates[0]||first;
        assumptions.push(...seriesNotes(series));
        if(!series.dates.length)issues.push('Every date in this series has already passed.');
      }
    }
    if(item.date&&!item.time)assumptions.push('No time is stated, so it is an all-day item.');
  }
  if(!item.date)issues.push('No clear date in the notice.');
  if(raw?.yearStated===false&&item.date)assumptions.push('The notice does not show a year. Check it before approving.');
  if(clean(raw?.unclear,300))issues.push(clean(raw.unclear,300));
  return {...item,issues,assumptions,triage:issues.length?'needs-review':'ready',confidence:issues.length?'Needs attention':assumptions.length?'Ready — check assumptions':'Ready to approve'};
}

/* Applies corrected first and last dates to a series. */
function reschedule(rule,start,until,today){
  const moved={...rule,until:until||'',count:until?0:rule.count};
  if(moved.frequency==='weekly'&&moved.weekdays.length<2)moved.weekdays=[WEEK[weekday(start)]];
  return {rule:moved,...expand(moved,start,today)};
}

const covers=(t,day)=>t.startDate?t.startDate<=day&&day<=t.date:t.date===day;
return{candidate,expand,reschedule,describe,covers,addDays,validDate};
})();
if(typeof module!=='undefined')module.exports=schedule;
