'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = path.resolve(process.env.WEPLAY_APP_SOURCE || path.join(__dirname, '../app'));
const context = {WEPLAY_SETTINGS: {tmdbReadToken: ''}, localStorage: {getItem: () => null}};
context.window = context;
vm.createContext(context);
for (const name of ['catalog-union', 'catalog-web', 'tmdb-index', 'tmdb']) {
  vm.runInContext(fs.readFileSync(path.join(source, name + '.js'), 'utf8'), context);
}
const item = (title, year, kind = 'movie', ids = {}) => ({id: 'qa', title, _kind: kind, xfields: {year: String(year), ...ids}});
const lookup = value => Array.from(context.WePlayTMDB.indexedPreviews(value));
for (const [title, original, year, id, kp] of [
  ['Одесса', 'Odessa', 2019, '575359', '1176435'],
  ['Морской бой', 'Battleship', 2012, '44833', '466844'],
  ['Мужья в деле', 'Husbands in Action', 2026, '1451344'],
  ['Идеальные лжецы', 'Perfectos mentirosos', 2026, '1568060', '14325474']
]) {
  const card = item(title, year);
  const profile = item(original, year, 'movie', kp ? {kinopoisk_id: kp} : {tmdb_id: id});
  const art = context.WePlayTMDB.indexed(profile);
  assert.equal(art?.tmdbId, id, title);
  assert.equal(lookup(card)[0], art.background, title + ' uses one cover on both surfaces');
  assert.ok(lookup(card).length > 1, title + ' has an alternate horizontal image');
  assert.equal(lookup(item(title, year - 1)).length, 0, 'Different releases cannot borrow this cover');
}
for (const [title, year, frame] of [
  ['Руки Вверх! 2', 2026, '/dRYeSMvmzLPmQdftvaNcnpBwBBJ.jpg'],
  ['Цикл зверя', 2026, '/bgHW6AJl2SdKzxglvf9tshXbI84.jpg'],
  ['Маме снова 17', 2024, '/czqKvbsNqeQohU6pZhBpTHMkXYt.jpg']
]) {
  assert.ok(lookup(item(title, year)).some(url => url.endsWith(frame)), title);
  assert.equal(lookup(item(title, 1990)).length, 0, 'No cover from another release year');
  assert.equal(lookup(item(title, year, 'series')).length, 0, 'No film cover used for a series');
  assert.equal(lookup(item(title, year, 'movie', {tmdb_id: '999999999'})).length, 0, 'Conflicting IDs rejected');
}
assert.deepEqual(lookup(item('РУКИ ВВЕРХ! 2', 2026)), lookup(item('Руки вверх 2', 2026)));
assert.equal(lookup(item('Цикл зверя', '')).length, 0, 'Title alone is not enough without a year or ID');
assert.ok(lookup(item('Alternate localized name', 2026, 'movie', {tmdb_id: '1290418'})).length);
const dragon = item('Драконы Нью-Йорка', 2013, 'movie', {kinopoisk_id:'840642'});
assert.ok(lookup(dragon)[0].endsWith('/oXoww4LqozTF2MOJNyZnc9ioIP4.jpg'));
assert.deepEqual(lookup(dragon), lookup(item('Revenge of the Green Dragons', 2014, 'movie')));
assert.equal(lookup(item('Драконы Нью-Йорка', 2012, 'movie', {kinopoisk_id:'840642'})).length, 0);
assert.equal(lookup(item('Драконы Нью-Йорка', 2013, 'movie', {imdb_id:'tt99999999'})).length, 0);
assert.equal(lookup(item('Драконы Нью-Йорка', 2013, 'series')).length, 0);
const dragonLogos = Array.from(context.WePlayTMDB.indexedTitleLogos(dragon));
assert.ok(dragonLogos.length, 'The release alias resolves the film logo as well as its cover');
assert.deepEqual(dragonLogos, Array.from(context.WePlayTMDB.indexedTitleLogos(item('Revenge of the Green Dragons', 2014))));
assert.equal(context.WePlayTMDB.indexedTitleLogos(item('Драконы Нью-Йорка', 2013, 'series')).length, 0);
assert.equal(context.WePlayTMDB.indexedImdb(dragon), 'tt1396523');
assert.equal(context.WePlayTMDB.indexedImdb(item('Драконы Нью-Йорка', 2013, 'movie', {imdb_id:'tt99999999'})), '');
assert.ok(lookup(item('Возможная любовь', 2026, 'series')).length);
assert.ok(lookup(item('Непокой', 2025)).length);
assert.ok(lookup(item('Кейпоперши-охотницы на демонов', 2025)).length);
assert.ok(lookup(item('Точка кипения', 2026, 'movie', {kinopoisk_id:'12930513'})).length);
const bogatyri = item('Три богатыря. Ни дня без подвига 3', 2026);
assert.ok(lookup(bogatyri).some(url => url.startsWith('https://img-s.domkino.tv/')));
const original = context.WEPLAY_TMDB_INDEX.previews;
const sample = original.find(row => row.tmdbId === '1290418');
context.WEPLAY_TMDB_INDEX.previews = [sample, {...sample, ids: {tmdb: '999999998'}, tmdbId: '999999998'}];
assert.equal(lookup(item('Цикл зверя', 2026)).length, 0, 'Ambiguous title/year rejected');
assert.ok(lookup(item('Цикл зверя', 2026, 'movie', {tmdb_id: '1290418'})).length);
context.WEPLAY_TMDB_INDEX.previews = original;
const dragonsRow = original.find(row => row.kind === 'movie' && row.tmdbId === '286709');
const bogatyriRow = original.find(row => row.tmdbId === '1254758');
context.WEPLAY_TMDB_INDEX.previews = [dragonsRow,{...dragonsRow,year:'2013',ids:{tmdb:'999999998'},tmdbId:'999999998',frames:['/ExactYear.jpg']}];
assert.ok(lookup(item('Драконы Нью-Йорка', 2013))[0].endsWith('/ExactYear.jpg'), 'Same-year matches win over release aliases');
assert.deepEqual(lookup(dragon), Array.from(dragonsRow.frames, frame => 'https://image.tmdb.org/t/p/original'+frame), 'Known identity wins over a title-only match');
context.WEPLAY_TMDB_INDEX.previews = [{...bogatyriRow,externalFrames:[...bogatyriRow.externalFrames,'javascript:alert(1)','https://img-s.domkino.tv.test/2026-09-14/wrong.jpg']}];
assert.equal(lookup(bogatyri).length,2,'Only verified external image hosts and paths are accepted');
context.WEPLAY_TMDB_INDEX.previews = original;
// Cover-only seeds must become usable public metadata after the logo builder
// verifies their TMDB identity; otherwise profiles silently skip the new logos.
vm.runInContext(fs.readFileSync(path.join(source, 'holiday-data.js'), 'utf8'), context);
let holidayLogos = 0;
for (const film of context.WEPLAY_HOLIDAY_FILMS) {
  const expected = context.WEPLAY_TMDB_INDEX.entries.find(row => row.kind === 'movie' && row.art.tmdbId === film.xfields.tmdb_id);
  assert.ok(expected, 'Missing holiday metadata: ' + film.title);
  const art = context.WePlayTMDB.indexed(film);
  assert.ok(art, 'Public profile cannot read holiday metadata: ' + film.title);
  assert.equal(art.tmdbId, film.xfields.tmdb_id, 'Profile keeps the verified media identity');
  assert.deepEqual(Array.from(art.titleLogos || []), Array.from(expected.art.titleLogos || []), 'Profile sees every published title logo');
  if ((art.titleLogos || []).length) holidayLogos++;
}
assert.ok(holidayLogos > 0, 'Holiday profiles have public title logos without a personal token');
for (const [title,id] of [['Прыгуны','1327819'],['История игрушек 5','1084244']]) {
  assert.ok(context.WePlayTMDB.indexedTitleLogos(item(title,2026,'movie',{tmdb_id:id})).length, 'Public logo is available for '+title);
}
// Wide cover catalogs also carry compact, language-aware logos without a private token.
const logoSample = original.find(row => row.tmdbId === '1327819');
context.WEPLAY_TMDB_INDEX.previews = [{...logoSample, logoPaths: [['/FixtureNeutral.svg',null],['/FixtureEn.png','en'],['/FixtureRu.png','ru']]}];
const hoppers = item('Прыгуны', 2026, 'movie', {tmdb_id:'1327819'});
assert.deepEqual(Array.from(context.WePlayTMDB.indexedTitleLogos(hoppers), logo => logo.language), ['ru','en',null]);
assert.equal(context.WePlayTMDB.indexedTitleLogos(item('Прыгуны', 2000)).length, 0, 'No logo from another year');
assert.equal(context.WePlayTMDB.indexedTitleLogos(item('Прыгуны', 2026, 'series')).length, 0, 'No film logo used for a series');
assert.equal(context.WePlayTMDB.indexedTitleLogos(item('Прыгуны', 2026, 'movie', {tmdb_id:'999999999'})).length, 0, 'Conflicting logo IDs rejected');
context.WEPLAY_TMDB_INDEX.previews = [{...logoSample,logoPaths:[['javascript:bad','ru'],['/FixtureEn.png','en']]}];
assert.equal(context.WePlayTMDB.indexedTitleLogos(hoppers).length,1,'Unsafe logo paths are rejected');
context.WEPLAY_TMDB_INDEX.previews = original;
const start = performance.now();
let indexedLogos = 0;
for (const row of original) {
  assert.ok(Array.isArray(row.logoPaths) && Number.isFinite(row.logosCheckedAt), 'Check logo availability after adding a cover: '+row.kind+':'+row.tmdbId);
  const urls = lookup(item(row.names[0], row.year, row.kind, {tmdb_id: row.tmdbId}));
  assert.ok(urls.length, row.kind + ':' + row.tmdbId);
  assert.ok(urls.every(url => /^https:\/\/image\.tmdb\.org\/t\/p\/original\/[a-zA-Z0-9]+\.(jpg|png|webp)$/.test(url) || (row.externalFrames||[]).includes(url)));
  if ((row.logoPaths || []).length) {assert.ok(context.WePlayTMDB.indexedTitleLogos(item(row.names[0], row.year, row.kind, {tmdb_id: row.tmdbId})).length, 'Public title logo resolves by its verified ID');indexedLogos++;}
}
console.log(JSON.stringify({result: 'PASS',covers: original.length,indexedLogos,holidayProfiles: context.WEPLAY_HOLIDAY_FILMS.length,holidayLogos,lookupMs: Math.round(performance.now() - start),checks: ['keyless Russian and localized titles', 'wrong year/type/ID rejected', 'ambiguous matches rejected', 'all preview records resolve by verified ID', 'holiday profile logos resolve without a private token', 'compact public logos keep language priority and reject identity conflicts']}));
