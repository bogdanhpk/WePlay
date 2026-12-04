'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = path.resolve(process.env.WEPLAY_APP_SOURCE || path.join(__dirname, '../app'));
const requests = [];
const events = new Map();
function node(label = '') {
  const attributes = new Map();
  return {
    textContent: label, isConnected: true, firstElementChild: null,
    classList: {add() {}}, closest: () => null,
    setAttribute: (key, value) => attributes.set(key, value),
    removeAttribute: key => attributes.delete(key),
    getAttribute: key => attributes.get(key),
    appendChild(child) { this.firstElementChild = child; }
  };
}
function Image() {
  Object.assign(this, node(), {complete: false, naturalWidth: 0, naturalHeight: 0});
  Object.defineProperty(this, 'src', {set: url => requests.push({url, image: this})});
  const remove = this.removeAttribute;
  this.removeAttribute = key => { if (key === 'src') this.aborted = true; remove(key); };
}
const c = {
  Date, AbortController, URL, Image, setTimeout, clearTimeout, setInterval() {},
  navigator: {onLine: true}, localStorage: {getItem: () => null, setItem() {}},
  document: {hidden: false, addEventListener() {}},
  CustomEvent: class {constructor(type, options) {this.type = type; this.detail = options.detail;}},
  addEventListener: (key, listener) => events.set(key, [...(events.get(key) || []), listener]),
  dispatchEvent: event => { for (const listener of events.get(event.type) || []) listener(event); }
};
c.window = c;
vm.createContext(c);
for (const name of ['catalog-union','catalog-web','tmdb','network','artwork']) {
  vm.runInContext(fs.readFileSync(path.join(source, name + '.js'), 'utf8'), c);
}
c.WEPLAY_TMDB_INDEX = {schema: 1, entries: [], previews: [1, 2].map(id => ({
  kind: 'movie', year: '2026', names: ['sample '+id], ids: {tmdb: String(id)}, tmdbId: String(id),
  frames: [], logoPaths: [['/Logo'+id+'.png', 'en']]
}))};
const item = id => ({id: 'sample-'+id, title: 'Sample '+id, _kind: 'movie', xfields: {year: '2026', tmdb_id: String(id)}});
const flush = () => new Promise(resolve => setImmediate(resolve));

async function main() {
  c.WePlayNetwork.setPlayback(true);
  const firstHeading = node('Sample 1');
  const closeFirst = c.WePlayArtwork.attachPlayerTitle(firstHeading,item(1));
  await flush();
  assert.equal(firstHeading.textContent,'Sample 1');
  assert.equal(requests.length,0,'The cold logo must wait until playback has started');
  closeFirst.loadAfterStart();
  await flush();
  assert.equal(requests.length,1);
  assert.match(requests[0].url,/Logo1\.png/);
  assert.equal(c.WePlayNetwork.isPlayback(),true);
  const logo = requests[0].image;
  Object.assign(logo,{complete:true,naturalWidth:1600,naturalHeight:700});
  logo.onload();
  await flush();
  assert.equal(firstHeading.firstElementChild,logo);
  assert.equal(firstHeading.getAttribute('aria-label'),'Sample 1');
  closeFirst();

  const warmHeading = node('Sample 1');
  const closeWarm = c.WePlayArtwork.attachPlayerTitle(warmHeading,item(1));
  closeWarm.loadAfterStart();
  await flush();
  assert.equal(requests.length,1,'A decoded logo must not be downloaded twice');
  assert.equal(warmHeading.firstElementChild,logo);
  closeWarm();

  const exitedHeading = node('Sample 2');
  const exit = c.WePlayArtwork.attachPlayerTitle(exitedHeading,item(2));
  exit.loadAfterStart();
  await flush();
  assert.equal(requests.length,2);
  exit();
  await flush();
  assert.ok(requests[1].image.aborted,'Closing the player cancels its pending logo');
  assert.equal(exitedHeading.firstElementChild,null);

  const plainHeading = node('Sample 3');
  const closePlain = c.WePlayArtwork.attachPlayerTitle(plainHeading,item(3));
  closePlain.loadAfterStart();
  await flush();
  assert.equal(plainHeading.textContent,'Sample 3');
  assert.equal(requests.length,2,'A title without candidates keeps the text');
  closePlain();
  console.log(JSON.stringify({result:'PASS',checks:['cold logo waits for video','decoded logo is reused','closing cancels the request','text remains if no logo exists']}));
}
main().catch(error => {console.error(error);process.exitCode = 1;});
