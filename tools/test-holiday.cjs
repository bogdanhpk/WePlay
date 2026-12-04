'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const source=path.resolve(process.env.WEPLAY_APP_SOURCE||path.join(__dirname,'../app'));
const c={window:{}};vm.createContext(c);
for(const name of ['catalog-union','holiday-data'])vm.runInContext(fs.readFileSync(path.join(source,name+'.js'),'utf8'),c);
Object.assign(c,c.window);const records=new Map();
c.WePlayCatalog={remember(item){records.set(item.id,item);c.WePlayCatalogUnion.combine([item]);},find:id=>c.WePlayCatalogUnion.find(id),dedupe:items=>c.WePlayCatalogUnion.combine(items)};
vm.runInContext(fs.readFileSync(path.join(source,'holiday.js'),'utf8'),c);
const holiday=c.window.WePlayHoliday,films=c.WEPLAY_HOLIDAY_FILMS;
assert.equal(holiday.groups.length,8);assert.equal(films.length,57);
assert.equal(new Set(films.map(item=>item.id)).size,films.length);
for(const film of films){
 assert.match(film.id,/^lat-kp-[1-9]\d+$/);assert.equal(film._kind,'movie');assert.equal(film.id,'lat-kp-'+film.xfields.kinopoisk_id);
 assert.ok(film.xfields.original_title);assert.match(film.xfields.year,/^(19|20)\d{2}$/);
 assert.ok(film.xfields.backdrops.length);assert.ok(film.xfields.backdrops.every(url=>/^https:\/\/image\.tmdb\.org\/t\/p\/original\/[a-zA-Z0-9]+\.(jpg|png|webp)$/.test(url)));
 assert.ok(!film.xfields.image&&!film.xfields.poster,'No vertical art is seeded');
}
const byKey=new Map(films.map(item=>[item.key,item]));
for(const group of holiday.groups){assert.ok(byKey.has(group.cover));assert.ok(group.films.every(key=>byKey.has(key)),group.id);assert.ok(holiday.items(group.id).length>0);}
const comedies=Array.from(holiday.items('comedy'),item=>item.id),other=new Set(holiday.groups.filter(group=>group.id!=='comedy').flatMap(group=>Array.from(holiday.items(group.id),item=>item.id)));
assert.ok(comedies.every(id=>!other.has(id)),'Comedies never repeat other holiday shelves');
assert.ok(comedies.includes('lat-kp-484428')&&comedies.includes('lat-kp-975249'),'Both Daddy’s Home movies are included');
assert.equal(holiday.items('potter').length,8);assert.deepEqual(Array.from(holiday.items('potter'),item=>item.xfields.year),['2001','2002','2004','2005','2007','2009','2010','2011']);
assert.equal(holiday.items('home-alone').length,2);assert.equal(holiday.items('unknown').length,0);
for(const id of ['vibe','family']){const picks=Array.from(holiday.items(id));for(const kp of ['5056','391755','463577'])assert.ok(picks.some(item=>item.xfields.kinopoisk_id===kp),'Missing Jim Carrey holiday film in '+id+': '+kp);assert.equal(new Set(picks.map(item=>item.id)).size,picks.length,'No duplicate films inside a shelf');}
const soviet=Array.from(holiday.items('soviet'));
assert.equal(soviet.length,19);assert.ok(soviet.every(item=>Number(item.xfields.year)<=1991),'Soviet shelf excludes later remakes and post-Soviet films');
for(const kp of ['43986','44386','45352','252037','45694','42866','256566'])assert.ok(soviet.some(item=>item.xfields.kinopoisk_id===kp),'Missing requested seasonal classic: '+kp);
assert.ok(soviet.some(item=>item.xfields.kinopoisk_id==='43890')&&soviet.some(item=>item.xfields.kinopoisk_id==='29818'),'The film and animated Snow Queen are different works');
// Test the policy when a future edit moves a comedy into another holiday shelf.
holiday.group('vibe').films.push('daddy1');assert.ok(!Array.from(holiday.items('comedy'),item=>item.id).includes('lat-kp-484428'));holiday.group('vibe').films.pop();
console.log(JSON.stringify({result:'PASS',groups:holiday.groups.length,films:films.length,exclusiveComedies:comedies.length,checks:['unique verified identities and horizontal art','all category members exist','eight Potter films in release order','two Home Alone films','both Daddy’s Home films','comedies remain exclusive after future edits','unknown category is safe']}));
