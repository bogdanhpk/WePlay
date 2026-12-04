'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const source=path.resolve(process.env.WEPLAY_APP_SOURCE||path.join(__dirname,'../app'));
const c={window:{}};vm.createContext(c);
for(const name of ['catalog-union','holiday-data'])vm.runInContext(fs.readFileSync(path.join(source,name+'.js'),'utf8'),c);
Object.assign(c,c.window);const records=new Map();
c.WePlayCatalog={remember(item){records.set(item.id,item);c.WePlayCatalogUnion.combine([item]);},find:id=>c.WePlayCatalogUnion.find(id),dedupe:items=>c.WePlayCatalogUnion.combine(items)};
vm.runInContext(fs.readFileSync(path.join(source,'holiday.js'),'utf8'),c);
const holiday=c.window.WePlayHoliday,films=c.WEPLAY_HOLIDAY_FILMS;
assert.equal(holiday.groups.length,8);assert.equal(films.length,72);
assert.equal(new Set(films.map(item=>item.id)).size,films.length);
for(const film of films){
 assert.match(film.id,/^lat-kp-[1-9]\d+$/);assert.equal(film._kind,'movie');assert.equal(film.id,'lat-kp-'+film.xfields.kinopoisk_id);
 assert.ok(film.xfields.original_title);assert.match(film.xfields.year,/^(19|20)\d{2}$/);
 assert.ok(film.xfields.backdrops.length);assert.ok(film.xfields.backdrops.every(url=>/^https:\/\/image\.tmdb\.org\/t\/p\/original\/[a-zA-Z0-9]+\.(jpg|png|webp)$/.test(url)));
 assert.ok(!film.xfields.image&&!film.xfields.poster,'No vertical art is seeded');
}
const byKey=new Map(films.map(item=>[item.key,item]));
const assignedKeys=holiday.groups.flatMap(group=>Array.from(group.films));
assert.equal(assignedKeys.length,films.length);
assert.equal(new Set(assignedKeys).size,films.length,'Each film belongs to one holiday shelf');
assert.equal(holiday.group('vibe').cover,'new-year-rate');
for(const group of holiday.groups){assert.ok(group.films.includes(group.cover));assert.ok(group.films.every(key=>byKey.has(key)),group.id);assert.ok(holiday.items(group.id).length>0);}
const displayed=holiday.groups.flatMap(group=>Array.from(holiday.items(group.id)));
assert.equal(displayed.length,films.length);
assert.equal(new Set(displayed.map(item=>item.id)).size,films.length,'Canonical cards appear exactly once across the holiday shelves');
for(const item of displayed){
 for(const field of ['kp_rating','imdb_rating']){
  assert.match(String(item.xfields[field]),/^(?:[1-9]\.\d|10\.0)$/,item.title+' must display '+field+' from bundled data');
 }
}
const additions={
 vibe:['41481','406141','41058','40955'],
 family:['1225587','1346357','1256757','4413103'],
 christmas:['4499386','1309329','1338020','1317'],
 cartoons:['5139392','63767','461716']
};
for(const [group,ids] of Object.entries(additions)){
 const listed=holiday.items(group).map(item=>item.xfields.kinopoisk_id);
 for(const id of ids){
  assert.ok(listed.includes(id),'Missing film '+id+' in '+group);
 }
}
const comedies=Array.from(holiday.items('comedy'),item=>item.id);
assert.ok(comedies.includes('lat-kp-484428')&&comedies.includes('lat-kp-975249'),'Both Daddy’s Home movies are included');
assert.equal(holiday.items('potter').length,8);assert.deepEqual(Array.from(holiday.items('potter'),item=>item.xfields.year),['2001','2002','2004','2005','2007','2009','2010','2011']);
assert.equal(holiday.items('home-alone').length,2);assert.equal(holiday.items('unknown').length,0);
for(const [id,kp] of [['christmas','5056'],['cartoons','391755'],['family','463577']]){
 assert.ok(holiday.items(id).some(item=>item.xfields.kinopoisk_id===kp),'Missing Jim Carrey holiday film in '+id+': '+kp);
}
const soviet=Array.from(holiday.items('soviet'));
assert.equal(soviet.length,19);assert.ok(soviet.every(item=>Number(item.xfields.year)<=1991),'Soviet shelf excludes later remakes and post-Soviet films');
for(const kp of ['43986','44386','45352','252037','45694','42866','256566'])assert.ok(soviet.some(item=>item.xfields.kinopoisk_id===kp),'Missing requested seasonal classic: '+kp);
assert.ok(soviet.some(item=>item.xfields.kinopoisk_id==='43890')&&soviet.some(item=>item.xfields.kinopoisk_id==='29818'),'The film and animated Snow Queen are different works');
// Accidental overlaps must stay with the higher-priority shelf.
holiday.group('vibe').films.push('daddy1');assert.ok(!Array.from(holiday.items('comedy'),item=>item.id).includes('lat-kp-484428'));holiday.group('vibe').films.pop();
holiday.group('vibe').films.push('home1');assert.ok(!holiday.items('vibe').some(item=>item.id==='lat-kp-8124'));holiday.group('vibe').films.pop();
console.log(JSON.stringify({result:'PASS',groups:holiday.groups.length,films:films.length,exclusiveComedies:comedies.length,checks:['unique verified identities and horizontal art','every film appears once across all shelves','all cards have bundled Kinopoisk and IMDb ratings','each cover belongs to its shelf','eight Potter films in release order','two Home Alone films','both Daddy’s Home films','higher-priority shelves win overlaps','unknown category is safe']}));
