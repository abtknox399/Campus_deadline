/* Says how soon a deadline is in words, so colour is never the only signal. */
const urgencyWords=(()=>{
const gap=(date,today)=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
const days=n=>n+' day'+(n===1?'':'s');
/* `today` is the current date in India and `overdue` says whether the due time has passed.
   Returns the words and the pill class that goes with them. */
function describe(t,today,overdue){
  if(t.completed)return {text:'Completed',tone:'done'};
  if(!t.date)return {text:'Needs a date',tone:'warning'};
  const left=gap(t.date,today);
  if(overdue||left<0)return {text:left<0?days(-left)+' overdue':'Overdue since '+(t.time||'today'),tone:'late'};
  const opens=t.startDate?gap(t.startDate,today):0;
  if(opens>0)return {text:opens===1?'Opens tomorrow':'Opens in '+days(opens),tone:''};
  return {text:left===0?'Due today':left===1?'Due tomorrow':'Due in '+days(left),tone:left<=2?'warning':''};
}
return{describe};
})();
if(typeof module!=='undefined')module.exports=urgencyWords;
