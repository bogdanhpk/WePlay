#!/usr/bin/env node
/* Verify compact public title-logo paths for every title in the cover index. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const args=process.argv.slice(2),option=(name,fallback)=>{const at=args.indexOf('--'+name);return at<0?fallback:args[at+1];};
const root=path.resolve(option('source',path.join(__dirname,'../app'))),tokenFile=option('token-file','');
let token=process.env.WEPLAY_TMDB_READ_TOKEN||'';
if(tokenFile){const raw=fs.readFileSync(tokenFile,'utf8').trim();try{token=JSON.parse(raw).readToken||'';}catch{token=raw;}}
if(!token)throw Error('Set WEPLAY_TMDB_READ_TOKEN or pass --token-file. Credentials are never written to the index.');
const c={window:{}};for(const file of ['tmdb.js','tmdb-index.js'])vm.runInNewContext(fs.readFileSync(path.join(root,file),'utf8'),c);
const index=c.window.WEPLAY_TMDB_INDEX,byID=new Map(),now=Date.now(),ttl=7*86400000;
const logoPath=/^\/[a-zA-Z0-9]+\.(?:png|svg)$/;
function jobFor(kind,id){
 if(!['movie','series'].includes(kind)||!/^\d+$/.test(String(id)))throw Error('Invalid indexed media identity');
 const key=kind+':'+id;if(!byID.has(key))byID.set(key,{type:kind==='series'?'tv':'movie',id:String(id),entries:[],rows:[]});return byID.get(key);
}
for(const entry of index.entries)jobFor(entry.kind,entry.art.tmdbId).entries.push(entry);
for(const row of index.previews||[])jobFor(row.kind,row.tmdbId).rows.push(row);
function compact(candidates){
 const seen=new Set(),paths=[];
 for(const candidate of candidates){const lang=candidate.language||null,key=lang||'neutral',match=/^https:\/\/image\.tmdb\.org\/t\/p\/(?:w500|original)(\/[a-zA-Z0-9]+\.(?:png|svg))$/.exec(candidate.url||'');if(!match||seen.has(key)||![null,'ru','en'].includes(lang))continue;seen.add(key);paths.push([match[1],lang]);}
 return paths;
}
function validCache(row){return Array.isArray(row.logoPaths)&&row.logoPaths.length<=3&&row.logoPaths.every(p=>Array.isArray(p)&&logoPath.test(p[0]||'')&&[null,'ru','en'].includes(p[1]))&&now-row.logosCheckedAt>=0&&now-row.logosCheckedAt<ttl;}
function expand(paths){return paths.map(p=>({url:'https://image.tmdb.org/t/p/'+(p[0].endsWith('.svg')?'original':'w500')+p[0],language:p[1]}));}
function apply(job,candidates,checkedAt,cached){
 const paths=compact(candidates);
 for(const row of job.rows){row.logoPaths=paths;row.logosCheckedAt=checkedAt;}
 for(const entry of job.entries){if(cached&&entry.art.tmdbAPI&&Array.isArray(entry.art.titleLogoCandidates))continue;entry.art.tmdbAPI=true;entry.art.titleLogoCandidates=candidates;entry.art.titleLogos=candidates.slice(0,3).map(logo=>logo.url);}
 if(paths.length)withLogos++;if(paths.some(p=>p[1]==='ru'))withRussian++;
}
const jobs=[...byID.values()];let next=0,succeeded=0,withLogos=0,withRussian=0,failures=0,cached=0,missing=0,fatal=null;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function images(job){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch('https://api.themoviedb.org/3/'+job.type+'/'+job.id+'/images?include_image_language=ru,en,null',{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(10000)});
   if(response.status===401||response.status===403){fatal=Error('TMDB authorization failed');throw fatal;}
   if(response.status===404)return null;
   if(response.status===429){if(attempt===2)throw Error('TMDB rate limit');await pause(Math.min(30000,Math.max(1000,(Number(response.headers.get('retry-after'))||2)*1000)));continue;}
   if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();if(String(data.id)!==job.id)throw Error('Identity mismatch');return data;
  }catch(error){if(fatal||attempt===2)throw error;await pause((attempt+1)*500);}
 }
}
async function worker(){
 for(let at;(at=next++)<jobs.length&&!fatal;){const job=jobs[at];
  try{
   const previous=!args.includes('--force')&&job.rows.find(validCache);
   if(previous){apply(job,expand(previous.logoPaths),previous.logosCheckedAt,true);cached++;}
   else{const data=await images(job);if(!data){for(const row of job.rows){row.logoPaths=[];row.logosCheckedAt=now;}missing++;}else apply(job,c.window.WePlayTMDB.titleLogoCandidates(data.logos),now,false);succeeded++;}
  }catch(error){failures++;console.error(JSON.stringify({type:job.type,id:job.id,error:error.message}));}
  const done=succeeded+cached+failures;if(done%250===0)console.log(JSON.stringify({processed:done,total:jobs.length,withLogos,cached}));
 }
}
(async()=>{
 await Promise.all([worker(),worker(),worker()]);if(fatal||failures||succeeded+cached!==jobs.length)throw Error('Index was not written: some TMDB records could not be verified.');
 index.titleLogoPolicy='ru-first-v1';index.logosUpdatedAt=new Date().toISOString();const output='window.WEPLAY_TMDB_INDEX = '+JSON.stringify(index)+';\n';if(output.includes(token))throw Error('Credential detected in public output');
 const target=path.join(root,'tmdb-index.js');fs.writeFileSync(target+'.tmp',output);fs.renameSync(target+'.tmp',target);
 console.log(JSON.stringify({result:'PASS',total:jobs.length,succeeded,cached,withLogos,withRussian,missing,failures,bytes:Buffer.byteLength(output),privateCredentialsExcluded:true}));
})().catch(error=>{console.error(error.message);process.exitCode=1;});
