/* Preserve coloured title artwork; give predominantly black transparent lettering a light variant. */
(function(){
  'use strict';
  function prepare(pixels,width,height){
    var left=width,top=height,right=-1,bottom=-1,count=0,weight=0,dark=0,bright=0;
    for(var y=0;y<height;y++)for(var x=0;x<width;x++){
      var at=(y*width+x)*4,alpha=pixels[at+3];if(alpha<8)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);count++;weight+=alpha;
      var r=pixels[at],g=pixels[at+1],b=pixels[at+2],neutral=Math.max(r,g,b)-Math.min(r,g,b)<=40,luma=.2126*r+.7152*g+.0722*b;
      if(neutral&&luma<90)dark+=alpha;if(neutral&&luma>180)bright+=alpha;
    }
    if(right<left||bottom<top)return null;
    var bounds={left:left,top:top,width:right-left+1,height:bottom-top+1,lightened:false};
    // Even a small light inscription can rely on a dark backplate or silhouette.
    // Keep that internal contrast instead of turning both parts white.
    if(count/(bounds.width*bounds.height)>=.92||dark/weight<.62||bright/weight>=.035)return bounds;
    for(var i=0;i<pixels.length;i+=4){
      if(pixels[i+3]<8)continue;
      var red=pixels[i],green=pixels[i+1],blue=pixels[i+2],luminance=.2126*red+.7152*green+.0722*blue;
      if(Math.max(red,green,blue)-Math.min(red,green,blue)>40||luminance>=180)continue;
      var light=245+10*luminance/180;
      pixels[i]=Math.round(Math.min(255,light+(red-luminance)*.25));pixels[i+1]=Math.round(Math.min(255,light+(green-luminance)*.25));pixels[i+2]=Math.round(Math.min(255,light+(blue-luminance)*.25));
    }
    bounds.lightened=true;return bounds;
  }
  window.WePlayTitleLogo={prepare:prepare};
}());
