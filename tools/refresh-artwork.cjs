/* Build public cover/logo metadata using a private CI credential, then publish atomically. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),cp=require('node:child_process');
const source=path.resolve(process.argv[2]||path.join(__dirname,'../app')),token=String(process.env.WEPLAY_TMDB_READ_TOKEN||'').trim();
if(!token)throw Error('Missing WEPLAY_TMDB_READ_TOKEN in GitHub Actions Secrets.');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'weplay-artwork-'));
try{
  for(const name of ['tmdb.js','tmdb-index.js','catalog-union.js','holiday-data.js'])fs.copyFileSync(path.join(source,name),path.join(temporary,name));
  const c={window:{}};for(const name of ['tmdb-index.js','catalog-union.js','holiday-data.js'])vm.runInNewContext(fs.readFileSync(path.join(temporary,name),'utf8'),c);
  const index=c.window.WEPLAY_TMDB_INDEX,normal=c.window.WePlayCatalogUnion.normal;
  for(const film of c.window.WEPLAY_HOLIDAY_FILMS||[]){
    const f=film.xfields,id=String(f.tmdb_id||'');if(!/^[1-9]\d*$/.test(id))throw Error('Invalid holiday TMDB identity');
    if(index.entries.some(e=>e.kind==='movie'&&String(e.art.tmdbId)===id))continue;
    const backgrounds=f.backdrops.filter(url=>/^https:\/\/image\.tmdb\.org\/t\/p\/original\/[a-zA-Z0-9]+\.(?:jpg|png|webp)$/.test(url));
    if(!backgrounds.length)throw Error('Missing verified holiday backdrop');
    index.entries.push({kind:'movie',year:f.year,names:[...new Set([film.title,f.original_title].map(normal).filter(Boolean))],ids:{kp:f.kinopoisk_id,tmdb:id},art:{tmdbId:id,lookupTitle:film.title,background:backgrounds[0],backgrounds,backgroundThumb:backgrounds[0].replace('/original/','/w780/'),source:'TMDB',castPage:'https://www.themoviedb.org/movie/'+id}});
  }
  fs.writeFileSync(path.join(temporary,'tmdb-index.js'),'window.WEPLAY_TMDB_INDEX = '+JSON.stringify(index)+';\n');
  for(const tool of ['build-preview-index.cjs','build-title-logos.cjs'])cp.execFileSync(process.execPath,[path.join(__dirname,tool),'--source',temporary],{stdio:'inherit',timeout:600000});
  const result=fs.readFileSync(path.join(temporary,'tmdb-index.js'),'utf8');if(result.includes(token))throw Error('Credential detected in public output');
  const output=path.join(source,'tmdb-index.js'),pending=output+'.tmp';fs.writeFileSync(pending,result);fs.renameSync(pending,output);
  console.log('Public cover and title-logo index refreshed; no credentials included.');
}finally{fs.rmSync(temporary,{recursive:true,force:true});}
