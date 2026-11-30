module.exports=async function handler(req,res){
if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
const topic=typeof req.query.q==='string'?req.query.q.trim():'';
if(!topic||topic.length>200)return res.status(400).json({error:'Invalid search topic'});
try{const q=new URLSearchParams({search:topic,per_page:'12',select:'id,doi,display_name,publication_year,authorships,best_oa_location,open_access,cited_by_count'});
const headers={Accept:'application/json'};if(process.env.OPENALEX_API_KEY)headers.Authorization='Bearer '+process.env.OPENALEX_API_KEY;
const r=await fetch('https://api.openalex.org/works?'+q,{headers,signal:AbortSignal.timeout(10000)});
if(!r.ok)return res.status(r.status===429?429:502).json({error:'OpenAlex unavailable or rate-limited'});
const data=await r.json();const works=(data.results||[]).slice(0,12).map(w=>({id:w.id,doi:w.doi,title:String(w.display_name||'Untitled').slice(0,500),year:w.publication_year,authors:(w.authorships||[]).slice(0,4).map(a=>String(a.author?.display_name||'').slice(0,120)),citations:w.cited_by_count,oa:!!w.open_access?.is_oa,pdf:w.best_oa_location?.pdf_url||null,landing:w.best_oa_location?.landing_page_url||null}));
res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600');return res.status(200).json({works});
}catch{return res.status(502).json({error:'OpenAlex unavailable'})}
};