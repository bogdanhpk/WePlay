'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),cp=require('node:child_process');
const tool=path.join(__dirname,'build-title-logos.cjs'),source=path.resolve(process.env.WEPLAY_APP_SOURCE||path.join(__dirname,'../app')),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'weplay-logo-builder-test-'));
try{
 fs.copyFileSync(path.join(source,'tmdb.js'),path.join(tmp,'tmdb.js'));
 const rows=[1,2,3].map(id=>({kind:'movie',year:'2026',names:['fixture '+id],ids:{tmdb:String(id)},tmdbId:String(id),frames:['/Frame'+id+'.jpg']}));
 const index={schema:1,entries:[{kind:'movie',year:'2026',names:['fixture 1'],ids:{tmdb:'1'},art:{tmdbId:'1'}}],previews:rows};
 fs.writeFileSync(path.join(tmp,'tmdb-index.js'),'window.WEPLAY_TMDB_INDEX = '+JSON.stringify(index)+';\n');
 const shim=path.join(tmp,'fetch.cjs'),requests=path.join(tmp,'requests.json');
 fs.writeFileSync(shim,`const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
 global.fetch=async(url,init)=>{const u=new URL(url);assert.equal(u.hostname,'api.themoviedb.org');assert.equal(init.headers.Authorization,'Bearer fixture.tmdb.read.token');assert.ok(!u.href.includes('fixture.tmdb.read.token'));const file=path.join(__dirname,'requests.json'),calls=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];calls.push(u.pathname);fs.writeFileSync(file,JSON.stringify(calls));const id=Number(u.pathname.split('/')[3]);if(process.env.LOGO_TEST_MODE==='unauthorized')return{status:401,ok:false};if(id===3)return{status:404,ok:false};return{status:200,ok:true,json:async()=>({id,logos:[{file_path:'/Ru'+id+'.png',iso_639_1:'ru',width:500,height:120},{file_path:'/OtherRu'+id+'.png',iso_639_1:'ru',width:500,height:120},{file_path:'/En'+id+'.png',iso_639_1:'en',width:500,height:120},{file_path:'/Neutral'+id+'.svg',iso_639_1:null,width:500,height:120}]})};};\n`);
 function run(mode,force){fs.writeFileSync(requests,'[]');return cp.spawnSync(process.execPath,['--require',shim,tool,'--source',tmp,...(force?['--force']:[])],{encoding:'utf8',env:{...process.env,WEPLAY_TMDB_READ_TOKEN:'fixture.tmdb.read.token',LOGO_TEST_MODE:mode},timeout:20000});}
 let result=run('ok');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(fs.readFileSync(requests)).length,3,'Full metadata and preview rows share one request per ID');
 const c={window:{}};vm.runInNewContext(fs.readFileSync(path.join(tmp,'tmdb-index.js'),'utf8'),c);const built=c.window.WEPLAY_TMDB_INDEX;
 assert.equal(built.entries[0].art.tmdbAPI,true);assert.equal(built.previews[0].logoPaths.length,3);assert.equal(built.previews[0].logoPaths[0][1],'ru');assert.ok(built.previews[0].logoPaths.every(p=>p[0].startsWith('/')));assert.equal(built.previews[2].logoPaths.length,0);assert.ok(built.previews[2].logosCheckedAt);
 assert.ok(!fs.readFileSync(path.join(tmp,'tmdb-index.js'),'utf8').includes('fixture.tmdb.read.token'));
 result=run('ok');assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(fs.readFileSync(requests)).length,0,'Fresh positive and negative results are reused');
 const before=fs.readFileSync(path.join(tmp,'tmdb-index.js'),'utf8');result=run('unauthorized',true);assert.notEqual(result.status,0);assert.equal(fs.readFileSync(path.join(tmp,'tmdb-index.js'),'utf8'),before,'Authorization failure preserves the previous public database');
 console.log(JSON.stringify({result:'PASS',checks:['all public preview records receive logos','one request per verified ID','compact Russian/English/neutral paths preserve priority','negative results and fresh logos are cached','credentials stay out of public data','authorization failure cannot replace the existing index']}));
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
