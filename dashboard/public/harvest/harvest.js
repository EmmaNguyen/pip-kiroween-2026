
/* ---------- rules ported from dashboard/src/conditions.ts ---------- */
var STAGES=[{key:"seed",n:"Seed",d:0,e:"\uD83C\uDF30",c:"#a67c52"},{key:"sprouting",n:"Sprouting",d:2,e:"\uD83E\uDEB4",c:"#e57fa8"},{key:"sprout",n:"Sprout",d:5,e:"\uD83C\uDF31",c:"#5fb83c"},{key:"seedling",n:"Seedling",d:13,e:"\uD83C\uDF3F",c:"#e9a91f"},{key:"grown",n:"Grown",d:36,e:"\uD83E\uDD6C",c:"#e2701c"}];
var NEEDS={
 seed:{temp:{ideal:[20,30],ok:[10,35]},hum:{ideal:[70,90],ok:[40,95]},water:"Keep the water just under the top pebbles so the seeds stay damp.",care:"Keep the lid on until you see sprouts."},
 sprouting:{temp:{ideal:[20,30],ok:[10,35]},hum:{ideal:[70,90],ok:[40,95]},water:"Keep the water just under the top pebbles so the seeds stay damp.",care:"Keep the lid on until the seed leaves open."},
 sprout:{temp:{ideal:[18,25],ok:[12,30]},hum:{ideal:[60,80],ok:[45,90]},water:"Keep the water 1\u20132 cm below the top pebbles.",care:"Lift the lid daily and give bright light."},
 seedling:{temp:{ideal:[16,22],ok:[10,28]},hum:{ideal:[50,70],ok:[40,85]},water:"Keep water in the bottom third of the cup and start quarter-strength hydroponic nutrients.",care:"Take the lid off and give 12+ hours of bright light."},
 grown:{temp:{ideal:[15,20],ok:[7,27]},hum:{ideal:[50,70],ok:[40,85]},water:"Keep water in the bottom third with nutrients, and change it every week.",care:"Steady bright light and water."}
};
var WORDS={temp:{low:"a bit cool",high:"a bit warm","too low":"too cold","too high":"too hot"},hum:{low:"a bit dry",high:"a bit humid","too low":"too dry","too high":"too humid"}};
var SCORE={ideal:100,low:65,high:65,"too low":25,"too high":25};
function judge(v,b){if(v==null)return null;if(v<b.ok[0])return"too low";if(v>b.ok[1])return"too high";if(v<b.ideal[0])return"low";if(v>b.ideal[1])return"high";return"ideal"}
/* leaves are counted from the Sprout stage on (the first leaves open then) */
function leavesOn(stage){return stage.key==="sprout"||stage.key==="seedling"||stage.key==="grown"}
function health(stage,t,h,leaf){
  var nd=NEEDS[stage.key],tv=judge(t,nd.temp),hv=judge(h,nd.hum);
  var leavesCount=leavesOn(stage);
  var lv=null; /* leaves are not shown or judged on the dashboard */
  var vs=[tv,hv,lv].filter(function(x){return x!==null});
  var score=vs.length?Math.min.apply(null,vs.map(function(v){return SCORE[v]})):60;
  var tier;
  if(tv==="too low"||tv==="too high"||hv==="too high"||lv==="too low")tier="stressed";
  else if(hv==="too low")tier="thirsty";
  else if(vs.some(function(v){return v!=="ideal"}))tier="okay";
  else tier=vs.length?"thriving":"okay";
  var name={seed:"a seed",sprouting:"sprouting",sprout:"a sprout",seedling:"a seedling",grown:"a grown plant"}[stage.key];
  var issues=[];
  if(tv&&tv!=="ideal")issues.push("Warmth: "+WORDS.temp[tv]+".");
  if(hv&&hv!=="ideal")issues.push("Air: "+WORDS.hum[hv]+".");
  if(lv&&lv!=="ideal")issues.push("Leaves: pale.");
  return {tier:tier,score:score,tv:tv,hv:hv,lv:lv,nd:nd,msg:issues.length?issues.join(" "):"All good."};
}
var VOICE={thriving:"Look at that! It\u2019s growing so well!",okay:"It\u2019s doing fine. I\u2019ll keep watching it.",thirsty:"Hmm\u2026 it looks a little thirsty.",stressed:"Oh no! It needs help!"};
var TIER={thriving:"Thriving",okay:"Okay",thirsty:"Too dry",stressed:"Needs care"};
var HEARTCOL={thriving:"#e8475a",okay:"#f2912e",thirsty:"#f2c62e",stressed:"#9b5bd6"};
var EMOTE={thriving:"\u2665",okay:"\u2026",thirsty:"\uD83D\uDCA7",stressed:"!"};
var WEATHER={thriving:"\u2600\uFE0F",okay:"\u26C5",thirsty:"\uD83C\uDF24\uFE0F",stressed:"\uD83C\uDF27\uFE0F"};
var PRESET={live:{t:null,h:null,leaf:null},thriving:{t:19,h:60,leaf:88},okay:{t:24,h:62,leaf:78},thirsty:{t:20,h:36,leaf:72},stressed:{t:31,h:90,leaf:40}};
var MOODNAME={live:"Live",thriving:"Thriving",okay:"Okay",thirsty:"Thirsty",stressed:"Needs care"};
var STAGEDAY=[1,3,10,14,40];
var S={mood:"live",stageIdx:0,tab:"growth",chart:"temp"};
function $(i){return document.getElementById(i)}

/* ---------- the inside of the giant tree, painted like an anime background ---------- */
var curK=null,curScore=100,liveClock=false;
(function(){
  var O="#6a4424";
  function jarArt(x,y,col){return '<g transform="translate('+x+' '+y+')"><rect x="0" y="6" width="20" height="24" rx="4" fill="#e8f4f6" fill-opacity=".72" stroke="'+O+'" stroke-width="1.8"/><path d="M 14 8 h 3 a 3 3 0 0 1 3 3 v 16 a 3 3 0 0 1 -3 3 h -3 z" fill="#8fb0ba" opacity=".38"/><rect x="-1" y="2" width="22" height="6" rx="2" fill="#c9a46a" stroke="'+O+'" stroke-width="1.6"/><path d="M 1 4 h 18" stroke="#fff" stroke-width="1.2" opacity=".55"/><g fill="'+col+'" stroke="'+O+'" stroke-width=".9"><ellipse cx="6" cy="25" rx="3.4" ry="2.4"/><ellipse cx="13" cy="25" rx="3.4" ry="2.4"/><ellipse cx="9.5" cy="20.5" rx="3.4" ry="2.4"/><ellipse cx="4" cy="19" rx="3" ry="2.2"/><ellipse cx="15" cy="19.5" rx="3" ry="2.2"/></g><g fill="#fff" opacity=".55"><ellipse cx="5" cy="24" rx="1.2" ry=".7"/><ellipse cx="12" cy="24" rx="1.2" ry=".7"/><ellipse cx="8.5" cy="19.6" rx="1.2" ry=".7"/></g><path d="M 4 10 v 14" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></g>'}
  function lantern(x,y,r){
    return '<line x1="'+x+'" y1="12" x2="'+x+'" y2="'+(y-r)+'" stroke="'+O+'" stroke-width="1.6"/>'
     +'<rect x="'+(x-4)+'" y="'+(y-r-3)+'" width="8" height="5" rx="2" fill="#6b4423" stroke="'+O+'" stroke-width="1.3"/>'
     +'<ellipse cx="'+x+'" cy="'+y+'" rx="'+(r*.9)+'" ry="'+r+'" fill="#ffdc78" stroke="'+O+'" stroke-width="1.8"/>'
     +'<path d="M '+x+' '+(y-r)+' C '+(x+r*1.1)+' '+(y-r*.5)+' '+(x+r*1.1)+' '+(y+r*.5)+' '+x+' '+(y+r)+' C '+(x+r*.4)+' '+(y+r*.5)+' '+(x+r*.4)+' '+(y-r*.5)+' '+x+' '+(y-r)+' Z" fill="#f2a93a" opacity=".5"/>'
     +'<ellipse cx="'+x+'" cy="'+y+'" rx="'+(r*.5)+'" ry="'+r+'" fill="none" stroke="#d99a3a" stroke-width="1.2"/>'
     +'<ellipse cx="'+(x-r*.35)+'" cy="'+(y-r*.3)+'" rx="'+(r*.2)+'" ry="'+(r*.36)+'" fill="#fffbe8" opacity=".9"/>'
     +'<rect x="'+(x-3.5)+'" y="'+(y+r-1)+'" width="7" height="4" rx="1.5" fill="#6b4423" stroke="'+O+'" stroke-width="1.1"/>';
  }
  function leaf(x,y,rot,sc,col){return '<g transform="translate('+x+' '+y+') rotate('+rot+') scale('+sc+')"><path d="M 0 0 C 5 -8, 17 -8, 22 0 C 17 8, 5 8, 0 0 Z" fill="'+(col||"#5fae45")+'" stroke="#245e26" stroke-width="1.6"/><path d="M 0 0 C 5 5, 17 5, 22 0 C 14 2, 6 2, 0 0 Z" fill="#2f7a34" opacity=".5"/><path d="M 3 -1 Q 11 -5 19 -2" stroke="#d6f2b8" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".8"/></g>'}
  function ivy(x,len,dir){
    var d='M '+x+' 8 C '+(x+dir*10)+' '+(len*.35)+' '+(x-dir*8)+' '+(len*.65)+' '+(x+dir*4)+' '+len,s='<path d="'+d+'" stroke="#2f6a2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    for(var i=1;i<=4;i++){var t=i/5,yy=8+(len-8)*t;s+=leaf(x+dir*(i%2?5:-3)+dir*Math.sin(t*5)*5,yy,i%2?(dir>0?20:160):(dir>0?160:20),.62)}
    return s;
  }
  var s='<defs>'
   +'<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dcae"/><stop offset="1" stop-color="#e2b47e"/></linearGradient>'
   +'<linearGradient id="flr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfae72"/><stop offset="1" stop-color="#bb8650"/></linearGradient>'
   +'<radialGradient id="wl" cx=".78" cy=".35" r=".6"><stop offset="0" stop-color="#fff0b8" stop-opacity=".5"/><stop offset="1" stop-color="#fff0b8" stop-opacity="0"/></radialGradient>'
   +'<radialGradient id="lg"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".7"/><stop offset="1" stop-color="#ffd16a" stop-opacity="0"/></radialGradient>'
   +'<radialGradient id="vg" cx=".5" cy=".5" r=".72"><stop offset=".55" stop-color="#1a0c04" stop-opacity="0"/><stop offset="1" stop-color="#3a1c08" stop-opacity=".22"/></radialGradient>'
   +'<radialGradient id="htm" cx=".5" cy=".5" r=".75"><stop offset=".5" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>'
   +'<mask id="htmask"><rect width="400" height="275" fill="url(#htm)"/></mask>'
   +'<pattern id="ht" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="2.5" cy="2.5" r="1.05" fill="#24100a"/></pattern>'
   +'<filter id="ink" x="-3%" y="-3%" width="106%" height="106%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.1"/></filter>'
   +'<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 .16  0 0 0 0 .09  0 0 0 0 .03  0 0 0 .6 0"/></filter>'
   +'<clipPath id="arch"><path d="M 24 275 L 24 118 C 24 44, 110 12, 200 12 C 290 12, 376 44, 376 118 L 376 275 Z"/></clipPath>'
   +'<clipPath id="win"><circle cx="312" cy="96" r="33"/></clipPath></defs>';
  // ---------- layer A: bark, wall, floor, props ----------
  s+='<g filter="url(#ink)"><rect width="400" height="275" fill="#9a6a3c"/>';
  [6,20,36,52,70,92,118,150,182,214,246,280,310,334,352,368,384,396].forEach(function(x,i){s+='<path d="M'+x+' 0 C'+(x+6)+' 60 '+(x-6)+' 140 '+(x+3)+' 275" stroke="'+(i%3?'#2e1a0c':'#8a5e34')+'" stroke-width="'+(i%3?3:2)+'" fill="none" opacity="'+(i%3?.55:.4)+'"/>'});
  s+='<g fill="#6fae40" stroke="#3a6a20" stroke-width="1.5"><ellipse cx="22" cy="20" rx="26" ry="9" transform="rotate(-24 22 20)"/><ellipse cx="380" cy="16" rx="26" ry="9" transform="rotate(24 380 16)"/><ellipse cx="108" cy="8" rx="20" ry="6"/><ellipse cx="300" cy="6" rx="22" ry="6"/></g><g fill="#a8dc6a" opacity=".7"><ellipse cx="14" cy="14" rx="9" ry="3" transform="rotate(-24 14 14)"/><ellipse cx="372" cy="10" rx="9" ry="3" transform="rotate(24 372 10)"/></g>';
  s+='<path d="M 24 275 L 24 118 C 24 44, 110 12, 200 12 C 290 12, 376 44, 376 118 L 376 275 Z" fill="url(#wall)"/>';
  s+='<g clip-path="url(#arch)">';
  for(var px=24;px<=376;px+=26)s+='<line x1="'+px+'" y1="0" x2="'+px+'" y2="210" stroke="#b07a46" stroke-width="1.6" opacity=".35"/><line x1="'+(px+2.5)+'" y1="0" x2="'+(px+2.5)+'" y2="210" stroke="#fff" stroke-width="1.2" opacity=".14"/>';
  [[60,70],[178,150],[250,38],[338,170],[110,180],[36,150]].forEach(function(k){s+='<ellipse cx="'+k[0]+'" cy="'+k[1]+'" rx="4" ry="6.5" fill="none" stroke="#6b4423" stroke-width="1.5" opacity=".42"/><ellipse cx="'+k[0]+'" cy="'+k[1]+'" rx="1.6" ry="3" fill="#6b4423" opacity=".4"/>'});
  s+='<rect width="400" height="210" fill="url(#wl)"/>';
  // floor with grain
  s+='<path d="M 0 205 L 400 205 L 400 275 L 0 275 Z" fill="url(#flr)"/><rect y="199" width="400" height="8" fill="#a8743f" stroke="'+O+'" stroke-width="1.6"/><rect y="200" width="400" height="2" fill="#fff" opacity=".18"/>';
  [219,235,254].forEach(function(y){s+='<line x1="0" y1="'+y+'" x2="400" y2="'+y+'" stroke="#9a6838" stroke-width="1.4" opacity=".4"/>'});
  [-20,50,125,200,275,350,420].forEach(function(x){s+='<line x1="'+x+'" y1="207" x2="'+(200+(x-200)*1.55)+'" y2="275" stroke="#9a6838" stroke-width="1.4" opacity=".35"/>'});
  [[60,226],[140,244],[250,262],[330,230],[200,228],[290,246]].forEach(function(g){s+='<path d="M '+g[0]+' '+g[1]+' q 12 -2 24 0" stroke="#fff" stroke-width="1.2" fill="none" opacity=".16" stroke-linecap="round"/>'});
  // woven rug
  s+='<ellipse cx="205" cy="250" rx="150" ry="20" fill="#7fb069" stroke="#3f6a30" stroke-width="2.2"/><ellipse cx="205" cy="248" rx="146" ry="16" fill="#9ccb82" opacity=".5"/><ellipse cx="205" cy="250" rx="128" ry="15" fill="none" stroke="#c8e6a8" stroke-width="2" stroke-dasharray="7 6"/><ellipse cx="205" cy="250" rx="100" ry="11" fill="none" stroke="#5f9a4e" stroke-width="2"/><ellipse cx="205" cy="250" rx="70" ry="7" fill="none" stroke="#d6efb8" stroke-width="1.6" stroke-dasharray="4 5"/>';
  s+='</g>';
  // hanging wood slice with a sprout
  s+='<line x1="188" y1="14" x2="198" y2="52" stroke="'+O+'" stroke-width="1.6"/><line x1="214" y1="14" x2="204" y2="52" stroke="'+O+'" stroke-width="1.6"/>';
  s+='<circle cx="201" cy="70" r="22" fill="#e6b87c" stroke="'+O+'" stroke-width="2.2"/><path d="M 201 48 A 22 22 0 0 1 223 70 A 18 18 0 0 0 201 48 Z" fill="#f6d8a4" opacity=".7"/><g fill="none" stroke="#a87444" stroke-width="1.6"><circle cx="201" cy="70" r="16"/><circle cx="201" cy="70" r="10"/><circle cx="201" cy="70" r="4.5"/></g><path d="M 201 80 v -9 M 201 71 q -7 -2 -8 -8 q 7 0 8 8 M 201 71 q 7 -2 8 -8 q -7 0 -8 8" stroke="#2f7a2a" stroke-width="2" fill="#8bd05a" stroke-linecap="round"/>';
  // framed picture of an acorn
  s+='<g transform="translate(228 100) rotate(3)"><rect width="30" height="36" rx="3" fill="#8a5a2c" stroke="'+O+'" stroke-width="2"/><rect x="3" y="3" width="24" height="30" fill="#f4e6c0" stroke="'+O+'" stroke-width="1.2"/><path d="M 9 22 C 8 12 22 12 21 22 C 21 28 15 31 15 31 C 15 31 9 28 9 22 Z" fill="#c9844a" stroke="'+O+'" stroke-width="1.2"/><path d="M 7 21 C 7 10 23 10 23 21 C 18 19 12 19 7 21Z" fill="#7d5233" stroke="'+O+'" stroke-width="1.2"/></g>';
  // shelves with seed jars, books and a bowl of acorns
  s+='<g stroke="'+O+'" stroke-width="2"><rect x="34" y="112" width="104" height="7" rx="2" fill="#c58f55"/><rect x="34" y="158" width="104" height="7" rx="2" fill="#c58f55"/><path d="M 44 119 v 10 M 128 119 v 10 M 44 165 v 10 M 128 165 v 10" fill="none"/></g><g fill="#fff" opacity=".3"><rect x="36" y="113" width="100" height="1.6"/><rect x="36" y="159" width="100" height="1.6"/></g>';
  s+=jarArt(42,84,"#c9843a")+jarArt(68,84,"#6b8f3c")+jarArt(94,84,"#d9b44a");
  s+='<g transform="translate(120 96)" stroke="'+O+'" stroke-width="1.5"><rect width="8" height="16" rx="1.5" fill="#d9674a"/><rect x="8" y="2" width="7" height="14" rx="1.5" fill="#4a8fbf"/><rect x="15" y="-1" width="8" height="17" rx="1.5" fill="#e0b13a"/></g>';
  s+='<g transform="translate(44 134)"><path d="M0 14 C0 0 34 0 34 14 C34 26 0 26 0 14Z" fill="#8a5a2c" stroke="'+O+'" stroke-width="1.8"/><g fill="#c07a3c" stroke="'+O+'" stroke-width="1.2"><ellipse cx="8" cy="5" rx="5" ry="6"/><ellipse cx="18" cy="3" rx="5" ry="6"/><ellipse cx="27" cy="6" rx="5" ry="6"/></g><g fill="#f0b878" opacity=".7"><ellipse cx="6.5" cy="3" rx="1.6" ry="2.4"/><ellipse cx="16.5" cy="1" rx="1.6" ry="2.4"/></g></g>';
  s+=jarArt(96,132,"#8a5a2c");
  // little potted plant on the bottom shelf
  s+='<g transform="translate(112 144)"><path d="M0 8 h 14 l -2 11 h -10 Z" fill="#d9674a" stroke="'+O+'" stroke-width="1.6" stroke-linejoin="round"/>'+leaf(7,8,-120,.5)+leaf(7,8,-60,.5)+leaf(7,8,-90,.55)+'</g>';
  // window frame (the sky is painted in a separate layer)
  s+='<circle cx="312" cy="96" r="40" fill="#a8743f" stroke="'+O+'" stroke-width="2.4"/><path d="M 280 70 A 40 40 0 0 1 340 62" stroke="#c8935a" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/><circle cx="312" cy="96" r="35" fill="#2a1a0c"/></g>';
  // ---------- layer B (drawn after the sky) ----------
  s+='<g id="skyLayer" clip-path="url(#win)"></g>';
  s+='<g filter="url(#ink)">';
  s+='<path d="M 312 63 V 129 M 279 96 H 345" stroke="#5a3a1c" stroke-width="3.4"/><path d="M 312 63 V 129 M 279 96 H 345" stroke="#c8935a" stroke-width="1" opacity=".6" transform="translate(-1 -1)"/><circle cx="312" cy="96" r="33" fill="none" stroke="'+O+'" stroke-width="1.8"/><path d="M 289 78 A 28 28 0 0 1 308 68" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/><path d="M 330 118 A 28 28 0 0 0 340 106" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".4"/>';
  s+='<rect x="276" y="135" width="72" height="8" rx="3" fill="#c58f55" stroke="'+O+'" stroke-width="2"/><rect x="278" y="136" width="68" height="2" fill="#fff" opacity=".25"/>';
  // sill decorations
  s+='<g transform="translate(284 120)"><path d="M0 8 h 12 l -2 8 h -8 Z" fill="#d98a4a" stroke="'+O+'" stroke-width="1.4"/>'+leaf(6,8,-100,.42)+leaf(6,8,-70,.42)+'</g>';
  // ivy at the top corners
  s+=ivy(40,60,1)+ivy(360,52,-1)+ivy(270,34,1);
  // fairy lights
  s+='<path d="M 36 120 Q 200 -8 364 120" fill="none" stroke="'+O+'" stroke-width="1.4" opacity=".7"/>';
  [.12,.24,.36,.5,.64,.76,.88].forEach(function(t){var x=36+t*328,y=(1-t)*(1-t)*120+2*t*(1-t)*(-8)+t*t*120;s+='<circle cx="'+x+'" cy="'+(y+4)+'" r="9" fill="url(#lg)"/><circle cx="'+x+'" cy="'+(y+4)+'" r="3.2" fill="#fff3b0" stroke="'+O+'" stroke-width="1"/><circle cx="'+(x-1)+'" cy="'+(y+3)+'" r="1" fill="#fff"/>'});
  s+=lantern(116,66,12)+lantern(286,48,13);
  function root(d,w){return '<path d="'+d+'" stroke="#6a4424" stroke-width="'+(w+4)+'" fill="none" stroke-linecap="round"/><path d="'+d+'" stroke="#8a5a30" stroke-width="'+w+'" fill="none" stroke-linecap="round"/><path d="'+d+'" stroke="#c28a50" stroke-width="'+(w*.3)+'" fill="none" stroke-linecap="round" opacity=".6" transform="translate(-2 -2)"/>'}
  s+=root("M 24 150 C 40 180 24 210 54 232 C 70 244 96 238 104 252",11)+root("M 376 150 C 360 184 378 214 346 236 C 330 248 306 242 296 258",11)+root("M 24 218 C 30 232 40 238 52 240",7);
  s+='</g>';
  // ---------- painted finish: vignette, manga screentone in the corners, film grain ----------
  s+='<rect width="400" height="275" fill="url(#vg)"/>';
  s+='<rect width="400" height="275" filter="url(#grain)" opacity=".08" style="mix-blend-mode:multiply"/>';
  $("bg").innerHTML=s;
})();

/* ---------- time of day: the window, the light and the lanterns follow the clock ---------- */
var KF=[
 {h:0,  t:"#080d2a",b:"#1a2a62",a:"#0c1450",aa:.66, bc:"#b9c8ff",bs:.22,lg:1,  st:1,  hf:"#1c2b57",hn:"#10203f",lf:"#0c2a2a",cl:"#3a4a8a",rim:"#a8bcff"},
 {h:5,  t:"#17265a",b:"#6a5a98",a:"#1e2468",aa:.5, bc:"#cdbbff",bs:.2, lg:.9, st:.6, hf:"#3b3a6c",hn:"#242c58",lf:"#173a32",cl:"#8a74b0",rim:"#c8b8ff"},
 {h:6.5,t:"#7aa0dc",b:"#ffb58a",a:"#ffb08a",aa:.12,bc:"#ffc896",bs:.5, lg:.4, st:0,  hf:"#a89ac0",hn:"#6f9a7a",lf:"#2f7a40",cl:"#ffd2c0",rim:"#ffd0a0"},
 {h:8,  t:"#6ec2f2",b:"#dbf2fb",a:"#fff0c8",aa:0,  bc:"#fff0b0",bs:.75,lg:.12,st:0,  hf:"#9ad7b0",hn:"#58b85c",lf:"#3f9a3c",cl:"#ffffff",rim:"#fff0c0"},
 {h:12, t:"#4fb4ee",b:"#cdeefb",a:"#ffffff",aa:0,  bc:"#fff6c0",bs:.85,lg:.08,st:0,  hf:"#86d4a0",hn:"#4cae52",lf:"#3a9a3a",cl:"#ffffff",rim:"#fff6d0"},
 {h:16, t:"#66b8ea",b:"#f6efc9",a:"#ffe8b0",aa:.05,bc:"#ffe2a0",bs:.8, lg:.15,st:0,  hf:"#8ccf9a",hn:"#52ab50",lf:"#3a8a38",cl:"#fff6e0",rim:"#ffe2a8"},
 {h:18, t:"#4a62b0",b:"#ff9a5c",a:"#ff9a60",aa:.2, bc:"#ffae6a",bs:.7, lg:.4, st:0,  hf:"#a47aa0",hn:"#5a6a6a",lf:"#2f6a38",cl:"#ffb08a",rim:"#ffc08a"},
 {h:19.5,t:"#2c2c70",b:"#c4507c",a:"#4a2a70",aa:.4,bc:"#ff9ab0",bs:.4, lg:.75,st:.3, hf:"#5a3a6a",hn:"#2e2a52",lf:"#1e3a38",cl:"#d0709a",rim:"#ffb0c0"},
 {h:21, t:"#0b1236",b:"#1b2c66",a:"#0c1450",aa:.66, bc:"#b9c8ff",bs:.22,lg:1,  st:1,  hf:"#1c2b57",hn:"#10203f",lf:"#0c2a2a",cl:"#3a4a8a",rim:"#a8bcff"},
 {h:24, t:"#080d2a",b:"#1a2a62",a:"#0c1450",aa:.66, bc:"#b9c8ff",bs:.22,lg:1,  st:1,  hf:"#1c2b57",hn:"#10203f",lf:"#0c2a2a",cl:"#3a4a8a",rim:"#a8bcff"}
];
var KCOLS=["t","b","a","bc","hf","hn","lf","cl","rim"],KNUMS=["aa","bs","lg","st"];
function hexRgb(c){return [parseInt(c.substr(1,2),16),parseInt(c.substr(3,2),16),parseInt(c.substr(5,2),16)]}
function rgbHex(a){return "#"+a.map(function(v){v=Math.max(0,Math.min(255,Math.round(v)));return (v<16?"0":"")+v.toString(16)}).join("")}
function mixC(a,b,t){var x=hexRgb(a),y=hexRgb(b);return rgbHex([x[0]+(y[0]-x[0])*t,x[1]+(y[1]-x[1])*t,x[2]+(y[2]-x[2])*t])}
function sampleSky(h){
  var i=0;while(i<KF.length-2&&h>=KF[i+1].h)i++;
  var a=KF[i],b=KF[i+1],t=(h-a.h)/(b.h-a.h),k={};
  KCOLS.forEach(function(c){k[c]=mixC(a[c],b[c],t)});
  KNUMS.forEach(function(n){k[n]=a[n]+(b[n]-a[n])*t});
  return k;
}
function fmtTime(h){var hh=Math.floor(h),mm=Math.round((h-hh)*60);if(mm===60){hh++;mm=0}hh=hh%24;var ap=hh>=12?"pm":"am",h12=hh%12||12;return h12+":"+(mm<10?"0":"")+mm+" "+ap}
function skySvg(h,k){
  var s='<defs><linearGradient id="skg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+k.t+'"/><stop offset="1" stop-color="'+k.b+'"/></linearGradient><radialGradient id="sunh"><stop offset="0" stop-color="#fff6c0" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c0" stop-opacity="0"/></radialGradient></defs>';
  s+='<rect x="270" y="56" width="84" height="84" fill="url(#skg)"/>';
  if(k.st>.02){[[290,74],[300,66],[322,70],[336,78],[344,92],[284,92],[308,84],[330,66],[296,102],[318,60],[340,66],[288,80]].forEach(function(p,i){
    s+='<path d="M '+p[0]+' '+(p[1]-2.4)+' L '+(p[0]+.7)+' '+(p[1]-.7)+' L '+(p[0]+2.4)+' '+p[1]+' L '+(p[0]+.7)+' '+(p[1]+.7)+' L '+p[0]+' '+(p[1]+2.4)+' L '+(p[0]-.7)+' '+(p[1]+.7)+' L '+(p[0]-2.4)+' '+p[1]+' L '+(p[0]-.7)+' '+(p[1]-.7)+' Z" fill="#fff8d8" opacity="'+(k.st*(.5+.5*((i*37)%10)/10))+'" class="twk" style="animation-delay:-'+(i*.6)+'s"/>'})}
  var sunUp=h>=5.8&&h<=18.7;
  if(sunUp){var t=Math.max(0,Math.min(1,(h-6)/12.5)),sx=282+t*60,sy=120-Math.sin(Math.PI*t)*58,e=Math.abs(t-.5)*2,col=mixC("#fff3a8","#ff9a50",Math.pow(e,2));
    s+='<circle cx="'+sx+'" cy="'+sy+'" r="20" fill="url(#sunh)"/><circle cx="'+sx+'" cy="'+sy+'" r="7.5" fill="'+col+'"/><circle cx="'+(sx-2)+'" cy="'+(sy-2)+'" r="2.6" fill="#fff" opacity=".7"/>'}
  if(k.st>.05){var n=h>=18.5?(h-18.5)/11.5:(h+5.5)/11.5;n=Math.max(0,Math.min(1,n));var mx=282+n*60,my=118-Math.sin(Math.PI*n)*54;
    s+='<circle cx="'+mx+'" cy="'+my+'" r="17" fill="#cfe0ff" opacity="'+(.35*k.st)+'"/><g opacity="'+Math.min(1,k.st*1.4)+'"><circle cx="'+mx+'" cy="'+my+'" r="7.5" fill="#f6f8ff"/><circle cx="'+(mx-2.5)+'" cy="'+(my-1.5)+'" r="1.5" fill="#d3dcf2"/><circle cx="'+(mx+2.5)+'" cy="'+(my+2.5)+'" r="1.1" fill="#d3dcf2"/><circle cx="'+(mx+1)+'" cy="'+(my-3.4)+'" r=".9" fill="#d3dcf2"/></g>'}
  s+='<g class="wcloud" fill="'+k.cl+'" opacity=".92"><ellipse cx="290" cy="84" rx="14" ry="5"/><ellipse cx="301" cy="79" rx="10" ry="6.5"/><ellipse cx="311" cy="84.5" rx="13" ry="5"/></g><g class="wcloud w2" fill="'+k.cl+'" opacity=".8"><ellipse cx="330" cy="102" rx="11" ry="4"/><ellipse cx="338" cy="98.5" rx="8" ry="5"/></g>';
  s+='<path d="M 270 122 C 292 108 310 112 326 118 C 338 112 350 114 358 120 L 358 142 L 270 142 Z" fill="'+k.hf+'"/>';
  s+='<path d="M 270 129 C 290 119 306 125 320 131 C 334 123 348 125 358 131 L 358 142 L 270 142 Z" fill="'+k.hn+'"/>';
  [[286,116],[300,119],[340,121]].forEach(function(p){s+='<ellipse cx="'+p[0]+'" cy="'+p[1]+'" rx="4" ry="5" fill="'+k.lf+'" opacity=".8"/>'});
  s+='<ellipse cx="282" cy="126" rx="15" ry="6" fill="'+k.lf+'" transform="rotate(-24 282 126)"/><ellipse cx="344" cy="68" rx="14" ry="5" fill="'+k.lf+'" transform="rotate(34 344 68)"/><ellipse cx="338" cy="128" rx="13" ry="5" fill="'+k.lf+'" transform="rotate(14 338 128)"/>';
  if(k.st>.5){[[300,112],[318,106],[336,114],[292,100]].forEach(function(p,i){s+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="1.6" fill="#f4ff9a" class="ffl" style="animation-delay:-'+(i*1.3)+'s"/>'})}
  return s;
}
/* Seven room phases. amb/aa: room shading colour and strength (the window is never shaded). lg: lamp glow. */
var ROOM_PHASES=[
  {from:0,name:"Midnight",amb:"#101a48",aa:.8,lg:.22,cx:"15%",cw:"40%"},
  {from:5.5,name:"Dawn",amb:"#d9a6d6",aa:.45,lg:.25,cx:"20%",cw:"40%"},
  {from:8.5,name:"Morning",amb:"#ffd68a",aa:.22,lg:.15,cx:"24%",cw:"40%"},
  {from:14,name:"Mid afternoon",amb:"#ffe2a8",aa:.1,lg:.05,cx:"16%",cw:"40%"},
  {from:17.5,name:"Dusk",amb:"#f28452",aa:.45,lg:.35,cx:"23%",cw:"40%"},
  {from:19.5,name:"Evening",amb:"#8c6478",aa:.45,lg:1,cx:"11%",cw:"40%"},
  {from:21.5,name:"Late evening",amb:"#26357e",aa:.62,lg:1,cx:"14%",cw:"40%"}
];
/* window sky per phase, so the view outside matches each scene */
var SKYP={
  "Dawn":{t:"#a88fd6",b:"#ffc2c6",cl:"#ffe2ec",hf:"#b8a0c8",hn:"#8a9ab0",st:0,bc:"#ffc6d6",bs:.45},
  "Morning":{t:"#8ccff4",b:"#fff1b4",cl:"#ffffff",bc:"#ffe08a",bs:.85,st:0},
  "Dusk":{t:"#7a62b4",b:"#ff9a5a",cl:"#ffb48a",hf:"#a87a98",hn:"#6a5a6a",bc:"#ffae6a",bs:.75,st:0},
  "Evening":{t:"#283a82",b:"#a27ccc",cl:"#c890c0",hf:"#4a3a6a",hn:"#2a2a52",st:.35,bc:"#c8b0ff",bs:.25},
  "Late evening":{t:"#0b1438",b:"#1e3070",st:1,bc:"#b9c8ff",bs:.15},
  "Midnight":{t:"#060b26",b:"#16245a",st:1,bc:"#b9c8ff",bs:.12}
};
function roomPhase(h){
  var p=ROOM_PHASES[0];
  for(var i=0;i<ROOM_PHASES.length;i++)if(h>=ROOM_PHASES[i].from)p=ROOM_PHASES[i];
  return p;
}
function applyLight(){
  if(!curK)return;var sc=$("scene");
  // Room light by hour: Day (bright), Night (dark, lamps on), Midnight (super dark, lamps on).
  // The window stays unshaded because .ambient is masked around it.
  var ph=roomPhase(curHour);
  sc.style.setProperty("--amb",ph.amb);sc.style.setProperty("--ambA",ph.aa.toFixed(2));
  sc.style.setProperty("--beamC",curK.bc);
  sc.style.setProperty("--beam",(curK.bs*(.3+.7*curScore/100)).toFixed(2));
  sc.style.setProperty("--wg",(curK.bs*.55).toFixed(2));
  sc.style.setProperty("--lg",ph.lg.toFixed(2));
  sc.style.setProperty("--cx",ph.cx);sc.style.setProperty("--cw",ph.cw);
  sc.style.setProperty("--rim",curK.rim);
  sc.style.setProperty("--bdx",(curBdx).toFixed(1)+"%");
}
var curBdx=0,curHour=12;
function setHour(h){
  curHour=h;var k=sampleSky(h);
  // Late afternoon (16:00–18:00): an orange sky through the window.
  var sp=SKYP[roomPhase(h).name];if(sp)k=Object.assign({},k,sp);
  curK=k;
  $("skyLayer").innerHTML=skySvg(h,k);
  var sunUp=h>=5.8&&h<=18.7,n=h>=18.5?(h-18.5)/11.5:(h+5.5)/11.5;
  curBdx=sunUp?(h-12)/6.5*13:((Math.max(0,Math.min(1,n)))-.5)*12;
  $("clkTx").textContent=fmtTime(h);
  $("clkIc").textContent=(h<4.5||h>=20.5)?"\uD83C\uDF19":h<7?"\uD83C\uDF05":h<17?"\u2600\uFE0F":h<19.8?"\uD83C\uDF07":"\uD83C\uDF19";
  $("hourLbl").textContent=fmtTime(h);$("hour").value=h;
  $("scene").dataset.night=k.st>.5?"1":"0";
  applyLight();
  if(typeof lastMood==="string")drawChip(chipMood);
}
function realHour(){var d=new Date();return d.getHours()+d.getMinutes()/60}
$("hour").addEventListener("input",function(){liveClock=false;$("liveBtn").classList.remove("on");setHour(+this.value)});
$("liveBtn").addEventListener("click",function(){liveClock=true;this.classList.add("on");setHour(realHour())});
setInterval(function(){if(liveClock)setHour(realHour())},60000);
liveClock=true;$("liveBtn").classList.add("on");setHour(realHour());


/* ---------- Pip, sitting slim (option C), drawn facing left and flipped by CSS to look at the plant ---------- */
var O="#4a2c1c",BASE="#e8b47c",DARK="#8f6040",CREAM="#fdf7ec",TAIL="#dfac75",TAILHI="#f2d3a8";
var CHIP={body:[{cx:6,cy:-52,rx:32,ry:46},{cx:14,cy:-22,rx:34,ry:24}],head:{x:-22,y:-112,rx:34,ry:30},
  paws:[{cx:-30,cy:-62,rx:8,ry:6},{cx:-14,cy:-58,rx:8,ry:6}],feet:[{cx:-14,cy:-1,rx:15,ry:6},{cx:30,cy:0,rx:19,ry:6.5}],
  belly:{cx:-14,cy:-46,rx:20,ry:36},
  stripes:[["M 14 -96 C 42 -84, 48 -52, 38 -24",DARK,5.5],["M 6 -92 C 32 -80, 38 -52, 28 -24",CREAM,4],["M -2 -86 C 22 -74, 28 -52, 18 -24",DARK,5]],
  tail:"M 42 -22 C 84 -26, 102 -76, 84 -114 C 76 -130, 58 -128, 60 -114 C 64 -100, 78 -82, 62 -54 C 56 -42, 48 -38, 42 -36 Z",tailLine:"M 82 -116 C 98 -84, 84 -46, 52 -30"};
function ell(s){return '<ellipse cx="'+s.cx+'" cy="'+s.cy+'" rx="'+s.rx+'" ry="'+s.ry+'"'+(s.rot?' transform="rotate('+s.rot+' '+s.cx+' '+s.cy+')"':'')+'/>'}
function qp(a,b,c,d,e,f,w,col){return '<path d="M '+a+' '+b+' Q '+c+' '+d+' '+e+' '+f+'" stroke="'+col+'" stroke-width="'+w+'" fill="none" stroke-linecap="round"/>'}
var cid=0;
/* Winter outfit (hat, scarf, knit sweater, mittens, boots). Set to false for the summer overalls. */
var WINTER=true;
function chipSvg(mood,vb,act){
  act=act||"mug";var WN=WINTER;var PAWC=WN?"#d03c31":"#f0984c";var PJ=act==="tea"||act==="sleep";
  var INK="#5a3220",FUR="#f0984c",FURLT="#fbc285",FURSH="#d27a34",CREAM="#fff2dc",CREAMSH="#f0d9b8",
      RED="#d03c31",REDSH="#a82b24",REDLT="#e65a4c",PINK="#f7b2a8",BLUSH="#f7968f";
  var id="r"+(cid++);
  function E(cx,cy,a,b,extra){return '<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+a+'" ry="'+b+'"'+(extra||'')+'/>'}
  function pen(x0,y0,cx,cy,x1,y1,w,fill,op){
    var dx=x1-x0,dy=y1-y0,l=Math.sqrt(dx*dx+dy*dy)||1,nx=-dy/l*w,ny=dx/l*w;
    return '<path d="M '+x0+' '+y0+' Q '+(cx+nx).toFixed(1)+' '+(cy+ny).toFixed(1)+' '+x1+' '+y1+' Q '+(cx-nx).toFixed(1)+' '+(cy-ny).toFixed(1)+' '+x0+' '+y0+' Z" fill="'+(fill||INK)+'"'+(op?' opacity="'+op+'"':'')+'/>';
  }
  function inked(d,fill,w){return '<path d="'+d+'" fill="'+fill+'" stroke="'+INK+'" stroke-width="'+(w||2.6)+'" stroke-linejoin="round"/>'}

  /* fluffy tail: outer edge is a row of fur clumps, inner edge is smooth */
  var TP=[[6,-8],[44,-1],[82,-18],[104,-52],[106,-90],[90,-122],[60,-140],[32,-136],[20,-126]];
  var TAIL="M "+TP[0][0]+" "+TP[0][1];
  for(var i=0;i<TP.length-1;i++){
    var a=TP[i],b=TP[i+1],dx=b[0]-a[0],dy=b[1]-a[1],k=.16,nx=-dy*k,ny=dx*k;
    TAIL+=" C "+(a[0]+dx*.25+nx).toFixed(1)+" "+(a[1]+dy*.25+ny).toFixed(1)+" "+(a[0]+dx*.8+nx).toFixed(1)+" "+(a[1]+dy*.8+ny).toFixed(1)+" "+b[0]+" "+b[1];
  }
  TAIL+=" C 13 -116 17 -104 28 -104 C 40 -104 46 -96 46 -84 C 46 -66 34 -54 22 -44 C 14 -36 10 -26 8 -18 Z";
  var SWIRL="M 12 -14 C 46 -8 78 -26 86 -58 C 94 -92 74 -122 50 -122 C 34 -122 26 -106 34 -96 C 38 -92 44 -92 46 -96 C 42 -98 40 -104 46 -108 C 60 -114 74 -94 70 -66 C 66 -40 44 -26 12 -14 Z";
  /* wide head with little cheek tufts */
  var HEAD="M -22 -140 C 6 -140 26 -124 26 -102 C 26 -95 24 -89 21 -85 C 24 -82 27 -80 30 -78 C 26 -77 21 -77 17 -77 C 9 -68 -6 -64 -22 -64 C -38 -64 -53 -68 -61 -77 C -65 -77 -70 -77 -74 -78 C -71 -80 -68 -82 -65 -85 C -68 -89 -70 -95 -70 -102 C -70 -124 -50 -140 -22 -140 Z";
  var MASK="M -76 -84 C -64 -70 -44 -64 -22 -64 C 0 -64 20 -72 30 -84 C 20 -93 4 -94 -8 -88 C -16 -96 -28 -99 -36 -97 C -44 -99 -56 -96 -62 -90 C -67 -91 -72 -89 -76 -84 Z";
  var BODY="M -48 -66 C -60 -50 -62 -20 -56 -8 C -50 0 -36 2 -20 2 C -2 2 12 0 16 -8 C 22 -20 18 -50 8 -66 Z";
  var WRAP="M -58 -72 C -38 -60 -6 -60 14 -72 C 18 -66 18 -58 14 -54 C -6 -45 -38 -45 -60 -54 C -63 -60 -62 -66 -58 -72 Z";
  var SCEND="M 1 -56 C 5 -56 10 -57 14 -58 C 15 -48 15 -38 14 -28 L 2 -28 C 2 -38 1 -48 1 -56 Z";
  var ARM_FAR="M -50 -62 C -61 -55 -64 -45 -59 -38 C -57 -35 -53 -35 -51 -38 C -51 -46 -47 -53 -42 -57 Z";
  var ARM_NEAR="M 7 -58 C 3 -46 -12 -38 -28 -37 C -33 -35 -33 -29 -28 -29 C -10 -29 7 -39 13 -52 Z";
  function ear(cx,by,hw,h,tx){
    var ty=by-h;
    return 'M '+(cx-hw)+' '+by+' C '+(cx-hw-3)+' '+(by-h*.5)+' '+(tx-hw*.45)+' '+(ty+3)+' '+tx+' '+ty+' C '+(tx+hw*.45)+' '+(ty+3)+' '+(cx+hw+3)+' '+(by-h*.5)+' '+(cx+hw)+' '+by+' Z';
  }
  function earInner(cx,by,hw,h,tx){
    var ty=by-h+8;
    return 'M '+(cx-hw*.55)+' '+(by-2)+' C '+(cx-hw*.7)+' '+(by-h*.45)+' '+(tx-hw*.3)+' '+(ty+2)+' '+tx+' '+ty+' C '+(tx+hw*.3)+' '+(ty+2)+' '+(cx+hw*.7)+' '+(by-h*.45)+' '+(cx+hw*.55)+' '+(by-2)+' Z';
  }

  var s='<svg viewBox="'+(vb||"-110 -172 240 184")+'" xmlns="http://www.w3.org/2000/svg"><defs>'
    +'<radialGradient id="hf'+id+'" gradientUnits="userSpaceOnUse" cx="-26" cy="-130" r="72"><stop offset="0" stop-color="'+FURLT+'"/><stop offset=".6" stop-color="'+FUR+'"/><stop offset="1" stop-color="'+FURSH+'"/></radialGradient>'
    +'<radialGradient id="tf'+id+'" gradientUnits="userSpaceOnUse" cx="56" cy="-96" r="80"><stop offset="0" stop-color="'+FURLT+'"/><stop offset=".55" stop-color="'+FUR+'"/><stop offset="1" stop-color="'+FURSH+'"/></radialGradient>'
    +'<linearGradient id="sw'+id+'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="'+REDSH+'"/><stop offset=".4" stop-color="'+RED+'"/><stop offset="1" stop-color="'+REDLT+'"/></linearGradient>'
    +'<linearGradient id="ey'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c0e07"/><stop offset=".6" stop-color="#46250f"/><stop offset="1" stop-color="#8f5628"/></linearGradient>'
    +'<filter id="b'+id+'" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>'
    +'<clipPath id="ct'+id+'"><path d="'+TAIL+'"/></clipPath><clipPath id="ch'+id+'"><path d="'+HEAD+'"/></clipPath>'
    +'<clipPath id="cb'+id+'"><path d="'+BODY+'"/></clipPath><clipPath id="cw'+id+'"><path d="'+WRAP+'"/></clipPath></defs>';

  if(act!=="sleep")s+=E(6,3,68,6,' fill="#2a1408" opacity=".18" filter="url(#b'+id+')"');

  var TAILSVG='';
  /* tail */
  TAILSVG+=inked(TAIL,'url(#tf'+id+')',2.8);
  TAILSVG+='<g clip-path="url(#ct'+id+')"><path d="'+SWIRL+'" fill="'+CREAM+'"/>'
    +'<path d="'+SWIRL+'" fill="none" stroke="'+CREAMSH+'" stroke-width="2.4" opacity=".8"/>'
    +pen(96,-96,100,-76,96,-56,1.1,FURSH,.7)+pen(78,-124,88,-116,94,-104,1,FURSH,.7)+pen(50,-134,62,-134,72,-130,1,FURSH,.6)
    +pen(84,-30,92,-40,96,-52,1,FURSH,.6)+pen(30,-6,44,-6,56,-10,1,FURSH,.5)
    +pen(58,-112,66,-110,72,-102,1.6,'#fff',.5)+'</g>';

  if(act!=="sleep")s+=TAILSVG;

  /* ears behind the head */
  var droop=mood==="sad"?3:0;
  s+=inked(ear(4,-126,12,36,9+droop),FUR,2.6)+'<path d="'+earInner(4,-126,12,36,9+droop)+'" fill="'+PINK+'"/>';
  s+=inked(ear(-48,-126,12,36,-53-droop),FUR,2.6)+'<path d="'+earInner(-48,-126,12,36,-53-droop)+'" fill="'+PINK+'"/>';

  /* outfit: red overalls over a cream shirt by day, striped pajamas at night */
  if(PJ){
    s+=inked(BODY,'#f7e9c8',2.6);
    s+='<g clip-path="url(#cb'+id+')">';
    for(var py=-62;py<6;py+=8)s+='<path d="M -66 '+py+' L 24 '+(py-3)+'" stroke="#ecd09a" stroke-width="2.6"/>';
    s+=E(-20,-46,2,2,' fill="#d9a050"')+E(-20,-32,2,2,' fill="#d9a050"')+E(-20,-18,2,2,' fill="#d9a050"')+'</g>';
  }else if(WN){
    s+=inked(BODY,'#4c8f74',2.6);
    s+='<g clip-path="url(#cb'+id+')">';
    s+='<path d="M -66 -10 L 24 -10 L 24 6 L -66 6 Z" fill="#3b7660"/>';
    for(var rx=-60;rx<20;rx+=7)s+='<path d="M '+rx+' -10 L '+rx+' 4" stroke="#2f604d" stroke-width="1.4"/>';
    s+='<path d="M -66 -10 L 24 -10" stroke="#2f604d" stroke-width="2"/>';
    function flake(x,y,r){var t='';for(var q=0;q<3;q++){var an=q*Math.PI/3;t+='M '+(x-Math.cos(an)*r).toFixed(1)+' '+(y-Math.sin(an)*r).toFixed(1)+' L '+(x+Math.cos(an)*r).toFixed(1)+' '+(y+Math.sin(an)*r).toFixed(1)+' '}return '<path d="'+t+'" stroke="#fff2dc" stroke-width="1.6" stroke-linecap="round"/>'}
    s+=flake(-44,-34,4.6)+flake(-22,-24,4.6)+flake(-8,-40,4)+flake(-34,-18,3.4);
    s+='</g>';
  }else{
    s+=inked(BODY,CREAM,2.6);
    s+='<g clip-path="url(#cb'+id+')">'
      +'<path d="M -66 -24 L 24 -24 L 24 6 L -66 6 Z" fill="url(#sw'+id+')"/>'
      +'<path d="M -46 -24 L -44 -52 L 2 -52 L 4 -24 Z" fill="url(#sw'+id+')" stroke="'+INK+'" stroke-width="1.6" stroke-linejoin="round"/>'
      +'<path d="M -43 -51 L -52 -70 M 1 -51 L 10 -70" stroke="'+INK+'" stroke-width="8" stroke-linecap="round"/>'
      +'<path d="M -43 -51 L -52 -70 M 1 -51 L 10 -70" stroke="'+RED+'" stroke-width="5.4" stroke-linecap="round"/>'
      +'<path d="M -32 -44 L -14 -44 L -14 -35 C -14 -31 -32 -31 -32 -35 Z" fill="none" stroke="'+REDSH+'" stroke-width="1.5"/>'
      +'<path d="M -20 -24 L -20 6" stroke="'+REDSH+'" stroke-width="1.4" opacity=".7"/>'
      +'</g>';
    s+=E(-42,-49,2.6,2.6,' fill="#ffcb48" stroke="'+INK+'" stroke-width="1"')+E(0,-49,2.6,2.6,' fill="#ffcb48" stroke="'+INK+'" stroke-width="1"');
  }

  if(WN&&!PJ){
    s+=inked(WRAP,'#d03c31',2.6);
    s+='<g clip-path="url(#cw'+id+')">';
    for(var sx=-62;sx<20;sx+=13)s+='<path d="M '+sx+' -78 L '+(sx+6)+' -40" stroke="#fff2dc" stroke-width="4"/>';
    s+='</g>';
    s+=inked(SCEND,'#d03c31',2.4)+'<path d="M 1.5 -46 L 14.5 -47.5 M 1.5 -38 L 14.5 -39.5" stroke="#fff2dc" stroke-width="3"/><path d="M 4 -28 v 6 M 8 -28 v 6 M 12 -28 v 6" stroke="#d03c31" stroke-width="2.2" stroke-linecap="round"/>';
  }
  /* dawn: arms stretched up beside the head (drawn before the head) */
  if(act==="stretch"){
    s+='<path d="M 4 -62 C 18 -80 30 -96 34 -116 M -50 -62 C -66 -80 -78 -96 -82 -116" stroke="'+INK+'" stroke-width="13" fill="none" stroke-linecap="round"/>'
      +'<path d="M 4 -62 C 18 -80 30 -96 34 -116 M -50 -62 C -66 -80 -78 -96 -82 -116" stroke="'+(WN?'#4c8f74':FUR)+'" stroke-width="8.6" fill="none" stroke-linecap="round"/>';
  }

  /* feet */
  s+=inked('M -58 -1 C -58 -9 -34 -9 -34 -1 C -34 5 -58 5 -58 -1 Z',(WN?'#8a5a3a':CREAM),2.4);
  s+=inked('M -24 0 C -24 -8 0 -8 0 0 C 0 6 -24 6 -24 0 Z',(WN?'#8a5a3a':CREAM),2.4);

  /* head */
  s+=inked(HEAD,'url(#hf'+id+')',2.8);
  s+='<g clip-path="url(#ch'+id+')"><path d="'+MASK+'" fill="'+CREAM+'"/>'
    +E(-24,-132,28,6,' fill="#fff" opacity=".35" filter="url(#b'+id+')"')+'</g>';
  s+=pen(-2,-134,4,-138,8,-140,1,FURSH,.7)+pen(-36,-136,-40,-139,-44,-140,1,FURSH,.6);

  /* eyes */
  var e1x=-17,e1y=-99,e2x=-50,e2y=-99;
  function eye(x,y,rw,rh){
    return E(x,y,rw,rh,' fill="url(#ey'+id+')" stroke="'+INK+'" stroke-width="1.3"')
      +E(x+rw*.25,y-rh*.36,rw*.46,rh*.38,' fill="#fff"')
      +E(x-rw*.34,y+rh*.44,rw*.2,rh*.15,' fill="#fff" opacity=".9"');
  }
  var face=act==="sleep"?"sleep":mood==="sad"?"sad":(act==="stretch"||act==="tea")?"sleep":mood;
  if(face==="sleep"){
    s+=pen(e1x-9,e1y,e1x,e1y+7,e1x+9,e1y,2.2)+pen(e2x-8,e2y,e2x,e2y+6,e2x+8,e2y,2);
  }else if(face==="happy"){
    s+='<g class="blink">'+pen(e1x-9,e1y+3,e1x,e1y-8,e1x+9,e1y+3,2.6)+pen(e2x-8,e2y+3,e2x,e2y-7,e2x+8,e2y+3,2.4)+'</g>';
  }else{
    s+='<g class="blink">'+eye(e1x,e1y,9.5,11)+eye(e2x,e2y,8.6,10.4)+'</g>';
  }
  if(face==="sad"){
    s+=pen(e1x+9,e1y-15,e1x,e1y-17,e1x-8,e1y-21,1.3)+pen(e2x-8,e2y-15,e2x,e2y-17,e2x+7,e2y-21,1.3);
    s+='<path d="M '+(e2x+2)+' '+(e2y+10)+' C '+(e2x-2)+' '+(e2y+16)+' '+e2x+' '+(e2y+20)+' '+(e2x+2)+' '+(e2y+20)+' C '+(e2x+4)+' '+(e2y+20)+' '+(e2x+6)+' '+(e2y+16)+' '+(e2x+2)+' '+(e2y+10)+' Z" fill="#8fd0ff" stroke="#3f86c0" stroke-width="1"/>';
  }
  var bo=mood==="happy"?.8:mood==="ok"?.65:.45;
  s+=E(-4,-84,8,4.4,' fill="'+BLUSH+'" opacity="'+bo+'" filter="url(#b'+id+')"')+E(-62,-84,6,3.8,' fill="'+BLUSH+'" opacity="'+bo+'" filter="url(#b'+id+')"');
  var nx=-35,ny=-88;
  s+='<path d="M '+(nx-3.5)+' '+(ny-2)+' C '+(nx-2)+' '+(ny-3.5)+' '+(nx+2)+' '+(ny-3.5)+' '+(nx+3.5)+' '+(ny-2)+' C '+(nx+3)+' '+(ny+1)+' '+(nx+1)+' '+(ny+2.5)+' '+nx+' '+(ny+2.5)+' C '+(nx-1)+' '+(ny+2.5)+' '+(nx-3)+' '+(ny+1)+' '+(nx-3.5)+' '+(ny-2)+' Z" fill="'+INK+'"/>'+E(nx-1,ny-1.6,1.1,.6,' fill="#fff" opacity=".8"');
  if(act==="stretch")s+=E(nx,ny+9,4.2,5.6,' fill="#b8404a" stroke="'+INK+'" stroke-width="1.3"')+E(nx,ny+11.5,2.4,1.8,' fill="#f28a96"');
  else if(face==="sleep")s+=pen(nx-4,ny+6,nx,ny+9,nx+4,ny+6,.8);
  else if(face==="happy")s+='<path d="M '+(nx-6)+' '+(ny+5)+' Q '+nx+' '+(ny+4)+' '+(nx+6)+' '+(ny+5)+' Q '+(nx+5)+' '+(ny+14)+' '+nx+' '+(ny+14)+' Q '+(nx-5)+' '+(ny+14)+' '+(nx-6)+' '+(ny+5)+' Z" fill="#c84a52" stroke="'+INK+'" stroke-width="1.3"/>'+E(nx,ny+11,3,2,' fill="#f28a96"');
  else if(face==="ok")s+=pen(nx,ny+2.5,nx,ny+4,nx,ny+5,.5)+pen(nx-5,ny+5,nx-2.5,ny+8.5,nx,ny+5,.85)+pen(nx,ny+5,nx+2.5,ny+8.5,nx+5,ny+5,.85);
  else s+=pen(nx-5,ny+10,nx,ny+6,nx+5,ny+10,.9);

  if(WN&&!PJ){
    s+=inked('M -71 -120 C -74 -154 -50 -168 -22 -168 C 6 -168 30 -154 26 -120 Z','#d03c31',2.6);
    s+='<g stroke="#a82b24" stroke-width="1.3" opacity=".7"><path d="M -40 -160 L -36 -126 M -22 -166 L -22 -126 M -4 -162 L -8 -126 M 12 -154 L 6 -126 M -56 -150 L -50 -126"/></g>';
    s+=inked(ear(4,-126,12,36,9+droop),FUR,2.6)+'<path d="'+earInner(4,-126,12,36,9+droop)+'" fill="'+PINK+'"/>';
    s+=inked(ear(-48,-126,12,36,-53-droop),FUR,2.6)+'<path d="'+earInner(-48,-126,12,36,-53-droop)+'" fill="'+PINK+'"/>';
    s+='<rect x="-75" y="-131" width="104" height="18" rx="8" fill="#fff2dc" stroke="'+INK+'" stroke-width="2.6"/>';
    for(var bx=-66;bx<26;bx+=8)s+='<path d="M '+bx+' -129 L '+bx+' -115" stroke="#e3cfa8" stroke-width="1.6"/>';
    s+=E(-22,-171,10.5,10.5,' fill="#fff7e6" stroke="'+INK+'" stroke-width="2.4"')+E(-25,-174,3.5,3,' fill="#fff" opacity=".9"');
  }
  /* nightcap at bedtime */
  if(PJ){
    s+=inked('M -66 -122 C -62 -150 -22 -170 10 -158 C 28 -151 42 -136 46 -116 C 36 -128 24 -136 16 -132 C 0 -126 -40 -120 -66 -122 Z','#f3e2bf',2.4);
    s+='<path d="M -68 -122 C -40 -116 0 -122 18 -132" stroke="'+INK+'" stroke-width="9.5" fill="none" stroke-linecap="round"/><path d="M -68 -122 C -40 -116 0 -122 18 -132" stroke="#fff7e6" stroke-width="7" fill="none" stroke-linecap="round"/>';
    s+=E(47,-113,6.5,6.5,' fill="#fff7e6" stroke="'+INK+'" stroke-width="2"');
  }

  /* what Pip is holding depends on the time of day */
  var mx=-44,my=-41;
  function paws(){return E(mx+10,my+2,5.2,6,' fill="'+PAWC+'" stroke="'+INK+'" stroke-width="2"')+E(mx-10,my+1,4.6,5.6,' fill="'+PAWC+'" stroke="'+INK+'" stroke-width="2"')}
  function mug(){
    var t=inked('M '+(mx-8)+' '+(my-9)+' L '+(mx+8)+' '+(my-9)+' L '+(mx+7)+' '+(my+9)+' C '+(mx+7)+' '+(my+11)+' '+(mx-7)+' '+(my+11)+' '+(mx-7)+' '+(my+9)+' Z',CREAM,2.4);
    t+=E(mx,my-9,8,2.4,' fill="#8a4e28" stroke="'+INK+'" stroke-width="1.8"');
    t+='<path d="M '+mx+' '+(my+5)+' C '+(mx-5)+' '+(my+1)+' '+(mx-5)+' '+(my-4)+' '+(mx-2)+' '+(my-4)+' C '+(mx-1)+' '+(my-4)+' '+mx+' '+(my-3)+' '+mx+' '+(my-2)+' C '+mx+' '+(my-3)+' '+(mx+1)+' '+(my-4)+' '+(mx+2)+' '+(my-4)+' C '+(mx+5)+' '+(my-4)+' '+(mx+5)+' '+(my+1)+' '+mx+' '+(my+5)+' Z" fill="'+RED+'"/>';
    return t;
  }
  var ARMC=PJ?'#f7e9c8':WN?'#4c8f74':FUR;
  if(act==="sleep"){
  }else if(act==="stretch"){
    s+=E(35,-119,6,6.6,' fill="'+PAWC+'" stroke="'+INK+'" stroke-width="2"')+E(-83,-119,6,6.6,' fill="'+PAWC+'" stroke="'+INK+'" stroke-width="2"');
  }else{
    if(act==="mug"||act==="tea"){
      s+=mug();
      if(act==="tea")s+='<g stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"><path d="M '+(mx-3)+' '+(my-13)+' c -4 -4 4 -7 0 -11"/><path d="M '+(mx+3)+' '+(my-13)+' c -3 -3 3 -6 0 -9"/></g>';
    }else if(act==="acorn"){
      s+=inked('M '+(mx-8)+' '+(my-3)+' C '+(mx-9)+' '+(my+7)+' '+(mx-4)+' '+(my+13)+' '+mx+' '+(my+14)+' C '+(mx+4)+' '+(my+13)+' '+(mx+9)+' '+(my+7)+' '+(mx+8)+' '+(my-3)+' Z','#e2aa60',2.2);
      s+=inked('M '+(mx-10)+' '+(my-2)+' C '+(mx-10)+' '+(my-10)+' '+(mx+10)+' '+(my-10)+' '+(mx+10)+' '+(my-2)+' C '+(mx+4)+' '+mx+' '+(mx-4)+' '+mx+' '+(mx-10)+' '+(my-2)+' Z','#8c5528',2.2);
      s+=pen(mx,my-9,mx+1,my-13,mx+4,my-15,1.3);
    }else if(act==="can"){
      /* watering can, spout toward the jar, with a few drops */
      s+='<path d="M '+(mx-10)+' '+(my-2)+' L '+(mx-30)+' '+(my-16)+'" stroke="'+INK+'" stroke-width="7" stroke-linecap="round"/><path d="M '+(mx-10)+' '+(my-2)+' L '+(mx-30)+' '+(my-16)+'" stroke="#7cc3b4" stroke-width="4.2" stroke-linecap="round"/>';
      s+=E(mx-32,my-18,4.5,3,' fill="#7cc3b4" stroke="'+INK+'" stroke-width="1.8" transform="rotate(-35 '+(mx-32)+' '+(my-18)+')"');
      s+=inked('M '+(mx-11)+' '+(my-8)+' C '+(mx-11)+' '+(my+12)+' '+(mx+11)+' '+(my+12)+' '+(mx+11)+' '+(my-8)+' Z','#7cc3b4',2.4);
      s+='<path d="M '+(mx-6)+' '+(my-8)+' C '+(mx-6)+' '+(my-20)+' '+(mx+6)+' '+(my-20)+' '+(mx+6)+' '+(my-8)+'" stroke="'+INK+'" stroke-width="2.4" fill="none"/>';
      s+='<path d="M '+(mx-8)+' '+(my-2)+' Q '+mx+' '+(my+1)+' '+(mx+8)+' '+(my-2)+'" stroke="#c8ece4" stroke-width="2" fill="none"/>';
      [[mx-40,my-14],[mx-44,my-6],[mx-38,my-2]].forEach(function(d){s+='<path d="M '+d[0]+' '+(d[1]-3)+' q -2.4 3.6 0 5 q 2.4 -1.4 0 -5 z" fill="#8fd0ff" stroke="#3f86c0" stroke-width=".8"/>'});
    }else if(act==="book"){
      s+=inked('M '+(mx-15)+' '+(my-8)+' L '+mx+' '+(my-4)+' L '+(mx+15)+' '+(my-8)+' L '+(mx+15)+' '+(my+10)+' L '+mx+' '+(my+14)+' L '+(mx-15)+' '+(my+10)+' Z','#5f9a4e',2.2);
      s+=inked('M '+(mx-13)+' '+(my-9)+' Q '+(mx-6)+' '+(my-10)+' '+mx+' '+(my-5)+' L '+mx+' '+(my+11)+' Q '+(mx-6)+' '+(my+6)+' '+(mx-13)+' '+(my+7)+' Z',CREAM,1.6);
      s+=inked('M '+(mx+13)+' '+(my-9)+' Q '+(mx+6)+' '+(my-10)+' '+mx+' '+(my-5)+' L '+mx+' '+(my+11)+' Q '+(mx+6)+' '+(my+6)+' '+(mx+13)+' '+(my+7)+' Z',CREAM,1.6);
      for(var ly=-4;ly<8;ly+=3.5)s+='<path d="M '+(mx-10)+' '+(my+ly)+' h 7 M '+(mx+3)+' '+(my+ly)+' h 7" stroke="#c9b28c" stroke-width="1"/>';
    }
    s+=inked(ARM_NEAR,ARMC,2.2);
    s+=paws();
  }

  /* mood marks beside the head, as in the photo */
  function marks(c){return pen(-72,-140,-76,-148,-79,-156,2.2,c)+pen(-80,-132,-87,-137,-94,-141,2.2,c)+pen(-82,-122,-90,-122,-98,-122,2.2,c)}
  function zed(x,y,k){return '<g transform="translate('+(2*x)+' 0) scale(-1 1)"><path d="M '+(x-k)+' '+(y-k)+' h '+(2*k)+' l '+(-2*k)+' '+(2*k)+' h '+(2*k)+'" stroke="#6f86c8" stroke-width="'+(k*.5)+'" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>'}
  if(act==="sleep"){}
  else if(face==="sleep"){}
  else if(face==="happy")s+=marks('#ffc72e');
  else if(face==="ok")s+=marks('#f2643a');
  else s+='<path d="M -84 -124 c -7 0 -9 -10 -2 -12 c 7 -2 12 7 5 12 c -9 5 -17 -7 -10 -16 c 8 -10 22 -3 19 9" fill="none" stroke="#3f86c0" stroke-width="2.6" stroke-linecap="round"/>';
  var cut=s.indexOf('</defs>')+7,pre=s.slice(0,cut),fig=s.slice(cut);
  if(act==="sleep"){
    /* curled up asleep on a pillow under a fluffy blanket, tail at the foot end */
    var out=pre+E(0,4,104,7,' fill="#0a0820" opacity=".25" filter="url(#b'+id+')"');
    out+=inked('M 40 -4 C 40 -26 70 -34 104 -30 C 126 -28 132 -14 128 -4 C 124 4 100 6 72 6 C 52 6 40 4 40 -4 Z','#efe6fb',2.4)+'<path d="M 50 -6 C 70 -14 100 -16 122 -10" stroke="#d6c6f0" stroke-width="2" fill="none"/>';
    out+='<g transform="translate(-112 -6) scale(.56)">'+TAILSVG+'</g>';
    out+='<g transform="translate(-6 -22) rotate(90) scale(.78)">'+fig+'</g>';
    out+=inked('M 48 -28 C 40 -58 0 -68 -40 -64 C -80 -60 -102 -42 -100 -12 C -100 0 -92 5 -80 5 L 42 5 C 54 0 56 -14 48 -28 Z','#b5c7ee',2.6);
    out+='<path d="M 44 -30 C 20 -50 -30 -54 -70 -44" stroke="#dbe5fb" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/><path d="M -20 -60 C -24 -40 -22 -18 -16 4 M -60 -52 C -66 -34 -64 -14 -60 4" stroke="#8ea6d8" stroke-width="1.6" fill="none" opacity=".7"/>';
    [[-74,-30],[-46,-40],[-12,-44],[18,-36],[-30,-18],[0,-16],[-60,-10],[28,-12]].forEach(function(q){out+=E(q[0],q[1],2.4,2.4,' fill="#fff7e8" opacity=".9"')});
    out+=zed(58,-96,5)+zed(44,-114,7);
    return out+'</svg>';
  }
  if(act==="book"||act==="tea"){
    /* sitting on a little wooden stool */
    var st='<g stroke="'+INK+'" stroke-width="2.4" stroke-linejoin="round">'
      +'<path d="M -50 -20 L -56 4 M 10 -20 L 16 4 M -36 -20 L -38 2 M -4 -20 L -2 2" stroke-width="5" stroke-linecap="round"/>'
      +'<path d="M -50 -20 L -56 4 M 10 -20 L 16 4" stroke="#b07a42" stroke-width="2.6" stroke-linecap="round"/>'
      +'<rect x="-62" y="-28" width="84" height="10" rx="4" fill="#c4874c"/></g><rect x="-58" y="-26.5" width="76" height="2.4" rx="1" fill="#fff" opacity=".35"/>';
    return pre+E(-20,4,46,5,' fill="#2a1408" opacity=".2" filter="url(#b'+id+')"')+st+'<g transform="translate(0 -24)">'+fig+'</g></svg>';
  }
  return s+'</svg>';
}
/* ---------- jar with the plant, which grows ---------- */
function jarSvg(stage){
  var s='<svg viewBox="-14 -70 88 156" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="gl'+stage+'" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity=".78"/><stop offset=".5" stop-color="#e6f4f4" stop-opacity=".42"/><stop offset="1" stop-color="#b8d4da" stop-opacity=".6"/></linearGradient></defs>';
  var base=68,h=[0,10,22,34,50][stage],g="#8fd05e",gs="#2f6a22";
  function leaf(x,y,rot,sc){return '<g transform="translate('+x+' '+y+') rotate('+rot+') scale('+sc+')"><path d="M 0 0 C 6 -9, 20 -9, 26 0 C 20 9, 6 9, 0 0 Z" fill="'+g+'" stroke="'+gs+'" stroke-width="1.7"/><path d="M 0 0 C 6 6, 20 6, 26 0 C 17 2.4, 8 2.4, 0 0 Z" fill="#4f9a3a" opacity=".6"/><path d="M 3 0 L 22 0" stroke="#d6f2b8" stroke-width="1.2"/><path d="M 5 -2.6 Q 12 -7 20 -3" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".75"/></g>'}
  var p='';
  if(stage===0)p='<ellipse cx="30" cy="'+(base-2)+'" rx="5" ry="3.6" fill="#9a7044" stroke="#3a2210" stroke-width="1.4"/><ellipse cx="28.5" cy="'+(base-3.4)+'" rx="2" ry="1" fill="#e0b27a"/>';
  else{
    p='<path d="M 30 '+base+' Q 32 '+(base-h/2)+' 30 '+(base-h)+'" stroke="#2f6a22" stroke-width="'+(3.4+stage*.6)+'" fill="none" stroke-linecap="round"/><path d="M 30 '+base+' Q 32 '+(base-h/2)+' 30 '+(base-h)+'" stroke="#7bc65a" stroke-width="'+(2+stage*.6)+'" fill="none" stroke-linecap="round"/>';
    if(stage===1)p+=leaf(30,base-h,-140,.4)+leaf(30,base-h,-40,.4);
    if(stage===2)p+=leaf(30,base-h,-150,.65)+leaf(30,base-h,-30,.65);
    if(stage===3)p+=leaf(30,base-h,-155,.9)+leaf(30,base-h,-25,.9)+leaf(30,base-h*.55,-165,.8)+leaf(30,base-h*.55,-15,.8);
    if(stage===4){
      /* mature cabbage head, as in the reference sheet */
      p='<g stroke="#2f6a22" stroke-width="1.6">'
        +'<ellipse cx="14" cy="58" rx="11" ry="8" fill="#5fa641" transform="rotate(-25 14 58)"/><ellipse cx="46" cy="58" rx="11" ry="8" fill="#5fa641" transform="rotate(25 46 58)"/>'
        +'<circle cx="30" cy="52" r="17" fill="#7cc35a"/><path d="M 16 50 C 20 38 40 38 44 50 C 40 44 20 44 16 50 Z" fill="#a8dc7c"/>'
        +'<circle cx="30" cy="51" r="10" fill="#c4e89a"/><path d="M 23 48 C 26 43 34 43 37 48" fill="none"/><path d="M 30 41 V 61 M 22 54 Q 30 50 38 54" fill="none" stroke="#8fc46a" stroke-width="1.2"/></g>'
        +'<ellipse cx="25" cy="45" rx="4" ry="2.2" fill="#fff" opacity=".55"/>';
    }
  }
  s+='<g class="plantsvg">'+p+'</g>';
  s+='<path d="M 8 38 L 52 38 L 54 74 Q 54 80 48 80 L 12 80 Q 6 80 6 74 Z" fill="url(#gl'+stage+')" stroke="#3a2210" stroke-width="2.2"/>';
  [[16,72,5],[28,74,5],[40,73,5],[48,71,4.5],[22,66,4.5],[35,66,4.5]].forEach(function(c){
    s+='<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+c[2]+'" fill="#dd9b62" stroke="#3a2210" stroke-width="1.3"/><path d="M '+(c[0]+c[2]*.2)+' '+(c[1]+c[2]*.85)+' A '+c[2]+' '+c[2]+' 0 0 0 '+(c[0]+c[2]*.9)+' '+(c[1]-c[2]*.2)+'" stroke="#b86f36" stroke-width="1.6" fill="none" opacity=".7"/><ellipse cx="'+(c[0]-c[2]*.35)+'" cy="'+(c[1]-c[2]*.4)+'" rx="'+(c[2]*.3)+'" ry="'+(c[2]*.2)+'" fill="#ffe3b8" opacity=".85"/>'});
  s+='<path d="M 12 44 L 12 74" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".85"/><path d="M 46 48 L 47 66" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".5"/>';
  s+='<rect x="6" y="32" width="48" height="8" rx="3" fill="#cfab72" stroke="#3a2210" stroke-width="2"/><rect x="8" y="33.4" width="44" height="2" rx="1" fill="#fff" opacity=".4"/>';
  if(stage>=3)s+='<rect x="12" y="24" width="36" height="10" rx="3" fill="#c98f52" stroke="#3a2210" stroke-width="2"/><g fill="#9a6a36" opacity=".7"><circle cx="18" cy="29" r="1.1"/><circle cx="26" cy="27" r="1"/><circle cx="34" cy="30" r="1.1"/><circle cx="42" cy="28" r="1"/></g>';
  return s+'</svg>';
}

/* ---------- data helpers ---------- */
function hist(base,amp,phase,last){
  var a=[];for(var i=0;i<24;i++)a.push(base+amp*Math.sin(i/24*6.283+phase)+1.0*Math.sin(i*12.9898+phase*3));
  var d=last-a[23];return a.map(function(v,i){return v+d*(.15+.85*i/23)});
}
function pct(v,sc){return Math.max(0,Math.min(100,(v-sc[0])/(sc[1]-sc[0])*100))}
var HEART='<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-10-9.3C.4 8.4 2.3 4.5 6 4.5c2.3 0 3.6 1.3 6 3.7 2.4-2.4 3.7-3.7 6-3.7 3.7 0 5.6 3.9 4 7.2C19.5 16.4 12 21 12 21z" fill="FILL" stroke="#2e1806" stroke-width="2"/></svg>';

/* ---------- typewriter dialogue ---------- */
var typeTok=0;
function say(main,fact,tip){
  var el=$("say"),fe=$("fact"),box=$("dbox"),tok=++typeTok;
  $("tip").textContent=tip;
  box.classList.remove("done");
  var all=Array.from(main),a=Array.from(fact),i=0,j=0;
  // The untyped rest stays in the box as invisible text, so the dialog keeps its full
  // height while typing and the scene above it doesn't shrink and grow.
  function show(node,chars,n){
    node.textContent="";node.appendChild(document.createTextNode(chars.slice(0,n).join("")));
    var g=document.createElement("span");g.className="ghost";g.textContent=chars.slice(n).join("");node.appendChild(g);
  }
  show(el,all,0);show(fe,a,0);
  var p=$("portrait");p.classList.remove("talk");void p.offsetWidth;p.classList.add("talk");
  function done(){el.textContent=main;fe.textContent=fact;box.classList.add("done")}
  (function step(){
    if(tok!==typeTok)return;
    if(i<all.length){i++;show(el,all,i);setTimeout(step,22)}
    else if(j<a.length){j=Math.min(a.length,j+2);show(fe,a,j);setTimeout(step,10)}
    else box.classList.add("done");
  })();
  box.onclick=function(){if(tok===typeTok){typeTok++;done()}};
}
var toastQ=[],toastOn=false;
function toast(ic,tx,label){toastQ.push([ic,tx,label||"Pip noticed"]);if(!toastOn)nextToast()}
function nextToast(){var q=toastQ.shift();if(!q){toastOn=false;return}toastOn=true;$("toastIc").textContent=q[0];$("toastTx").textContent=q[1];$("toastLbl").textContent=q[2];$("toast").classList.add("on");
  setTimeout(function(){$("toast").classList.remove("on");setTimeout(nextToast,450)},2200)}

/* ---------- cute condition icons: Warmth, Air and Leaves change face with the reading ---------- */
var INK="#3a2210";
function icState(v){return v==="ideal"?"ok":v==="low"?"lo":v==="high"?"hi":v==="too low"?"xlo":v==="too high"?"xhi":"off"}
function icStar(x,y,s,c){return '<path d="M'+x+' '+(y-s)+'Q'+x+' '+y+' '+(x+s)+' '+y+'Q'+x+' '+y+' '+x+' '+(y+s)+'Q'+x+' '+y+' '+(x-s)+' '+y+'Q'+x+' '+y+' '+x+' '+(y-s)+'Z" fill="'+(c||"#ffd84a")+'"/>'}
function icEye(k,x,y,side){
  if(k==="u")return '<path d="M'+(x-3)+' '+(y+1)+'q3 -4.5 6 0" stroke="'+INK+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
  if(k==="z")return '<path d="M'+(x-3)+' '+y+'q3 3.5 6 0" stroke="'+INK+'" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
  if(k==="x")return side<0?'<path d="M'+(x-3)+' '+(y-2.5)+'l5 2.5l-5 2.5" stroke="'+INK+'" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>':'<path d="M'+(x+3)+' '+(y-2.5)+'l-5 2.5l5 2.5" stroke="'+INK+'" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
  if(k==="d")return '<ellipse cx="'+x+'" cy="'+(y+.6)+'" rx="2.4" ry="2.1" fill="'+INK+'"/><circle cx="'+(x-.8)+'" cy="'+(y-.2)+'" r=".8" fill="#fff"/><path d="M'+(x-3.4)+' '+(y-2.6+(side<0?1.2:0))+'L'+(x+3.4)+' '+(y-2.6+(side<0?0:1.2))+'" stroke="'+INK+'" stroke-width="1.6" stroke-linecap="round"/>';
  return '<ellipse cx="'+x+'" cy="'+y+'" rx="2.5" ry="2.9" fill="'+INK+'"/><circle cx="'+(x-.8)+'" cy="'+(y-1)+'" r="1" fill="#fff"/>';
}
function icMouth(k,cx,y){
  if(k==="smile")return '<path d="M'+(cx-3.8)+' '+y+'Q'+cx+' '+(y+7)+' '+(cx+3.8)+' '+y+'Z" fill="#ff8a7a" stroke="'+INK+'" stroke-width="1.6" stroke-linejoin="round"/>';
  if(k==="wob")return '<path d="M'+(cx-5)+' '+(y+1.5)+'q2.5 -3 5 0t5 0" stroke="'+INK+'" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
  if(k==="o")return '<ellipse cx="'+cx+'" cy="'+(y+2)+'" rx="2.3" ry="2.9" fill="#ff8a7a" stroke="'+INK+'" stroke-width="1.5"/>';
  if(k==="frown")return '<path d="M'+(cx-4)+' '+(y+3)+'q4 -4.5 8 0" stroke="'+INK+'" stroke-width="1.9" fill="none" stroke-linecap="round"/>';
  if(k==="sleep")return '<path d="M'+(cx-2.2)+' '+(y+1.5)+'q2.2 2 4.4 0" stroke="'+INK+'" stroke-width="1.7" fill="none" stroke-linecap="round"/>';
  return '<path d="M'+(cx-3)+' '+(y+1.5)+'h6" stroke="'+INK+'" stroke-width="1.8" stroke-linecap="round"/>';
}
function icBlush(x1,x2,y,c){return '<ellipse cx="'+x1+'" cy="'+y+'" rx="3.4" ry="2.1" fill="'+c+'" opacity=".75"/><ellipse cx="'+x2+'" cy="'+y+'" rx="3.4" ry="2.1" fill="'+c+'" opacity=".75"/>'}
function icSweat(x,y){return '<path d="M'+x+' '+y+'q-4 6 -4 9a4 4 0 0 0 8 0q0 -3 -4 -9Z" fill="#8fdcff" stroke="'+INK+'" stroke-width="1.4" stroke-linejoin="round"/><path d="M'+(x-1.6)+' '+(y+9)+'q0 2 1.6 2.6" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>'}
function icWrap(st,body){return '<svg class="cute c-'+st+'" viewBox="0 0 64 64" aria-hidden="true">'+body+'</svg>'}

function thermoIcon(st){
  var L={ok:21,lo:33,hi:12,xlo:37,xhi:10,off:37}[st],C={ok:"#ff9650",lo:"#6ab8ff",hi:"#ff5a4a",xlo:"#a6d8ff",xhi:"#ff3d3d",off:"#cfc4aa"}[st];
  var eyes={ok:"o",lo:"x",hi:"d",xlo:"x",xhi:"d",off:"z"}[st],mouth={ok:"smile",lo:"wob",hi:"o",xlo:"frown",xhi:"frown",off:"sleep"}[st];
  var blush=(st==="lo"||st==="xlo")?"#7fc4ff":(st==="hi"||st==="xhi")?"#ff7a6a":"#ff9fb0";
  var s='<rect x="26" y="8" width="12" height="36" rx="6" fill="'+INK+'" stroke="'+INK+'" stroke-width="5"/><circle cx="32" cy="45" r="14" fill="'+INK+'" stroke="'+INK+'" stroke-width="5"/>'
   +'<rect x="26" y="8" width="12" height="36" rx="6" fill="#fff8ea"/><circle cx="32" cy="45" r="14" fill="#fff8ea"/>'
   +'<rect x="29" y="'+L+'" width="6" height="'+(44-L)+'" rx="3" fill="'+C+'"/><circle cx="32" cy="45" r="11.5" fill="'+C+'"/>'
   +'<path d="M41.5 15h4M41.5 23h3M41.5 31h4" stroke="'+INK+'" stroke-width="1.5" stroke-linecap="round"/>'
   +'<path d="M28.6 13v12" stroke="#fff" stroke-width="1.7" stroke-linecap="round" opacity=".85"/><path d="M23.5 41q1 -5 5.5 -6.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>'
   +icBlush(24.2,39.8,48,blush)+icEye(eyes,27.5,43,-1)+icEye(eyes,36.5,43,1)+icMouth(mouth,32,48.5);
  if(st==="ok")s+=icStar(50,17,4.5)+icStar(14,24,3.2,"#ffe9a0");
  if(st==="lo"||st==="xlo")s+='<path d="M51 8v12M45.8 11l10.4 6M56.2 11l-10.4 6" stroke="#8fd0ff" stroke-width="2.2" stroke-linecap="round"/><path d="M17 28q-4 3 0 6q4 3 0 6M47 30q4 3 0 6q-4 3 0 6" stroke="#8fd0ff" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".9"/>';
  if(st==="hi")s+=icSweat(51,22)+'<path d="M14 24q-3 -3 0 -6t0 -6" stroke="#ff9a6a" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/>';
  if(st==="xhi")s+='<path d="M51 5q6 7 2 13q-2 3 -5 0q-3 -4 3 -13Z" fill="#ffb347" stroke="'+INK+'" stroke-width="1.4" stroke-linejoin="round"/>'+icSweat(13,20);
  if(st==="off")s+='<text x="45" y="20" font-size="11" font-weight="800" fill="#8a6236">z</text>';
  return icWrap(st,s);
}
function dropIcon(st){
  var C={ok:"#6fd3ff",lo:"#bfe6fa",hi:"#4fb4f5",xlo:"#e6dcb9",xhi:"#3f9bea",off:"#d9d4c4"}[st];
  var eyes={ok:"o",lo:"d",hi:"u",xlo:"x",xhi:"d",off:"z"}[st],mouth={ok:"smile",lo:"wob",hi:"smile",xlo:"frown",xhi:"o",off:"sleep"}[st];
  var blush=(st==="xlo"||st==="lo")?"#ffb08a":"#ff9fb0";
  var P="M32 5C32 5 11 28 11 42a21 21 0 0 0 42 0C53 28 32 5 32 5Z";
  var s='<path d="'+P+'" fill="'+INK+'" stroke="'+INK+'" stroke-width="5" stroke-linejoin="round"/><path d="'+P+'" fill="'+C+'"/>'
   +'<path d="M46 40q1 8 -5 14" stroke="#000" stroke-width="3" fill="none" stroke-linecap="round" opacity=".08"/>'
   +'<path d="M20 36q1 -8 7 -14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="19" cy="42" r="1.6" fill="#fff" opacity=".8"/>'
   +icBlush(21,43,47,blush)+icEye(eyes,26,41,-1)+icEye(eyes,38,41,1)+icMouth(mouth,32,47.5);
  if(st==="ok")s+=icStar(51,14,4.5)+icStar(13,19,3.2,"#ffe9a0");
  if(st==="lo"||st==="xlo")s+='<circle cx="52" cy="13" r="5.2" fill="#ffd84a" stroke="'+INK+'" stroke-width="1.5"/><path d="M52 3v2.4M52 21.6V24M42 13h2.4M59.6 13H62M45 6l1.8 1.8M57.2 18.2L59 20M59 6l-1.8 1.8M46.8 18.2L45 20" stroke="#ffb02e" stroke-width="1.6" stroke-linecap="round"/>';
  if(st==="xlo")s+='<path d="M27 22l3 5l-3 4" stroke="'+INK+'" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>';
  if(st==="hi"||st==="xhi")s+='<path d="M11 18q-3 5 -3 7a3 3 0 0 0 6 0q0 -2 -3 -7Z" fill="#8fdcff" stroke="'+INK+'" stroke-width="1.3"/><path d="M54 24q-2.6 4.4 -2.6 6.4a2.6 2.6 0 0 0 5.2 0q0 -2 -2.6 -6.4Z" fill="#8fdcff" stroke="'+INK+'" stroke-width="1.3"/>';
  if(st==="xhi")s+='<path d="M8 12a5 5 0 0 1 9 -3a6 6 0 0 1 11 2a4 4 0 0 1 -1 8H11a4 4 0 0 1 -3 -7Z" fill="#e6eef8" stroke="'+INK+'" stroke-width="1.4" stroke-linejoin="round" transform="translate(0 -4) scale(.85)"/>';
  if(st==="off")s+='<text x="46" y="16" font-size="11" font-weight="800" fill="#8a6236">z</text>';
  return icWrap(st,s);
}
function leafIcon(st){
  var C={ok:"#86dc5a",lo:"#c9e468",hi:"#86dc5a",xlo:"#ecd86a",xhi:"#ecd86a",off:"#bcd7ad"}[st];
  var eyes={ok:"u",lo:"d",hi:"u",xlo:"x",xhi:"x",off:"z"}[st],mouth={ok:"smile",lo:"wob",hi:"smile",xlo:"frown",xhi:"frown",off:"sleep"}[st];
  var blush=(st==="xlo"||st==="lo")?"#ffb08a":"#ff9fb0";
  var P="M32 5C52 17 55 40 32 58C9 40 12 17 32 5Z";
  var s='<path d="M32 57q0 4 4 6" stroke="'+INK+'" stroke-width="3.4" fill="none" stroke-linecap="round"/>'
   +'<path d="'+P+'" fill="'+INK+'" stroke="'+INK+'" stroke-width="5" stroke-linejoin="round"/><path d="'+P+'" fill="'+C+'"/>'
   +'<path d="M32 12V25M32 50V55" stroke="#000" stroke-width="1.6" stroke-linecap="round" opacity=".12"/>'
   +'<path d="M22 28q2 -9 9 -15" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".75"/>'
   +icBlush(23,41,41,blush)+icEye(eyes,26.5,36,-1)+icEye(eyes,37.5,36,1)+icMouth(mouth,32,42);
  if(st==="ok"||st==="hi")s+=icStar(52,13,4.5)+icStar(12,16,3.2,"#ffe9a0")+'<path d="M50 40q3 -3 6 0q-3 3 -6 0Z" fill="#ff9fb0" opacity="0"/>';
  if(st==="lo"||st==="xlo")s+=icSweat(51,18);
  if(st==="xlo")s+='<path d="M16 40q-2 3 0 6M48 42q2 3 0 6" stroke="#b58a3a" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".6"/>';
  if(st==="off")s+='<text x="45" y="15" font-size="11" font-weight="800" fill="#8a6236">z</text><text x="51" y="25" font-size="8" font-weight="800" fill="#8a6236">z</text>';
  return icWrap(st,s);
}

/* ---------- renderers ---------- */
function renderTiles(r,H,stage){
  var nd=H.nd,leafOn=leavesOn(stage);
  function tile(label,ic,val,unit,vd,word,band,sc,rangeTxt,off){
    var cls=off?"off":vd==="ideal"?"good":(vd==="low"||vd==="high")?"warn":vd?"bad":"";
    var g=band?'<div class="gauge"><div class="ok" style="left:'+pct(band.ok[0],sc)+'%;width:'+(pct(band.ok[1],sc)-pct(band.ok[0],sc))+'%"></div><div class="id" style="left:'+pct(band.ideal[0],sc)+'%;width:'+(pct(band.ideal[1],sc)-pct(band.ideal[0],sc))+'%"></div>'+(val!=null&&!off?'<div class="mk" style="left:'+pct(val,sc)+'%"></div>':'')+'</div>':'<div class="gauge"></div>';
    return '<div class="tile '+cls+'"><div class="ti">'+ic+'</div><div class="trow"><div><div class="tl">'+label+'</div><div class="tv">'+(off?'&ndash;':Math.round(val))+(off?'':'<small>'+unit+'</small>')+'</div></div><span class="vd">'+word+'</span></div>'+g+'<div class="rg">'+rangeTxt+'</div></div>';
  }
  var tw=r.t==null?"no reading":H.tv==="ideal"?"just right":WORDS.temp[H.tv],hw=r.h==null?"no reading":H.hv==="ideal"?"just right":WORDS.hum[H.hv];
  $("tiles").innerHTML=
    tile("Warmth",thermoIcon(icState(H.tv)),r.t,"\u00B0C",H.tv,tw,nd.temp,[0,40],"ideal "+nd.temp.ideal[0]+"\u2013"+nd.temp.ideal[1]+" \u00B0C",r.t==null)+
    tile("Air",dropIcon(icState(H.hv)),r.h,"%",H.hv,hw,nd.hum,[20,100],"ideal "+nd.hum.ideal[0]+"\u2013"+nd.hum.ideal[1]+" %",r.h==null);
}
/* leaves counted in the latest photo by the relay (npm run sprouts); null until a photo has been counted */
var LEAF_COUNT=null;
/* newest sprout count from the relay's photo check (null until a photo has been read) */
var LATEST_SPROUT=null;
var SPROUT_WORDS={seed:"seed",root:"root showing",seed_leaves:"two seed leaves",true_leaves:"real leaves"};
function sproutLine(){
  var s=LATEST_SPROUT;if(!s||s.t==null)return "";
  var when=new Date(s.t).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
  var names=(s.stages||[]).map(function(k){return SPROUT_WORDS[k]||k}).join(", ");
  var what=(s.count==null?"":s.count+(s.count===1?" sprout":" sprouts"))+(names?(s.count==null?"":", ")+names:"");
  return '<div class="sprout">'+when+' photo: '+what+'</div>';
}
var cache={};
function chartSvg(k){
  var d=cache[k],band=k==="temp"?cache.nd.temp.ideal:cache.nd.hum.ideal;
  var W=520,Hh=200,L=36,R=12,T=12,B=26;
  var lo=Math.min.apply(null,d.concat([band[0]]))-3,hi=Math.max.apply(null,d.concat([band[1]]))+3;
  var x=function(i){return L+i/23*(W-L-R)},y=function(v){return T+(1-(v-lo)/(hi-lo))*(Hh-T-B)};
  var s='<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef8a3a"/><stop offset="1" stop-color="#ef8a3a" stop-opacity="0"/></linearGradient></defs>';
  s+='<rect x="'+L+'" y="'+y(band[1])+'" width="'+(W-L-R)+'" height="'+(y(band[0])-y(band[1]))+'" rx="6" fill="#8fcb64" opacity=".42"/>';
  for(var g=0;g<4;g++){var gv=lo+(hi-lo)*g/3;s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(gv)+'" y2="'+y(gv)+'" stroke="#e2bf80" stroke-dasharray="3 5"/><text x="'+(L-6)+'" y="'+(y(gv)+4)+'" text-anchor="end">'+Math.round(gv)+'</text>'}
  var pts=d.map(function(v,i){return x(i).toFixed(1)+","+y(v).toFixed(1)}).join(" L ");
  s+='<path d="M '+pts+' L '+x(23)+','+(Hh-B)+' L '+x(0)+','+(Hh-B)+' Z" fill="url(#cg)" opacity=".4"/><path d="M '+pts+'" fill="none" stroke="#4a2c12" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>';
  d.forEach(function(v,i){if(i%3===0||i===23)s+='<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(i===23?6:3)+'" fill="'+(i===23?"#ffd04a":"#fff")+'" stroke="#4a2c12" stroke-width="'+(i===23?3:2)+'"/>'});
  ["12 am","6 am","12 pm","6 pm","now"].forEach(function(t,i){var ix=[0,6,12,18,23][i];s+='<text x="'+x(ix)+'" y="'+(Hh-7)+'" text-anchor="'+(i===4?"end":i===0?"start":"middle")+'">'+t+'</text>'});
  return s;
}
function thumbSvg(r){
  var tp=Math.max(0,Math.min(1,(r.t-5)/35));
  return '<svg viewBox="0 0 112 140" xmlns="http://www.w3.org/2000/svg"><rect width="112" height="140" fill="#d6c39a"/><rect y="100" width="112" height="40" fill="#b98a58"/><rect x="40" y="12" width="32" height="98" rx="16" fill="#fff8e8" stroke="#4a2c1c" stroke-width="2"/><rect x="50" y="24" width="12" height="74" rx="6" fill="#efe3c8"/><rect x="50" y="'+(98-tp*70)+'" width="12" height="'+(tp*70)+'" rx="6" fill="#c9362f"/><circle cx="56" cy="102" r="12" fill="#c9362f" stroke="#4a2c1c" stroke-width="2"/><g stroke="#4a2c1c" stroke-width="1.4"><path d="M 74 28 h 8 M 74 42 h 5 M 74 56 h 8 M 74 70 h 5 M 74 84 h 8"/></g><text x="86" y="58" font-size="11" font-weight="800" fill="#4a2c1c">'+Math.round(r.t)+'\u00B0</text></svg>';
}
function drawTab(animate){
  var r=PRESET[S.mood],stage=STAGES[S.stageIdx],day=STAGEDAY[S.stageIdx],nx=STAGES[S.stageIdx+1],H=health(stage,r.t,r.h,r.leaf),h="";
  [].forEach.call(document.querySelectorAll("#tabs button"),function(b){b.classList.toggle("on",b.dataset.t===S.tab)});
  if(S.tab==="growth"){
    var st="";STAGES.forEach(function(s,i){st+='<div class="step '+(i<S.stageIdx?'done':i===S.stageIdx?'now':'')+'"><div class="dot">'+(i<S.stageIdx?'\u2713':s.e)+'</div><b>'+s.n+'</b><small>day '+s.d+'+</small></div>'});
    var frac=(S.stageIdx+(nx?(day-stage.d)/(nx.d-stage.d):1))/(STAGES.length-1);
    h='<h2>Growth</h2><div class="meta">Day '+day+' &middot; '+stage.n+'</div><div class="steps"><div class="fill" style="width:calc((100% - 32px) * '+Math.min(1,frac)+')"></div>'+st+'</div>'
     +'<div class="bar"><i style="width:'+(nx?Math.round((day-stage.d)/(nx.d-stage.d)*100):100)+'%"></i></div><div class="rgc">'+(nx?nx.n+' in '+(nx.d-day)+' days':'Fully grown!')+'</div>'
     +'<div class="gl"><b>Day '+day+'</b><div class="gbar"><i style="width:'+(nx?Math.round((day-stage.d)/(nx.d-stage.d)*100):100)+'%"></i></div><span>'+(nx?nx.n+' in '+(nx.d-day)+' days':'Fully grown!')+'</span></div>'
     +sproutLine()+'<div class="care"><div><span>\uD83D\uDCA7</span><span>'+H.nd.water+'</span></div><div><span>\u2600\uFE0F</span><span>'+H.nd.care+'</span></div></div>';
  }else if(S.tab==="history"){
    h='<h2>Last 24 hours</h2><div class="meta">shaded = ideal</div><div class="ctrl" id="ctrl"><button data-k="temp" class="'+(S.chart==="temp"?"on":"")+'">Warmth</button><button data-k="hum" class="'+(S.chart==="hum"?"on":"")+'">Air</button></div><svg class="chart" id="chart" viewBox="0 0 520 200">'+chartSvg(S.chart)+'</svg>'
     +'<div class="lgd"><span style="--c:#8fcb64">Ideal range</span><span style="--c:#4a2c12">'+(S.chart==="temp"?"Warmth (\u00B0C)":"Air (%)")+'</span></div>';
  }else if(S.tab==="camera"){
    var b=Math.round(100/10),bb="";for(var i=0;i<10;i++)bb+='<i class="'+(i<b?'':'off')+'"></i>';
    h='<h2>Camera phone</h2><div class="meta">online</div><div class="cam"><div class="thumb">'+thumbSvg(r)+'<span>thermometer</span></div><div class="kv">'
     +'<div><span>Battery</span><span class="bberries">'+bb+'</span></div><div><span>Charge</span><b>100 % (charging)</b></div><div><span>Last photo</span><b>10:12</b></div><div><span>Next photo</span><b>about 11:12</b></div><div><span>Thermometer</span><b>read OK</b></div></div></div>';
  }else{
    var items=[["7:00 am",H.tier==="thriving"?"\uD83D\uDC9A":H.tier==="okay"?"\uD83D\uDFE1":H.tier==="thirsty"?"\uD83D\uDCA7":"\u26A0\uFE0F","Pip feels <em>"+TIER[H.tier].toLowerCase()+"</em>"],["8:02 am","\uD83D\uDCF7","Photo read: <em>"+Math.round(r.t)+" \u00B0C, "+Math.round(r.h)+" %</em>"],["6:00 am","\u2600\uFE0F","Lights on, "+(r.t-1.5).toFixed(0)+" \u00B0C"],["12:00 am","\uD83C\uDF19","Night photo sent, battery 84%"]];
    if(H.hv&&H.hv!=="ideal")items.unshift(["now",H.hv.indexOf("too")===0?"\uD83D\uDEA8":"\uD83D\uDCA7","Air is <em>"+WORDS.hum[H.hv]+"</em>"]);
    if(H.tv&&H.tv!=="ideal")items.unshift(["now",H.tv.indexOf("too")===0?"\uD83D\uDEA8":"\uD83C\uDF21\uFE0F","Warmth is <em>"+WORDS.temp[H.tv]+"</em>"]);
    h='<h2>Pip&rsquo;s diary</h2><ul class="log">'+items.slice(0,6).map(function(e){return '<li><time>'+e[0]+'</time><span class="ic">'+e[1]+'</span><span>'+e[2]+'</span></li>'}).join("")+'</ul>';
  }
  var p=$("panel");p.innerHTML=h;if(animate){p.classList.remove("in");void p.offsetWidth;p.classList.add("in")}
}
var chipMood="ok";
var ACTS={"Midnight":"sleep","Dawn":"stretch","Morning":"can","Mid afternoon":"mug","Dusk":"acorn","Evening":"book","Late evening":"tea"};
function chipAct(){return ACTS[roomPhase(curHour).name]||"mug"}
function drawChip(mood){
  chipMood=mood;var act=chipAct(),key=mood+"|"+act;if(lastMood===key)return;
  var w=$("chipwrap");w.insertAdjacentHTML("afterbegin",chipSvg(mood,null,act));
  var old=w.querySelectorAll("svg");if(old.length>1)old[1].remove();
  $("portraitIn").innerHTML=chipSvg(mood,"-96 -186 140 140",act==="sleep"?"tea":act);lastMood=key;
}
var lastMood=null,lastStage=-1,lastTier=null;
function render(){
  var r=PRESET[S.mood],stage=STAGES[S.stageIdx],day=STAGEDAY[S.stageIdx];
  var H=health(stage,r.t,r.h,r.leaf);
  var mood=H.tier==="thriving"?"happy":H.tier==="okay"?"ok":"sad";
  // scene: Pip looks at the plant
  drawChip(mood);
  if(lastStage!==S.stageIdx){var wasSeedStage=S.stageIdx===0&&lastStage!==-1;$("jarwrap").innerHTML=jarSvg(S.stageIdx);lastStage=S.stageIdx;if(wasSeedStage)setTimeout(plantSeed,700)}
  if(!planting)$("emote").textContent=EMOTE[H.tier];
  $("scene").dataset.tier=H.tier;curScore=H.score;applyLight();
  // Room colour follows the time of day only; plant health shows on Pip's face, the hearts and the tiles.
  $("tint").style.background="transparent";
  // HUD
  $("season").textContent=stage.n;$("season").style.setProperty("--sc",stage.c);
  $("hDay").textContent="Day "+day;
  var w="";if($("wx").textContent!==w){$("wx").textContent=w;$("wx").classList.remove("pop");void $("wx").offsetWidth;$("wx").classList.add("pop")}
  var bs=$("berries").children,n=Math.round(H.score/10);for(var i=0;i<bs.length;i++)bs[i].classList.toggle("off",i>=n);
  var hh="",nh=Math.round(H.score/20);for(var k=0;k<5;k++)hh+=HEART.replace("FILL",k<nh?HEARTCOL[H.tier]:"#6d5a46");
  $("hearts").innerHTML=hh;$("score").textContent=H.score;
  document.documentElement.style.setProperty("--hc",HEARTCOL[H.tier]);
  // dialogue
  say(VOICE[H.tier],"","");
  if(lastTier!==null&&lastTier!==H.tier)toast(EMOTE[H.tier]==="\u2665"?"\uD83D\uDC9A":"\uD83D\uDC40",TIER[H.tier]);
  lastTier=H.tier;
  // other panels
  renderTiles(r,H,stage);
  cache.temp=hist(r.t-1.5,2.2,.8,r.t);cache.hum=hist(r.h+2,5,2.2,r.h);cache.nd=H.nd;
  drawTab(false);
  [].forEach.call(document.querySelectorAll("#segMood button"),function(b){b.classList.toggle("on",b.dataset.v===S.mood)});
  [].forEach.call(document.querySelectorAll("#segStage button"),function(b){b.classList.toggle("on",+b.dataset.v===S.stageIdx)});
}
(function(){var b="";for(var i=0;i<10;i++)b+='<i class="berry" style="transition-delay:'+(i*.04)+'s"></i>';$("berries").innerHTML=b})();
Object.keys(MOODNAME).forEach(function(k){$("segMood").insertAdjacentHTML("beforeend",'<button data-v="'+k+'">'+MOODNAME[k]+'</button>')});
STAGES.forEach(function(s,i){$("segStage").insertAdjacentHTML("beforeend",'<button data-v="'+i+'">'+s.n+'</button>')});
$("segMood").onclick=function(e){var v=e.target.dataset.v;if(v){S.mood=v;render()}};
$("segStage").onclick=function(e){var v=e.target.dataset.v;if(v!=null){S.stageIdx=+v;render()}};
$("pvBtn").onclick=function(e){e.stopPropagation();var o=$("pv").classList.toggle("open");this.setAttribute("aria-expanded",o)};
document.addEventListener("click",function(e){var pv=$("pv");if(pv.classList.contains("open")&&e.composedPath().indexOf(pv)<0){pv.classList.remove("open");$("pvBtn").setAttribute("aria-expanded","false")}});
$("tabs").onclick=function(e){var b=e.target.closest("button");if(!b)return;S.tab=b.dataset.t;drawTab(true)};
$("panel").onclick=function(e){var k=e.target.dataset&&e.target.dataset.k;if(!k)return;S.chart=k;drawTab(false)};
/* ---------- Pip collects seeds and plants them inside the tree ---------- */
var seeds=5,planted=[false,false],planting=false;
function seedSvg(){return '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="13" rx="8" ry="6.2" fill="#8a5a2c" stroke="#2e1806" stroke-width="2"/><ellipse cx="9.5" cy="11" rx="3" ry="1.6" fill="#d7a566"/></svg>'}
function sproutSvg(){return '<svg viewBox="0 0 30 34"><path d="M 15 33 Q 16 24 15 16" stroke="#6bb04a" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M 15 18 C 8 17 3 11 5 5 C 12 5 16 10 15 18 Z" fill="#8fd05e" stroke="#2f6a22" stroke-width="1.4"/><path d="M 15 16 C 22 15 27 9 25 3 C 18 3 14 8 15 16 Z" fill="#9fdc6c" stroke="#2f6a22" stroke-width="1.4"/></svg>'}
function basketSvg(n){
  var dots="";var pos=[[18,14],[28,10],[38,13],[24,18],[34,18],[46,16],[14,19],[42,20]];
  for(var i=0;i<Math.min(n,8);i++)dots+='<ellipse cx="'+pos[i][0]+'" cy="'+pos[i][1]+'" rx="5" ry="3.8" fill="#8a5a2c" stroke="#2e1806" stroke-width="1.4"/><ellipse cx="'+(pos[i][0]-1.6)+'" cy="'+(pos[i][1]-1.2)+'" rx="1.8" ry="1" fill="#d7a566"/>';
  return '<svg viewBox="0 0 64 52"><g>'+dots+'</g><path d="M 6 24 H 58 L 53 48 Q 52 51 48 51 H 16 Q 12 51 11 48 Z" fill="#c58f55" stroke="#2e1806" stroke-width="2.4" stroke-linejoin="round"/><g stroke="#8a5a2c" stroke-width="2" fill="none"><path d="M 10 32 H 54 M 12 40 H 52"/><path d="M 20 24 L 18 50 M 32 24 V 51 M 44 24 L 46 50"/></g><rect x="3" y="20" width="58" height="7" rx="3.5" fill="#d9a36a" stroke="#2e1806" stroke-width="2.4"/></svg>';
}
function updSeeds(){$("seedN").textContent=seeds;$("basket").innerHTML=basketSvg(seeds)}
function sceneXY(el,fx,fy){var sr=$("scene").getBoundingClientRect(),r=el.getBoundingClientRect();return {x:r.left-sr.left+r.width*fx,y:r.top-sr.top+r.height*fy}}
function poof(x,y){for(var i=0;i<7;i++){var e=document.createElement("i");e.className="star";var ang=i/7*6.283+Math.random()*.5,d=18+Math.random()*16;e.style.left=x+"px";e.style.top=y+"px";e.style.setProperty("--dx",Math.cos(ang)*d+"px");e.style.setProperty("--dy",Math.sin(ang)*d-8+"px");e.style.animationDelay=(Math.random()*.12)+"s";$("scene").appendChild(e);(function(el){setTimeout(function(){el.remove()},1100)})(e)}}
function setChipLeft(pct){$("chipwrap").style.left=pct+"%";$("cshd").style.left=(pct+3)+"%"}
function plantSeed(){
  if(planting)return;
  var forJar=S.stageIdx===0,slotIdx=planted[0]?(planted[1]?-1:1):0;
  if(!forJar&&slotIdx<0){toast("\uD83C\uDF31","The planter is full","Pip says");return}
  if(seeds<=0){gatherSeeds();return}
  planting=true;seeds--;updSeeds();
  var cw=$("chipwrap"),cs=$("cshd"),fly=$("seedfly"),sc=$("scene"),em=$("emote");
  var rm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  var target=forJar?$("jarwrap"):$("slot"+slotIdx);
  em.textContent="\uD83C\uDF31";
  function finish(){
    var t=sceneXY(target,.5,forJar?.15:.1);poof(t.x,t.y);fly.hidden=true;fly.dataset.follow="";
    if(forJar){var pl=$("jarwrap").querySelector(".plantsvg");if(pl){pl.classList.remove("grow");void pl.offsetWidth;pl.classList.add("grow")}toast("\uD83C\uDF31","Pip planted a seed in the jar","Planted!")}
    else{planted[slotIdx]=true;var sl=$("slot"+slotIdx);sl.innerHTML=sproutSvg();sl.classList.remove("pop");void sl.offsetWidth;sl.classList.add("pop");toast("\uD83C\uDF31","A new sprout in the planter","Planted!")}
    planting=false;var Hh=health(STAGES[S.stageIdx],PRESET[S.mood].t,PRESET[S.mood].h,PRESET[S.mood].leaf);$("emote").textContent=EMOTE[Hh.tier];
  }
  if(rm){finish();return}
  // 1. Pip stands at the basket and picks up a seed
  cw.style.transition="none";cs.style.transition="none";setChipLeft(3);void cw.offsetWidth;
  fly.innerHTML=seedSvg();fly.hidden=false;fly.dataset.follow="1";
  (function follow(){if(!fly.dataset.follow)return;var p=sceneXY(cw,.7,.6);fly.style.transform="translate("+p.x+"px,"+p.y+"px)";requestAnimationFrame(follow)})();
  // 2. he hops across the floor to the planter
  setTimeout(function(){
    cw.classList.add("walking");
    cw.style.transition="left 1.5s linear";cs.style.transition="left 1.5s linear";setChipLeft(18);
  },600);
  setTimeout(function(){
    cw.classList.remove("walking");
    // 3. the seed arcs into the jar or the planter
    var a=sceneXY(cw,.7,.6),t=sceneXY(target,.5,forJar?.2:.1);fly.dataset.follow="";
    var mid={x:(a.x+t.x)/2,y:Math.min(a.y,t.y)-48};
    if(fly.animate){
      var anim=fly.animate([{transform:"translate("+a.x+"px,"+a.y+"px)"},{transform:"translate("+mid.x+"px,"+mid.y+"px)",offset:.5},{transform:"translate("+t.x+"px,"+t.y+"px)"}],{duration:650,easing:"ease-in",fill:"forwards"});
      var done=false,once=function(){if(done)return;done=true;finish()};
      anim.onfinish=once;setTimeout(once,900); // fallback if the animation never reports back
    }else{fly.style.transform="translate("+t.x+"px,"+t.y+"px)";setTimeout(finish,500)}
  },2200);
}
function gatherSeeds(){
  seeds=5;updSeeds();var b=$("basket");b.classList.remove("pop");void b.offsetWidth;b.classList.add("pop");
  toast("\uD83C\uDF30","Pip gathered 5 more seeds","Collected!");
}
$("basket").addEventListener("click",function(){if(seeds<=0)gatherSeeds();else plantSeed()});
$("seedbtn").addEventListener("click",function(){if(seeds<=0)gatherSeeds();else plantSeed()});
$("goPlant").addEventListener("click",function(){if(seeds<=0)gatherSeeds();else plantSeed()});
updSeeds();
render();

/* ---------- live data: the public summary from the relay (no sign-in) ----------
   Warmth, air and leaves come from the sensor; the plant name and planting date set the
   name and growth stage. Photos, the leaf count and battery are not shown on this page. */
(function(){
  var SUMMARY_MS=60000;
  function stageIndexFor(day){var idx=0;for(var i=0;i<STAGES.length;i++)if(day>=STAGES[i].d)idx=i;return idx}
  function applyLive(d){
    var rd=d&&d.reading,plant=d&&d.plant;
    window.PLANT_INFO=plant||null;
    LATEST_SPROUT=d&&d.sprouts?d.sprouts:null;
    PRESET.live={
      t:rd&&rd.temp_c!=null?rd.temp_c:null,
      h:rd&&rd.humidity_rh!=null?rd.humidity_rh:null,
      leaf:null
    };
    if(plant&&plant.planted){
      var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(plant.planted);
      if(m){
        var start=new Date(+m[1],+m[2]-1,+m[3]),now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
        var day=Math.max(0,Math.round((today-start)/86400000));
        S.stageIdx=stageIndexFor(day);STAGEDAY[S.stageIdx]=day;
      }
    }
    $("sub").textContent=(plant&&plant.name?plant.name+" \u00B7 ":"")+"planted inside the giant tree \u00B7 LECA and water";
    $("readSub").textContent=rd&&rd.t?"online":"offline";
    render();
  }
  function load(){
    fetch("/api/summary",{cache:"no-store"}).then(function(r){
      if(!r.ok)throw new Error("summary "+r.status);
      return r.json();
    }).then(applyLive).catch(function(){
      $("readSub").textContent="offline";
    });
  }
  load();
  setInterval(load,SUMMARY_MS);
})();
