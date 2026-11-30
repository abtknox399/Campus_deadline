module.exports = async function handler(req,res){
if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
const topic=typeof req.query.q==='string'?req.query.q.trim():'';
if(!topic||topic.length>160)return res.status(400).json({error:'Invalid search topic'});
const phrase=topic.replace(/[^\p{L}\p{N}\s-]/gu,' ').trim();if(!phrase)return res.status(400).json({error:'Invalid topic'});
try{
const p=new URLSearchParams({search_query:'all:"'+phrase+'"',start:'0',max_results:'10',sortBy:'relevance'});
const upstream=await fetch('https://export.arxiv.org/api/query?'+p,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/atom+xml'}});
if(!upstream.ok)return res.status(502).json({error:'arXiv unavailable'});
const xml=await upstream.text();if(xml.length>1000000)return res.status(502).json({error:'Response too large'});
res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600');
res.setHeader('Content-Type','application/atom+xml; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');return res.status(200).send(xml);
}catch{return res.status(502).json({error:'arXiv unavailable'})}
};