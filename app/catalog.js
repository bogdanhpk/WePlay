/* Public catalog pages are parsed as data. Website scripts are never executed. */
(function(){
  'use strict';
  var sources=[{id:'primary',name:'lord.kim',base:'https://lord.kim/',legacy:true,note:'Домен недоступен. Сохранённые карточки используют другие источники.'},
    {id:'sb',name:'sb.lordfilm5.pro',base:'https://sb.lordfilm5.pro/',legacy:true,note:'Зеркало не открывает карточки. Сохранённые карточки используют другие источники.'},
    {id:'movie',name:'lordfilm.movie',base:'https://lordfilm.movie/',layout:'slug'},
    {id:'lat',name:'lordfilm26-kino40.lat',base:'https://lordfilm26-kino40.lat/',mirrors:['https://lordfilm26-kino11.lat/'],layout:'media',searchPublisher:'2070'},
    {id:'pub',name:'lordfilms.pub',base:'https://lordfilms.pub/'},{id:'vc',name:'lordfilm.vc',base:'https://lordfilm.vc/',layout:'re'},
    {id:'st',name:'lordfilm.st',base:'https://lordfilm.st/',pending:true,note:'Сайт ограничивает автоматическое подключение'}];
  var union=window.WePlayCatalogUnion,feeds={},categoryGroups={};
  var collectionNames=Object.create(null),EMPTY_COLLECTION_TTL=15*60*1000;
  [
    ['Фильмы Marvel','Marvel','Марвел','Фильмы Марвел','Фильмы по комиксам Marvel'],
    ['Netflix','Сериалы Netflix','Нетфликс','Сериалы Нетфликс'],
    ['Hulu','Хулу','Сериалы Hulu'],['Apple TV+','Apple TV','Сериалы Apple TV+','Сериалы Apple TV'],
    ['Сериалы и фильмы HBO','HBO','Сериалы HBO','Фильмы и сериалы HBO'],
    ['Фильмы DC','DC','DC Comics','Фильмы по DC комиксам','Фильмы по комиксам DC'],
    ['Биография','Биографические','Биографический'],['Боевики','Боевик'],['Вестерны','Вестерн'],
    ['Военные','Военный'],['Документальные','Документальный','Докумен-ые'],['Детективы','Детектив'],
    ['Детские','Детский'],['Драмы','Драма'],['Исторические','Исторический','История'],
    ['Комедии','Комедия'],['Мелодрамы','Мелодрама'],['Семейные','Семейный'],
    ['Спорт','Cпорт','Спортивные','Фильмы про спорт'],['Триллеры','Триллер']
  ].forEach(function(labels){labels.forEach(function(label){collectionNames[union.normal(label)]=labels[0];});});
  var playerPending={},kindPending={},seasonPending={},seasonCache={},detailPending={},detailChecked={},qualityCache={};
  var mode='auto',active=null,selecting=null,epoch=0,offline=false,index={},paths={},memory={},pending={},stored={},health={},checked={};
  var STORE='lord.catalog-cache.v1',MODE='lord.catalog-mode.v1',LAST='lord.catalog-last.v1';
  try{var disk=JSON.parse(localStorage.getItem(STORE)||'{}');stored=disk.entries||{};}catch(ignore){}
  // Catalogs and playback always share all available sources, including after an upgrade.
  try{localStorage.setItem(MODE,'auto');localStorage.setItem('lord.catalog-union.v1','1');}catch(ignore){}
  function source(id){return sources.filter(function(s){return s.id===id;})[0];}
  function ready(s){return s&&!s.pending;}
  function enabled(s){return ready(s)&&!s.legacy;}
  function validId(id){return /^\d+$/.test(String(id))&&Number(id)>0||/^lat-kp-[1-9]\d{0,11}$/.test(String(id))||sources.some(function(s){return s.id!=='primary'&&new RegExp('^'+s.id+'-\\d+$').test(String(id));});}
  function notify(){window.dispatchEvent(new Event('catalogchange'));}
  function text(node){return node?(node.getAttribute&&node.getAttribute('content')||node.textContent||'').replace(/\s+/g,' ').trim():'';}
  function get(root,selector){return text(root.querySelector(selector));}
  function list(root,selector){return Array.prototype.slice.call(root.querySelectorAll(selector));}
  function url(raw,base){try{var u=new URL(raw,base);return /^https?:$/.test(u.protocol)?u.href:'';}catch(ignore){return '';}}
  function catalogImage(node,base){if(!node)return'';var found='';['data-src','data-original','data-lazy-src','src','content'].some(function(key){var raw=node.getAttribute(key);if(!raw||/^(?:data|blob):/i.test(raw)||/(?:no[-_]?(?:image|poster|photo)|placeholder|spacer|blank|loading)[^/]*\.(?:gif|png|jpg|webp)/i.test(raw))return false;found=url(raw,base);return !!found;});return found;}
  function catalogBackdrop(doc,base,poster){
    return list(doc,'meta[property="og:image"],meta[property="og:image:url"],meta[name="twitter:image"],[itemprop="thumbnailUrl"],.screenshots img,.screens-list img,.page__screen img').map(function(node){
      return catalogImage(node,base);
    }).filter(function(image,index,all){return image&&image!==poster&&all.indexOf(image)===index;}).slice(0,5);
  }
  function pageURL(raw,s){
    var rawURL=url(raw,s.base);if(!rawURL)return'';var candidate=new URL(rawURL),base=new URL(s.base);
    if(s.layout==='slug'&&(candidate.protocol!=='https:'||candidate.username||candidate.password||candidate.port))return'';
    if(candidate.hostname===base.hostname)return rawURL;
    if(s.id==='sb'&&candidate.hostname==='sn.lordfilm5.pro'&&candidate.protocol==='https:'&&!candidate.username&&!candidate.password&&!candidate.port)return rawURL;
    // Numbered mirrors share the same catalog IDs. Use the configured origin for their public pages.
    if(s.layout==='media'&&/^lordfilm26-kino\d+\.lat$/.test(base.hostname)&&/^lordfilm26-kino\d+\.lat$/.test(candidate.hostname)&&/^\/\d+\/?$/.test(candidate.pathname)&&!candidate.username&&!candidate.password&&!candidate.port)return new URL(candidate.pathname,s.base).href;
    return'';
  }
  function remember(item){if(item&&item.id){
    var expanded=String(item.id).match(/^lat-kp-([1-9]\d{0,11})$/),x=union.fields(item);
    if(expanded&&(!x.kinopoisk_id||String(x.kinopoisk_id)===expanded[1]))item=Object.assign({},item,{_source:'lat',_expanded:true,_detail:true,_video:{publisher:source('lat').searchPublisher,titleId:expanded[1],aggregator:'kp'},xfields:Object.assign({},x,{kinopoisk_id:expanded[1],film:'https://plapi.cdnvideohub.com/api/v1/player/sv/playlist'})});
    if(item._categoryAlternatives){categoryGroups[String(item.id)]=item._categoryAlternatives;item._categoryAlternatives.forEach(remember);}if(item._alternatives&&item._alternatives.length)item._alternatives.forEach(remember);else {
      // Continue-watching cards contain only display metadata. Keep the source locator
      // and loaded player data when such a card is rendered after a full catalog record.
      item=union.mergeRecord(index[String(item.id)]||union.record(item.id),item);
      index[String(item.id)]=item;
    }if(item._categoryURL)paths[String(item.id)]=item._categoryURL;if(item.title)union.combine([item]);
  }}
  function register(j){var d=j&&j.data;if(Array.isArray(d))d.forEach(remember);else if(d&&Array.isArray(d.items))d.items.forEach(remember);else if(d&&d.id)remember(d);return j;}
  Object.keys(stored).forEach(function(k){register(stored[k].data);});
  function key(params){return Object.keys(params).sort().filter(function(k){return params[k]!==undefined&&params[k]!==null;}).map(function(k){return k+'='+String(params[k]);}).join('&');}
  function persist(k,data){
    stored[k]={at:Date.now(),data:data};var keys=Object.keys(stored).sort(function(a,b){return stored[a].at-stored[b].at;});
    function evict(){var at=keys.findIndex(function(key){return !/^(?:all|home)\|action=/.test(key)||key.indexOf('limit=18')<0||key.indexOf('page=1')<0;});delete stored[keys.splice(at<0?0:at,1)[0]];}
    while(keys.length>24)evict();
    try{var value=JSON.stringify({entries:stored});while(value.length>400000&&keys.length>1){evict();value=JSON.stringify({entries:stored});}localStorage.setItem(STORE,value);}catch(ignore){}
  }
  function fetchData(raw,json,credentials,timeout,reload,media){
    var cacheKey=(json?'json:':'html:')+raw,cached=memory[cacheKey];
    if(!reload&&cached&&Date.now()-cached.at<60000)return Promise.resolve(cached.data);
    var requestKey=cacheKey+(media?'|media':'|background');if(pending[requestKey])return pending[requestKey];
    pending[requestKey]=WePlayNetwork.request(raw,{credentials:credentials||'omit',cache:reload?'no-cache':'default'},{json:json,timeout:timeout||12000,media:media}).then(function(data){memory[cacheKey]={at:Date.now(),data:data};return data;}).catch(function(e){throw new Error(e.name==='AbortError'?'Сайт не ответил вовремя.':'Не удалось подключиться к источнику.');}).finally(function(){delete pending[requestKey];});
    return pending[requestKey];
  }
  function searchFetch(raw,json,credentials,options){
    var signal=options.signal,remaining=options.deadline-Date.now();if(signal&&signal.aborted)return Promise.reject(Object.assign(new Error('Поиск отменён'),{name:'AbortError'}));if(remaining<=0)return Promise.reject(new Error('Источник не ответил вовремя.'));
    return WePlayNetwork.request(raw,{credentials:credentials||'omit'},{json:json,timeout:Math.min(remaining,3000),signal:signal,media:options.media}).catch(function(){if(signal&&signal.aborted)throw Object.assign(new Error('Поиск отменён'),{name:'AbortError'});throw new Error('Не удалось подключиться к источнику.');});
  }
  function publicCatalogSearch(raw,query,csrf,options){
    var budget=(options&&options.deadline||Date.now()+15000)-Date.now();
    return WePlayNetwork.run(function(signal){
    var remaining=budget;
    if(remaining<=0)return Promise.reject(new Error('Источник не ответил вовремя.'));
    if(signal&&signal.aborted)return Promise.reject(Object.assign(new Error('Поиск отменён'),{name:'AbortError'}));
    var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},Math.min(remaining,25000));
    function cancel(){controller.abort();}if(signal)signal.addEventListener('abort',cancel);
    var fields={query:query,csrf:csrf},adapter=window.WePlayAndroid||window.WePlayWebOS,request={signal:controller.signal};
    return Promise.resolve().then(function(){
      return adapter&&adapter.catalogSearch?adapter.catalogSearch(raw,fields,request):fetch(raw,{method:'POST',credentials:'include',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8'},body:new URLSearchParams({action:'search',query:query,csrf:csrf}).toString(),signal:controller.signal});
    }).then(function(response){if(!response.ok)throw new Error('Расширенный каталог не ответил.');return response.json();}).then(function(data){if(!data||!data.ok||!Array.isArray(data.items))throw new Error('Расширенный каталог не ответил.');return data.items;}).finally(function(){clearTimeout(timer);if(signal)signal.removeEventListener('abort',cancel);});
    },{signal:options&&options.signal,media:options&&options.media});
  }

  function documentAt(raw,s,timeout,options){
    function read(address){
      return (options&&options.deadline&&!options.reload?searchFetch(address,false,'include',options):fetchData(address,false,'include',timeout||8000,options&&options.reload,options&&options.media)).then(function(html){
        if(s.layout==='media'&&/^\/\d+\/?$/.test(new URL(address).pathname))delete memory['html:'+address];
        return new DOMParser().parseFromString(html,'text/html');
      });
    }
    if(!s.mirrors)return read(raw);
    var requested=new URL(raw),origins=[s.base].concat(s.mirrors);
    if(requested.protocol!=='https:'||requested.username||requested.password||requested.port||!/^lordfilm26-kino\d+\.lat$/.test(requested.hostname))return read(raw);
    var targets=origins.map(function(origin){
      var target=new URL(origin);target.pathname=requested.pathname;target.search=requested.search;return target.href;
    });
    function next(index){
      return read(targets[index]).catch(function(error){
        if(index+1>=targets.length||options&&options.signal&&options.signal.aborted)throw error;
        return next(index+1);
      });
    }
    return next(0);
  }
  function webHelpers(options){var stamp=epoch;return{documentAt:function(raw,s,timeout){return documentAt(raw,s,timeout,options);},catalogSearch:function(raw,query,csrf){return publicCatalogSearch(raw,query,csrf,options);},get:get,list:list,text:text,url:url,imageURL:catalogImage,backdropURL:catalogBackdrop,pageURL:pageURL,remember:remember,search:!!options&&!!options.deadline&&!options.reload,current:function(){return stamp===epoch&&!(options&&options.signal&&options.signal.aborted);},lookup:function(id){return index[String(id)];}};}
  function original(params,options){
    if(!window.WEPLAY_SETTINGS||!WEPLAY_SETTINGS.apiToken)return Promise.reject(new Error('Основной каталог недоступен без ключа.'));
    var q=Object.keys(params).filter(function(k){return params[k]!==undefined&&params[k]!==null;}).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(params[k]);});q.push('token='+encodeURIComponent(WEPLAY_SETTINGS.apiToken));
    var raw=sources[0].base+'api.php?'+q.join('&');return (options&&options.deadline&&!options.reload?searchFetch(raw,true,'omit',options):fetchData(raw,true,'omit',8000,options&&options.reload,options&&options.media)).then(function(j){if(!j||j.success===false||!j.data)throw new Error('Основной каталог недоступен.');return j;});
  }
  function card(node,s){
    var a=node.querySelector(s.id==='sb'?'a.th-in[href]':'a.item__title[href]');if(!a)return null;
    var href=pageURL(a.getAttribute('href'),s);if(!href)return null;
    var pathname=new URL(href).pathname,slug=s.layout==='slug',match=pathname.match(/\/(\d+)-[^/]+\.html$/),id=slug?union.moviePageId(pathname):match&&match[1];if(!id)return null;
    var img=node.querySelector('img'),year=get(node,s.id==='sb'?'.th-series':'.item__year').match(/(?:19|20)\d{2}/),title=get(node,s.id==='sb'?'.th-title':'.item__title');if(!title)title=img&&img.getAttribute('alt')||'';
    if(!year&&s.layout==='re')year=new URL(href).pathname.match(/(?:19|20)\d{2}(?=\.html$)/);
    var item={id:s.id+'-'+id,title:title,_source:s.id,_url:href,xfields:{image:catalogImage(img,s.base),year:year?year[0]:'',kp_rating:get(node,s.id==='sb'?'.th-rate-kp span':'.item__rates-item.kp'),imdb_rating:get(node,s.id==='sb'?'.th-rate-imdb span':'.item__rates-item.imdb')}};
    if(slug)item._kind=/^\/(?:series|multseries)\//i.test(pathname)?'series':'movie';
    else if(/сезон|серия|серии/i.test(s.id==='sb'?get(node,'.th-series'):get(node,'.item__series')+' '+get(node,'.item__year')))item._kind='series';
    return item;
  }
  function cards(doc,s,popular){
    var root=s.layout==='re'&&popular?doc.querySelector('#top-carou')||doc:s.id==='sb'||s.layout==='re'?doc.querySelector('#dle-content')||doc:doc.querySelector('#grid-items')||doc;
    var nodes=list(root,s.id==='sb'?'.th-item':'.item.expand-link'),seen={},items=[];
    nodes.forEach(function(n){var item=card(n,s);if(item&&!seen[item.id]){seen[item.id]=true;items.push(item);}});return items;
  }
  function categoryPath(s,category){
    if(paths[String(category)])return paths[String(category)];
    if(s.layout==='slug')return{219:'/',106:'/film/',13:'/series/',109:'/multfilm/',36:'/multseries/'}[category]||'/film/';
    if(s.layout==='media')return{219:'/',106:'/films/',13:'/serialy/',109:'/multfilmy/',36:'/multserialy/',38:'/'}[category]||'/films/';
    if(s.layout==='re')return{219:'/',106:'/films/',13:'/serials/',109:'/multfilmy/',36:'/multserialy/',38:'/'}[category]||'/films/';
    var map=s.id==='sb'?{219:'/top50/',106:'/filmy/',13:'/serialy/',109:'/mult/',36:'/mult/',38:'/podborki/'}:{219:'/top-100.html',106:'/filmy/',13:'/zarubezhnye-serialy/',109:'/multfilmy/',36:'/multfilmy/',38:'/'};
    return map[category]||'/';
  }
  function listing(s,params,options){
    var page=Number(params.page)||1,path=categoryPath(s,params.category),target;
    if(params.search){var q=new URLSearchParams({do:'search',subaction:'search',story:String(params.search)});if(s.layout!=='media'&&(!options||options.titleOnly!==false)){q.set('titleonly','3');q.set('full_search','1');}if(page>1){q.set('search_start',String(page));if(s.id==='sb')q.set('result_from',String((page-1)*30+1));}target=s.base+'index.php?'+q.toString();}
    else{target=url(path,s.base);if(page>1){if(/\.html$/.test(target))throw new Error('Все фильмы этой подборки уже загружены.');target=target.replace(/\/$/,'')+'/page/'+page+'/';}}
    return documentAt(target,s,null,options).then(function(doc){
      var rows=s.layout==='media'?WePlayWebCatalog.listing(doc,s,params,webHelpers(options)):Promise.resolve(cards(doc,s,Number(params.category)===219&&!params.search));return rows.then(function(items){var pages=page,partial=!!items._partial,retryPage=!!items._retry;
      if(params.search)list(doc,'[onclick],a[href]').forEach(function(a){var action=a.getAttribute('onclick')||'',href=a.getAttribute('href')||'',m=action.match(/\blist_submit\(\s*(\d+)\s*\)/)||href.match(/[?&]search_start=(\d+)/);if(m)pages=Math.max(pages,Number(m[1]));});
      else if(!((s.layout==='media'||s.layout==='re')&&Number(params.category)===219))list(doc,'a[href]').forEach(function(a){var m=(a.getAttribute('href')||'').match(/\/page\/(\d+)(?:\/|\?|$)/);if(m)pages=Math.max(pages,Number(m[1]));});
      var empty=/поиск по сайту не дал|ничего не найдено|не найдено|по вашему запросу/i.test(text(doc.body));
      if(!items.length&&!empty)throw new Error('Не удалось прочитать раздел сайта.');
      if((s.layout==='media'||s.layout==='re')&&!params.search){var expected=Number(params.category)===106||Number(params.category)===109?'movie':Number(params.category)===13||Number(params.category)===36?'series':null;if(expected)items=items.filter(function(item){return !union.kind(item)||union.kind(item)===expected;}).map(function(item){item._kindHint=expected;return item;});}
      items.forEach(function(item){if(Number(params.category)===13||Number(params.category)===36)item._kindHint='series';else if(Number(params.category)===106)item._kindHint='movie';});
      return {success:true,data:{items:items,pagination:{page:page,pages:pages,total:null},partial:partial,retryPage:retryPage}};});
    });
  }
  function fact(doc,label){var value='';list(doc,'.flist li,.lfs-fact,.page__list li').some(function(row){var first=row.firstElementChild;if(first&&text(first).toLowerCase().indexOf(label.toLowerCase())===0){value=text(row).slice(text(first).length).replace(/^\s*:\s*/,'').trim();return true;}return false;});return value;}
  function slugPlayerURL(doc,base){
    var player=doc.querySelector('video-player[data-title-id][data-aggregator="kp"]');
    var titleId=player&&player.getAttribute('data-title-id'),address='';
    function accept(raw){
      var candidate=url(String(raw||'').replace(/&amp;/g,'&'),base);
      var match=candidate.match(/^https:\/\/api\.embf\.net\/embed\/kp\/([1-9]\d*)(?:\?|$)/i);
      if(!match||titleId&&match[1]!==titleId)return false;
      address=candidate;return true;
    }
    if(list(doc,'iframe[src],iframe[data-src]').some(function(frame){return accept(frame.getAttribute('data-src')||frame.getAttribute('src'));}))return address;
    // The catalog declares the alternate player in an HTML comment on some profiles.
    // Read the URL as data and require the same title as the visible player.
    if(!titleId||!doc.createTreeWalker)return'';
    var comments=doc.createTreeWalker(doc,128,null,false);
    for(var comment;(comment=comments.nextNode());){
      var frame=comment.nodeValue.match(/<iframe\b[^>]*\s(?:data-)?src\s*=\s*["']([^"']+)["']/i);
      if(frame&&accept(frame[1]))return address;
    }
    return'';
  }
  function detail(s,id,options){
    var known=index[String(id)]||union.record(id);if(known&&known._expanded)return Promise.resolve({success:true,data:known});
    // Older local history deliberately omitted playback URLs. Recover the public
    // catalog page from its stable source ID instead of treating it as unavailable.
    if(known&&!known._url){var match=String(id).match(new RegExp('^'+s.id+'-([1-9]\\d*)$'));if(match&&s.id!=='primary'){known=Object.assign({},known,{_url:new URL(s.layout==='media'?'/'+match[1]:'/index.php?newsid='+match[1],s.base).href});index[String(id)]=known;}}
    if(!known||!known._url)throw new Error('Откройте фильм из каталога или поиска заново.');
    if(s.layout==='media')return WePlayWebCatalog.detail(known,s,webHelpers(options)).then(function(item){remember(item);return{success:true,data:item};});
    return documentAt(known._url,s,null,options).then(function(doc){
      var item={id:id,title:known.title,_source:s.id,_url:known._url,_kind:known._kind,_kindHint:WePlayWebCatalog.breadcrumbKind(doc)||known._kindHint,_detail:true,xfields:Object.assign({},known.xfields)},x=item.xfields;
      var titleNode=doc.querySelector('h1');if(titleNode){var title=titleNode.cloneNode(true);list(title,'small').forEach(function(n){n.remove();});item.title=text(title).replace(/\s*\((?:фильм\s*)?\d{4}\).*$/i,'').replace(/\s+смотреть онлайн.*$/i,'').trim();}
      if(s.layout==='re')item.title=WePlayWebCatalog.cleanTitle(item.title);
      item.full_story=get(doc,s.id==='sb'?'.fdesc [itemprop="description"],.fdesc':'.lfs-intro__text,.page__text .full-text');
      var image=doc.querySelector(s.id==='sb'?'.fposter img':'.lfs-poster img,.page__poster img');x.image=catalogImage(image,s.base)||x.image;
      var backdrops=catalogBackdrop(doc,known._url,x.image);if(backdrops.length)x.backdrops=backdrops;
      item._backdropParsed=2;
      x.year=fact(doc,'Год')||x.year;x.strana=fact(doc,'Страна');x.janre=s.id==='sb'?get(doc,'[itemprop="genre"]'):fact(doc,'Жанр');x.original_title=WePlayWebCatalog.originalTitle(doc,item.title,x.year)||x.original_title||'';
      x.quality=fact(doc,'Качество');x.director=get(doc,'[itemprop="director"]')||fact(doc,'Режиссёр');x.rolax=get(doc,'[itemprop="actors"]')||fact(doc,'В ролях');x.postproduction=fact(doc,'Перевод');
      var runtime=doc.querySelector('[itemprop="duration"]');x.duration=runtime&&(runtime.getAttribute('content')||runtime.getAttribute('datetime')||text(runtime))||fact(doc,'Продолжительность')||fact(doc,'Длительность')||fact(doc,'Время')||x.duration||'';
      x.season_count=fact(doc,'Количество сезонов')||fact(doc,'Сезонов')||x.season_count||'';x.series_status=fact(doc,'Статус сериала')||fact(doc,'Статус')||x.series_status||'';
      if(s.layout==='re'||s.layout==='slug'){x.kp_rating=get(doc,'.page__list-rates-item.kp')||x.kp_rating;x.imdb_rating=get(doc,'.page__list-rates-item.imdb')||x.imdb_rating;x.director=x.director||fact(doc,'Режиссер');x.postproduction=x.postproduction||fact(doc,'Доступные озвучки');}
      var slugPlayer='';
      if(s.layout==='slug'){
        var metadata=WePlayWebCatalog.structured(doc),path=new URL(known._url).pathname;
        if(/^\/(?:series|multseries)\//i.test(path)||metadata['@type']==='TVSeries')item._kind='series';
        else if(/^\/(?:film|multfilm)\//i.test(path)||metadata['@type']==='Movie')item._kind='movie';
        item.full_story=metadata.description||get(doc,'.page__text')||item.full_story;
        var release=String(metadata.datePublished||get(doc,'.page__info .years')).match(/(?:19|20)\d{2}/);if(release)x.year=release[0];
        x.strana=list(doc,'.page__info .countries').map(text).join(', ')||x.strana;
        x.janre=list(doc,'.page__info .genres').map(text).join(', ')||x.janre;
        x.duration=metadata.duration||x.duration;
        x.season_count=metadata.numberOfSeasons||x.season_count;
        slugPlayer=slugPlayerURL(doc,s.base);
        if(slugPlayer)x.kinopoisk_id=new URL(slugPlayer).pathname.split('/').pop();
      }
      if(s.id==='sb'){
        x.kp_rating=get(doc,'.frate-kp span')||x.kp_rating;x.imdb_rating=get(doc,'.frate-imdb span')||x.imdb_rating;
        var iframe=list(doc,'.fplayer iframe[src],iframe[src]').filter(function(e){return /\/embed\/(?:movie|series)\//.test(e.getAttribute('src')||'')&&!/youtube/.test(e.getAttribute('src'));})[0];
        x.film=iframe?url(iframe.getAttribute('src'),s.base):'';
      }else if(slugPlayer)x.film=slugPlayer;
      else{
        var player=doc.querySelector('video-player[data-title-id][data-publisher-id]');
        if(player){item._video={titleId:player.getAttribute('data-title-id'),publisher:player.getAttribute('data-publisher-id'),aggregator:player.getAttribute('data-aggregator')||'kp'};x.film='https://plapi.cdnvideohub.com/api/v1/player/sv/playlist';}
        else {var frame=list(doc,'iframe[src]').filter(function(e){return /\/embed\/(?:movie|series)\//.test(e.getAttribute('src')||'');})[0];x.film=frame?url(frame.getAttribute('src'),s.base):'';}
      }
      var kp=doc.querySelector('a[href*="kinopoisk.ru/film/"],a[href*="kinopoisk.ru/series/"]'),imdb=doc.querySelector('a[href*="imdb.com/title/tt"]');if(kp)x.kinopoisk_url=kp.getAttribute('href');if(imdb)x.imdb_url=imdb.getAttribute('href');remember(item);return {success:true,data:item};
    });
  }
  function collections(s){
    if(s.layout==='media'||s.layout==='slug')return Promise.resolve({success:true,data:[]});
    return documentAt(url(s.id==='sb'?'/podborki/':'/',s.base),s).then(function(doc){var seen={},items=[];
      list(doc,'a[href]').forEach(function(a){var href=pageURL(a.getAttribute('href'),s),label=text(a);if(!href||label.length<3)return;
        var path=new URL(href).pathname,include=s.id==='sb'?/^\/podborki\/[^/]+\/$/.test(path):s.layout==='re'?/^\/(?:genres\/[^/]+|filmy-marvel|serialy-netflix)\/$/.test(path):/^\/(?:filmy|zarubezhnye-serialy)\/[^/]+\/$/.test(path);
        if(!include||seen[path])return;seen[path]=true;var hash=0;for(var i=0;i<path.length;i++)hash=((hash<<5)-hash+path.charCodeAt(i))|0;
        var c={id:s.id+'cat-'+Math.abs(hash),parentid:38,name:label,_source:s.id,_categoryURL:path};remember(c);items.push(c);
      });if(!items.length)throw new Error('Подборки на этом сайте пока недоступны.');return{success:true,data:items};
    });
  }
  function probe(s){
    if(!ready(s))return Promise.reject(new Error(s.note||'Каталог пока не подключён.'));
    var p=s.id==='primary'?original({action:'categories'}):documentAt(s.base,s).then(function(doc){if(s.layout==='media'?!WePlayWebCatalog.present(doc):!cards(doc,s).length)throw new Error('Каталог не найден.');});
    return p.then(function(){health[s.id]='available';checked[s.id]=Date.now();notify();return s;},function(e){health[s.id]='unavailable';checked[s.id]=Date.now();notify();throw e;});
  }
  function use(s){active=s;offline=false;try{localStorage.setItem(LAST,s.id);}catch(ignore){}notify();return s;}
  function select(){
    if(active)return Promise.resolve(active);if(selecting)return selecting;
    var revision=epoch,order=mode==='auto'?sources.filter(enabled):[source(mode)],last;
    if(mode==='auto'){try{last=localStorage.getItem(LAST);}catch(ignore){}if(last&&last!=='primary')order=order.filter(function(s){return s.id===last;}).concat(order.filter(function(s){return s.id!==last;}));}
    function next(i){if(i>=order.length)throw new Error('Источники сейчас недоступны. Попробуйте позже.');return probe(order[i]).catch(function(){return next(i+1);});}
    selecting=next(0).then(function(s){if(revision!==epoch)throw new Error('Источник изменён.');return use(s);}).finally(function(){if(revision===epoch)selecting=null;});return selecting;
  }
  function itemsOf(j){var d=j&&j.data||{};return Array.isArray(d)?d:d.items||d.news||d.list||[];}
  function collectionName(name){
    var normalized=union.normal(name),year=normalized.match(/^(?:фильмы )?((?:19|20)\d{2})(?: год[ау]?)?$/);
    return year?year[1]+' год':collectionNames[normalized]||name;
  }
  function collectionIsEmpty(category){
    var alternatives=category._categoryAlternatives||[category];
    return alternatives.length>0&&alternatives.every(function(variant){
      var first=stored[variant._source+'|'+key({action:'news',do:'list',category:variant.id,page:1,limit:60,approve:1})];
      var result=first&&first.data,data=result&&result.data;
      return first&&Date.now()-first.at<EMPTY_COLLECTION_TTL&&data&&data.pagination&&Number(data.pagination.pages)===1&&
        !data.partial&&!data.retryPage&&!itemsOf(result).length;
    });
  }
  function requestFrom(s,params,useSaved,quiet,options){
    if(!ready(s))return Promise.reject(new Error(s&&s.note||'Каталог пока не подключён.'));var k=(options&&options.preview?'home|':'')+s.id+'|'+key(params),revision=epoch;
    return Promise.resolve().then(function(){return s.id==='primary'?original(params,options):params.action==='categories'?collections(s):params.do==='get'?detail(s,params.id,options):listing(s,params,options);}).then(function(j){
      if(revision!==epoch)throw new Error('Источник изменён.');var d=j.data,values=params.do==='get'?[Array.isArray(d)?d[0]:d.item||d.news||d]:itemsOf(j);values.forEach(function(item){if(!item||!item.id)return;item._source=s.id;if(!item.title)return;if(params.do==='get')item._detail=true;if(Number(params.category)===13||Number(params.category)===36)item._kindHint='series';else if(Number(params.category)===106)item._kindHint='movie';});
      if(!quiet){health[s.id]='available';checked[s.id]=Date.now();offline=false;}register(j);persist(k,j);if(!quiet)notify();return j;
    }).catch(function(e){if(revision!==epoch)throw e;if(!quiet){health[s.id]='unavailable';checked[s.id]=Date.now();}if(useSaved&&stored[k]){if(!quiet){offline=true;notify();}return Object.assign({},register(stored[k].data),{_saved:true});}if(!quiet)notify();throw e;});
  }
  function singleApi(params){
    var revision=epoch,id=String(params.id||''),cat=String(params.category||''),pinned=sources.filter(function(s){return id.indexOf(s.id+'-')===0||cat.indexOf(s.id+'cat-')===0;})[0];
    if(pinned)return requestFrom(pinned,params,true);
    if(params.do==='get'&&/^\d+$/.test(id))return requestFrom(sources[0],params,true);
    return select().then(function(s){return requestFrom(s,params,mode!=='auto').catch(function(e){
      if(revision!==epoch)throw e;
      if(mode!=='auto')throw e;var alternatives=sources.filter(function(candidate){return enabled(candidate)&&candidate.id!==s.id&&(health[candidate.id]!=='unavailable'||Date.now()-(checked[candidate.id]||0)>30000);});
      function next(i){if(i>=alternatives.length||revision!==epoch)throw e;return probe(alternatives[i]).then(function(available){return requestFrom(available,params).then(function(j){if(revision===epoch)use(available);return j;});}).catch(function(){return next(i+1);});}return next(0);
    });}).catch(function(e){
      if(revision!==epoch)throw e;
      var suffix='|'+key(params),saved=Object.keys(stored).filter(function(k){return k.slice(-suffix.length)===suffix&&(mode==='auto'||k.indexOf(mode+'|')===0);}).sort(function(a,b){return stored[b].at-stored[a].at;})[0];
      if(saved){active=source(saved.split('|')[0]);offline=true;notify();return register(stored[saved].data);}throw e;
    });
  }
  function rawDetail(item,verify,refresh,reload,media){
    remember(item);var record=index[String(item.id)]||union.record(item.id)||item,s=source(record._source||'primary');
    var loaded=record._detail&&!refresh&&(union.fields(record).film||record._video)?Promise.resolve(record):requestFrom(s,{action:'news',do:'get',id:record.id},true,!!refresh,reload||media?{reload:!!reload,media:!!media}:undefined).then(function(j){var d=j.data;return Array.isArray(d)?d[0]:d.item||d.news||d;});
    return loaded.then(function(full){return verify||!union.kind(full)&&full._video?verifyKind(full,media):full;});
  }
  function playerURL(item){var raw=union.fields(item).film;if(!raw)throw new Error('Видео для этого фильма пока недоступно.');var u=new URL(raw),origin=source(item._source||'primary');u.searchParams.set('host',origin?new URL(origin.base).hostname:'lord.kim');return u.href;}
  function playlist(item,timeout,reload,media){var v=item._video,q=new URLSearchParams({pub:v.publisher,id:v.titleId,aggr:v.aggregator});return fetchData('https://plapi.cdnvideohub.com/api/v1/player/sv/playlist?'+q.toString(),true,'omit',timeout,reload,media);}
  function episodic(episodes){return episodes.some(function(e){return e.season!==undefined&&e.season!==null&&e.season!==''&&isFinite(Number(e.season))&&Number(e.season)>=0&&e.episode!==undefined&&e.episode!==null&&e.episode!==''&&Number(e.episode)>0;});}
  function verifyKind(full,media){
    var now=Date.now();if(full._kindVerified&&now-(full._kindVerifiedAt||0)<86400000||now-(full._kindCheckedAt||0)<60000)return Promise.resolve(full);
    var revision=epoch,k=(full._source||'primary')+':'+full.id+(media?'|media':'');if(kindPending[k])return kindPending[k];
    kindPending[k]=Promise.resolve().then(function(){
      if(full._video)return playlist(full,4500,false,media).then(function(j){return typeof j.isSerial==='boolean'?(j.isSerial?'series':'movie'):episodic(j.items||[])?'series':'';});
      return fetchData(playerURL(full),false,'omit',4500,false,media).then(function(html){var episodes=WePlayNativePlayer.parse(html);return episodic(episodes)?'series':union.kind(full)==='movie'?'movie':'';});
    }).then(function(type){if(revision!==epoch)throw new Error('Источник изменён.');var result=Object.assign({},full,{_kindCheckedAt:Date.now()});if(type){result._kind=type;result._kindVerified=type;result._kindVerifiedAt=Date.now();}remember(result);persist((full._source||'primary')+'|'+key({action:'news',do:'get',id:full.id}),{success:true,data:result});return result;}).catch(function(error){if(revision!==epoch)throw error;var result=Object.assign({},full,{_kindCheckedAt:Date.now()});remember(result);return result;}).finally(function(){delete kindPending[k];});return kindPending[k];
  }
  function versions(item){return union.variants(item).filter(function(v){return ready(source(v._source||'primary'));});}
  function candidates(params){
    var category=String(params.category||''),group=categoryGroups[category];
    if(group)return group.map(function(c){return {source:source(c._source),category:c.id};}).filter(function(c){return enabled(c.source);});
    var pinned=sources.filter(function(s){return category.indexOf(s.id+'cat-')===0;})[0];
    return (pinned?[pinned]:sources.filter(enabled)).map(function(s){return{source:s,category:params.category};});
  }
  function combinedRead(s,params,options){
    var saved=stored[s.id+'|'+key(params)];
    if(!(options&&options.retry)&&health[s.id]==='unavailable'&&Date.now()-(checked[s.id]||0)<30000){if(saved)return Promise.resolve(Object.assign({},register(saved.data),{_saved:true}));return Promise.reject(new Error('Источник временно недоступен.'));}
    return requestFrom(s,params,true,false,options);
  }
  function resolveAmbiguous(items,media){var records=union.unresolved(items),cursor=0;function worker(){if(cursor>=records.length)return Promise.resolve();var item=records[cursor++];return rawDetail(item,true,false,false,media).catch(function(){}).then(worker);}return Promise.all([worker(),worker(),worker()]);}
  function mergedListing(params,preview){
    var revision=epoch,page=Math.max(1,Number(params.page)||1),limit=Math.max(1,Math.min(120,Number(params.limit)||60)),query=Object.assign({},params);delete query.page;
    var feedKey=(preview?'home|':'')+key(query),feed=feeds[feedKey];
    var savedPreview=preview&&page===1&&stored['home|'+key(Object.assign({},params,{page:1}))];
    if(!feed&&savedPreview&&Date.now()-savedPreview.at<300000&&itemsOf(savedPreview.data).length){
      return Promise.resolve(register(savedPreview.data));
    }
    if(!feed){feed={limit:limit,buffer:[],seen:[],pages:[],sources:candidates(params).map(function(c){return{source:c.source,category:c.category,next:1,ended:false,retryPages:[]};}),fresh:false,used:[],serial:Promise.resolve(),failures:[]};feeds[feedKey]=feed;}
    function freshBuffer(){var seen={};feed.seen.forEach(function(id){seen[union.canonical(id)]=true;});feed.buffer=union.combine(feed.buffer).filter(function(item){return !seen[union.canonical(item.id)];});}
    function hasMore(blocked){
      var variants=categoryGroups[String(params.category)],hasAliases=variants&&variants.length>1;
      return feed.buffer.length>0||feed.sources.some(function(s){
        // A failed duplicate has no known pages until its first successful read.
        if(hasAliases&&s.next===1&&!s.retryPages.length&&blocked.indexOf(s)>=0)return false;
        return !s.ended||s.retryPages.length;
      });
    }
    function build(number){
      // A home preview is separate from the complete feed used in catalog sections.
      var rounds=0,controller=preview?new AbortController():null,cutoff,timer,grace,blocked=[],errors=[];
      var options=preview?{preview:true,deadline:Date.now()+4200,signal:controller.signal}:null;
      var finishPreview;
      if(preview)cutoff=new Promise(function(resolve,reject){
        finishPreview=function(){controller.abort();reject(new Error('Время первого показа истекло.'));};
        timer=setTimeout(finishPreview,4500);
      });
      function fill(){
        if(revision!==epoch)throw new Error('Источник изменён.');freshBuffer();var batch=feed.sources.filter(function(s){return blocked.indexOf(s)<0&&(!s.ended||s.retryPages.some(function(p){return p.after<number;}));});
        if(feed.buffer.length>=feed.limit||!batch.length||rounds++>=(preview?1:4))return Promise.resolve();
        return Promise.all(batch.map(function(cursor){var retryAt=cursor.retryPages.findIndex(function(p){return p.after<number;}),retry=retryAt>=0?cursor.retryPages.splice(retryAt,1)[0]:null,request=Object.assign({},params,{page:retry?retry.page:cursor.next,limit:60,category:cursor.category});
          var read=preview?Promise.race([requestFrom(cursor.source,request,true,true,options),cutoff]):combinedRead(cursor.source,request,{retry:true,reload:!!retry});
          return read.then(function(j){
            if(preview&&!grace&&itemsOf(j).length)grace=setTimeout(finishPreview,650);
            return {cursor:cursor,data:j,retry:retry,page:request.page};
          },function(e){if(preview)cursor.ended=true;else{blocked.push(cursor);errors.push(e);if(retry)cursor.retryPages.unshift(retry);}if(feed.failures.indexOf(cursor.source.id)<0)feed.failures.push(cursor.source.id);return{error:e};});
        })).then(function(results){
          var rows=[];results.forEach(function(result){if(!result.data)return;var cursor=result.cursor,j=result.data,items=itemsOf(j),pagination=j.data&&j.data.pagination;rows.push(items);feed.fresh=feed.fresh||!j._saved;if(feed.used.indexOf(cursor.source.id)<0)feed.used.push(cursor.source.id);if(!j.data.partial)feed.failures=feed.failures.filter(function(id){return id!==cursor.source.id;});else if(feed.failures.indexOf(cursor.source.id)<0)feed.failures.push(cursor.source.id);if(!result.retry){cursor.ended=pagination?cursor.next>=Number(pagination.pages||cursor.next):items.length<60;if(!preview&&j.data.retryPage)cursor.retryPages.push({page:result.page,after:number});cursor.next++;}});
          var length=rows.reduce(function(n,row){return Math.max(n,row.length);},0);for(var i=0;i<length;i++)rows.forEach(function(row){if(row[i])feed.buffer.push(row[i]);});return fill();
        });
      }
      function prepare(){return fill().then(function(){return preview?null:resolveAmbiguous(feed.buffer.slice(0,feed.limit*2));}).then(function(){freshBuffer();if(feed.buffer.length<feed.limit&&feed.sources.some(function(s){return blocked.indexOf(s)<0&&!s.ended;})&&rounds<(preview?1:4))return prepare();});}
      return prepare().then(function(){
        if(revision!==epoch)throw new Error('Источник изменён.');freshBuffer();var items=feed.buffer.splice(0,feed.limit);items.forEach(function(item){feed.seen.push(item.id);});
        if(!feed.used.length){var saved=stored[(preview?'home|':'all|')+key(Object.assign({},params,{page:number}))]||stored['all|'+key(Object.assign({},params,{page:number}))];if(saved){offline=true;notify();return register(saved.data);}delete feeds[feedKey];throw new Error('Каталоги сейчас недоступны. Попробуйте позже.');}
        if(!items.length&&errors.length)throw errors[0];
        active=source(feed.used[0]);offline=!feed.fresh;var result={success:true,data:{items:items,pagination:{page:number,pages:hasMore(blocked)?number+1:number,total:null},sources:feed.used.slice(),partial:feed.failures.length>0}};
        persist((preview?'home|':'all|')+key(Object.assign({},params,{page:number})),result);notify();return result;
      }).finally(function(){clearTimeout(timer);clearTimeout(grace);});
    }
    function ensure(){if(revision!==epoch)throw new Error('Источник изменён.');if(feed.pages[page-1]){var cached=feed.pages[page-1];cached.data.items=union.combine(cached.data.items);return cached;}var number=feed.pages.length+1;return build(number).then(function(j){feed.pages.push(j);return number<page?ensure():j;});}
    var task=feed.serial.catch(function(){}).then(ensure);feed.serial=task;return task;
  }
  function mergedCollections(params){
    var revision=epoch;return Promise.all(sources.filter(enabled).map(function(s){return combinedRead(s,params).then(function(j){return {source:s,data:j};},function(){return null;});})).then(function(results){
      if(revision!==epoch)throw new Error('Источник изменён.');
      var found=Object.create(null),items=[],fresh=false;
      results.forEach(function(result){
        if(!result)return;fresh=fresh||!result.data._saved;
        itemsOf(result.data).forEach(function(category){
          if(Number(category.parentid||category.parent_id)!==38){if(result.source.id==='primary')items.push(category);return;}
          var label=collectionName(category.name),name=union.normal(label);
          if(!name)return;
          var group=found[name];
          if(!group){group=Object.assign({},category,{name:label,_categoryAlternatives:[]});found[name]=group;items.push(group);}
          if(!group._categoryAlternatives.some(function(variant){return variant._source===category._source&&String(variant.id)===String(category.id);}))group._categoryAlternatives.push(category);
        });
      });
      if(!results.some(Boolean))throw new Error('Подборки сейчас недоступны.');
      offline=!fresh;var j={success:true,data:items};register(j);persist('all|'+key(params),j);notify();return j;
    });
  }
  function enrichDetail(id,media){
    var revision=epoch,base=union.find(id)||index[String(id)],initial=base?Promise.resolve(base):singleApi({action:'news',do:'get',id:id}).then(function(j){var d=j.data;return Array.isArray(d)?d[0]:d.item||d.news||d;});
    function typed(item){var records=versions(item),selected=records.filter(function(v){return v._source===mode;});if(mode!=='auto'&&selected.length)records=selected;return Promise.all(records.map(function(v){return rawDetail(v,true,false,false,media).then(function(full){return full;},function(){return v;});})).then(function(items){if(revision!==epoch)throw new Error('Источник изменён.');var combined=union.combine(items);return union.find(id)||combined[0]||item;});}
    return initial.then(typed).then(function(item){
      if(mode!=='auto')return item;var variants=versions(item),known={};variants.forEach(function(v){known[v._source||'primary']=true;});
      return Promise.all(sources.filter(function(s){return enabled(s)&&!known[s.id];}).map(function(s){return combinedRead(s,{action:'news',do:'list',page:1,limit:60,approve:1,search:item.title},media?{media:true}:undefined).then(function(j){var list=itemsOf(j);return resolveAmbiguous([item].concat(list),media).then(function(){var base=union.find(item.id)||item;union.combine([base].concat(list.filter(function(candidate){return union.same(base,union.find(candidate.id)||candidate);})));});}).catch(function(){});})).then(function(){return union.find(item.id)||item;});
    }).then(typed).then(function(item){persist('all|'+key({action:'news',do:'get',id:id}),{success:true,data:item});return{success:true,data:item};});
  }
  function fullDetail(id,media){
    var identity=epoch+':'+union.canonical(id),pendingKey=identity+(media?'|media':'|background'),fresh=detailChecked[identity];
    if(fresh&&Date.now()-fresh<60000&&union.find(id))return Promise.resolve({success:true,data:union.find(id)});
    if(detailPending[pendingKey])return detailPending[pendingKey];
    detailPending[pendingKey]=enrichDetail(id,media).then(function(result){detailChecked[identity]=Date.now();var keys=Object.keys(detailChecked).sort(function(a,b){return detailChecked[a]-detailChecked[b];});while(keys.length>64)delete detailChecked[keys.shift()];var event=new Event('weplay:catalog-detail');event.detail={id:String(id)};window.dispatchEvent(event);return result;}).finally(function(){delete detailPending[pendingKey];});return detailPending[pendingKey];
  }
  function mergedDetail(id){
    var base=union.find(id)||index[String(id)];if(!base)return fullDetail(id,false);
    var records=versions(base),at=0;
    function next(){var record=records[at++];if(!record)return fullDetail(id,false);
      return rawDetail(record,true).then(function(full){
        if(!union.fields(full).film&&!full._video)return next();
        // Legacy players with undisclosed track names still need the complete source
        // list before playback, so native HLS discovery remains available there.
        return (full._video?Promise.resolve(true):playerData(full,false).then(function(p){return playbackEpisodes(p).some(function(e){return e.audio&&e.audio.names&&e.audio.names.length;});}).catch(function(){return false;})).then(function(ready){
          if(!ready)return fullDetail(id,false);var item=union.find(id)||full;
          persist('all|'+key({action:'news',do:'get',id:id}),{success:true,data:item});
          fullDetail(id,false).catch(function(){});return{success:true,data:item};
        });
      }).catch(next);
    }return next();
  }
  function api(params,preview){
    if(mode==='auto'){if(params.do==='get')return mergedDetail(params.id);if(params.action==='categories')return mergedCollections(params);return mergedListing(params,preview);}
    if(params.do==='get'&&union.find(params.id))return mergedDetail(params.id);
    return singleApi(params).then(function(j){if(params.do!=='get'&&params.action!=='categories'){var d=j.data;if(Array.isArray(d))j=Object.assign({},j,{data:union.combine(d)});else j=Object.assign({},j,{data:Object.assign({},d,{items:union.combine(itemsOf(j))})});}return j;});
  }
  function isMindhunter(item){
    var id=union.identifiers(item).kp,known=!id&&union.find(item.id);
    if(known)id=union.identifiers(known).kp;
    return id?id==='958500':/^https:\/\/api\.nextembed\.ws\/embed\/kp\/958500(?:[/?#]|$)/i.test(union.fields(item).film||'');
  }
  function playbackChoices(item,preferred){
    var choices=versions(item);
    // This Mindhunter encode has green/magenta pixels already baked into the file.
    // Seed its independently checked alternate even when a saved card has only the bad source.
    if(!preferred&&isMindhunter(item)&&ready(source('lat'))){
      var fallback={id:'lat-kp-958500',title:item.title||'Охотник за разумом',_source:'lat',_kind:'series',_kindVerified:'series',_kindVerifiedAt:Date.now(),_detail:true,xfields:{year:'2017',original_title:'Mindhunter',kinopoisk_id:'958500',film:'https://plapi.cdnvideohub.com/api/v1/player/sv/playlist'}};
      remember(fallback);choices=versions(item);if(!choices.some(function(record){return record.id===fallback.id;}))choices.push(index[fallback.id]||fallback);
    }
    if(!preferred&&mode!=='auto'){var selected=choices.filter(function(v){return v._source===mode;});if(selected.length)choices=selected;}if(preferred){var chosen=choices.filter(function(v){return String(v.id)===String(preferred);})[0];choices=chosen?[chosen].concat(choices.filter(function(v){return v._source===chosen._source&&String(v.id)!==String(preferred);})):[];}return choices;
  }
  function playbackEpisodes(playback){return playback.availableEpisodes||WePlayNativePlayer.parse(playback.payload);}
  function filterMindhunterCopies(item,playback){
    if(typeof playback.payload!=='string'||!isMindhunter(item))return playback;
    var episodes=playbackEpisodes(playback),available=episodes.filter(function(episode){
      return !/^\/10_05_26\/10\/05\/(?:13|14)\/[^/]+\/[^/]+\.mp4\/master\.m3u8$/.test(new URL(episode.hls).pathname);
    });
    if(!available.length)throw new Error('У этой копии искажены цвета. Подключаем другой источник.');
    if(available.length<episodes.length)playback.availableEpisodes=available;
    return playback;
  }
  function playerData(item,media){
    var v=item._video||{},key=String(item._source||'primary')+':'+item.id+':'+String(item.xfields&&item.xfields.film||'')+':'+[v.publisher,v.titleId,v.aggregator].join(':')+(media?'|media':'|background');
    if(!playerPending[key])playerPending[key]=Promise.resolve().then(function(){return playerFrom(item,media);}).then(function(playback){
      return filterMindhunterCopies(item,playback);
    }).finally(function(){delete playerPending[key];});return playerPending[key];
  }
  function seasons(item,preferred,force){
    var choices=playbackChoices(item,preferred),key=epoch+':'+String(preferred||'auto')+':'+choices.map(function(v){return(v._source||'primary')+':'+v.id;}).join('|'),entry=seasonCache[key];
    if(!force&&entry&&Date.now()-entry.at<180000)return Promise.resolve(entry.data);if(seasonPending[key])return seasonPending[key];
    var at=0,results=new Array(choices.length),partial=new Array(choices.length),success=0;
    function worker(){var index=at++;if(index>=choices.length)return Promise.resolve();return rawDetail(choices[index]).then(playerData).then(function(resolved){var list=WePlaySeasons.group(playbackEpisodes(resolved));success++;(resolved.availableEpisodes?partial:results)[index]=list;}).catch(function(){}).then(worker);}
    seasonPending[key]=Promise.all([worker(),worker()]).then(function(){if(!success)throw new Error('Не удалось загрузить сезоны.');var data=WePlaySeasons.combine(results.concat(partial));seasonCache[key]={at:Date.now(),data:data};var keys=Object.keys(seasonCache).sort(function(a,b){return seasonCache[a].at-seasonCache[b].at;});while(keys.length>32)delete seasonCache[keys.shift()];return data;}).finally(function(){delete seasonPending[key];});return seasonPending[key];
  }
  function player(item,preferred,season,resume,background){
    var media=!background,choices=playbackChoices(item,preferred),last,attempted={},partialSources={},fallback,discovered=false;
    if(!preferred&&resume&&resume.sourceId)choices=choices.filter(function(v){return String(v.id)===resume.sourceId;}).concat(choices.filter(function(v){return String(v.id)!==resume.sourceId;}));
    function finish(resolved,episodes){
      var named=(episodes||playbackEpisodes(resolved)).some(function(e){return e.audio&&Array.isArray(e.audio.names)&&e.audio.names.some(function(label){return typeof label==='string'&&label.trim()&&label.trim().toLowerCase()!=='delete';});});
      return !preferred||choices.length>1||resolved.resolveEpisode||resolved.availableEpisodes||named?combinedPlayback(choices,resolved,attempted,partialSources,media,!preferred):resolved;
    }
    function next(i){
      if(i>=choices.length){
        var extra=playbackChoices(item,preferred).filter(function(v){return !attempted[String(v.id)];});if(extra.length){var start=choices.length;choices=choices.concat(extra);return next(start);}
        if(!preferred&&!discovered){discovered=true;return fullDetail(item.id,media).catch(function(){}).then(function(){return next(choices.length);});}
        if(fallback)return Promise.resolve(finish(fallback));
        return Promise.reject(last||new Error('Вариант просмотра недоступен.'));
      }
      var record=choices[i],id=String(record.id);attempted[id]=true;
      return rawDetail(record,false,false,false,media).then(function(full){return playerData(full,media);}).then(function(resolved){
        var episodes=playbackEpisodes(resolved);
        resolved=Object.assign({},resolved,{source:record._source||'primary',versionId:id});
        if(resolved.availableEpisodes)partialSources[id]=resolved;
        if(resume&&WePlaySeasons.resumeIndex(episodes,resume)<0)throw new Error('Сохранённая серия недоступна в этом источнике.');
        if(season!==undefined&&season!==null&&WePlaySeasons.startIndex(episodes,season)<0)throw new Error('Выбранный сезон недоступен в этом источнике.');
        // Prefer a complete playlist so corrected episodes can add voices without hiding other episodes.
        if(!preferred&&resolved.availableEpisodes){fallback=fallback||resolved;return null;}
        return finish(resolved,episodes);
      }).catch(function(e){last=e;return null;}).then(function(resolved){return resolved||next(i+1);});
    }
    return next(0);
  }
  function combinedPlayback(choices,initial,attempted,partialSources,media,discover){
    var original=WePlaySeasons.ordered(playbackEpisodes(initial)),episodes=[],byEpisode={},listeners=[],pendingTask,sourceTasks={};
    var serial=original.some(function(e){return e.season!==undefined&&e.season!==null;}),loaded={};
    function episodeKey(e){
      if(!serial)return e.season===undefined||e.season===null?'movie':'';
      var season=Number(e.season),number=Number(e.episode);
      return e.season!==null&&e.season!==undefined&&isFinite(season)&&season>=0&&season===Math.floor(season)&&number>0&&number===Math.floor(number)?season+':'+number:'';
    }
    original.forEach(function(e){var copy=Object.assign({},e,{variants:[]}),key=episodeKey(e);episodes.push(copy);if(key)byEpisode[key]=copy;});
    function add(resolved,record){
      var list=playbackEpisodes(resolved),number=choices.findIndex(function(c){return String(c.id)===String(record.id);})+1,added=false;
      if(!serial&&list.length!==1)return false;
      list.forEach(function(e){
        var target=byEpisode[episodeKey(e)];if(!target)return;
        var audio=e.audio||{},order=audio.order||[],tracks=resolved.resolveEpisode?(e.variants||[]).map(function(v,i){return{label:v.label,index:i,id:v.vkId,studio:v.voiceStudio,voiceType:v.voiceType,language:v.language};}):(audio.names&&audio.names.length?audio.names:['Основная']).map(function(label,i){return{label:label,index:i,voiceType:audio.types&&audio.types[i],language:audio.languages&&audio.languages[i]};}).sort(function(a,b){return(order[a.index]===undefined?a.index:order[a.index])-(order[b.index]===undefined?b.index:order[b.index]);});
        if(!resolved.resolveEpisode&&!tracks.some(function(t){return typeof t.label==='string'&&t.label.trim()&&t.label.trim().toLowerCase()!=='delete';}))tracks=[{label:'Основная',index:0}];
        tracks.forEach(function(track){
          var label=typeof track.label==='string'?track.label.replace(/\s+/g,' ').trim():'';if(!label||label.toLowerCase()==='delete')return;
          var streamKey=track.id?'vk:'+track.id:'hls:'+e.hls+':'+track.index,info=WePlayAudio.describe(track,String(record.id)+':'+track.index),oldPreference=String(record.id)+':'+label.toLowerCase()+':'+track.index;
          var previous=target.variants.filter(function(v){return !v._duplicateOf&&v._sources.some(function(route){return route.streamKey===streamKey;});})[0]||target.variants.filter(function(v){return !v._duplicateOf&&v.voiceKey===info.key;})[0],caption='Источник '+number,route={resolved:resolved,episode:e,track:track.index,record:record,streamKey:streamKey};
          if(previous){if(previous.sources.indexOf(caption)<0)previous.sources.push(caption);if(previous._preferenceKeys.indexOf(oldPreference)<0)previous._preferenceKeys.push(oldPreference);if(!previous._audio.type&&info.type){previous._preferenceKeys.push(previous.preferenceKey);previous._audio=info;previous.voiceKey=info.key;previous.key=previous.preferenceKey='voice:'+info.key;}if(!previous._sources.some(function(v){return v.streamKey===streamKey;}))previous._sources.push(route);added=true;return;}
          target.variants.push({key:'voice:'+info.key,voiceKey:info.key,label:info.label,caption:'',sources:[caption],preferenceKey:'voice:'+info.key,_preferenceKeys:[oldPreference],_audio:info,_source:route,_sources:[route]});added=true;
        });
        WePlayAudio.coalesce(target.variants);
      });return added;
    }
    var first=choices.filter(function(c){return String(c.id)===initial.versionId;})[0];add(initial,first);loaded[initial.versionId]=true;
    function notify(){listeners.forEach(function(callback){callback();});}
    function loadKnown(){
      var remaining=choices.filter(function(c){var id=String(c.id);return !loaded[id]&&(!attempted[id]||partialSources[id]);}),at=0;
      function worker(){var record=remaining[at++];if(!record)return Promise.resolve();var key=String(record.id);loaded[key]=true;
        var task=partialSources[key]?Promise.resolve(partialSources[key]):rawDetail(record,false,false,false,media).then(function(full){return playerData(full,media);});
        sourceTasks[key]=task.then(function(resolved){if(add(resolved,record))notify();}).catch(function(){});
        return sourceTasks[key].then(worker);
      }
      return Promise.all([worker(),worker()].concat(Object.keys(sourceTasks).map(function(key){return sourceTasks[key];})));
    }
    function streamFor(row,variant){
      var play=row.resolved,names=row.episode.audio&&row.episode.audio.names||[];
      return Promise.resolve().then(function(){return play.resolveEpisode?play.resolveEpisode(row.episode,row.track,{media:media}):{url:row.episode.hls,audioTrack:row.track,audioLabel:String(names[row.track]||variant.label).replace(/\s+/g,' ').trim(),audioNames:names};}).then(function(stream){
        var raw=typeof stream==='string'?stream:stream&&stream.url;if(!/^https?:\/\//.test(raw||''))throw new Error('Некорректный адрес видео.');
        var clock=/\bunixTime\s*=\s*(\d+)/.exec(play.payload),intro=window.WePlayIntro&&(WePlayIntro.read(stream)||WePlayIntro.read(row.episode));return Object.assign({},typeof stream==='string'?{url:stream}:stream,{voiceKey:variant.preferenceKey,streamKey:row.streamKey,seekPreview:stream&&stream.seekPreview||row.episode.seekPreview,introRange:intro,transport:play.transport||'',versionId:String(row.record.id),serverTime:clock?Number(clock[1])*1000:null});
      });
    }
    function inspect(row,variant){
      var key=epoch+'|'+(row.resolved.transport||'')+'|'+row.streamKey,cached=qualityCache[key];
      if(cached&&Date.now()-cached.at<60000)return Promise.resolve({row:row,stream:Object.assign({},cached.stream,{voiceKey:variant.preferenceKey,versionId:String(row.record.id)}),levels:cached.levels});
      if(row.qualityTask&&Date.now()-row.qualityAt<120000)return row.qualityTask;
      row.qualityAt=Date.now();row.qualityTask=streamFor(row,variant).then(function(stream){return WePlayQuality.probe(stream,{media:media}).then(function(levels){
        if(levels.length&&!levels.partial){qualityCache[key]={at:Date.now(),stream:stream,levels:levels};var keys=Object.keys(qualityCache).sort(function(a,b){return qualityCache[a].at-qualityCache[b].at;});while(keys.length>64)delete qualityCache[keys.shift()];}else row.qualityTask=null;
        return{row:row,stream:stream,levels:levels};
      });}).catch(function(error){row.qualityTask=null;throw error;});return row.qualityTask;
    }
    function inspectAll(routes,variant,budget){
      var at=0,records=[],expired=false,timer;function worker(){var row=!expired&&routes[at++];if(!row)return Promise.resolve();return inspect(row,variant).then(function(record){records.push(record);},function(){}).then(worker);}
      var task=Promise.all([worker(),worker()]).then(function(){return records;});
      if(!budget)return task;
      return Promise.race([task,new Promise(function(done){timer=setTimeout(function(){expired=true;done(records.slice());},budget);})]).then(function(value){clearTimeout(timer);return value;});
    }
    function qualityScore(record,target,excluded){
      var available=record.levels.filter(function(level){return !excluded||excluded.indexOf(level.height)<0;}),chosen=target?WePlayQuality.preferred(available,target):available[available.length-1];
      if(!chosen)return 0;return target&&chosen.height>target?1:chosen.height;
    }
    function selectedStream(record,target,excluded){
      var available=record.levels.filter(function(level){return !excluded||excluded.indexOf(level.height)<0;}),chosen=target?WePlayQuality.preferred(available,target):available[available.length-1];
      return Object.assign({},record.stream,chosen&&chosen.url?{url:chosen.url,format:chosen.format}:{},{qualities:record.levels,verifiedQuality:chosen&&chosen.height||0});
    }
    var result={payload:{episodes:episodes},source:initial.source,versionId:initial.versionId,
      resolveEpisode:function(e,index,retry){
        var variant=WePlayAudio.root(e.variants[index]);if(!variant)return Promise.reject(new Error('Озвучка недоступна для этой серии.'));
        var routes=variant._sources.slice(),selected=retry&&retry.retry&&retry.failedStreamKey?routes.filter(function(row){return row.streamKey===retry.failedStreamKey;})[0]||variant._activeSource:variant._activeSource;
        if(selected&&routes.indexOf(selected)>=0)routes=retry&&retry.retry?routes.filter(function(row){return row!==selected;}).concat([selected]):[selected].concat(routes.filter(function(row){return row!==selected;}));
        function next(at,last){if(at>=routes.length)return Promise.reject(last||new Error('Озвучка временно недоступна.'));var row=routes[at],play=row.resolved;
          return streamFor(row,variant).then(function(stream){
            variant=WePlayAudio.root(variant);variant._activeSource=row;return stream;
          }).catch(function(error){return next(at+1,error);});
        }
        if(!window.WePlayQuality||!retry||retry.quality===undefined||retry.retry)return next(0);
        var target=Number(retry.quality)||0,excluded=retry.excludeQualities||[],deadline=Date.now()+2000,first;
        inspect(routes[0],variant).then(function(record){first=record;},function(){});
        // Auto compares all known routes, including alternatives above Full HD. The
        // metadata budget is shared by the first source and its alternatives.
        var timer;return Promise.race([loadKnown(),new Promise(function(done){timer=setTimeout(done,900);})]).then(function(){
          clearTimeout(timer);variant=WePlayAudio.root(e.variants[index]);routes=variant._sources.slice();if(selected&&routes.indexOf(selected)>=0)routes=[selected].concat(routes.filter(function(row){return row!==selected;}));return inspectAll(routes,variant,Math.max(1,deadline-Date.now()));
        }).then(function(records){
          records.sort(function(a,b){return qualityScore(b,target,excluded)-qualityScore(a,target,excluded)||routes.indexOf(a.row)-routes.indexOf(b.row);});var chosen=records[0]||first;
          if(!chosen)return next(0);variant._activeSource=chosen.row;return selectedStream(chosen,target,excluded);
        });
      },
      loadQualities:function(e,index,onUpdate){
        var queued=[],seen={},records=[],running=0,finished=false,incomplete=false,complete;
        function verified(){var raw=[];records.forEach(function(record){record.levels.forEach(function(level){raw.push({width:level.width,height:level.rawHeight,bitrate:level.bitrate});});});var levels=WePlayQuality.levels(raw);levels.partial=!finished||incomplete||records.some(function(record){return record.levels.partial;});return levels;}
        function drain(){
          while(running<2&&queued.length){var row=queued.shift();running++;(function(row){var variant=WePlayAudio.root(e.variants[index]);inspect(row,variant).then(function(record){records.push(record);if(onUpdate)onUpdate(verified());},function(){incomplete=true;}).catch(function(){}).then(function(){running--;drain();});})(row);}
          if(finished&&!running&&!queued.length)complete(verified());
        }
        function update(){var variant=WePlayAudio.root(e.variants[index]);if(variant)variant._sources.forEach(function(row){if(!seen[row.streamKey]){seen[row.streamKey]=true;queued.push(row);}});drain();}
        var task=new Promise(function(done){complete=done;});listeners.push(update);update();
        Promise.resolve(result.loadSources?result.loadSources():null).catch(function(){}).then(function(){finished=true;update();});
        return task.finally(function(){var at=listeners.indexOf(update);if(at>=0)listeners.splice(at,1);});
      },
      loadSources:function(onUpdate){
        if(onUpdate)listeners.push(onUpdate);
        if(pendingTask)return pendingTask;
        pendingTask=loadKnown().then(function(){return discover?fullDetail(initial.versionId,media).catch(function(){}):null;}).then(function(){
          var known=union.find(initial.versionId);if(known)versions(known).forEach(function(record){if(!choices.some(function(v){return String(v.id)===String(record.id);}))choices.push(record);});return loadKnown();
        }).then(function(){episodes.forEach(function(e){WePlayAudio.mergeUnknown(e.variants);});notify();return result;});return pendingTask;
      }
    };if(choices.length===1&&!discover){episodes.forEach(function(e){WePlayAudio.mergeUnknown(e.variants);});delete result.loadSources;}return result;
  }
  function voices(item,resume){
    return player(item,null,null,resume,true).then(function(resolved){return resolved.loadSources?resolved.loadSources():resolved;}).then(function(resolved){
      var episodes=WePlaySeasons.ordered(WePlayNativePlayer.parse(resolved.payload)),at=resume?WePlaySeasons.resumeIndex(episodes,resume):0;
      if(at<0)return{labels:[]};
      var episode=episodes[at],audio=episode.audio||{},order=resolved.resolveEpisode?[]:audio.order||[],names=resolved.resolveEpisode?(episode.variants||[]).filter(function(v){return !v._duplicateOf&&!(v._audio.anonymous&&v._audio.label==='Основная');}).map(function(variant){return variant.label;}):audio.names||[];
      var rows=names.map(function(label,index){return{label:typeof label==='string'?label.replace(/\s+/g,' ').trim():'',index:index};}).filter(function(track){return track.label&&track.label.toLowerCase()!=='delete';}).sort(function(a,b){return (order[a.index]===undefined?a.index:order[a.index])-(order[b.index]===undefined?b.index:order[b.index]);});
      var labels=(resolved.resolveEpisode?rows:WePlayAudio.unique(rows)).map(function(track){return track.label;});
      if(window.WePlayQuality&&resolved.loadQualities&&!WePlayNetwork.isPlayback()){
        var label='',key='';try{label=localStorage.getItem('lord.audioPreference')||'';key=localStorage.getItem('weplay.audioSourcePreference')||'';}catch(ignore){}
        var preferred=WePlayAudio.preferredIndex(episode.variants||[],label,key);resolved.loadQualities(episode,Math.max(0,preferred)).catch(function(){});
      }
      return{labels:labels,source:resolved.source,versionId:resolved.versionId,season:episode.season,episode:episode.episode};
    });
  }
  function playlistSeconds(raw,depth){
    if(depth>2)return Promise.resolve(null);
    return fetchData(raw,false,'omit').then(function(body){
      if(!/^\s*#EXTM3U/.test(body))return null;var lines=body.split(/\r?\n/),seconds=0,count=0,next='';
      if(/#EXT-X-ENDLIST/.test(body)){lines.forEach(function(line){var match=line.match(/^#EXTINF:(\d+(?:\.\d+)?)/);if(match){seconds+=Number(match[1]);count++;}});return count&&seconds>0&&seconds<=86400?seconds:null;}
      for(var i=0;i<lines.length;i++){if(!/^#EXT-X-STREAM-INF:/.test(lines[i]))continue;for(var n=i+1;n<lines.length;n++){var uri=lines[n].trim();if(uri&&uri[0]!=='#'){next=url(uri,raw);break;}}if(next)break;}
      return next?playlistSeconds(next,depth+1):null;
    });
  }
  function duration(item,preferred){
    var choices=playbackChoices(item,preferred);
    function next(at){if(at>=choices.length)return Promise.resolve(null);return rawDetail(choices[at]).then(function(full){
      var stated=WePlayDuration.fromItem(full);if(stated)return stated;
      return playerData(full).then(function(resolved){var episodes=playbackEpisodes(resolved),serial=union.kind(full)==='series'||episodes.some(function(e){return e.season!==undefined&&e.season!==null;});
        if(full._video){var first=episodes[0].variants[0];return fetchData('https://plapi.cdnvideohub.com/api/v1/player/sv/video/'+encodeURIComponent(first.vkId),true).then(function(video){var runtime=WePlayDuration.fromSeconds([video.duration],serial,serial);if(runtime)return runtime;var stream=video.sources&&video.sources.hlsUrl;return stream?playlistSeconds(stream,0).then(function(seconds){return WePlayDuration.fromSeconds([seconds],serial,serial);}):null;});}
        var runtime=WePlayDuration.fromSeconds(episodes.map(function(e){return e.duration;}),serial,false);if(runtime)return runtime;
        return episodes[0].hls?playlistSeconds(episodes[0].hls,0).then(function(seconds){return WePlayDuration.fromSeconds([seconds],serial,serial);}):null;
      });
    }).then(function(runtime){return runtime||next(at+1);},function(){return next(at+1);});}
    return next(0);
  }
  function videoSource(episode,variant,options){
    var selected=episode.variants[variant]||episode.variants[0];return fetchData('https://plapi.cdnvideohub.com/api/v1/player/sv/video/'+encodeURIComponent(selected.vkId),true,'omit',12000,false,!options||options.media!==false).then(function(j){
      // The provider can swap its 2K/4K fields. Verify those files independently;
      // their names are never evidence of the actual resolution.
      var src=j.sources||{},fields=[['mpeg4kUrl',0],['mpeg2kUrl',0],['mpegQhdUrl',0],['mpegFullHdUrl',1080],['mpegHighUrl',720],['mpegMediumUrl',480],['mpegLowUrl',360],['mpegLowestUrl',240],['mpegTinyUrl',144]],renditions=fields.filter(function(field){return /^https:\/\//.test(src[field[0]]||'');}).map(function(field){return{url:src[field[0]],format:'mp4',hint:field[1]};}),stream=src.hlsUrl||renditions[0]&&renditions[0].url;
      if(!stream||!/^https:\/\//.test(stream))throw new Error('Видео пока недоступно. Попробуйте другую озвучку.');var preview=src.mpegTinyUrl||src.mpegLowestUrl;
      return {url:stream,format:src.hlsUrl?'hls':'mp4',renditions:renditions,introRange:window.WePlayIntro?WePlayIntro.read(j):null,seekPreview:preview&&/^https:\/\//.test(preview)?{type:'video',url:preview}:null};
    });
  }
  function playerFrom(item,media){
    if(!item._video)return Promise.resolve().then(function(){return fetchData(playerURL(item),false,'omit',12000,false,media);}).then(function(html){return{payload:html};});
    return playlist(item,12000,false,media).then(function(j){
      var groups={},episodes=[];(j.items||[]).forEach(function(entry){if(!entry.vkId)return;var season=j.isSerial?Number(entry.season)||1:null,number=j.isSerial?Number(entry.episode)||1:null,k=season+':'+number;
        if(!groups[k]){groups[k]={season:season,episode:number,variants:[]};episodes.push(groups[k]);}
        var studio=entry.voiceStudio||'',voiceType=entry.voiceType||'',vkId=String(entry.vkId);
        // These two recordings carry the LostFilm watermark, but the API sends "Неизвестный".
        if(!studio&&voiceType==='Неизвестный'&&(vkId==='7630932040212'||vkId==='7635221502484')&&isMindhunter(item)){studio='LostFilm';voiceType='';}
        groups[k].variants.push({label:studio||voiceType||'Основная',voiceStudio:studio,voiceType:voiceType,language:entry.voiceLanguage||entry.language||entry.lang||'',vkId:vkId});
      });episodes.sort(function(a,b){return (a.season||0)-(b.season||0)||(a.episode||0)-(b.episode||0);});
      if(!episodes.length)throw new Error('В этом источнике пока нет доступного видео.');return{payload:{episodes:episodes},transport:'plain',resolveEpisode:videoSource};
    });
  }
  function artwork(item,reload){
    var records=versions(item).filter(function(v){return v._video||/^(?:lat|pub|vc)$/.test(v._source||'')&&!v._detail;});
    var checked=Object.create(null);
    function next(at){
      if(at>=records.length)return Promise.resolve('');
      return rawDetail(records[at],false).then(function(record){
        var video=record._video;if(!video)return '';
        var key=[video.publisher,video.aggregator,video.titleId].join(':');
        if(checked[key])return '';
        checked[key]=true;
        return playlist(record,4000,reload).then(function(data){
          var first=(data.items||[]).find(function(row){return !!row.vkId;});
          if(!first)return '';
          return fetchData('https://plapi.cdnvideohub.com/api/v1/player/sv/video/'+encodeURIComponent(first.vkId),true,'omit',4000,reload).then(function(details){
            return details.thumbUrl?url(details.thumbUrl,'https://plapi.cdnvideohub.com/'):'';
          });
        });
      }).catch(function(){return '';}).then(function(frame){return frame||next(at+1);});
    }
    return next(0);
  }
  function refreshBackdrops(item,reload){
    return Promise.all(versions(item).map(function(record){
      if(!reload&&record._detail&&(record._source==='primary'||record._backdropParsed===2))return record;
      return rawDetail(record,false,reload||!!record._detail,reload).catch(function(){return record;});
    }));
  }
  function checkSource(id){
    var s=source(id);if(!s)return Promise.reject(new Error('Неизвестный источник'));
    if(s.legacy)return Promise.resolve({ready:false,message:s.note});
    if(ready(s))return probe(s).then(function(){return {ready:true,message:'Каталог доступен'};});
    return WePlayNetwork.request(s.base,{credentials:'include'},{timeout:6500}).then(function(){
      health[s.id]='requires-connection';checked[s.id]=Date.now();notify();return {ready:false,message:'Сайт доступен, каталог пока не подключён'};
    }).catch(function(){health[s.id]='unavailable';checked[s.id]=Date.now();notify();return {ready:false,message:'Сайт не ответил с телевизора'};});
  }

  function searchSources(){return sources.filter(enabled).map(function(s){return s.id;});}
  function searchBudget(id){return id==='lat'?28000:4000;}
  function searchKnown(){return union.combine(Object.keys(index).map(function(id){return index[id];}).filter(function(item){return item&&item.title&&searchSources().indexOf(item._source||'primary')>=0;}));}
  function searchRequest(id,query,page,options){
    options=Object.assign({deadline:Date.now()+searchBudget(id)},options||{});
    var s=source(id),revision=epoch,params={action:'news',do:'list',page:page||1,limit:60,approve:1,search:query},k='search3|'+id+'|'+key(params);
    if(searchSources().indexOf(id)<0)return Promise.reject(new Error('Источник изменён.'));
    return Promise.resolve().then(function(){return id==='primary'?original(params,options):listing(s,params,options).then(function(j){
      // Original-language titles may exist only in metadata. Retain that discovery path
      // when a provider's title-only search is empty, within the same request deadline.
      if(s.layout!=='media'&&options.titleOnly!==false&&!itemsOf(j).length&&Date.now()+250<options.deadline)return listing(s,params,Object.assign({},options,{titleOnly:false}));
      return j;
    });}).then(function(j){
      if(revision!==epoch||options.signal&&options.signal.aborted)throw Object.assign(new Error('Поиск отменён'),{name:'AbortError'});
      itemsOf(j).forEach(function(item){item._source=id;remember(item);});persist(k,j);return j;
    }).catch(function(error){if(revision!==epoch||options.signal&&options.signal.aborted)throw Object.assign(new Error('Поиск отменён'),{name:'AbortError'});var saved=stored[k];if(saved&&Date.now()-saved.at<86400000)return Object.assign({},register(saved.data),{_saved:true});throw error;});
  }
  function searchDetails(items,options){
    options=Object.assign({deadline:Date.now()+4000},options||{});
    var revision=epoch,seen={},candidates=union.unresolved(items);items.slice(0,12).forEach(function(item){union.variants(item).forEach(function(record){if(!union.kind(record)||options.aliases&&!union.fields(record).original_title)candidates.push(record);});});
    var records=candidates.filter(function(item){if(seen[String(item.id)]||item._detail&&union.kind(item))return false;seen[String(item.id)]=true;return true;}).slice(0,6);
    return Promise.all(records.map(function(item){var s=source(item._source||'primary');return Promise.resolve().then(function(){return item._detail?{data:item}:s.id==='primary'?original({action:'news',do:'get',id:item.id},options):detail(s,item.id,options);}).then(function(j){
      if(revision!==epoch||options.signal&&options.signal.aborted)return;var full=j.data;full=Array.isArray(full)?full[0]:full.item||full.news||full;if(!full||!full.id)return;full._source=s.id;full._detail=true;remember(full);
      var verify=Promise.resolve('');if(full._video&&!full._kindVerified){var v=full._video,q=new URLSearchParams({pub:v.publisher,id:v.titleId,aggr:v.aggregator});verify=searchFetch('https://plapi.cdnvideohub.com/api/v1/player/sv/playlist?'+q,true,'omit',options).then(function(data){return typeof data.isSerial==='boolean'?data.isSerial?'series':'movie':'';});}
      return verify.then(function(kind){if(revision!==epoch||options.signal&&options.signal.aborted)return;if(kind){full._kind=kind;full._kindVerified=kind;full._kindVerifiedAt=Date.now();}remember(full);persist(s.id+'|'+key({action:'news',do:'get',id:full.id}),{success:true,data:full});});
    }).catch(function(){});}));
  }
  window.WePlayCatalog={searchBudget:searchBudget,searchSources:searchSources,searchKnown:searchKnown,searchRequest:searchRequest,searchDetails:searchDetails,api:api,collectionIsEmpty:collectionIsEmpty,player:player,voices:voices,seasons:seasons,duration:duration,artwork:artwork,refreshBackdrops:refreshBackdrops,validId:validId,checkSource:checkSource,info:function(item,refresh){var records=versions(item),selected=records.filter(function(v){return String(v.id)===String(item._displayId||item.id);})[0]||records[0];return selected?rawDetail(selected,false,refresh):Promise.resolve(item);},dedupe:union.combine,same:union.same,find:union.find,versions:function(item){var seen={};return versions(item).filter(function(v){var id=v._source||'primary';if(seen[id])return false;seen[id]=true;return true;}).map(function(v){return {id:v.id,source:v._source||'primary',name:source(v._source||'primary').name};});},remember:remember,snapshot:function(){return{mode:mode,active:active&&active.id,name:mode==='auto'?'Все источники':active&&active.name,combined:mode==='auto',offline:offline,health:Object.assign({},health),sources:sources.map(function(s){return{id:s.id,name:s.name,pending:!enabled(s),note:s.note};})};}};
}());
