// Satellite replay: plays the satellite's own pictures (as EUMETSAT and NASA publish them, no sharpening, no cloud cut-out) over a chosen
// period, on a map of its own that lies over the normal one. Loaded when first opened (satPlayOpen in index.html).
// One picture per moment covers the whole view; a view moved outside it, or zoomed, loads the period again for the new view.
'use strict';
// Bert, 28 Dec 2026: only what comes from the Glidar server, so colour, today and yesterday. true shows the rest again (3 and 7 days, a period of
// your own, black and white, infrared), which comes from EUMETSAT and NASA
const SATPLAY=(()=>{const ALLOPT=false;
const EUM=(l)=>`https://view.eumetsat.int/geoserver/mtg_fd/${l}/ows?service=WMS&version=1.3.0&request=GetMap&layers=${l}&styles=&crs=EPSG:3857&format=image/jpeg`,
 GIB=l=>`https://gibs.earthdata.nasa.gov/wms/epsg3857/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${l}&STYLES=&CRS=EPSG:3857&FORMAT=image/jpeg`;
// kinds: [key, name, address, also at night, metres per pixel worth asking for]
const SRC={msg:{at:'Meteosat-12 © EUMETSAT',lag:20,days:(Date.now()-Date.UTC(2024,8,23,3))/864e5,k:[['rgb','Colour',EUM('rgb_truecolour'),0,1000],['vis','Black and white',EUM('vis06_hrfi'),0,500],['ir','Infrared',EUM('ir105_hrfi'),1,1000]]},
 goes:{at:'GOES-East (NOAA) via NASA GIBS',lag:45,days:80,k:[['rgb','Colour',GIB('GOES-East_ABI_GeoColor'),1,1000],['vis','Black and white',GIB('GOES-East_ABI_Band2_Red_Visible_1km'),0,1000],['ir','Infrared',GIB('GOES-East_ABI_Band13_Clean_Infrared'),1,2000]]},
 him:{at:'Himawari-9 (JMA) via NASA GIBS',lag:45,days:80,k:[['vis','Black and white',GIB('Himawari_AHI_Band3_Red_Visible_1km'),0,1000],['ir','Infrared',GIB('Himawari_AHI_Band13_Clean_Infrared'),1,2000]]}};
const MAXN=170,MAXD=14,STEPS=[10,20,30,60,120,180],T10=600e3,R=20037508.34,EMPTY=[[0,1],[1,1],[1,0],[0,0]];
const mx=lo=>lo/180*R,my=la=>Math.log(Math.tan(Math.PI/4+la*Math.PI/360))/Math.PI*R,ix=x=>x/R*180,iy=y=>(2*Math.atan(Math.exp(y/R*Math.PI))-Math.PI/2)*180/Math.PI;
let el=null,m=null,S=null,cv=null,cx=null,K='',F=[],JOB=0,CUR=0,SHOWN=null,PLAY=false,FPS=8,RAF=0,LAST=0,FROM=0,TO=0,PRE='today',STEP=10,BOX=null,BAD=0,MQ=0,LONG=0,mainMap=null,tz='UTC',site=null;
const q=s=>el.querySelector(s);
// local time of the area <-> UTC
const parts=t=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p},
 loc=t=>{const p=parts(t);return`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`},
 utc=s=>{const w=Date.parse(s+'Z');if(!Number.isFinite(w))return NaN;let t=w;for(let i=0;i<3;i++)t+=w-Date.parse(loc(t)+'Z');return t},
 day0=(n=0)=>utc(new Date(Date.parse(loc(Date.now()).slice(0,10)+'T00:00Z')-n*864e5).toISOString().slice(0,10)+'T00:00');
function sunUp(t,la,lo,lim=.03){const d=new Date(t),doy=(t-Date.UTC(d.getUTCFullYear(),0,1))/864e5+1,dec=-23.44*Math.cos(2*Math.PI/365*(doy+10))*Math.PI/180,ha=((t/36e5%24)+lo/15-12)*15*Math.PI/180,p=la*Math.PI/180;
 return Math.sin(p)*Math.sin(dec)+Math.cos(p)*Math.cos(dec)*Math.cos(ha)>lim}
const newest=()=>Math.floor((Date.now()-S.lag*60e3)/T10)*T10,oldest=()=>Math.ceil((Date.now()-S.days*864e5)/T10)*T10,kind=()=>S.k.find(k=>k[0]===K)||S.k[0];
function preset(p){PRE=p;LONG=0;const n={today:0,yest:1,d3:2,d7:6}[p];if(n==null)return;FROM=Math.max(oldest(),day0(n));TO=p==='yest'?day0(0)-T10:newest();if(p==='today'&&!moments(10).length){preset('yest')}}
// Colour for today and yesterday comes from the Glidar server when it keeps every picture of the period: it has them ready, EUMETSAT needs over
// a second for each. Those copies are sharpened and brightened (track server, sat.py), and exist by daylight and for the area only
let INFO=null,OWN=false;
async function info(n=0){try{const c=site.home,r=await fetch(`${SRV}/api/sat/info?la=${c[0]}&lo=${c[1]}`,{cache:'no-store',signal:AbortSignal.timeout(8000)}),j=await r.json();INFO=j&&j.ok&&j.area&&j.stored?j:null}catch(e){if(!n)return info(1);INFO=null}DAYOK.clear();
 // the server's pictures end at the edge of the area: keep the view about there
 if(INFO&&!ALLOPT&&m){const a=INFO.area,y=(a[2]-a[0])*.1,x=(a[3]-a[1])*.1;m.setMaxBounds([[a[1]-x,a[0]-y],[a[3]+x,a[2]+y]])}}
// does the server have (nearly) all pictures of this UTC day, from the start of the period on (it drops the oldest ones first)? A missing one it would have to make first, which is slow and heavy
const DAYOK=new Map();function dayOk(t){const d=Math.floor(t/864e5)*864e5;if(!DAYOK.has(d)){const c=site.home,n=INFO.stored[new Date(d).toISOString().slice(0,10).replace(/-/g,'')]||0;let w=0;for(let k=Math.max(d,Math.ceil(FROM/T10)*T10);k<d+864e5&&k<=Date.parse(INFO.t);k+=T10)if(sunUp(k,c[0],c[1],-.1))w++;DAYOK.set(d,n>0&&n>=w*.95)}return DAYOK.get(d)}
function ownable(){if(kind()!==S.k[0]||!INFO)return false;const c=site.home,end=Date.parse(INFO.t);let n=0;for(let t=Math.ceil(FROM/T10)*T10;t<=Math.min(TO,end);t+=T10)if(sunUp(t,c[0],c[1])){n++;if(!dayOk(t))return false}if(!n)return false;if(!ALLOPT)return true;
 const v=view(),a=INFO.area,w=Math.min(v[2],mx(a[3]))-Math.max(v[0],mx(a[1])),h=Math.min(v[3],my(a[2]))-Math.max(v[1],my(a[0]));return w>0&&h>0&&w*h>=.5*(v[2]-v[0])*(v[3]-v[1])}
const ownZ=()=>Math.max(5,Math.min(7,Math.floor(m.getZoom()-.3))),nights=()=>kind()[3]&&!OWN;
// the Glidar tiles (512 pixels) that make up the picture, only where the area is
function ownTiles(){const n=1<<BOX.z,q=2*R/n,a=INFO.area,x0=Math.max(BOX[0],mx(a[1])),x1=Math.min(BOX[2],mx(a[3])),y0=Math.max(BOX[1],my(a[0])),y1=Math.min(BOX[3],my(a[2])),L=[];
 for(let y=Math.floor((R-y1)/q);y<(R-y0)/q;y++)for(let x=Math.floor((x0+R)/q);x<(x1+R)/q;x++)L.push([x,y]);return L}
let TN=0;const TW=[];const slot=async()=>{if(TN>=20)await new Promise(ok=>TW.push(ok));else TN++},free=()=>{const w=TW.shift();if(w)w();else TN--};
async function ownGet(f){const t=encodeURIComponent(new Date(f.t).toISOString()),z=BOX.z,p=await Promise.all(ownTiles().map(async([x,y])=>{await slot();try{const r=await fetch(`${SRV}/api/sat/tile?s=merc&mode=photo&z=${z}&x=${x}&y=${y}&t=${t}`,{signal:f.ac.signal});if(r.status===404)return null;if(!r.ok)throw 0;return[await r.blob(),x,y]}finally{free()}}));
 const L=p.filter(Boolean);if(!L.length)throw 0;return{size:L.reduce((a,q)=>a+q[0].size,0),p:L,z,box:[...BOX],w:BOX.w,h:BOX.h}}
async function ownPic(o){const c=document.createElement('canvas');c.width=o.w;c.height=o.h;const g=c.getContext('2d'),q=2*R/(1<<o.z),kx=o.w/(o.box[2]-o.box[0]),ky=o.h/(o.box[3]-o.box[1]);
 for(const [b,x,y] of o.p){const i=await createImageBitmap(b),X=(x*q-R-o.box[0])*kx,Y=(o.box[3]-(R-y*q))*ky,x0=Math.round(X),y0=Math.round(Y);g.drawImage(i,x0,y0,Math.round(X+q*kx)-x0,Math.round(Y+q*ky)-y0);i.close()}return createImageBitmap(c)}
const pic=b=>b.p?ownPic(b):createImageBitmap(b);
function moments(step){const night=nights(),L=[],c=site.home;for(let t=Math.ceil(FROM/T10)*T10;t<=(OWN?Math.min(TO,Date.parse(INFO.t)):TO);t+=T10)if(t%(step*60e3)===0&&(night||sunUp(t,c[0],c[1])))L.push(t);return L}
const css=`#satp{position:fixed;inset:0;z-index:55;background:#0d1418}#satp[hidden]{display:none}#satpm{position:absolute;inset:0}
#satpc{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(30px + env(safe-area-inset-bottom));width:min(660px,calc(100vw - 16px));background:var(--land);color:var(--ink);border-radius:14px;box-shadow:0 4px 20px rgba(0,0,0,.35);padding:8px 10px;font:600 13px Overpass,sans-serif}
#satpc .sr{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#satpc [hidden]{display:none!important}#satpc .sr+.sr{margin-top:7px}#satpc .grow{margin-left:auto}
#satpt{font:800 19px Overpass,sans-serif;white-space:nowrap}#satpt small{font:700 13px Overpass,sans-serif;color:var(--mute);margin-right:6px}
#satpc input[type=datetime-local]{border:1px solid var(--line);border-radius:9px;background:var(--land);color:var(--ink);font:700 13px Overpass,sans-serif;min-height:34px;padding:0 6px;flex:1;min-width:0}
#satps{display:block;width:100%;accent-color:#b3261e;height:22px;margin:4px 0 0}#satpl{height:3px;border-radius:2px;background:var(--line);overflow:hidden;margin-bottom:8px}#satpl i{display:block;height:100%;width:0;background:var(--acc)}
#satpn{color:var(--mute);font-size:12px;line-height:1.35;margin-top:5px;min-height:16px}#satpx{position:absolute;top:calc(10px + var(--sat));right:10px;z-index:2}
#satph{position:absolute;top:calc(10px + var(--sat));left:10px;background:var(--land);color:var(--ink);border-radius:12px;padding:8px 12px;font:800 15px Overpass,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.25);max-width:calc(100vw - 80px)}
#satp .maplibregl-ctrl-top-left{z-index:0;top:calc(48px + var(--sat));left:10px}#satp .maplibregl-ctrl-top-left .maplibregl-ctrl{margin:4px 60px 0 0;font-size:11px}@media(max-width:700px){#satpc .seg button{padding:0 8px}#satpt{font-size:17px}}`;
function build(){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);el=document.createElement('div');el.id='satp';el.setAttribute('role','dialog');el.setAttribute('aria-label','Satellite replay');
 el.innerHTML=`<div id="satpm"></div><div id="satph">Satellite replay</div><button class="btn" id="satpx" aria-label="Close">✕</button>
<div id="satpc"><div class="sr"><button class="rpb" id="satpp" aria-label="Play or pause"></button><b id="satpt">--:--</b><button class="rpsp grow" id="satpf" aria-label="Speed" title="Pictures per second"></button></div>
<input type="range" id="satps" min="0" max="0" value="0" step="1" aria-label="Replay time"><div id="satpl"><i></i></div>
<div class="sr"><div class="seg" id="satpr"></div><div class="seg grow" id="satpk"></div></div>
<div class="sr" id="satpd" hidden><input type="datetime-local" id="satpa" step="600" aria-label="From"><span>to</span><input type="datetime-local" id="satpb" step="600" aria-label="To"></div>
<div id="satpn" aria-live="polite"></div></div>`;document.body.appendChild(el);
 q('#satpr').innerHTML=[['today','Today'],['yest','Yesterday'],['d3','3 days'],['d7','7 days'],['own','Period']].slice(0,ALLOPT?5:2).map(([k,t])=>`<button data-p="${k}">${t}</button>`).join('');
 q('#satpk').hidden=!ALLOPT;q('#satpk').innerHTML=S.k.map(k=>`<button data-k="${k[0]}">${k[1]}</button>`).join('');
 q('#satpx').onclick=close;q('#satpp').onclick=()=>play(!PLAY);q('#satpf').onclick=()=>{const L=[2,4,8,15];FPS=L[(L.indexOf(FPS)+1)%L.length];sv('satfps',FPS);ui()};
 q('#satps').oninput=e=>{play(false);CUR=+e.target.value;want()};
 for(const b of el.querySelectorAll('[data-p]'))b.onclick=()=>{preset(b.dataset.p);CUR=0;start(true)};
 for(const b of el.querySelectorAll('[data-k]'))b.onclick=()=>{const t=F[CUR]&&F[CUR].t;K=b.dataset.k;sv('satkind',K);if(PRE!=='own')preset(PRE);start(false,t)};
 const own=()=>{const a=utc(q('#satpa').value),b=utc(q('#satpb').value);if(!(a<=b))return note2('The end must be after the start.');PRE='own';FROM=Math.max(a,oldest());TO=Math.min(b,newest(),FROM+MAXD*864e5);CUR=0;start(true);if(b>FROM+MAXD*864e5+36e5)LONG=1;else LONG=0;prog()};q('#satpa').onchange=own;q('#satpb').onchange=own;
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!el.hidden)play(false)});
 addEventListener('keydown',e=>{if(el.hidden)return;if(/INPUT/.test(e.target.tagName)&&e.target.type!=='range')return;if(e.key==='Escape')close();else if(e.key===' ')play(!PLAY);else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){play(false);CUR=Math.max(0,Math.min(F.length-1,CUR+(e.key==='ArrowLeft'?-1:1)));want()}else return;e.preventDefault();e.stopImmediatePropagation()},true)}
function mkMap(){cv=document.createElement('canvas');cv.width=3;cv.height=2;/* never a square power of two: MapLibre then wants mipmaps, which a canvas has not, and draws black for good */cx=cv.getContext('2d');const c=mainMap.getCenter();
 m=new maplibregl.Map({container:q('#satpm'),fadeDuration:0,center:c,zoom:Math.max(3.5,Math.min(6.8,mainMap.getZoom())),minZoom:3.5,maxZoom:10,dragRotate:false,pitchWithRotate:false,attributionControl:false,style:{version:8,glyphs:mainMap.getStyle().glyphs,
  sources:{omt:mainMap.getStyle().sources.omt,sat:{type:'canvas',canvas:cv,animate:false,coordinates:EMPTY}},
  layers:[{id:'bg',type:'background',paint:{'background-color':'#0d1418'}},{id:'sat',type:'raster',source:'sat',paint:{'raster-fade-duration':0,'raster-resampling':'linear'}},
   {id:'bord',type:'line',source:'omt','source-layer':'boundary',filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],paint:{'line-color':'#ffe08a','line-opacity':.75,'line-width':1.2}},
   {id:'coast',type:'line',source:'omt','source-layer':'water',filter:['==',['get','class'],'ocean'],paint:{'line-color':'#ffe08a','line-opacity':.5,'line-width':.8}},
   {id:'towns',type:'symbol',source:'omt','source-layer':'place',filter:['==',['get','class'],'city'],layout:{'text-field':['get','name'],'text-font':['NotoSansBold'],'text-size':12,'text-optional':true},paint:{'text-color':'#fff','text-halo-color':'rgba(0,0,0,.75)','text-halo-width':1.3}}]}});
 m.addControl(new maplibregl.AttributionControl({compact:true,customAttribution:S.at}),'top-left');m.touchZoomRotate.disableRotation();m.keyboard.disable();
 m.on('load',()=>{const L=site.fields||[];m.addSource('af',{type:'geojson',data:{type:'FeatureCollection',features:L.map(f=>({type:'Feature',geometry:{type:'Point',coordinates:[f.lo,f.la]},properties:{n:f.n}}))}});
  m.addLayer({id:'af',type:'circle',source:'af',paint:{'circle-radius':4.5,'circle-color':'#ff9f1c','circle-stroke-color':'#fff','circle-stroke-width':1.5}});
  m.addLayer({id:'afn',type:'symbol',source:'af',layout:{'text-field':['get','n'],'text-font':['NotoSansBold'],'text-size':12,'text-offset':[0,1.1],'text-optional':true},paint:{'text-color':'#ffd9a0','text-halo-color':'rgba(0,0,0,.8)','text-halo-width':1.4}});info().then(()=>start(true))});
 m.on('moveend',()=>{clearTimeout(MQ);MQ=setTimeout(()=>{if(!el.hidden&&BOX&&!fits())start(PLAY,F[CUR]&&F[CUR].t)},350)})}
// the view in metres, and whether the pictures at hand cover it sharply enough
function view(){const b=m.getBounds();return[mx(b.getWest()),my(b.getSouth()),mx(b.getEast()),my(b.getNorth())]}
const pxm=()=>OWN?2*R/512/(1<<ownZ()):kind()[4]/Math.cos(m.getCenter().lat*Math.PI/180);
function fits(){const v=view(),B=BOX;if(v[0]<B[0]||v[1]<B[1]||v[2]>B[2]||v[3]>B[3])return false;return B.res<=pxm()*1.05||(B[2]-B[0])<(v[2]-v[0])*2}
function start(run,keep){if(!m||!m.getSource('sat'))return;const job=++JOB;for(const f of F)if(f.ac)f.ac.abort();BAD=0;SHOWN=null;DAYOK.clear();OWN=ownable();
 for(const s of STEPS){STEP=s;if(moments(s).length<=MAXN)break}
 F=moments(STEP).map(t=>({t,s:0}));
 if(keep){let b=0;for(let i=1;i<F.length;i++)if(Math.abs(F[i].t-keep)<Math.abs(F[b].t-keep))b=i;CUR=b}CUR=Math.max(0,Math.min(CUR,F.length-1));
 const v=view(),w=v[2]-v[0],h=v[3]-v[1],g=.15;// the same piece of map as before where it still fits: pictures already loaded for it can be used again
 if(!BOX||!fits())BOX=[v[0]-w*g,Math.max(-R,v[1]-h*g),v[2]+w*g,Math.min(R,v[3]+h*g)].map(Math.round);
 const W=BOX[2]-BOX[0],H=BOX[3]-BOX[1],px=Math.min(1800,Math.round(el.clientWidth*(1+2*g)*Math.min(2,devicePixelRatio||1)));BOX.z=ownZ();BOX.res=Math.max(pxm(),W/px,H/1800);BOX.w=Math.max(64,Math.round(W/BOX.res));BOX.h=Math.max(64,Math.round(H/BOX.res));if(BOX.w===BOX.h)BOX.w++;
 q('#satps').max=Math.max(0,F.length-1);KEY=(OWN?'own'+BOX.z:kind()[0])+BOX.join()+'|'+BOX.w+'|';for(const f of F){const b=GOT.get(KEY+f.t);if(b){f.b=b;f.s=2}else if(b===0)f.s=3}play(!!run&&F.length>1);ui();if(!F.length)return;for(let i=0;i<(OWN?8:6);i++)pump(job)}
// what to load next: the moment on screen, then every fourth, every second and at last all of them, so the whole period plays soon, first in
// steps and finer as more come in (EUMETSAT gives about one picture a second)
function next(){if(F[CUR]&&!F[CUR].s)return F[CUR];for(const [n,o] of [[4,0],[4,2],[2,1]])for(let i=o;i<F.length;i+=n)if(!F[i].s)return F[i];return null}
// pictures loaded before (up to 80 MB), so another period, kind or a second look does not load them again
const GOT=new Map();let KEY='',GOTB=0;function keep(f,b){if(!b&&Date.now()-f.t<3*36e5)return;GOT.set(KEY+f.t,b);GOTB+=b?b.size:0;for(const [k,v] of GOT){if(GOTB<=80e6)break;GOT.delete(k);GOTB-=v?v.size:0}}
const mb=()=>(F.reduce((a,f)=>a+(f.b?f.b.size:0),0)/1e6).toFixed(1)+' MB';
async function pump(job){for(;;){if(job!==JOB||el.hidden)return;const f=next();if(!f)return;f.s=1;f.ac=new AbortController();const to=setTimeout(()=>f.ac.abort(),45e3);
  try{if(OWN){let o=null;try{o=await ownGet(f)}catch(e){}if(job!==JOB)return;if(o){f.b=o;f.s=2;keep(f,o);clearTimeout(to);f.ac=null;prog();if(F[CUR]===f||!SHOWN)want();continue}}
   const r=await fetch(`${kind()[2]}&BBOX=${BOX.join(',')}&WIDTH=${BOX.w}&HEIGHT=${BOX.h}&TIME=${new Date(f.t).toISOString().slice(0,19)}Z`,{signal:f.ac.signal});if(!r.ok||!/^image\//.test(r.headers.get('content-type')||''))throw 0;const b=await r.blob();if(job!==JOB)return;
   const im=await createImageBitmap(b);if(blank(im)){f.s=3;keep(f,0)}else{f.b=b;f.s=2;keep(f,b)}im.close()}catch(e){if(job!==JOB)return;f.s=3;f.err=1;BAD++}
  clearTimeout(to);f.ac=null;prog();if(F[CUR]===f||!SHOWN)want()}}
// a moment without a picture comes back as one even colour
const tc=document.createElement('canvas');tc.width=tc.height=16;const tx=tc.getContext('2d',{willReadFrequently:true});
function blank(im){tx.drawImage(im,0,0,16,16);const d=tx.getImageData(0,0,16,16).data;let lo=255,hi=0;for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v)}return hi-lo<3}
// decoded pictures: only a few at a time (each is some 8 MB), the ones coming up
const dec=new Map();function bmp(f){let o=dec.get(f);if(!o){o={p:pic(f.b).then(i=>o.gone?(i.close(),null):o.i=i)};dec.set(f,o);for(const [k,v] of dec){if(dec.size<=8)break;if(k===f)continue;v.gone=1;if(v.i)v.i.close();dec.delete(k)}}return o}
async function want(){const f=F[CUR],job=JOB;time();if(!f||f.s!==2||f===SHOWN)return;const i=await bmp(f).p.catch(()=>null);if(i&&job===JOB&&F[CUR]===f)draw(f,i)}
function draw(f,i){if(cv.width!==i.width||cv.height!==i.height){cv.width=i.width;cv.height=i.height}cx.drawImage(i,0,0);const s=m.getSource('sat');if(draw.b!==BOX){draw.b=BOX;const [a,b,c,d]=[ix(BOX[0]),iy(BOX[1]),ix(BOX[2]),iy(BOX[3])];s.setCoordinates([[a,d],[c,d],[c,b],[a,b]])}
 s.play();m.once('render',()=>s.pause());m.triggerRepaint();SHOWN=f;time()}
// plays the pictures that are in, each at its own time: a gap still loading is a longer stop. At the end a short stop, then from the start again
function loop(ts){if(!PLAY){RAF=0;return}RAF=requestAnimationFrame(loop);const up=[];for(let i=SHOWN?CUR+1:0;i<F.length&&up.length<4;i++)if(F[i].s===2)up.push(i);const end=!up.length;if(end){const i=F.findIndex(f=>f.s===2);if(i<0||i===CUR&&SHOWN)return;up.push(i)}
 const n=up[0];for(const i of up)bmp(F[i]);if(SHOWN&&ts-LAST<(end?1200:Math.min(6,n-CUR)*1000/FPS))return;const o=bmp(F[n]);if(!o.i)return;LAST=ts;CUR=n;draw(F[n],o.i)}
function play(v){PLAY=v;if(v&&!RAF)RAF=requestAnimationFrame(loop);q('#satpp').innerHTML=v?'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>':'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'}
function time(){const f=F[CUR];q('#satpt').innerHTML=f?`<small>${new Date(f.t).toLocaleDateString(LOC,{weekday:'short',day:'numeric',month:'short',...(parts(f.t).year===parts(Date.now()).year?{}:{year:'numeric'}),timeZone:tz})}</small>${loc(f.t).slice(11)}`:'--:--';const r=q('#satps');r.value=CUR;prog()}
function note2(t){q('#satpn').textContent=t}
function prog(){const nt=nights(),n=F.length,d=F.filter(f=>f.s>1).length,none=F.filter(f=>f.s===3).length;q('#satpl i').style.width=(n?d/n*100:0)+'%';
 if(!n)return note2(nt?'No pictures in this period.':'No daylight in this period. Infrared also works at night.');
 if(d<n)return note2(`Loading ${d} of ${n} pictures · ${mb()}`);if(none===n)return note2(BAD===n?'The satellite service does not answer. Try again later.':'No pictures in this period.');
 note2(`${n-none} pictures, one every ${STEP} minutes`+(nt?'':', daylight only')+' · '+mb()+(OWN?' · sharpened copies from the Glidar server':'')+(LONG?' · 14 days at most':''))}
function ui(){q('#satpf').textContent=FPS+'/s';for(const b of el.querySelectorAll('[data-p]'))b.setAttribute('aria-pressed',b.dataset.p===PRE);for(const b of el.querySelectorAll('[data-k]'))b.setAttribute('aria-pressed',b.dataset.k===kind()[0]);
 q('#satpd').hidden=PRE!=='own';for(const [i,t] of [['#satpa',FROM],['#satpb',TO]]){const e=q(i);e.min=loc(oldest());e.max=loc(newest());e.value=loc(t)}time()}
function open(o){mainMap=o.map;site=o.site;tz=o.site.tz;S=SRC[site.goes?'goes':site.him?'him':'msg'];if(!el){build();K=ALLOPT?st('satkind',S.k[0][0]):S.k[0][0];FPS=[2,4,8,15].includes(+st('satfps',8))?+st('satfps',8):8}el.hidden=false;document.body.classList.add('satp');preset('today');CUR=0;
 if(m)info().then(()=>start(true));else mkMap()}
function close(){play(false);JOB++;for(const f of F)if(f.ac)f.ac.abort();for(const v of dec.values()){v.gone=1;if(v.i)v.i.close()}dec.clear();F=[];SHOWN=null;BOX=null;el.hidden=true;document.body.classList.remove('satp');
 // give the second map's memory back
 if(m){m.remove();m=null;draw.b=null}}
return{open,close,state:()=>({F,CUR,BOX,PLAY,STEP,SHOWN,map:m})}})();
