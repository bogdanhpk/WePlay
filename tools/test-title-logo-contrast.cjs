'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const c={window:{}};vm.runInNewContext(fs.readFileSync(path.join(process.env.WEPLAY_APP_SOURCE||path.join(__dirname,'../app'),'title-logo.js'),'utf8'),c);const prepare=c.window.WePlayTitleLogo.prepare;
function fixture(background){const width=40,height=20,pixels=new Uint8ClampedArray(width*height*4);if(background)for(let i=0;i<pixels.length;i+=4)pixels.set(background,i);return{width,height,pixels};}
function fill(f,x,y,w,h,rgba){for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)f.pixels.set(rgba,(row*f.width+col)*4);}
function prepareFixture(f){return prepare(f.pixels,f.width,f.height);}
const dark=fixture();fill(dark,4,4,8,12,[0,0,0,255]);fill(dark,20,4,8,12,[0,0,0,255]);fill(dark,30,9,4,4,[40,150,60,255]);
const alpha=Array.from(dark.pixels).filter((_,i)=>i%4===3),accent=Array.from(dark.pixels.slice((9*40+30)*4,(9*40+30)*4+4));
assert.equal(prepareFixture(dark).lightened,true);assert.ok(dark.pixels[(4*40+4)*4]>=240);assert.deepEqual(Array.from(dark.pixels.slice((9*40+30)*4,(9*40+30)*4+4)),accent,'Coloured decorations keep their original pixels');assert.deepEqual(Array.from(dark.pixels).filter((_,i)=>i%4===3),alpha,'Transparency is unchanged');
for(const color of [[255,255,255,255],[240,25,30,255],[15,170,75,255]]){const f=fixture();fill(f,4,4,8,12,color);fill(f,20,4,8,12,color);const before=Array.from(f.pixels);assert.equal(prepareFixture(f).lightened,false);assert.deepEqual(Array.from(f.pixels),before);}
const opaque=fixture([0,0,0,255]);fill(opaque,8,6,8,8,[255,255,255,255]);const original=Array.from(opaque.pixels);assert.equal(prepareFixture(opaque).lightened,false);assert.deepEqual(Array.from(opaque.pixels),original,'Opaque backplates are not recoloured');
const outline=fixture();fill(outline,4,4,24,12,[0,0,0,255]);fill(outline,6,5,20,10,[255,255,255,255]);assert.equal(prepareFixture(outline).lightened,false,'Dark outlines around white lettering are preserved');
const badge=fixture();fill(badge,2,2,34,10,[0,0,0,255]);fill(badge,6,6,4,2,[255,255,255,255]);fill(badge,20,6,4,2,[255,255,255,255]);fill(badge,8,16,20,2,[255,230,0,255]);const badgePixels=Array.from(badge.pixels);
assert.equal(prepareFixture(badge).lightened,false,'Small white lettering on a dark graphic must keep its internal contrast');assert.deepEqual(Array.from(badge.pixels),badgePixels,'Dark city silhouette, white lettering and coloured subtitle remain distinct');
const empty=fixture();assert.equal(prepareFixture(empty),null);
console.log(JSON.stringify({result:'PASS',checks:['black transparent lettering becomes readable','coloured accents and alpha are preserved','white and coloured logos stay unchanged','opaque backplates and contrasting outlines stay unchanged','small white lettering on dark graphics is preserved','empty artwork is rejected']}));
