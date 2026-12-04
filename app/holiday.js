/* Curated seasonal shelves use the same catalog identities and artwork as every other page. */
(function () {
  'use strict';
  var films=window.WEPLAY_HOLIDAY_FILMS||[],byKey={};
  films.forEach(function(item){byKey[item.key]=item;});
  var groups=[
    {id:'vibe',title:'Новогодний вайб',caption:'Когда хочется почувствовать праздник',cover:'home1',tone:'red',films:['home1','klaus','holiday','grinch','grinch2000','carol','popper','polar','elf','love','family','chronicles','carnival','irony','gift','sleeping','serendipity','lastchristmas','santa']},
    {id:'family',title:'Семейные новогодние',caption:'Собраться вместе перед большим экраном',cover:'chronicles',tone:'green',films:['chronicles','home1','home2','klaus','grinch','grinch2000','carol','popper','elf','gift','polar','arthur','hp1','morozko']},
    {id:'cartoons',title:'Зимние мультфильмы',caption:'Снежные миры и немного волшебства',cover:'klaus',tone:'gold',films:['klaus','grinch','polar','arthur','guardians','frozen','carol','nightmare']},
    {id:'potter',title:'Гарри Поттер',caption:'Все восемь частей по порядку',cover:'hp1',tone:'green',films:['hp1','hp2','hp3','hp4','hp5','hp6','hp7','hp8']},
    {id:'home-alone',title:'Один дома',caption:'Два Рождества с Кевином',cover:'home2',tone:'red',films:['home1','home2']},
    {id:'soviet',title:'Советский Новый год',caption:'Кино, с которым встречают праздники',cover:'carnival',tone:'gold',films:['carnival','irony','magicians','morozko','soviet_oldnewyear','soviet_gentlemen','soviet_zigzag','soviet_planet','soviet_masha','soviet_dikanka','soviet_snowqueen','soviet_snowtale','soviet_prostokvashino','soviet_fallensnow','soviet_snowman','soviet_wolf','soviet_nutcracker','soviet_firs','soviet_snowqueen_animation']},
    {id:'christmas',title:'Рождественские истории',caption:'Чудеса, в которые хочется верить',cover:'polar',tone:'green',films:['polar','carol','klaus','chronicles','arthur','grinch2000','elf','family','nightmare']},
    {id:'comedy',title:'Новогодние комедии',caption:'Ещё больше поводов улыбнуться',cover:'daddy2',tone:'red',films:['daddy1','daddy2','vacation','kranks','deck','survive','four','coopers']}
  ];
  // Start with the main seasonal shelf at the front of the stack.
  groups=[groups[3],groups[4],groups[0],groups[1],groups[2],groups[5],groups[6],groups[7]];
  function group(id){return groups.filter(function(value){return value.id===id;})[0]||null;}
  function item(key){
    var seed=byKey[key];if(!seed)return null;
    // Let remember() attach the current expanded-source locator, then reuse the canonical record.
    WePlayCatalog.remember(seed);return WePlayCatalog.find(seed.id)||seed;
  }
  function items(id){
    var selected=group(id);if(!selected)return[];
    var keys=selected.films;
    // Keep this shelf additive even when another holiday collection is expanded later.
    if(id==='comedy'){var used={};groups.forEach(function(value){if(value.id!=='comedy')value.films.forEach(function(key){used[key]=true;});});keys=keys.filter(function(key){return !used[key];});}
    return WePlayCatalog.dedupe(keys.map(item).filter(Boolean));
  }
  function create(options){
    var el=options.element,button=options.button,icon=options.icon;
    var section=el('section','home-section holiday-section');section.setAttribute('aria-labelledby','holiday-heading');
    var attachmentOffset=16;
    section.style.setProperty('--holiday-card-attachment',attachmentOffset+'px');
    var ornaments=el('div','holiday-ornaments');ornaments.setAttribute('aria-hidden','true');
    function assetUrl(name){return window.WePlayRuntime?WePlayRuntime.asset(name):name;}
    section.style.setProperty('--holiday-snowcap-art','url('+JSON.stringify(assetUrl('assets/holiday-card-snow-atlas.webp'))+')');
    section.style.setProperty('--holiday-frost-art','url('+JSON.stringify(assetUrl('assets/holiday-card-frost.webp'))+')');
    // Match the irregular branch and winding cable in holiday-garland.svg.
    function branchY(x){return 52+12*Math.sin(x/310+.45)+6*Math.sin(x/123+1.6)+2.5*Math.sin(x/51);}
    var garland=el('div','holiday-garland'),branch=el('img');branch.alt='';branch.draggable=false;branch.src=assetUrl('assets/holiday-garland.svg');garland.appendChild(branch);
    [44,174,267,398,508,592,731,834,940,1068,1146,1269,1388,1484,1614,1717].forEach(function(x,index){
      var bulb=el('span','holiday-bulb');bulb.style.left=(x/1760*100)+'%';bulb.style.top=(branchY(x)+12*Math.sin(x/31+.8)+2).toFixed(2)+'px';bulb.style.animationDelay=(-index*.7)+'s';garland.appendChild(bulb);
    });
    ornaments.appendChild(garland);
    var snowfall=el('div','holiday-snowfall');
    for(var flakeIndex=0;flakeIndex<32;flakeIndex++){
      var shaped=flakeIndex%4===0,flake=el('span','holiday-snow'+(shaped?' holiday-snow-crystal':'')),size=shaped?(flakeIndex%8?12:16):(flakeIndex%3===0?6:flakeIndex%3===1?4:2);
      flake.style.left=((flakeIndex*73+19)%100)+'%';flake.style.width=flake.style.height=size+'px';
      flake.style.setProperty('--holiday-snow-drift',((flakeIndex%5-2)*24)+'px');flake.style.setProperty('--holiday-snow-opacity',shaped?'.46':flakeIndex%3===0?'.4':'.25');
      flake.style.animationDuration=(18+flakeIndex%6*3)+'s';flake.style.animationDelay=(-flakeIndex*2.7)+'s';
      if(shaped)flake.style.backgroundImage='url('+JSON.stringify(assetUrl('assets/holiday-snowflake.svg'))+')';snowfall.appendChild(flake);
    }
    ornaments.appendChild(snowfall);
    // A separate cable hangs in loose loops below the evergreen branch.
    var festoon=el('div','holiday-festoon'),wirePath='',anchors=[-32,284,586,916,1220,1528,1792],sags=[106,114,100,112,104,108],toyPositions=[4,16,28,42,58,72,84,96],dropIndex=0;
    for(var loop=0;loop<anchors.length-1;loop++){
      var start=anchors[loop],end=anchors[loop+1],startY=branchY(start)+8,endY=branchY(end)+8,controlY=2*sags[loop]-(startY+endY)/2;
      wirePath+='M'+start+' '+startY.toFixed(2)+'Q'+((start+end)/2)+' '+controlY.toFixed(2)+' '+end+' '+endY.toFixed(2);
      [.15,.35,.55,.75,.9].forEach(function(t){
        var x=start+(end-start)*t;if(toyPositions.some(function(left){return Math.abs(x-left/100*1760)<36;}))return;
        var y=(1-t)*(1-t)*startY+2*(1-t)*t*controlY+t*t*endY,drop=el('span','holiday-festoon-drop'),light=el('span','holiday-festoon-light');
        drop.style.left=(x/1760*100)+'%';drop.style.top=y.toFixed(2)+'px';drop.style.height=(16+dropIndex%3*4)+'px';light.style.animationDelay=(-dropIndex*.9)+'s';
        if(dropIndex%5===2)light.classList.add('holiday-festoon-ice');drop.appendChild(light);festoon.appendChild(drop);dropIndex++;
      });
    }
    var wire=el('div','holiday-festoon-wire');wire.innerHTML='<svg viewBox="0 0 1760 144" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="'+wirePath+'" fill="none" stroke="#16271d" stroke-width="3"/><path d="'+wirePath+'" fill="none" stroke="#a29570" stroke-opacity=".7" stroke-width="1.2"/></svg>';festoon.insertBefore(wire,festoon.firstChild);ornaments.appendChild(festoon);
    [{left:4,height:104,tone:'red'},{left:16,height:80,tone:'gold'},{left:28,height:96,tone:'red'},{left:42,height:72,tone:'gold'},{left:58,height:72,tone:'red'},{left:72,height:96,tone:'gold'},{left:84,height:80,tone:'red'},{left:96,height:104,tone:'gold'}].forEach(function(value,index){
      var anchor=branchY(value.left/100*1760),bauble=el('span','holiday-bauble holiday-bauble-'+value.tone+(index%2?' holiday-bauble-gentle':''));bauble.style.left=value.left+'%';bauble.style.top=anchor.toFixed(2)+'px';bauble.style.height=Math.max(72,value.height+32-anchor).toFixed(2)+'px';bauble.style.animationDuration=(6.5+index%3*1.3)+'s';bauble.style.animationDelay=(-index*1.7)+'s';
      var light=el('span','holiday-bauble-light'),toy=el('img');toy.alt='';toy.draggable=false;
      toy.src=assetUrl('assets/holiday-ornament-'+value.tone+'.svg');
      light.style.animationDelay=(-index*1.3)+'s';light.appendChild(toy);bauble.appendChild(light);ornaments.appendChild(bauble);
    });
    var hangers=el('div','holiday-card-hangers'),svgNS='http://www.w3.org/2000/svg',hangerSvg=document.createElementNS(svgNS,'svg');
    hangerSvg.setAttribute('preserveAspectRatio','none');hangers.appendChild(hangerSvg);ornaments.insertBefore(hangers,garland);
    section.appendChild(ornaments);
    var heading=el('div','section-heading holiday-heading'),copy=el('div','holiday-heading-copy');
    copy.appendChild(el('p','eyebrow holiday-eyebrow','Кино под ёлкой'));
    var title=el('h2','','Истории для новогодних вечеров');title.id='holiday-heading';copy.appendChild(title);
    copy.appendChild(el('p','holiday-subtitle','Выберите настроение. Всё остальное подождёт.'));heading.appendChild(copy);
    var controls=el('div','rail-controls'),rail=el('div','home-rail holiday-deck');rail.id='home-rail-holiday';rail.setAttribute('data-focus-grid','0');rail.setAttribute('aria-label','Новогодние подборки');rail.setAttribute('aria-roledescription','карусель');
    rail._viewportTarget=section;
    var cards=[],cords=[],arrows=[],position=2,velocity=0,target=2,frame=0,lastFrame=0,measureFrame=0,geometry=null,disposed=false,observer=null,artworkObserver=null,intersecting=false;
    var sway=0,swayVelocity=0;
    var reduced=window.matchMedia?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
    function cordPath(className){var path=document.createElementNS(svgNS,'path');path.setAttribute('class',className);hangerSvg.appendChild(path);return path;}
    function measureHangers(){
      measureFrame=0;if(disposed||!section.isConnected)return;
      geometry={width:section.offsetWidth,height:ornaments.offsetHeight,left:rail.offsetLeft,top:rail.offsetTop-ornaments.offsetTop,deckWidth:rail.offsetWidth,cards:cards.map(function(card){return{top:card.offsetTop};})};
      hangerSvg.setAttribute('viewBox','0 0 '+geometry.width+' '+geometry.height);render();
    }
    function resizeHangers(){if(!disposed&&!measureFrame)measureFrame=requestAnimationFrame(measureHangers);}
    function renderCord(at,x){
      // Share the card's exact pose, so neither end detaches during a redirected spring.
      var measured=geometry||{width:1920,left:112,top:144,deckWidth:1696},card=measured.cards&&measured.cards[at]||{top:32};
      var center=measured.left+measured.deckWidth/2+x,endX=center,endY=measured.top+card.top+attachmentOffset;
      var startY=branchY(center/measured.width*1760)+8,length=Math.max(0,endY-startY);
      var path='M'+center.toFixed(2)+' '+startY.toFixed(2)+'C'+center.toFixed(2)+' '+(startY+length*.4).toFixed(2)+' '+endX.toFixed(2)+' '+(endY-length*.32).toFixed(2)+' '+endX.toFixed(2)+' '+endY.toFixed(2);
      var cord=cords[at];[cord.shadow,cord.rope,cord.thread].forEach(function(part){part.setAttribute('d',path);});
      cord.knot.setAttribute('d','M'+(center-4).toFixed(2)+' '+(startY+1).toFixed(2)+'C'+(center-9).toFixed(2)+' '+(startY-20).toFixed(2)+' '+(center+8).toFixed(2)+' '+(startY-20).toFixed(2)+' '+(center+4).toFixed(2)+' '+(startY+1).toFixed(2));
    }
    function syncGlow(image){
      if(disposed||!image||!image.parentNode||!image.parentNode.classList.contains('holiday-card-art')||image.getAttribute('data-artwork-ready')!=='true'||!image.complete||!image.naturalWidth)return;
      var card=image.parentNode.parentNode,url=image.currentSrc||image.src;if(!url||card._holidayGlow===url)return;
      // Reuse the committed cover; CSS can diffuse any image without a cross-origin pixel read.
      card._holidayGlow=url;card.style.setProperty('--holiday-cover','url('+JSON.stringify(url)+')');card.classList.add('holiday-has-glow');
    }
    function artworkLoaded(event){syncGlow(event.target);}
    function render(){
      cards.forEach(function(card,at){
        var distance=at-position;
        var steps=Math.abs(distance);
        // Show more of the neighbors and tuck distant cards behind them.
        var offset=Math.min(steps,1)*192+Math.max(0,steps-1)*88;
        var x=distance<0?-offset:offset;
        var tilt=(sway*(.64+.36*Math.max(0,1-steps))).toFixed(2);
        card.style.transform='translateX('+x.toFixed(2)+'px)'+(Number(tilt)?' rotate('+tilt+'deg)':'');
        card.style.zIndex=String(cards.length-Math.abs(at-target));
        renderCord(at,x);
      });
    }
    function cancelMotion(){if(frame)cancelAnimationFrame(frame);frame=0;lastFrame=0;}
    function settle(){cancelMotion();position=target;velocity=0;sway=0;swayVelocity=0;render();}
    function tick(time){
      frame=0;if(disposed||!section.isConnected)return;
      if(document.hidden||reduced&&reduced.matches){settle();return;}
      var remaining=lastFrame?Math.min(.04,Math.max(0,(time-lastFrame)/1000)):1/60;lastFrame=time;
      while(remaining>0){
        var dt=Math.min(remaining,1/120);
        velocity+=((target-position)*260-velocity*32)*dt;
        position+=velocity*dt;
        // The card lags behind its moving hook, then swings back as the row slows.
        var lean=Math.max(-3,Math.min(3,-velocity*.55));
        swayVelocity+=((lean-sway)*150-swayVelocity*14)*dt;
        sway+=swayVelocity*dt;
        remaining-=dt;
      }
      if(Math.abs(target-position)<.0008&&Math.abs(velocity)<.008&&Math.abs(sway)<.035&&Math.abs(swayVelocity)<.25){settle();return;}
      render();frame=requestAnimationFrame(tick);
    }
    function paint(index,immediate){
      index=Math.max(0,Math.min(cards.length-1,Number(index)||0));var changed=index!==target;target=index;rail._focusIndex=index;rail.scrollLeft=0;
      cards.forEach(function(card,at){
        var distance=at-index;
        card.classList.toggle('holiday-selected',distance===0);card.tabIndex=distance===0?0:-1;
        if(distance===0)card.setAttribute('aria-current','true');else card.removeAttribute('aria-current');
        // Every exposed card uses the shared artwork loader and its visibility/cache policy.
        if(!card._holidayObserved){card._holidayObserved=true;WePlayArtwork.observe(card.querySelector('img'),item(groups[at].cover),'preview');}
      });
      arrows.forEach(function(arrow,at){arrow.setAttribute('aria-disabled',String(at===0?index===0:index===cards.length-1));});
      if(immediate||!section.isConnected||reduced&&reduced.matches){settle();return;}
      render();
      if(changed&&!frame){lastFrame=0;frame=requestAnimationFrame(tick);}
    }
    rail._revealItem=function(card){var at=cards.indexOf(card);if(at>=0)paint(at);};
    rail._prepareFocus=rail._revealItem;
    rail._restoreIndex=function(index){paint(index,true);};rail._updateControls=function(){paint(rail._focusIndex||0);};
    rail._page=function(direction){var next=Math.max(0,Math.min(cards.length-1,(rail._focusIndex||0)+direction));options.focus(cards[next]);return true;};
    [-1,1].forEach(function(direction){
      var label=direction<0?'Предыдущая новогодняя подборка':'Следующая новогодняя подборка';
      var arrow=button('','circle-button rail-arrow',function(){rail._page(direction);},direction<0?'holiday-prev':'holiday-next');arrow.appendChild(icon(direction<0?'caret-left':'caret-right'));arrow.setAttribute('aria-label',label);arrow.setAttribute('aria-controls',rail.id);controls.appendChild(arrow);arrows.push(arrow);
    });heading.appendChild(controls);section.appendChild(heading);
    groups.forEach(function(value,index){
      var card=button('','holiday-card holiday-tone-'+value.tone,function(){options.open(value.id);},'holiday-'+value.id);
      card.setAttribute('aria-label',value.title+'. '+value.caption);
      cords.push({shadow:cordPath('holiday-card-cord-shadow'),rope:cordPath('holiday-card-cord'),thread:cordPath('holiday-card-cord-thread'),knot:cordPath('holiday-card-knot')});
      var tint=el('span','holiday-card-tint');tint.setAttribute('aria-hidden','true');card.appendChild(tint);
      var snowcap=el('span','holiday-card-snowcap');snowcap.setAttribute('aria-hidden','true');
      // The atlas has two columns and four rows with the same baseline on every tile.
      snowcap.style.backgroundPosition=(index%2*100)+'% '+(Math.floor(index/2)*100/3)+'%';
      card.appendChild(snowcap);
      var art=el('div','holiday-card-art'),image=el('img');image.alt='';image.draggable=false;art.appendChild(image);card.appendChild(art);
      var frost=el('span','holiday-card-frost');frost.setAttribute('aria-hidden','true');
      frost.appendChild(el('span','holiday-card-frost-center'));card.appendChild(frost);
      var body=el('div','holiday-card-body');body.appendChild(el('span','holiday-card-label',value.id==='potter'||value.id==='home-alone'?'Коллекция':'Подборка'));body.appendChild(el('h3','',value.title));body.appendChild(el('p','',value.caption));card.appendChild(body);
      card.addEventListener('focus',function(){paint(cards.indexOf(card));});cards.push(card);rail.appendChild(card);
    });section.appendChild(rail);
    rail.addEventListener('load',artworkLoaded,true);
    if(window.MutationObserver){artworkObserver=new MutationObserver(function(records){records.forEach(function(record){syncGlow(record.target);});});artworkObserver.observe(rail,{attributes:true,subtree:true,attributeFilter:['src','data-artwork-ready']});}
    paint(2,true);resizeHangers();window.addEventListener('resize',resizeHangers);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(resizeHangers);
    function ambient(){section.classList.toggle('holiday-ambient-running',!disposed&&intersecting&&!document.hidden&&!(reduced&&reduced.matches));if(document.hidden||reduced&&reduced.matches)settle();}
    if(window.IntersectionObserver){observer=new IntersectionObserver(function(entries){intersecting=entries.some(function(entry){return entry.isIntersecting;});ambient();},{root:options.viewport||null,threshold:.05});observer.observe(section);}else intersecting=true;
    document.addEventListener('visibilitychange',ambient);
    if(reduced){if(reduced.addEventListener)reduced.addEventListener('change',ambient);else if(reduced.addListener)reduced.addListener(ambient);}
    section.dispose=function(){if(disposed)return;disposed=true;cancelMotion();if(measureFrame)cancelAnimationFrame(measureFrame);window.removeEventListener('resize',resizeHangers);if(observer)observer.disconnect();if(artworkObserver)artworkObserver.disconnect();rail.removeEventListener('load',artworkLoaded,true);document.removeEventListener('visibilitychange',ambient);if(reduced){if(reduced.removeEventListener)reduced.removeEventListener('change',ambient);else if(reduced.removeListener)reduced.removeListener(ambient);}section.classList.remove('holiday-ambient-running');};
    ambient();return section;
  }
  window.WePlayHoliday={groups:groups,group:group,items:items,create:create};
}());
