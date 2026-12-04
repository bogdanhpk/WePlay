'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=path.resolve(process.env.WEPLAY_APP_SOURCE||path.join(__dirname,'../app'));
const node=(text,attrs={})=>({textContent:text,getAttribute:key=>attrs[key]||null});
const link=(href,label)=>node(label,{href});
const film={querySelector(selector){
  if(selector==='a.item__title[href]')return link('/films/22-marvel-2025.html','Фильм Marvel');
  if(selector==='.item__title')return node('Фильм Marvel');
  if(selector==='.item__year')return node('2025');
  return null;
}};
function page(links,films=[],message=''){
  return{body:node(message),querySelector:()=>null,querySelectorAll:selector=>selector==='a[href]'?links:selector==='.item.expand-link'?films:[]};
}
const urls=new Map([
  ['https://sb.lordfilm5.pro/podborki/',page([link('/podborki/filmy-marvel/','Marvel'),link('/podborki/netflix/','Netflix'),link('/podborki/comedy/','Комедия'),link('/podborki/romcom/','Романтические комедии'),link('/podborki/empty/','Пустая подборка')])],
  ['https://lordfilm.vc/',page([link('/filmy-marvel/','Фильмы Marvel'),link('/serialy-netflix/','Сериалы Netflix'),link('/genres/komedii/','Комедии')])],
  ['https://lordfilm.vc/filmy-marvel/',page([],[film])],
  ['https://lordfilm.vc/serialy-netflix/',page([],[],'Ничего не найдено')],
  ['https://sb.lordfilm5.pro/podborki/empty/',page([],[],'Ничего не найдено')]
]);
const context={URL,URLSearchParams,AbortController,Event,Date,Promise,setTimeout,clearTimeout,console,
  localStorage:{getItem:()=>null,setItem:()=>{}},dispatchEvent:()=>{},
  WePlayNetwork:{request:async url=>{if(!urls.has(url))throw Error('Источник временно недоступен');return url;}},
  DOMParser:class{parseFromString(url){return urls.get(url);}}};
context.window=context;vm.createContext(context);
for(const name of ['catalog-union.js','catalog.js'])vm.runInContext(fs.readFileSync(path.join(source,name),'utf8'),context);
const api=context.WePlayCatalog;
const open=category=>api.api({action:'news',do:'list',category:category.id,page:1,limit:60,approve:1});

(async()=>{
  const {data:categories}=await api.api({action:'categories'});
  const collection=name=>categories.find(category=>category.name===name);
  for(const name of ['Фильмы Marvel','Netflix','Комедии'])assert.equal(collection(name)._categoryAlternatives.length,2);
  assert.ok(collection('Романтические комедии'));
  assert.deepEqual(Array.from(categories,category=>category.name),['Фильмы Marvel','Netflix','Комедии','Романтические комедии','Пустая подборка']);

  const marvel=collection('Фильмы Marvel'),list=await open(marvel);
  assert.deepEqual(Array.from(list.data.items,item=>item.title),['Фильм Marvel']);
  assert.equal(list.data.pagination.pages,1,'An unavailable duplicate does not invent an extra page');
  assert.equal(api.collectionIsEmpty(marvel),false);

  const netflix=collection('Netflix');await assert.rejects(open(netflix));
  assert.equal(api.collectionIsEmpty(netflix),false,'An unavailable source is not proof of an empty collection');
  const empty=collection('Пустая подборка');assert.equal(api.collectionIsEmpty(empty),false);
  await open(empty);assert.equal(api.collectionIsEmpty(empty),true);
  console.log('PASS: aliases share one tile and retain their sources, live films survive an unavailable duplicate, and only confirmed empty collections can be hidden');
})().catch(error=>{console.error(error);process.exitCode=1;});
