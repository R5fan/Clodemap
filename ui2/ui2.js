// ---- Glidar UI 2: map + bottom sheet, fly mode, one timeline ----
(function(){
const $=id=>document.getElementById(id),mb=$('mb');if(!mb)return;
const ic={menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
 chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
 clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 8v4l3 2"/></svg>'};
const T=s=>{try{return window.I18&&I18.tr?I18.tr(s):s}catch(e){return s}};
const fmt=n=>Math.round(n).toLocaleString('en-US');
// ---- track downloads: progress for the top bar (slow connections) ----
const DL=new Map();let DLN=0;
{const of=window.fetch.bind(window);window.fetch=async function(u,o){const url=String(u&&u.url||u);if(!/\/api\/tracks/.test(url))return of(u,o);
 const id=++DLN,d={t0:Date.now(),b:0,tot:0,big:/bbox=/.test(url)};DL.set(id,d);u2upd();
 try{const r=await of(u,o);d.tot=+r.headers.get('content-length')||0;if(!r.body||!r.ok){DL.delete(id);u2upd();return r}
  const rd=r.body.getReader(),ch=[];for(;;){const x=await rd.read();if(x.done)break;ch.push(x.value);d.b+=x.value.length;if(d.big)u2upd()}
  DL.delete(id);u2upd();return new Response(new Blob(ch),{status:r.status,statusText:r.statusText,headers:r.headers})}
 catch(e){DL.delete(id);u2upd();throw e}}}
setInterval(()=>{if(DL.size||(typeof SATLD!=='undefined'&&SATLD)||RAINLD)u2upd()},1000);
function dlTxt(){let big=null;for(const d of DL.values())if(d.big||Date.now()-d.t0>3000){if(!big||d.big)big=d}if(!big)return'';const sec=Math.round((Date.now()-big.t0)/1000);
 if(!big.b)return T('Waiting for track server…')+' '+sec+' s';const kb=big.b/1024,s_=kb<1024?Math.round(kb)+' kB':(kb/1024).toFixed(1)+' MB';return T('Loading tracks…')+' '+s_+(big.tot?' / '+(big.tot/1048576).toFixed(1)+' MB':'')}
// ---- top bar ----
const top=document.createElement('div');top.id='u2top';
top.innerHTML=`<button class="u2b" id="u2menu" aria-label="Menu">${ic.menu}</button><button class="u2b" id="u2area" aria-haspopup="true" aria-label="Choose area"><span class="u2n"><b></b><span class="u2s"></span></span>${ic.chev}</button><button class="u2b" id="u2fly" hidden>Fly</button><button class="u2b" id="u2rep" aria-label="Replay">${ic.clock}</button><button class="u2b" id="u2fs" aria-label="${T('Full screen')}" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path class="u2fsi" d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><path class="u2fso" d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" style="display:none"/></svg></button>`;
mb.appendChild(top);
const sm=$('smenu');if(sm)top.appendChild(sm);
$('u2menu').onclick=e=>{e.stopPropagation();$('menub').click()};
$('u2area').onclick=e=>{e.stopPropagation();$('site').click()};
$('u2rep').onclick=e=>{e.stopPropagation();if(!SIM)replayGo(0)};
if(SIM)$('u2rep').hidden=true;
// full screen: mirrors the original button (hidden where the browser can't, or when installed as an app)
{const f=$('fsb'),u=$('u2fs');if(f&&u){const sy=()=>{u.hidden=f.hidden;const on=f.getAttribute('aria-pressed')==='true';u.setAttribute('aria-pressed',on);u.querySelector('.u2fsi').style.display=on?'none':'';u.querySelector('.u2fso').style.display=on?'':'none';document.body.classList.toggle('u2fson',on)};new MutationObserver(sy).observe(f,{attributes:true,attributeFilter:['hidden','aria-pressed']});sy();u.onclick=e=>{e.stopPropagation();f.click()}}}
// toasts (hints) below the top bar
const ts=document.querySelector('.toasts');if(ts){ts.id='u2toasts';ts.className='';mb.appendChild(ts)}
// map buttons: layers and GPS on the right, above the sheet
const fabs=document.querySelector('.mapbox .fabs');if(fabs&&$('fabG'))fabs.appendChild($('fabG'));
// traffic list: its own button above Layers, with the number of gliders in view
if(fabs){fabs.insertAdjacentHTML('afterbegin',`<button id="u2trb" class="fab" aria-label="${T('Traffic')}" aria-expanded="false"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 5.2l.9 1.7 1.8.3-1.3 1.2.3 1.8L4 9.3l-1.6.9.3-1.8-1.3-1.2 1.8-.3z" fill="currentColor" stroke="none"/><circle cx="4.2" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="4.2" cy="18" r="1.4" fill="currentColor" stroke="none"/></svg><span class="u2bdg" hidden></span></button>`)}
// radio position strip
const strip=document.createElement('div');strip.id='u2strip';strip.hidden=true;mb.appendChild(strip);
// ---- bottom sheet ----
const sh=document.createElement('div');sh.id='u2sheet';
sh.innerHTML=`<button class="u2grab" aria-label="Open or close"></button><div id="u2tabs" role="tablist"><button role="tab" data-u2t="tr" aria-selected="false">${T('Traffic')}</button><button role="tab" data-u2t="th" aria-selected="false">${T('Thermals')}</button><button role="tab" data-u2t="as" aria-selected="false">${T('Airspace')}</button></div><div class="u2pane" data-u2p="tr" hidden></div><div class="u2pane" data-u2p="th" hidden></div><div class="u2pane" data-u2p="as" hidden></div>`;
mb.appendChild(sh);
// the tab buttons live outside the sheet as small pills at the bottom; the sheet opens above them with only that item
{const tbs=sh.querySelector('#u2tabs');mb.appendChild(tbs);sh.querySelector('.u2grab').insertAdjacentHTML('afterend','<div class="u2ph"><i class="u2hd u2shd" aria-hidden="true"></i><b></b><button class="u2px" aria-label="Close">✕</button></div>');}
// the traffic sheet: full width at the bottom, as tall as you drag it (remembered); dragged low it closes
{let SHH=(()=>{try{return +localStorage.getItem('shh')||0}catch(e){return 0}})();const ph=sh.querySelector('.u2ph');
 const setH=h=>{sh.style.height=h?h+'px':''};setH(SHH);
 ph.style.touchAction='none';ph.addEventListener('pointerdown',e=>{const onB=!!e.target.closest('button');const y0=e.clientY,h0=sh.offsetHeight,mx=innerHeight*.92;let mv=false;
  const mvf=ev=>{const dy=ev.clientY-y0;if(Math.abs(dy)>(onB?28:8))mv=true;if(!mv)return;sh.style.transition='none';setH(Math.max(80,Math.min(mx,h0-dy)))};
  const up=()=>{removeEventListener('pointermove',mvf);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);sh.style.transition='';if(!mv)return;
   if(typeof LPNOCLK!=='undefined')LPNOCLK=Date.now();const h=sh.offsetHeight;if(h<150){setH(SHH);setTab(TAB,false);return}SHH=Math.round(h);try{localStorage.setItem('shh',SHH)}catch(_){}};
  addEventListener('pointermove',mvf);addEventListener('pointerup',up);addEventListener('pointercancel',up)})}
// bottom-left stack: status strip, map scales, credits — lined up above the pills
const bl=document.createElement('div');bl.id='u2bl';mb.appendChild(bl);bl.appendChild(strip);
const hleg=document.createElement('div');hleg.id='u2hl';hleg.hidden=true;hleg.innerHTML=`<i></i><span>${T('Climbs: rarer → more often')}</span>`;bl.appendChild(hleg);
const pane=k=>sh.querySelector(`[data-u2p="${k}"]`);
const tl=$('tlc');if(tl)pane('tr').appendChild(tl);
const fbar=document.querySelector('.fbar');
const thp=pane('th');
thp.innerHTML=`<div class="u2row" style="border-top:0"><span>${T('Thermal heatmap')}<small>${T('Where climbs were found on past flights')}</small></span><button class="u2tg" id="u2heat" aria-label="${T('Thermal heatmap')}"></button></div><div class="u2row" id="u2lthr"><span>${T('Live thermals')} <span class="u2beta">BETA</span><small>${T('Where gliders circled and climbed in the last 30 minutes')} ${T('Detected automatically from OGN tracks; can miss or misplace thermals.')}</small></span><button class="u2tg" id="u2lth" aria-label="${T('Live thermals')}"></button></div>`;
if(fbar)thp.appendChild(fbar);
thp.insertAdjacentHTML('beforeend',`<button class="u2link" id="u2leg">${T('Legend and hotspot table')} ›</button>`);
$('u2heat').onclick=()=>{$('fabH').click();u2upd()};
$('u2leg').onclick=()=>{const s=$('sheet');if(s)s.hidden=false};
let TAB=null;
function setTab(k,open){TAB=k;{const n={tr:'Traffic',th:'Thermals',as:'Airspace'}[k];const hb=sh.querySelector('.u2ph b');if(hb)hb.textContent=T(n)}if(open)for(const i of ['lvc','det','wpc']){const e=$(i);if(e&&!e.hidden){const x=e.querySelector('.x');if(x)x.click();else e.hidden=true}}for(const b of document.querySelectorAll('#u2tabs [data-u2t]'))b.setAttribute('aria-selected',!!open&&b.dataset.u2t===k);$('u2trb')&&$('u2trb').setAttribute('aria-expanded',!!open&&k==='tr');for(const p of sh.querySelectorAll('.u2pane'))p.hidden=p.dataset.u2p!==k;
 sh.classList.toggle('open',!!open);document.body.classList.toggle('u2open',!!open);if(k==='tr'&&open){if(tl&&tl.hidden)tlOpen(true);else if(typeof tlRender==='function')tlRender(true)}if(k==='as'&&open)asRender();sizeUpd()}
for(const b of document.querySelectorAll('#u2tabs [data-u2t]'))b.onclick=e=>{e.stopPropagation();const k=b.dataset.u2t;setTab(k,!(sh.classList.contains('open')&&TAB===k))};
$('u2trb').onclick=e=>{e.stopPropagation();if(typeof lpOpen==='function'&&typeof lpop!=='undefined'&&!lpop.hidden)lpOpen(false);setTab('tr',!(sh.classList.contains('open')&&TAB==='tr'))};
sh.querySelector('.u2grab').onclick=e=>{e.stopPropagation();setTab(TAB||'tr',!sh.classList.contains('open'))};sh.querySelector('.u2px').onclick=e=>{e.stopPropagation();setTab(TAB||'tr',false)};
// the traffic list closes itself when a plane is picked: close the sheet with it
if(tl)new MutationObserver(()=>{if(tl.hidden&&TAB==='tr'&&sh.classList.contains('open')){sh.classList.remove('open');sizeUpd()}}).observe(tl,{attributes:true,attributeFilter:['hidden']});
function sizeUpd(){const cd=['lvc','det','wpc'].map(i=>$(i)).find(e=>e&&!e.hidden&&e.offsetHeight);
 // one bottom line: pills on the left, GPS button on the right. Whatever is open (sheet, card, replay timeline) sits on top of
 // the pills; buttons and scales then line up just above it. A card on the side (landscape) leaves the right side alone.
 const PR=8,open=sh.classList.contains('open'),side=cd&&cd.getBoundingClientRect().right<mb.getBoundingClientRect().right-90,fm=document.body.classList.contains('u2fm');
 const sb=document.querySelector('.simbar'),sim=document.body.classList.contains('u2sim')&&sb&&sb.offsetHeight&&!open&&!cd;
 let top=0;if(fm)top=116;else if(open)top=0;else if(cd&&!side)top=PR+cd.offsetHeight;else if(sim)top=PR+sb.offsetHeight;
 const fb=top?top+8:6,lb=top?top+8:PR+4,lbl=cd&&side?Math.max(lb,PR+cd.offsetHeight+8):lb;
 for(const el_ of [mb,document.documentElement]){el_.style.setProperty('--u2sh',top+'px');el_.style.setProperty('--u2fb',fb+'px');el_.style.setProperty('--u2lb',lbl+'px')}
 document.documentElement.style.setProperty('--fbh',top+'px');document.documentElement.style.setProperty('--dockh',top+'px')}
new ResizeObserver(sizeUpd).observe(sh);
// ---- airspace tab ----
function myXY(){if(typeof wid!=='undefined'&&wid!==null&&typeof trk!=='undefined'&&trk.length)return trk[trk.length-1];return null}
function asHereHTML(){const me=myXY();let here='',where='';if(me){here=asHere(me[0],me[1]);where=T('At your position')}else if(vb){here=asHere(vb.x+vb.w/2,vb.y+vb.h/2);where=T('At the map centre')}
 return `${here?esc(T(here.charAt(0).toUpperCase()+here.slice(1))):T('No airspace here')}<small>${where}</small>`}
function asRender(tg){const p=tg||ASX||pane('as'),RF=(typeof D!=='undefined'&&D&&D.ref)||{};
 if(!RF.as){p.innerHTML=`<p class="u2here">${T('No airspace data for this area.')}</p>`;return}
 p.innerHTML=`<div class="u2here">${asHereHTML()}</div>`+
  `<div class="u2row"><span>${T('Show')}</span><div class="u2seg">${[['glider','Simplified'],['full','Full chart'],['off','Off']].map(([k,t])=>`<button data-u2asm="${k}" aria-pressed="${k==='off'?!L.as:L.as&&ASM===k}">${T(t)}</button>`).join('')}</div></div>`+
  ((RF.as||[]).some(z=>z.gld)?`<div class="u2row"><span>${T('Glider sectors')}<small>${T('Open or closed for gliders today. Shown on the map in the simplified view.')}</small></span></div>`+RF.as.filter(z=>z.gld).map((z,i)=>{const nm=(z.n.match(/Sector\s+(\w+)\s+(FYA\s?\d+)/)||[]);const op=gsecOpen(z);return `<div class="u2row" style="border-top:0;min-height:40px"><span>${esc(nm[1]?T('Sector')+' '+nm[1]:z.n.replace(/^GLD\s*/,'').replace(/\s*Class.*$/,''))} <small style="display:inline">${esc(nm[2]||'')}</small></span><div class="u2seg"><button data-u2gs="${i}" data-v="1" aria-pressed="${op}">${T('Open')}</button><button data-u2gs="${i}" data-v="0" aria-pressed="${!op}">${T('Closed')}</button></div></div>`}).join(''):'')+
  (L.as&&ASM==='glider'?`<div class="u2row"><span>${T('Draw the map for this height')}</span></div><div class="u2seg" style="padding-bottom:8px">${[[0,'Ground'],[1000,'1,000 m'],[1500,'1,500 m'],[2000,'2,000 m'],['gps','GPS']].map(([v,t])=>`<button data-u2ash="${v}" aria-pressed="${ASLIM===v}">${T(t)}</button>`).join('')}</div><p style="margin:4px 0 0;font:500 12px Overpass,sans-serif;color:var(--mute,#5c6b73)">${T('Red hatched: no entry · orange: call ATC · blue dashed: RMZ, radio on · purple dashed: TMZ, transponder on · ↑: free up to that height')}</p>`:'');
 for(const b of p.querySelectorAll('[data-u2asm]'))b.onclick=e=>{e.stopPropagation();const k=b.dataset.u2asm;if((k==='off')===!!L.as){L.as=!L.as;const lb=document.querySelector('[data-l="as"]');if(lb)lb.setAttribute('aria-pressed',L.as)}if(k!=='off'){ASM=k;try{localStorage.setItem('asm',k)}catch(_){}}draw();if(p===ASX&&typeof lpRender==='function')lpRender();else asRender(p)};
 for(const b of p.querySelectorAll('[data-u2gs]'))b.onclick=e=>{e.stopPropagation();const z=RF.as.filter(q=>q.gld)[+b.dataset.u2gs];gsecSet(z,b.dataset.v==='1');asRender(p)};
 for(const b of p.querySelectorAll('[data-u2ash]'))b.onclick=e=>{e.stopPropagation();ASLIM=b.dataset.u2ash==='gps'?'gps':+b.dataset.u2ash;try{localStorage.setItem('ash',ASLIM)}catch(_){}draw();asRender(p)}}
let ASX=null;   // the airspace options, when they are open inside the Layers list
// ---- status in the area button, strip ----
function inView(o){if(!vb)return true;const q=P(o.la,o.lo);return q[0]>=vb.x&&q[0]<=vb.x+vb.w&&q[1]>=vb.y&&q[1]<=vb.y+vb.h}
let STOPEN=(()=>{try{return localStorage.getItem('stopen')==='1'}catch(e){return false}})();
function u2upd(){
 // status at the bottom: only what needs attention (a connection that is down or slow, data that is old, something loading)
 let st=$('u2st');if(!st){st=document.createElement('div');st.id='u2st';mb.appendChild(st);
  // the status bar sits at the very bottom; everything that sits on the bottom edge (cards, lists, replay, buttons) starts above it
  new ResizeObserver(()=>{if(typeof lpStb==='function')lpStb();else{const h=st.hidden?0:st.offsetHeight+6;for(const e_ of [mb,document.documentElement])e_.style.setProperty('--stb',h+'px')}}).observe(st)}
 const it=[],add=(c,t,spin)=>it.push(`<span class="u2sti">${spin?'<i class="u2spin"></i>':`<i style="background:${c}"></i>`}${esc(t)}</span>`),RED='#c62828',ORG='#e8892a';
 // phones report "offline" for a moment now and then: only say so after 15 s offline and no answer from the server for 30 s
 if(!navigator.onLine){u2upd.off=u2upd.off||Date.now()}else u2upd.off=0;
 {const nowp=performance.timeOrigin+performance.now(),srvOk=typeof SRVT!=='undefined'&&SRVT&&nowp-SRVT<30e3;if(u2upd.off&&Date.now()-u2upd.off>15e3&&!srvOk)add(RED,T('No internet'))}
 if(SIM){if(typeof SIMERR!=='undefined'&&SIMERR)add(RED,T('Track server not reachable, retrying'));else if(typeof SIMD!=='undefined'&&SIMD&&!Object.keys(SIMD).length)add(ORG,T('No recorded traffic'))}
 else if(LV){const viaSrv=window.SRVLIVE&&Date.now()-SRVLIVE<30e3;if(LERR)add(viaSrv?ORG:RED,T(viaSrv?'OGN website not reachable; live traffic still comes through the Glidar server':'OGN not reachable'));else if(LDEL)add(ORG,T('OGN data delayed'));
  if(SRV){const s2=window.SRVAGO2&&SRVAGO2(),bad=a=>a==null||a>180;
   if(s2){if(bad(s2.m)&&bad(s2.b))add(RED,T('Track servers not reachable'));else if(s2.bk)add(ORG,T('Track server down, using the backup'));else if(bad(s2.b))add(ORG,T('Backup track server not reachable'))}
   else{const sa=srvAgo();if(sa==null||sa>180)add(RED,T('Track server not reachable'));else if(sa>75)add(ORG,T('Track server slow'))}}}
 if(RAIN&&!SIM){const ra=rainAgeTxt();if(ra&&ra.a>45)add(ra.a>120?RED:ORG,T('Rain data')+' '+(ra.a>120?T('too old'):ra.txt+' '+T('old')))}
 if(typeof CL!=='undefined'&&CL&&!SIM&&typeof CT!=='undefined'&&CT){const a=(Date.now()-Date.parse(CT))/60e3;if(a>45)add(a>90?RED:ORG,T('Satellite image')+' '+Math.round(a)+'′ '+T('old'))}
 if(window.STMSG&&Date.now()<STMSG.until)add('#0e7c86',STMSG.txt);
 let sfb='';{const sf=window.SAFSUM&&SAFSUM();if(sf)sfb=`<button class="u2stsf${sf.n?'':' none'}">⚠ ${sf.n?sf.n:'0'}</button>`}
 {const v=typeof VWCUR==='function'?VWCUR():null;sfb=`<span class="u2stvw">${T(v?VWN[v]:'Custom')}</span>`+sfb}
 {if(typeof LPONLY!=='undefined'&&LPONLY&&LPICK.size&&LD.some(x=>LPICK.has(x.id)))sfb=`<button class="u2stonly">${T('Only selected')} · ${LPICK.size} ✕</button>`+sfb}
 let dt=dlTxt();if(!dt&&RAINLD&&RAIN){const sec=Math.round((Date.now()-RAINLD)/1000);if(sec>=2)dt=T('Loading rain…')+' '+sec+' s'}if(!dt&&typeof SATLD!=='undefined'&&SATLD&&CL){const sec=Math.round((Date.now()-SATLD)/1000);if(sec>=2)dt=T('Loading satellite image…')+' '+sec+' s'}if(dt)add('',dt,true);
 // always: one compact line with the live connections (OGN, the Glidar track server and its backup)
 {const col=a=>a==null||a>180?RED:a>75?ORG:'#2e7d32';let ln='';
  if(SIM)ln=`<i style="background:${typeof SIMERR!=='undefined'&&SIMERR?RED:'#2e7d32'}"></i>${T('Replay')}`;
  else{ln=`<i style="background:${!LV?'#9aa5ab':LERR?(window.SRVLIVE&&Date.now()-SRVLIVE<30e3?ORG:RED):LDEL?ORG:'#2e7d32'}"></i>OGN`;
   if(SRV){const s2=window.SRVAGO2&&SRVAGO2();ln+=s2?`<i style="background:${col(s2.m)};margin-left:8px"></i><i style="background:${col(s2.b)};margin-left:-3px"></i>${T('Glidar server')}${s2.bk?' ('+T('backup')+')':''}`:`<i style="background:${col(srvAgo())};margin-left:8px"></i>${T('Glidar server')}`}}
  // one panel along the bottom: the connections line (tap to open or close), safety count on the right, other notes below it
  // never opens by itself (that would push cards and lists up): a fresh message shows in the one line instead
  const n=it.length,msg=window.STMSG&&Date.now()<STMSG.until,open=STOPEN;
  if(!st._dr){st._dr=1;lpDrag(st,false)}
  if(st.parentNode!==mb)mb.appendChild(st);
  {const sh_=`<i class="u2hd u2sthd" aria-hidden="true"></i><div class="u2st0"><button class="u2stt" aria-expanded="${open}">${ln}${msg&&!open?`<span class="u2stm">${esc(STMSG.txt)}</span>`:n&&!open?`<b class="u2stn">+${n}</b>`:''}${n?'<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+(open?'m6 9 6 6 6-6':'m6 15 6-6 6 6')+'"/></svg>':''}</button>${sfb}</div>`+(open&&n?`<div class="u2str">${it.join('')}</div>`:'');if(st._h!==sh_){st._h=sh_;st.innerHTML=sh_}}}
 st.hidden=document.body.classList.contains('u2fm');st.onclick=e=>{if(e.target.closest('.u2stonly')){e.stopPropagation();LPONLY=false;pickSave();draw();if(typeof tlRender==='function')tlRender(false);u2upd();return}if(e.target.closest('.u2stsf')){e.stopPropagation();if(window.SAFLIST)SAFLIST()}else if(e.target.closest('.u2stt')){e.stopPropagation();STOPEN=!STOPEN;try{localStorage.setItem('stopen',STOPEN?'1':'0')}catch(_){}if(window.STMSG)STMSG.until=0;u2upd()}};
 const a=$('u2area'),s={set innerHTML(v){}};if(a)a.querySelector('b').textContent=(CFG&&CFG.name)||'Glidar';let h='';
 s.innerHTML=h;const ht=$('u2heat');if(ht&&typeof L!=='undefined')ht.setAttribute('aria-pressed',!!L.heat);
 const tb=document.querySelector('#u2tabs [data-u2t="tr"]');{const hl=$('u2hl');if(hl)hl.hidden=!(typeof L!=='undefined'&&L.heat)||document.body.classList.contains('u2fm')}{const bd=document.querySelector('#u2trb .u2bdg');if(bd){const n_=LV?LD.filter(o=>!o.gone&&inView(o)).length:0;bd.hidden=!n_;bd.textContent=n_>99?'99+':n_}}if(tb&&LV)tb.textContent=T('Traffic')+' '+LD.filter(o=>!o.gone&&inView(o)).length;
 // strip: radio position + airspace, while GPS is on
 const gi=$('gpsinfo'),on=typeof wid!=='undefined'&&wid!==null&&gi&&!gi.hidden&&gi.textContent;
 strip.hidden=!on||SIM;if(on){const parts=gi.textContent.split(' · '),me=myXY();const as=me&&typeof asHere==='function'?asHere(me[0],me[1]):'';
  const go=gi.querySelector('.gpsgo');if(go){strip.innerHTML=`<span>${esc(parts[0])}</span>`;const b2=go.cloneNode(true);b2.onclick=go.onclick;strip.appendChild(b2)}else
  strip.innerHTML=`<span>${esc(parts[0])}</span>`+(as?`<span class="u2as ${/no-entry/.test(as)?'r':/ATC|RMZ|TMZ/.test(as)?'w':''}">${esc(T(as.charAt(0).toUpperCase()+as.slice(1)))}</span>`:'')}
 if(TAB==='as'&&sh.classList.contains('open')){const hh=pane('as').querySelector('.u2here');if(hh&&(D&&D.ref&&D.ref.as)){const t=asHereHTML();if(hh.innerHTML!==t)hh.innerHTML=t}}
 {const rv=document.getElementById('u2rcr');if(rv)rv.hidden=!(RAIN&&RSRC==='radar')||document.body.classList.contains('u2fm');}
 {const sl=typeof SATLD!=='undefined'?SATLD:0;if(u2upd.sp&&!sl&&typeof lpop!=='undefined'&&!lpop.hidden)lpRender();u2upd.sp=sl}
 $('u2fly').hidden=!FLYON||!(typeof wid!=='undefined'&&wid!==null)||SIM;
 if(FLY)flyUpd()}
if(typeof statUpd==='function'){const su=statUpd;statUpd=function(){const r=su.apply(this,arguments);try{u2upd()}catch(e){}return r}}
new MutationObserver(()=>u2upd()).observe($('gpsinfo'),{childList:true,characterData:true,subtree:true,attributes:true});
setInterval(u2upd,3000);setInterval(()=>{if(typeof lpBar==='function')lpBar()},3000);{let pt=0;svg.addEventListener('pointerup',()=>{clearTimeout(pt);pt=setTimeout(u2upd,250)});svg.addEventListener('wheel',()=>{clearTimeout(pt);pt=setTimeout(u2upd,400)},{passive:true})}
// ---- fly mode ----
// cockpit view is switched off for now: no Fly button, no automatic switch (set FLYON=true to bring it back)
const FLYON=false;
let FLY=false,FLYU=null;const LOCK=()=>{try{return localStorage.getItem('u2lock')==='1'}catch(e){return false}};
const fp=document.createElement('div');fp.id='u2flyp';
fp.innerHTML=`<div class="u2fh"><span class="u2pos">…</span><button class="u2map">${T('Map')}</button></div><div class="u2kv"><div><span>${T('Above ground')}</span><b class="k1">–</b></div><div><span>${T('Wind')}</span><b class="k2">–</b></div><div class="k3w"><span>${T('Airspace')}</span><b class="k3">–</b></div></div><p class="u2wip">${T('Work in progress: check everything against your instruments and the official chart.')}</p>`;
mb.appendChild(fp);
const tiles=document.createElement('div');tiles.id='u2tiles';
tiles.innerHTML=`<button data-u2f="home"><span class="t1">${T('Home')}</span><b>–</b><small></small></button><button data-u2f="field"><span>${T('Nearest field')}</span><b>–</b><small></small></button><button data-u2f="traffic"><span>${T('Traffic')}</span><b>–</b><small>${T('within 20 km')}</small></button>`;
mb.appendChild(tiles);
function setFly(v,user){if(!FLYON)v=false;FLY=v;document.body.classList.toggle('u2fm',v);if(user!=null)FLYU=user?v:null;sizeUpd();if(v)flyUpd()}
fp.querySelector('.u2map').onclick=()=>setFly(false,true);
$('u2fly').onclick=e=>{e.stopPropagation();setFly(true,true)};
tiles.querySelector('[data-u2f="traffic"]').onclick=()=>{setFly(false,true);setTab('tr',true)};
let FT=null;tiles.querySelector('[data-u2f="home"]').onclick=()=>{if(FT&&FT.h&&!FT.h.o.home)wpCard(FT.h.o,'af')};tiles.querySelector('[data-u2f="field"]').onclick=()=>{if(FT&&FT.f)wpCard(FT.f.o,'ol')};
const km=d=>d<10?d.toFixed(1):Math.round(d);
function flyUpd(){const me=myXY(),gi=$('gpsinfo'),gt=gi&&!gi.hidden?gi.textContent:'';fp.querySelector('.u2pos').textContent=!me||!gt?T(/blocked/i.test(gt)?'Location blocked':'Waiting for GPS…'):gt.split(' · ')[0];
 fp.querySelector('.k1').textContent=typeof HAGL!=='undefined'&&HAGL!=null?fmt(HAGL)+' m':'–';
 fp.querySelector('.k2').textContent=WND&&WND.dir!=null?Math.round(WND.dir)+'° '+Math.round(WND.spd||0):'–';
 const as=me?asHere(me[0],me[1]):'',k3=fp.querySelector('.k3'),k3w=fp.querySelector('.k3w');let cls='g',txt='–';
 if(/no-entry/.test(as)){cls='r';txt=T('No entry')}else if(/ATC/.test(as)){cls='o';txt=T('Call ATC')}else if(/RMZ/.test(as)){cls='b';txt='RMZ'}else if(/TMZ/.test(as)){cls='b';txt='TMZ'}else if(/free up to/.test(as)){txt='↑ '+as.replace('free up to ','')}else{cls='';txt=me?T('Free'):'–'}
 k3.textContent=txt;k3w.className='k3w '+cls;
 FT={h:null,f:null};
 if(me&&typeof WPS!=='undefined'&&WPS.length){let h=null,f=null;for(const w of WPS){const o=w.o;if(o.x==null)continue;const dh=Math.hypot(o.x,o.y),dm=Math.hypot(o.x-me[0],o.y-me[1]);if(CFG.marker&&dh<3&&(!h||dh<h.d0))h={o,d0:dh,d:dm};if(!f||dm<f.d)f={o,d:dm}}
  if(CFG.marker){const hel={veronica:1345}[SITE];if(hel!=null)h={o:{x:0,y:0,el:hel,n:CFG.marker,home:1},d:Math.hypot(me[0],me[1])}}
  if(!h){for(const w of WPS){const o=w.o;if(w.sw!==2||o.x==null)continue;const dm=Math.hypot(o.x-me[0],o.y-me[1]);if(!h||dm<h.d)h={o,d:dm}}}
  FT={h,f};const put=(b,x,lab)=>{const el=tiles.querySelector(`[data-u2f="${b}"]`);if(!x){el.querySelector('b').textContent='–';el.querySelector('small').textContent='';return}el.querySelector('b').textContent=km(x.d)+' km';const r=typeof reach==='function'?reach(x.o):null,sm_=el.querySelector('small');if(r&&isFinite(r.arr)&&r.arr>-5000){sm_.textContent=(r.arr>=0?'+':'−')+fmt(Math.abs(r.arr))+' m';sm_.className=r.arr>=0?'g':'r'}else{sm_.textContent=lab||x.o.n||'';sm_.className=''}};
  put('home',h);put('field',f);const t1=tiles.querySelector('.t1');if(t1)t1.textContent=CFG.marker?T('Home'):T('Airfield');
  const nf=tiles.querySelector('[data-u2f="field"] small');if(f&&nf&&!nf.className)nf.textContent=f.o.n||''}
 const tb=tiles.querySelector('[data-u2f="traffic"] b');if(me)tb.textContent=LD.filter(o=>{if(o.gone||o.id===OWN)return false;const q=P(o.la,o.lo);return Math.hypot(q[0]-me[0],q[1]-me[1])<=20}).length;else tb.textContent='–'}
// automatic switch: airborne (GPS speed over ~50 km/h for 30 s) → fly; landed (under ~20 km/h for 2 min) → map
let fast=0,slow=0;setInterval(()=>{if(!FLYON||SIM||LOCK()||typeof wid==='undefined'||wid===null||!GLL||Date.now()-GLL.t>15e3){fast=slow=0;return}const sp=GLL.sp||0;
 if(sp>14){fast+=5;slow=0}else if(sp<5.5){slow+=5;fast=0}else{slow=0}
 if(!FLY&&fast>=30&&FLYU!==false)setFly(true);if(slow>=120){FLYU=null;if(FLY)setFly(false)}},5000);
// menu: cockpit view setting
if(typeof lshRender_==='function'){const lr=lshRender_;lshRender_=function(){const r=lr.apply(this,arguments);try{const ab=$('l_about');if(ab&&!$('u2lockr')){ab.insertAdjacentHTML('beforebegin',`<div class="lrow" id="u2lockr"><span>${T('Cockpit view in flight')}<small>${T('Switches by itself when GPS shows you flying')}</small></span><button class="tg" id="u2lock" aria-pressed="${!LOCK()}" aria-label="${T('Cockpit view in flight')}"></button></div>`);$('u2lock').onclick=e=>{e.stopPropagation();try{localStorage.setItem('u2lock',LOCK()?'0':'1')}catch(_){}e.currentTarget.setAttribute('aria-pressed',!LOCK())}}}catch(e){}return r}}
// ---- layers: one list of equal switches, details in sub-panels ----
let LPSUB=null;
function satSub(){if(!CL)return T('Satellite image, every 10 min');if(typeof SATLD!=='undefined'&&SATLD)return T('Loading satellite image…');if(!CT)return T(CM==2?'High detail':CM==3?'Live satellite':'Clouds on map');const t=new Date(CT),age=Math.max(0,Math.round((performance.timeOrigin+performance.now()-t.getTime())/60000));return T(CM==2?'High detail':CM==3?'Live satellite':'Clouds on map')+(typeof SATNIGHT!=='undefined'&&SATNIGHT?' · '+T('night, infrared'):'')+' · '+T('image from')+' '+t.toLocaleTimeString(LOC,{timeZone:TZN,hour:'2-digit',minute:'2-digit'})+' ('+age+' '+T('min ago')+')'}
// no re-render under a finger: a button replaced between press and release never gets its click (Done, tiles)
var LPDN=0,LPPEND=0,LPFORCE=0;
lpop.addEventListener('pointerdown',()=>{LPDN=1},true);
for(const ev of ['pointerup','pointercancel'])addEventListener(ev,()=>{if(!LPDN)return;LPDN=0;if(LPPEND){LPPEND=0;setTimeout(()=>{if(!lpop.hidden)lpRender()},0)}},true);
lpRender=function(){if(LPDN&&!LPFORCE){LPPEND=1;return}const RF=(D&&D.ref)||{},ss=$('ssel');
 const IC={saf:['#c62828','<path d="M12 3 22 20H2Z"/><path d="M12 10v4M12 17v.5"/>'],lth:['#ee5a24','<circle cx="12" cy="13" r="4.5"/><path d="M12 3.5v3M12 19.5v1.5M5 13H3.5M20.5 13H19"/><path d="M8.5 5.5 12 2.5l3.5 3"/>'],heat:['#c2410c','<path d="M4 6h16"/><path d="M6 10h12"/><path d="M8 14h8"/><path d="M10 18h4"/>'],
  fc:['#b45309','<circle cx="9" cy="9" r="3.2"/><path d="M9 2.5v1.5M3.5 9H2M4.8 4.8l1 1M13.2 4.8l-1 1"/><path d="M10 19h8a3.5 3.5 0 0 0 0-7 5 5 0 0 0-9.6 1.6A2.8 2.8 0 0 0 10 19z"/>'],
  as:['#6d28d9','<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>'],
  terr:['#8a5a2b','<path d="m3 19 6.5-11 4 6.5 2.5-4L21 19z"/>'],
  sat:['#475569','<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 11 3.5 3.5 0 0 0 7 18z"/>'],
  wind:['#0f766e','<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>'],
  wx:['#475569','<path d="M7 16h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9 3.5 3.5 0 0 0 7 16z"/><path d="M12 13l-2 4h3l-1.5 4"/>'],
  ltng:['#e8590c','<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'],
  rain:['#1d4ed8','<path d="M7 15a4 4 0 0 1 .6-7.95A6 6 0 0 1 18 9.5a3.5 3.5 0 0 1-.5 6.95"/><path d="M9 18l-1 3M13 18l-1 3M17 17l-1 3"/>'],
  ol:['#15803d','<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>'],
  trk:['#0e7c86','<path d="M4 18c3-6 6 2 9-4s4-6 7-8"/><circle cx="20" cy="6" r="1.6"/>'],
  cov:['#7048e8','<path d="M12 20v-6"/><path d="M8.5 10.5a5 5 0 0 1 7 0"/><path d="M5.5 7.5a9 9 0 0 1 13 0"/><circle cx="12" cy="14" r="1.4"/>'],
  rings:['#2563eb','<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>'],
  season:['#0e7c86','<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>']};
 const ico=k=>{const [c,d]=IC[k];return `<i class="u2li" style="color:${c};background:color-mix(in srgb,${c} 14%,transparent)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></i>`};
 const more=k=>`<button class="u2more" data-u2sub="${k}" aria-expanded="${LPSUB===k}" aria-label="${T('More options')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>`;
 const row=(k,on,l,sub,sk)=>`<div class="lrow u2lr">${ico(k)}<span ${sk?`data-u2sub="${sk}" class="u2lnk"`:''}>${T(l)}${sub?`<small>${T(sub)}</small>`:''}</span><button class="tg" data-u2l="${k}" aria-pressed="${!!on}" aria-label="${T(l)}"></button>${sk?more(sk):''}</div>`;
 const tg=(id,on,l,sub)=>`<div class="lrow"><span>${T(l)}${sub?`<small>${T(sub)}</small>`:''}</span><button class="tg" data-u2l="${id}" aria-pressed="${!!on}" aria-label="${T(l)}"></button></div>`;
 const head=(t,back)=>`<div class="lph">${back?`<button class="u2back" id="u2lpb" aria-label="${T('Back')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>`:''}<h2>${T(t)}</h2><button id="lpx">${T('Done')}</button></div>`;
 const trkSub=LTRK==='all'?(SRV?'Whole day, from your track server':'Since this device started logging'):LTRK==='10'?'Last 10 minutes behind each plane':'Only the plane you tap';
 const subs={
  heat:()=>`<div id="u2fbx"></div><div class="lnote">${T('Built from')} ${D?D.n:''} ${T('logged flights')} (${esc(CFG.marker||CFG.name)}).${OGN?` ${T('Plus')} ${OGN.nfl} ${T('OGN flights')} (${OGN.from} – ${OGN.to}).`:''} ${T('Not live.')}</div>`+
   tg('dots',L.dots,'Climbs','Every climb in the data, size = climb rate')+
   tg('spots',L.spots,'Repeat spots','Places where 5+ different flights climbed well within 500 m. Bold = 6+ flights. Sharper than the heatmap, but only where many people fly')+
   tg('tracks',L.tracks,'Past flight tracks','Every logged flight in the statistics')+
   (ss&&!ss.hidden?`<div class="lrow"><span>${T('Season')}</span><select class="ssel" id="lpss" aria-label="${T('Season')}">${ss.innerHTML}</select></div>`:'')+
   `<button class="u2link" id="u2leg2">${T('Legend and hotspot table')} ›</button>`,
  lth:()=>`<div class="lrow"><span><small>${T('Where gliders circled and climbed recently, from the Glidar server. The number is the average climb in m/s.')}</small></span><div class="sg3" role="group" aria-label="${T('Show thermals for')}">${[15,30,60].map(m=>`<button data-u2ltm="${m}" aria-pressed="${LTMAX===m}">${T('Last')} ${m} min</button>`).join('')}</div></div>`+
   tg('ltfade',LTFADE,'Fade with age','Older thermals get paler until they disappear; off: all equally strong')+
   `<div class="lrow lcol"><span>${T('Show')}</span><div class="sg3" role="group" aria-label="${T('Show')}">${[['c','Thermals'],['n','Netto map'],['b','Both']].map(([k,t])=>`<button data-u2ntm="${k}" aria-pressed="${LTNM===k}">${T(t)}</button>`).join('')}</div>`+
   (LTNM!=='c'?`<div class="u2ntl"><i></i><span><b>−2</b><b>0</b><b>+2</b><b>+4 m/s</b></span></div><small class="lnote">${T('Netto map: how much the air went up (yellow, red) or down (blue) along the gliders’ paths in the last hour, with their own sink taken out. Empty where nobody flew.')}${NTD&&NTD.n?' '+NTD.n+' '+T('gliders')+(NTD.wind&&NTD.wind[0]?' · '+T('wind')+' '+NTD.wind[0]+' km/h':''):''}</small>`:'')+`</div>`,
  fc:()=>fcSection(),
  terr:()=>`<div class="lrow"><span><small>${T(TSTY==='sat'?'Sentinel-2 cloudless 2023 by EOX (s2maps.eu), contains modified Copernicus Sentinel data. A cloud-free photo, not today.':'Elevation from Mapterhorn, shaded from the north-west.')}</small></span><div class="sg3" role="group" aria-label="${T('Terrain')}">${[['relief','Shaded relief'],['sat','Satellite photo']].map(([k,t])=>`<button data-u2ts="${k}" aria-pressed="${TSTY===k}">${T(t)}</button>`).join('')}</div></div>`,
  as:()=>'<div id="u2asx"></div>',
  wx:()=>(CM===3?`<div class="lrow"><span>${T('Clouds')}<small>${T('Already in the satellite picture')}</small></span></div>`:tg('vwcl',CM===1,'Clouds','Live Meteosat, with shadows'))+tg('rain',RAIN,'Rain',RSRC==='sat'?'Satellite estimate; the quality of the rain data varies':'Rain radar')+tg('ltng',LTG,'Thunderstorms','Lightning of the last minutes, more flashes = redder'),
  sat:()=>`<div class="lrow"><span><small>${T('Meteosat-12, a new image every 10 minutes. It appears about 20 minutes after it is taken.')+' '+T('Lightning of the last minutes shows in yellow to red (more flashes = redder), about 10 minutes behind.')}</small></span><div class="sg3" role="group">${[[1,'Clouds on map','Just the clouds, over the map'],[3,'Live satellite','The whole picture, ground included']].map(([i,t,d])=>`<button data-u2sat="${i}" aria-pressed="${CM===i}"><span>${T(t)}${d?`<small class="u2os">${T(d)}</small>`:''}</span></button>`).join('')}</div></div>`+tg('rain',RAIN,'Rain',RSRC==='sat'?'Satellite rain estimate (EUMETSAT, every 15 min). Not very reliable in Namibia: it often misses showers or shows rain where there is none.':'Rain radar (RainViewer), every 10 minutes'),
  cov:()=>{const d=COV&&COV.d;return `<div class="lrow"><span><small>${T('From the logged flights: each square shows from which height above the ground OGN received at least 3/4 of the flying time. Lower heights there were weaker, or not flown.')}</small></span></div><div class="u2covl">${[['Even low, under 600 m','0'],['From 600 m','1'],['From 1500 m','2'],['Only above 2500 m','3'],['Patchy at every height flown','4'],['Hardly any reception','5']].map(([t,c])=>`<span><i style="background:${COVC[+c]}"></i>${T(t)}</span>`).join('')}</div>${d?`<div class="lnote">${T('Built from')} ${d.days} ${T('days of flights')}${d.upd?' · '+d.upd:''}. ${T('Phones and inReach count too, so it is a little optimistic.')}</div>`:''}`},
  map:()=>(RF.af?tg('af',L.af,'Airfields'):'')+(RF.roads?tg('roads',L.roads,'Roads and towns'):'')+tg('bord',L.bord!==false,'Country borders'),
  wind:()=>`<div class="lrow"><span><small>${T('Forecast wind for this hour (Open-Meteo). Flow: colour = speed. Barbs: staff points into the wind; half feather 5 kt, feather 10 kt, flag 50 kt.')}</small></span><div class="sg3" role="group" aria-label="${T('Wind height')}">${WLVS.map(([k,t])=>`<button data-u2wl="${k}" aria-pressed="${WLV===k}">${T(t)}</button>`).join('')}</div><div class="sg3" role="group" aria-label="${T('Wind style')}" style="margin-top:6px">${[['flow','Flow'],['arrows','Wind barbs']].map(([k,t])=>`<button data-u2ws="${k}" aria-pressed="${WSTY===k}">${T(t)}</button>`).join('')}</div></div>`,
  trk:()=>`<div class="lrow"><span><small>${T('Behind each plane on the map. The plane you tap always shows its full track.')}</small></span><div class="sg3" role="group" aria-label="${T('Glider tracks')}">${[['off','Off'],['10','Last 10 minutes'],['all','Whole day']].map(([k,t])=>`<button data-u2trk="${k}" aria-pressed="${LTRK===k}">${T(t)}</button>`).join('')}</div></div>`+
   tg('saf',SAF,'Safety','Gliders that entered airspace or were low with no field in reach: their whole track, with a mark where it happened').replace(T('Safety')+'<small>',T('Safety')+' <span class="u2beta">BETA</span><small>')+
   `<div class="lrow"><span>${T('Lost gliders')}<small>${T('When OGN stops hearing a glider, its last position stays on the map for a while (always in the traffic list)')}</small></span><div class="sg3" role="group" aria-label="${T('Lost gliders')}">${[['0','Remove'],['30','30 min'],['180','3 h']].map(([k,t])=>`<button data-u2lost="${k}" aria-pressed="${(!LKEEPON?'0':LHIDE?'30':'180')===k}">${T(t)}</button>`).join('')}</div></div>`};
 const exp=k=>k&&LPSUB===k?`<div class="u2exp">${subs[k]()}</div>`:'';
 const R=(k,on,l,sub,sk,notg)=>`<div class="lrow u2lr${sk&&LPSUB===sk?' open':''}">${ico(k)}<span ${sk?`data-u2sub="${sk}" class="u2lnk"`:''}>${T(l)}${sub?`<small>${T(sub)}</small>`:''}</span>${notg?'<i class="u2tgsp"></i>':`<button class="tg" data-u2l="${k}" aria-pressed="${!!on}" aria-label="${T(l)}"></button>`}${sk?more(sk):'<i class="u2mrsp"></i>'}</div>`+exp(sk);
 // ---- bottom sheet: tiles switch layers with one tap; fully open it shows the settings of every layer that is on ----
 const defs=LPDEFS();
 const tile=([k,on,l,sk,beta])=>{const [c,d]=IC[k];return `<div class="u2tw"><button class="u2tile" data-u2l="${k}" data-sk="${sk||''}" aria-pressed="${!!on}" style="--c:${c}"><i class="u2ti"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></i><span>${T(l)}</span>${beta?'<em class="u2tb">β</em>':''}</button>${sk&&on?`<button class="u2tset" data-u2go="${sk}" style="--c:${c}" aria-label="${T('Settings')}: ${T(l)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg></button>`:''}</div>`};
 const stat={lth:(LTNM==='n'?T('Netto map'):`${T('Last')} ${LTMAX} min`+(LTFADE?' · '+T('fading'):'')+(LTNM==='b'?' · '+T('netto map'):'')),heat:'Where climbs were found on past flights',fc:'Convek thermal forecast',sat:satSub(),wind:windSub(),as:L.as?(ASM==='glider'?'Simplified':'Full chart'):'',terr:TSTY==='sat'?'Satellite photo':'Shaded relief',trk:trkSub};
 const sec=(k,on,l,sk)=>`<section class="u2sec${on?'':' u2off'}" id="u2sec-${sk}" style="--c:${IC[k][0]}"><div class="u2sech">${ico(k)}<span><b>${T(l)}</b>${on&&stat[sk]?`<small>${T(stat[sk])}</small>`:on?'':`<small>${T('Off')}</small>`}</span><button class="tg" data-u2l="${k}" aria-pressed="${!!on}" aria-label="${T(l)}"></button></div><div class="u2secb"${on?'':' inert'}>${subs[sk]()}</div></section>`;
 let hint='';try{if(false)hint=`<p class="u2bshint">${T('Tap a tile to switch a layer on or off. Drag down or tap Done to hide.')}</p>`}catch(e){}
 const cv=VWCUR(),bgSeg=w=>{const b=VWBG();return `<div class="sg3" role="group" aria-label="${T('Background')}">${[['relief','Relief'],['photo','Hi-res photo'],['plain','Plain map']].map(([k,t])=>`<button data-u2vbg="${k}" data-vw="${w}" aria-pressed="${b===k}">${T(t)}</button>`).join('')}</div>`};
 const vopt={map:()=>tg('vwcl',CM===1,'Clouds','Live from Meteosat, every 10 minutes')+(CM===1?tg('rain',RAIN,'Rain',RSRC==='sat'?'Satellite estimate; the quality of the rain data varies':''):'')+`<div class="u2vol" style="margin-top:8px">${T('Background')}</div>`+bgSeg('map'),
  sat:()=>`<div class="u2vol">${T('Live Meteosat picture, ground included, every 10 minutes. The clouds are in it, so the Clouds layer is off.')}</div>`,
  relief:()=>`<div class="u2vol">${T('Elevation from Mapterhorn, shaded from the north-west.')}</div>`,
  photo:()=>`<div class="u2vol">${T('Sentinel-2 cloudless 2023 by EOX (s2maps.eu), contains modified Copernicus Sentinel data. A cloud-free photo, not today.')}</div>`,
  plain:()=>{const c=plainC();return `<div class="u2vol">${T('Colour')}</div><div class="u2plc" role="group" aria-label="${T('Colour')}">${[['','',T('Default')],...PLC].map(([k,col,t])=>`<button data-u2pc="${k}" aria-pressed="${(c?c[0]:'')===k}" title="${T(t)}" aria-label="${T(t)}"${col?` style="--pc:${col}"`:''}></button>`).join('')}</div>`}};
 const views=`<div class="u2vw"><div class="u2vws">${VWS.map(v=>{const off=false;return `<button class="u2vwb${cv===v?' on':''}" data-u2vw="${v}" aria-pressed="${cv===v}"${off?' disabled':''}><img src="../sites/vw2_${VWI[v]}.jpg" alt="" loading="lazy"><span>${T(VWN[v])}</span>${off?`<em>${T('Not available right now')}</em>`:''}</button>`}).join('')}</div>
  <div class="u2vo">${vopt[cv]()}</div></div>`;
 // layers: one list; a row opens its settings right below it (one at a time)
 const RF2=(D&&D.ref)||{},lrows=[['lth',LTH,'Live thermals','lth'],['wx',CM===1||RAIN||LTG,'Live weather','wx'],['wind',WIND,'Wind','wind'],...(CFG.convek?[['fc',!!FCF,'Thermal forecast','fc']]:[]),['heat',!!L.heat,'Heatmap','heat'],['trk',LV,'Gliders','trk'],...(RF2.as?[['as',L.as,'Airspace','as']]:[]),['ol',L.ol,'Fields and map','map'],['rings',L.rings!==false,'Distance rings',''],['cov',!!L.cov,'FLARM coverage','cov']];
 const lsub={trk:LV?(LERR?'Not reachable right now':T('Live from OGN')+' · '+T(LTRK==='off'?'no tracks':LTRK==='10'?'last 10 min of track':'whole-day tracks')):'Off',sat:CM===3?'Already in the satellite picture':'Live Meteosat, with shadows',wx:[CM===1?'Clouds':CM===3?'Clouds in the satellite picture':'',RAIN?'Rain':'',LTG?'Thunderstorms':''].filter(Boolean).map(x=>T(x)).join(' · ')||'Off',rain:RSRC==='sat'?'Satellite estimate; the quality of the rain data varies':'Rain radar',heat:'Where climbs were found on past flights',fc:FCOK()?'Convek thermal forecast':'Not available here right now',lth:stat.lth,as:L.as?(ASM==='glider'?'Simplified':'Full chart'):'Off',wind:WIND?windSub():'Off',map:'Fields, roads, borders',cov:'Experimental · where OGN receives FLARM',rings:CFG.marker||''};
 const lls=`<div class="u2lls">${lrows.map(([k,on,l,sk])=>{const dis=(k==='sat'&&CM===3)||(k==='fc'&&!FCOK()),op=!dis&&sk&&LPOPEN===sk;return `<div class="u2lrw${op?' open':''}${on?'':' off'}${dis?' dis':''}"${sk?` data-u2op="${sk}"`:''} style="--c:${IC[k][0]}">${ico(k)}<span class="u2lrt"><b>${T(l)}</b><small>${esc(T(lsub[sk||k]||(on?'':'Off')))}</small></span>${sk?'<i class="u2lch" aria-hidden="true">›</i>':'<i class="u2lch"></i>'}<button class="tg" data-u2l="${k==='sat'?'vwcl':k==='trk'?'live':k}" aria-pressed="${!!on}" aria-label="${T(l)}"${dis?' disabled':''}></button></div>${op?`<div class="u2lop">${subs[sk]()}</div>`:''}`}).join('')}</div>`;
 let h=`<div class="u2bsh" id="u2bsh"><div id="u2stslot"></div><div class="lph"><h2>${T(LPMODE==='view'?'View':'Layers')}</h2><button id="lpx">${T('Done')}</button></div>${hint}</div>${LPMODE==='view'?`<div class="u2tiles">${views}</div>`:lls}<div class="u2bsb" id="u2bsb">`;
 if(true){}else if(LPST<2)h+=`<button class="u2bsmore" id="u2bsm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>${T('More settings')}</button>`;
 else h+=defs.filter(d=>d[3]&&d[3]!=='map'&&d[3]!=='heat').map(d=>sec(d[0],d[1],d[2],d[3])).join('')+`<section class="u2sec" id="u2sec-map" style="--c:${IC.ol[0]}"><div class="u2sech">${ico('ol')}<span><b>${T('Fields and map')}</b><small>${T('Green: arrive 500 m+ above the field · purple dashed: unverified pans')}</small></span></div>${subs.map()}</section>`;
 h+='</div>';
 const st0=$('u2bsb')?$('u2bsb').scrollTop:0;
 {const st_=$('u2st');if(st_&&lpop.contains(st_))mb.appendChild(st_)}lpop.innerHTML=h;lpop.classList.add('u2bs');lpop.classList.toggle('u2full',LPST===2);lpop.classList.add('u2vwm');ASX=$('u2asx');if(ASX)asRender(ASX);if($('u2fbx')&&fbar){$('u2fbx').appendChild(fbar)}if($('u2bsb'))$('u2bsb').scrollTop=st0;lpBind();if(LPST)requestAnimationFrame(vwFit);
 for(const r of lpop.querySelectorAll('[data-u2op]'))r.onclick=e=>{if(e.target.closest('button,select,input,a'))return;e.stopPropagation();const k=r.dataset.u2op;LPOPEN=LPOPEN===k?null:k;lpRender()};
 if($('lpss')){$('lpss').value=ss.value;$('lpss').onchange=e=>{ss.value=e.target.value;ss.dispatchEvent(new Event('change'))}}
 $('lpx').onclick=e=>{e.stopPropagation();LPSUB=null;lpOpen(false)};
 if($('u2lpb'))$('u2lpb').onclick=e=>{e.stopPropagation();LPSUB=null;lpRender()};
 if($('u2leg2'))$('u2leg2').onclick=e=>{e.stopPropagation();LPSUB=null;lpOpen(false);const s_=$('sheet');if(s_)s_.hidden=false};
 for(const b of lpop.querySelectorAll('[data-u2sub]'))b.onclick=e=>{e.stopPropagation();const k=b.dataset.u2sub;LPSUB=LPSUB===k?null:k;lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2trk]'))b.onclick=e=>{e.stopPropagation();const was=LTRK;LTRK=b.dataset.u2trk;if(LTRK==='off'&&was!=='off'){try{localStorage.setItem('safwas',SAF?'1':'0')}catch(_){}if(SAF)safSet(false)}else if(was==='off'&&LTRK!=='off'){let w='0';try{w=localStorage.getItem('safwas')||'0'}catch(_){}if(w==='1'&&!SAF)safSet(true)}ls.set('lvtrk',LTRK);draw();srvSync();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2ntm]'))b.onclick=e=>{e.stopPropagation();ntSet(b.dataset.u2ntm);lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2ltm]'))b.onclick=e=>{e.stopPropagation();LTMAX=+b.dataset.u2ltm;try{localStorage.setItem('ltmax',LTMAX)}catch(_){}ltRefresh();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2ws]'))b.onclick=e=>{e.stopPropagation();WSTY=b.dataset.u2ws;try{localStorage.setItem('wsty',WSTY)}catch(_){}WDATA=null;windLoad();draw();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2wl]'))b.onclick=e=>{e.stopPropagation();WLV=b.dataset.u2wl;try{localStorage.setItem('wlv',WLV)}catch(_){}WDATA=null;if(!WIND)windSet(true);else windLoad();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2ts]'))b.onclick=e=>{e.stopPropagation();try{localStorage.removeItem('tsatheat')}catch(_){}terrStyle(b.dataset.u2ts);lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2vw]'))b.onclick=async e=>{e.stopPropagation();await vwApply(b.dataset.u2vw);lpRender();u2upd()};
 for(const b of lpop.querySelectorAll('[data-u2lost]'))b.onclick=e=>{e.stopPropagation();const v=b.dataset.u2lost;LKEEPON=v!=='0';ls.set('lvkeepon',LKEEPON);LHIDE=v==='30';try{localStorage.setItem('lhide',LHIDE?'1':'0')}catch(_){}liveFetch();draw();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2pc]'))b.onclick=e=>{e.stopPropagation();try{b.dataset.u2pc?localStorage.setItem('plainc',b.dataset.u2pc):localStorage.removeItem('plainc')}catch(_){}plainApply();lpRender();draw()};
 for(const b of lpop.querySelectorAll('[data-u2vbg]'))b.onclick=e=>{e.stopPropagation();try{localStorage.setItem('vwbg_'+b.dataset.vw,b.dataset.u2vbg)}catch(_){}vwBg(b.dataset.u2vbg);lpRender();u2upd()};
 for(const b of lpop.querySelectorAll('[data-u2sat]'))b.onclick=async e=>{e.stopPropagation();await satSet(+b.dataset.u2sat);lpRender()};
 for(const b of lpop.querySelectorAll('[data-fc]'))b.onclick=e=>{e.stopPropagation();FCF=b.dataset.fc;if(FCF&&FCD&&FCD.sandbox)asInfo('Convek test data from '+FCD.date+', not today\'s forecast.');if(FCF){if(!FCD)fcLoad(true);else if(!fcTimes().includes(FCT))FCT=fcTimes()[Math.floor(fcTimes().length/2)]||''}draw();lpRender()};
 for(const b of lpop.querySelectorAll('[data-fct]'))b.onclick=e=>{e.stopPropagation();FCT=b.dataset.fct;draw();lpRender()};
 for(const b of lpop.querySelectorAll('[data-u2l]'))b.onclick=async e=>{e.stopPropagation();const k=b.dataset.u2l;const rw=b.closest('.u2lrw[data-u2op]'),was=b.getAttribute('aria-pressed')==='true';
  if(k==='rings'){L.rings=L.rings===false;draw()}
  else if(k==='bord'){L.bord=L.bord===false;draw()}
  else if(k==='cov'){L.cov=!L.cov;draw()}
  else if(['heat','as','ol','af','roads','dots','spots','tracks'].includes(k)){const lb=document.querySelector(`[data-l="${k}"]`);if(lb&&k!=='heat'&&k!=='as'&&k!=='ol')lb.click();else{L[k]=!L[k];if(lb)lb.setAttribute('aria-pressed',L[k]);draw()}}
  else if(k==='terr')terrSet(!TERR);
  else if(k==='sat'){let last=1;try{last=+localStorage.getItem('cmlast')||1}catch(_){}if(CM>0||RAIN){try{localStorage.setItem('rainwas',RAIN?'1':'0')}catch(_){}if(RAIN)rainSet(false);await satSet(0)}else{await satSet(last);let w='0';try{w=localStorage.getItem('rainwas')||'0'}catch(_){}if(w==='1')rainSet(true)}}
  else if(k==='rain')rainSet(!RAIN);
  else if(k==='ltng')ltgSet(!LTG);
  else if(k==='wx'){const any=CM===1||RAIN||LTG;if(any){try{localStorage.setItem('wxwas',JSON.stringify({c:CM===1,r:RAIN,l:LTG}))}catch(_){}if(RAIN)rainSet(false);if(LTG)ltgSet(false);if(CM===1){try{localStorage.setItem('vwcl','0')}catch(_){}await satSet(0)}}
   else{let w={c:1,r:0,l:1};try{w=JSON.parse(localStorage.getItem('wxwas'))||w}catch(_){}if(!w.c&&!w.r&&!w.l)w={c:1,r:0,l:1};if(w.l)ltgSet(true);if(w.r)rainSet(true);if(w.c&&CM!==3){try{localStorage.setItem('vwcl','1')}catch(_){}await satSet(1)}}}
  else if(k==='vwcl'){if(CM===3)return;const on=CM!==1;try{localStorage.setItem('vwcl',on?'1':'0')}catch(_){}await satSet(on?1:0)}
  else if(k==='wind')windSet(!WIND);
  else if(k==='lth')ltSet(!LTH);
  else if(k==='live'){$('liveb').click()}
  else if(k==='lhide'){LHIDE=!LHIDE;try{localStorage.setItem('lhide',LHIDE?'1':'0')}catch(_){}draw()}
  else if(k==='ltfade'){LTFADE=!LTFADE;try{localStorage.setItem('ltfade',LTFADE?'1':'0')}catch(_){}ltRefresh()}
  else if(k==='saf'){if(!SAF&&LTRK==='off'){LTRK='10';ls.set('lvtrk',LTRK);draw();srvSync()}safSet(!SAF)}
  else if(k==='trk'){if(LTRK==='off'){LTRK=ls.get('lvtrkl')||'10';let w='0';try{w=localStorage.getItem('safwas')||'0'}catch(_){}if(w==='1'&&!SAF)safSet(true)}else{ls.set('lvtrkl',LTRK);try{localStorage.setItem('safwas',SAF?'1':'0')}catch(_){}if(SAF)safSet(false);LTRK='off'}ls.set('lvtrk',LTRK);draw();srvSync()}
  else if(k==='fc'){FCF=FCF?'':'wstar_ms';if(FCF&&FCD&&FCD.sandbox)asInfo('Convek test data from '+FCD.date+', not today\'s forecast.');if(FCF){if(!FCD)fcLoad(true);else if(!fcTimes().includes(FCT))FCT=fcTimes()[Math.floor(fcTimes().length/2)]||''}draw()}
  if(rw){const sk=rw.dataset.u2op;if(!was)LPOPEN=sk;else if(LPOPEN===sk)LPOPEN=null}  // switching a layer on shows its options
  lpRender();u2upd();if(TAB==='as'&&sh.classList.contains('open'))asRender();if(!lsh.hidden)lshRender()}};
// ---- views: one tap sets the background layers that belong together; the overlays on top stay as they are ----
// The view is only what lies underneath: the live satellite picture, shaded relief, a hi-res photo or a plain colour.
// Clouds, rain, heatmap and forecast are layers on top (clouds not with the satellite view: they are in that picture).
const VWS=['sat','relief','photo','plain'],VWN={sat:'Satellite',relief:'Relief',photo:'Hi-res photo',plain:'Plain'},VWI={sat:'sat',relief:'relief',photo:'photo',plain:'plain'};
const PLC=[['sand','#d8cdb3','Sand'],['grey','#e4e4df','Light grey'],['green','#cad8c0','Green'],['dark','#2f363b','Dark']];
function plainC(){let c='';try{c=localStorage.getItem('plainc')||''}catch(_){}return PLC.find(x=>x[0]===c)||null}
function plainApply(){const c=plainC();document.documentElement.style.setProperty('--plainbg',c?c[1]:'');document.documentElement.classList.toggle('plaincus',!!c);document.documentElement.classList.toggle('plaindark',!!c&&c[0]==='dark')}
plainApply();
const VWTOP=['lth','trk','saf','as','wind','ol','rings'];
// the Convek forecast is not available for Namibia at the moment
function FCOK(){return !!CFG.convek&&!(CFG.home&&CFG.home[0]<0)}
function VWBG(){return !TERR?'plain':TSTY==='sat'?'photo':'relief'}
function VWCUR(){return CM===3?'sat':!TERR?'plain':TSTY==='sat'?'photo':'relief'}
window.VWCUR=VWCUR;window.VWN=VWN;
function vwBg(b){if(b==='plain'){if(TERR)terrSet(false)}else{const st=b==='photo'?'sat':'relief';if(TSTY!==st)terrStyle(st);else if(!TERR)terrSet(true)}}
function vwHeat(v){if(!!L.heat===v)return;L.heat=v;const lb=document.querySelector('[data-l="heat"]');if(lb)lb.setAttribute('aria-pressed',v);try{localStorage.setItem('heat',v?'1':'0')}catch(_){}}
async function vwApply(v){try{localStorage.removeItem('tsatheat')}catch(_){}
 if(v==='sat'){await satSet(3);draw();return}
 vwBg(v==='plain'?'plain':v==='photo'?'photo':'relief');
 let cl=true;try{cl=localStorage.getItem('vwcl')!=='0'}catch(_){}
 await satSet(cl?1:0);draw()}
// ---- layer sheet: 0 closed (a small tab above the status bar), 1 half (tiles), 2 full (tiles and settings) ----
let LPST=0,LPMODE='layers',LPOPEN=null;
// [key, on, label, settings section, beta]
function LPDEFS(){const RF=(D&&D.ref)||{};return [['lth',LTH,'Live thermals','lth',1],['heat',L.heat,'Heatmap','heat'],...(CFG.convek?[['fc',!!FCF,'Forecast','fc']]:[]),
 ['sat',CM>0||RAIN,'Clouds','sat'],['wind',WIND,'Wind','wind'],...(RF.as?[['as',L.as,'Airspace','as']]:[]),
 ['trk',LTRK!=='off','Tracks','trk'],['saf',SAF,'Safety','',1],['ol',L.ol,'Fields','map'],['rings',L.rings!==false,'Rings',''],['terr',TERR,'Terrain','terr']]}
let LPHALF=300,LPLAST=null;
// half open: exactly as tall as the buttons and the More settings button
function vwFit(){if(lpop.hidden)return;const a=$('u2bsh'),t=lpop.querySelector('.u2tiles,.u2lls');if(!a||!t)return;const cs=getComputedStyle(lpop),h=a.offsetHeight+t.scrollHeight+16+(parseFloat(cs.paddingBottom)||0);LPHALF=Math.min(innerHeight*.92,h);lpop.style.height=LPHALF+'px'}
function lpFit(){return vwFit();if(LPST!==1||lpop.hidden)return;const a=$('u2bsh'),t=lpop.querySelector('.u2tiles'),m=$('u2bsm');if(!a||!t||(!m&&LPMODE!=='view'))return;LPHALF=a.offsetHeight+t.offsetHeight+(m?m.offsetHeight:0)+26+(parseFloat(getComputedStyle(lpop).paddingBottom)||0);lpop.style.height=LPHALF+'px'}
// replay bar height, for the Layers sheet to sit above it on a phone
setInterval(()=>{if(!document.body.classList.contains('u2sim'))return;const sb=document.querySelector('.simbar');if(sb&&sb.offsetParent){const h=Math.round(innerHeight-sb.getBoundingClientRect().top+8)+'px';if(document.documentElement.style.getPropertyValue('--u2simh')!==h)document.documentElement.style.setProperty('--u2simh',h)}},400);
window.LPSET=function(v,keep,mode){const was=LPST;if(v&&mode)LPMODE=mode;else if(v&&!was)LPMODE='layers';if(v===2)v=1;LPST=v;if(!v)lpop.classList.remove('u2full');if(!v){const st_=$('u2st');if(st_&&st_.parentNode!==mb)mb.appendChild(st_)}lpop.hidden=!v;if(!keep)lpop.style.height='';document.body.classList.toggle('u2lsh',!!v);
 for(const id of ['dlay','fabY']){const b=$(id);if(b)b.setAttribute('aria-expanded',!!v&&LPMODE!=='view')}{const b=$('fabV');if(b)b.setAttribute('aria-expanded',!!v&&LPMODE==='view')}
 if(v){if(!was){if(typeof wndPanel==='function')wndPanel(false);if(typeof lshOpen==='function')lshOpen(false);if(typeof menuOpen==='function')menuOpen(false);if(sh.classList.contains('open'))setTab(TAB,false)}lpRender();if(v===1&&!keep)lpFit()}
 else if(was){try{localStorage.setItem('lphint','1')}catch(e){}}
 try{localStorage.setItem('lpst',v?'1':'0')}catch(e){}lpBar()};
window.LPST_=()=>LPST;window.LPMODE_=()=>LPMODE;
{const fv=$('fabV');if(fv)fv.onclick=e=>{e.stopPropagation();if(LPST&&LPMODE==='view')LPSET(0);else{LPSET(1,false,'view');lpRender();lpFit()}}}
window.LPR=()=>lpRender();
function lpGo(sk,already){if(!already&&LPST!==2)LPSET(2);const e=$('u2sec-'+sk),b=$('u2bsb');if(!e||!b)return;const go=()=>{const b2=$('u2bsb'),e2=$('u2sec-'+sk);if(b2&&e2)b2.scrollTop+=e2.getBoundingClientRect().top-b2.getBoundingClientRect().top-6};go();clearTimeout(lpGo.t);lpGo.t=setTimeout(go,450);e.classList.remove('u2flash');void e.offsetWidth;e.classList.add('u2flash')}
let LPJ=null,LPPEEK=null;
function lpBind(){for(const t of lpop.querySelectorAll('.u2tile'))t.addEventListener('click',()=>{const sk=t.dataset.sk;if(sk)LPLAST=sk;LPJ=t.getAttribute('aria-pressed')!=='true'&&sk?sk:null;
  // switching on a layer that has settings pulls the sheet up a little to show them
  if(LPJ&&LPST===1)LPPEEK=sk});
 if(LPPEEK&&LPST===1){const sk=LPPEEK;LPPEEK=null;LPJ=null;lpop.style.height=Math.min(innerHeight*.9,LPHALF+260)+'px';LPSET(2,true);lpGo(sk,true);return}LPPEEK=null;
 if(LPJ&&LPST===2){const sk=LPJ;LPJ=null;requestAnimationFrame(()=>lpGo(sk,true))}else LPJ=null;
 const m=$('u2bsm');if(m)m.onclick=e=>{e.stopPropagation();LPSET(2);if(LPLAST)lpGo(LPLAST,true)};
 for(const b of lpop.querySelectorAll('[data-u2go]'))b.onclick=e=>{e.stopPropagation();LPLAST=b.dataset.u2go;lpGo(b.dataset.u2go)};
 const hd=$('u2bsh');if(hd)lpDrag(hd,true)}
// drag the sheet by its top (or the closed tab) and let it snap to closed, half or full
let LPNOCLK=0;addEventListener('click',e=>{if(Date.now()-LPNOCLK<400){e.stopPropagation();e.preventDefault()}},true);
function lpDrag(el,open){el.onpointerdown=e=>{if(!open&&LPST)return;   // the status bar inside the open sheet: the sheet top handles it
 if(e.button>0)return;const onB=!!(e.target.closest('button')&&e.target.closest('button')!==el);const y0=e.clientY,h0=open?lpop.offsetHeight:el.offsetHeight,mx=innerHeight*.92;let mv=false;
 // on the closed status bar: a short pull up or down shows or hides its extra lines; a longer pull up opens the layers
 // a finger on a button (Done) wobbles: only a clear pull counts as a drag there
 const mvf=ev=>{const dy=ev.clientY-y0;if(Math.abs(dy)>(onB?28:8))mv=true;if(!mv)return;if(!open&&dy>-50)return;if(!open&&!LPST)LPSET(1,true);lpop.style.transition='none';
  const h=Math.max(60,Math.min(LPHALF,h0-dy));lpop.style.height=h+'px';return;
  // a peek into the settings as soon as it is pulled above the buttons
  if(h>LPHALF+24&&LPST===1){LPST=2;LPFORCE=1;lpRender();LPFORCE=0}else if(h<=LPHALF+24&&LPST===2){LPST=1;LPFORCE=1;lpRender();LPFORCE=0}};
 const up=ev=>{removeEventListener('pointermove',mvf);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);lpop.style.transition='';
  if(!mv){if(onB)return;if(!open)LPSET(1);return}LPNOCLK=Date.now();
  if(!LPST){const dy=ev.clientY-y0,want=dy<0;if(want!==STOPEN){STOPEN=want;try{localStorage.setItem('stopen',STOPEN?'1':'0')}catch(_){}if(window.STMSG)STMSG.until=0;u2upd()}return}const h=lpop.offsetHeight;
  if(h<LPHALF*.6)LPSET(0);else{LPSET(1,true);vwFit()}};
 addEventListener('pointermove',mvf);addEventListener('pointerup',up);addEventListener('pointercancel',up)}}
function lpBar(){lpStb()}
function lpStb(){const st=$('u2st'),b=$('u2lbar');const h=(st&&!st.hidden?st.offsetHeight+6:0),hb=(b&&!b.hidden?b.offsetHeight+6:0);for(const e_ of [mb,document.documentElement]){e_.style.setProperty('--stb0',h+'px');e_.style.setProperty('--stb',(h+hb)+'px')}}
setTimeout(()=>{lpBar();let s0=null;try{s0=localStorage.getItem('lpst')}catch(e){}
 // first visit: once the tour is done, open the View menu (satellite, map, heatmap, forecast), unless a glider card is open
 if(s0===null){const t0=Date.now(),w=setInterval(()=>{let tr=null;try{tr=localStorage.getItem('tour')}catch(e){}if(tr==='1'&&!$('tourb')){clearInterval(w);const lc=$('lvc');if(!LPST&&(!lc||lc.hidden)){LPSET(1,false,'view');lpRender();lpFit()}}else if(Date.now()-t0>600e3)clearInterval(w)},1500)}
 else if(s0==='1')LPSET(1)},900);
// ---- rain: radar (RainViewer) in Europe, satellite estimate (EUMETSAT) elsewhere ----
let RAIN=(()=>{try{return localStorage.getItem('rain')==='1'}catch(e){return false}})(),RIMG=null,RREQ=0,RTI=null,RDEB=0,RNOFR=0;
const RSRC=CFG.home&&CFG.home[0]>35?'radar':'sat';
function rainSet(v){RAIN=v;try{localStorage.setItem('rain',v?'1':'0')}catch(e){}clearInterval(RTI);RIMG=null;if(v){rainLoad();RTI=setInterval(()=>{RIMG=null;rainLoad()},300000)}draw();u2upd()}
// one rain palette for both sources, kept clear of the heatmap's blue and orange: light green → green → purple
// rain in blue by intensity (mm/h): light blue for drizzle to dark blue, indigo and purple for downpours
const RPAL=[[0.2,[120,178,250]],[1,[72,145,245]],[3,[37,99,235]],[8,[29,64,175]],[20,[30,32,125]],[40,[88,28,135]],[80,[170,30,180]]];
// EUMETSAT H SAF h40b classes (mm/h, from the WMS legend), and RainViewer 'Universal Blue' colours per dBZ (rain and snow)
const H40=[[204,255,204,1],[153,230,153,3],[102,204,102,5.5],[51,179,51,8.5],[51,153,204,12.5],[51,102,255,17.5],[0,0,255,22.5],[102,0,204,27.5],[153,51,204,35],[204,0,153,45],[128,0,128,60]];
const UB=[[-10,0x63615914],[-9,0x66635a19],[-8,0x69665c1e],[-7,0x6c685d24],[-6,0x6f6b5f29],[-5,0x726e612e],[-4,0x75706234],[-3,0x78736439],[-2,0x7c75653e],[-1,0x7f786744],[0,0x827b6949],[1,0x857d6a4e],[2,0x88806c54],[3,0x8b826d59],[4,0x8e856f5e],[5,0x92887164],[6,0x9e93756e],[7,0xaa9e7978],[8,0xb6a97e82],[9,0xc2b4828c],[10,0xcec08796],[11,0xd2c48ba0],[12,0xd6c88faa],[13,0xdacc93b4],[14,0xded097be],[15,0x88ddeeff],[16,0x6cd1ebff],[17,0x51c5e8ff],[18,0x36bae5ff],[19,0x1baee2ff],[20,0x00a3e0ff],[21,0x009ad5ff],[22,0x0091caff],[23,0x0088bfff],[24,0x007fb4ff],[25,0x0077aaff],[26,0x0070a3ff],[27,0x00699cff],[28,0x006295ff],[29,0x005b8eff],[30,0x005588ff],[31,0x005180ff],[32,0x004e78ff],[33,0x004a70ff],[34,0x004768ff],[35,0xffee00ff],[36,0xffe000ff],[37,0xffd200ff],[38,0xffc500ff],[39,0xffb700ff],[40,0xffaa00ff],[41,0xff9f00ff],[42,0xff9500ff],[43,0xff8b00ff],[44,0xff8100ff],[45,0xff4400ff],[46,0xf23600ff],[47,0xe62800ff],[48,0xd91b00ff],[49,0xcd0d00ff],[50,0xc10000ff],[51,0xa80000ff],[52,0x8f0000ff],[53,0x760000ff],[54,0x5d0000ff],[55,0xffaaffff],[56,0xff9fffff],[57,0xff95ffff],[58,0xff8bffff],[59,0xff81ffff],[60,0xff77ffff],[61,0xff6cffff],[62,0xff62ffff],[63,0xff58ffff],[64,0xff4effff],[65,0xffffffff],[66,0xffffffff],[67,0xffffffff],[68,0xffffffff],[69,0xffffffff],[70,0xffffffff],[71,0xffffffff],[72,0xffffffff],[73,0xffffffff],[74,0xffffffff],[75,0x00ff00ff],[-9,0xceffff0c],[-8,0xcdffff19],[-7,0xccffff26],[-6,0xcbffff33],[-5,0xcbffff3f],[-4,0xcaffff4c],[-3,0xc9ffff59],[-2,0xc8ffff66],[-1,0xc7ffff72],[0,0xc7ffff7f],[1,0xc6ffff8c],[2,0xc5ffff99],[3,0xc4ffffa5],[4,0xc3ffffb2],[5,0xc3ffffbf],[6,0xc2ffffcc],[7,0xc1ffffd8],[8,0xc0ffffe5],[9,0xbffffff2],[10,0xbfffffff],[11,0xb8f8ffff],[12,0xb2f2ffff],[13,0xabebffff],[14,0xa5e5ffff],[15,0x9fdfffff],[16,0x98d8ffff],[17,0x92d2ffff],[18,0x8bcbffff],[19,0x85c5ffff],[20,0x7fbfffff],[21,0x78b8ffff],[22,0x72b2ffff],[23,0x6babffff],[24,0x65a5ffff],[25,0x5f9fffff],[26,0x5b9bffff],[27,0x5898ffff],[28,0x5595ffff],[29,0x5292ffff],[30,0x4f8fffff],[31,0x4b8bffff],[32,0x4888ffff],[33,0x4585ffff],[34,0x4282ffff],[35,0x3f7fffff],[36,0x3b7bffff],[37,0x3878ffff],[38,0x3575ffff],[39,0x3272ffff],[40,0x2f6fffff],[41,0x2b6bffff],[42,0x2868ffff],[43,0x2565ffff],[44,0x2262ffff],[45,0x1f5fffff],[46,0x1b5bffff],[47,0x1858ffff],[48,0x1555ffff],[49,0x1252ffff],[50,0x0f4fffff],[51,0x0c4bffff],[52,0x0948ffff],[53,0x0645ffff],[54,0x0242ffff],[55,0x003fffff],[56,0x003bffff],[57,0x0038ffff],[58,0x0035ffff],[59,0x0032ffff],[60,0x002fffff],[61,0x002bffff],[62,0x0028ffff],[63,0x0025ffff],[64,0x0022ffff],[65,0x001fffff],[66,0x001bffff],[67,0x0018ffff],[68,0x0015ffff],[69,0x0012ffff],[70,0x000fffff],[71,0x000cffff],[72,0x0009ffff],[73,0x0006ffff],[74,0x0002ffff],[75,0x0000ffff]].map(([d,c])=>[d,c>>>24,(c>>>16)&255,(c>>>8)&255,c&255]),RCM=new Map();
const dbz2mm=d=>Math.pow(Math.pow(10,d/10)/200,1/1.6);   // Marshall-Palmer
function rainMM(p,i,src){const r=p[i],g_=p[i+1],b=p[i+2],a=p[i+3];
 if(src==='sat'){let bi=0,bd=1e9;for(let k=0;k<H40.length;k++){const c=H40[k],dd=(c[0]-r)**2+(c[1]-g_)**2+(c[2]-b)**2;if(dd<bd){bd=dd;bi=k}}return H40[bi][3]}
 const key=((r<<24)|(g_<<16)|(b<<8)|a)>>>0;let v=RCM.get(key);if(v!==undefined)return v;let bd=1e9,bz=-99;for(const c of UB){const dd=(c[1]-r)**2+(c[2]-g_)**2+(c[3]-b)**2+(c[4]-a)**2;if(dd<bd){bd=dd;bz=c[0]}}
 v=bz<8?0:dbz2mm(bz);if(RCM.size<200000)RCM.set(key,v);return v}
function rainRGB(mm){if(mm<=RPAL[0][0])return RPAL[0][1];for(let k=1;k<RPAL.length;k++)if(mm<=RPAL[k][0]){const[m0,c0]=RPAL[k-1],[m1,c1]=RPAL[k],f=Math.log(mm/m0)/Math.log(m1/m0);return c0.map((x,j)=>x+(c1[j]-x)*f)}return RPAL[RPAL.length-1][1]}
function rainColour(cg,W,H,src){const d=cg.getImageData(0,0,W,H),p=d.data;for(let i=0;i<p.length;i+=4){if(p[i+3]<8){p[i+3]=0;continue}const mm=rainMM(p,i,src);if(!(mm>0.1)){p[i+3]=0;continue}
 const c=rainRGB(mm);p[i]=c[0];p[i+1]=c[1];p[i+2]=c[2];p[i+3]=Math.round(255*(mm<1?.68:mm<3?.85:.96))}cg.putImageData(d,0,0)}
// coarse weather pictures (lightning about 2 km, satellite rain about 3 km a pixel) would show as blocks: enlarge them
// smoothly, then give the patches a firm edge again, so they come out as round shapes. Their inside keeps its strength.
function smoothUp(src,blur,floor){if(floor==null)floor=.62;const f=Math.max(1,Math.min(3,2048/Math.max(src.width,src.height))),W=Math.round(src.width*f),H=Math.round(src.height*f),c=document.createElement('canvas');c.width=W;c.height=H;
 const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';try{g.filter=`blur(${(blur*f).toFixed(1)}px)`}catch(_){}g.drawImage(src,0,0,W,H);try{g.filter='none'}catch(_){}
 const d=g.getImageData(0,0,W,H),p=d.data;for(let i=3;i<p.length;i+=4){const a=p[i]/255;if(!a)continue;let e=Math.min(1,Math.max(0,(a-.15)/.25));e=e*e*(3-2*e);p[i]=Math.round(255*e*Math.max(a,floor))}g.putImageData(d,0,0);return c}
window.smoothUp=smoothUp;
function rainSoon(){clearTimeout(RDEB);RDEB=setTimeout(rainLoad,700)}
async function rainLoad(){if(!RAIN||!vb)return;const half=Math.max(600,vb.w*1.5,vb.h*1.5),cx=Math.round((vb.x+vb.w/2)/50)*50,cy=Math.round((vb.y+vb.h/2)/50)*50,x=cx-half,y=cy-half,w=2*half,h=2*half;
 if(RIMG&&(!SIM||RIMG.slot===rainSlot())&&vb.x>=RIMG.x&&vb.y>=RIMG.y&&vb.x+vb.w<=RIMG.x+RIMG.w&&vb.y+vb.h<=RIMG.y+RIMG.h)return;if(SIM&&RNOFR===rainSlot())return;
 const id=++RREQ;RAINLD=Date.now();u2upd();const a=unP(x,y),b=unP(x+w,y+h);// a = top-left [lat,lon], b = bottom-right
 try{let href='',t=0;
  if(RSRC==='sat'){let tm='';if(SIM)tm=new Date(rainSlot()).toISOString();else{const r=await fetch('https://view.eumetsat.int/geoserver/mtg_fd/h40b/ows?service=WMS&version=1.3.0&request=GetCapabilities',{cache:'no-store'});const m=(await r.text()).match(/<Dimension name="time" default="([^"]+)"/);tm=m?m[1]:''}t=tm?Date.parse(tm):0;
   const W=Math.min(1600,Math.round(w*1.2));href=await new Promise((ok,no)=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const cg=c.getContext('2d');cg.drawImage(im,0,0);rainColour(cg,c.width,c.height,'sat');ok(smoothUp(c,3).toDataURL('image/png'))};im.onerror=no;im.src=`https://view.eumetsat.int/geoserver/mtg_fd/h40b/ows?service=WMS&version=1.3.0&request=GetMap&layers=h40b&styles=&crs=EPSG:4326&bbox=${b[0].toFixed(4)},${a[1].toFixed(4)},${a[0].toFixed(4)},${b[1].toFixed(4)}&width=${W}&height=${W}&format=image/png&transparent=true${tm?'&time='+tm:''}`})}
  else{const mj=await(await fetch('https://api.rainviewer.com/public/weather-maps.json',{cache:'no-store'})).json(),past=(mj.radar&&mj.radar.past)||[],fr=SIM?past.filter(f=>f.time*1000<=Date.now()&&Date.now()-f.time*1000<=15*60e3).pop():past[past.length-1];
   if(!fr){if(SIM){if(id===RREQ){RIMG=null;RAINLD=0;RNOFR=rainSlot();draw();u2upd()}return}throw new Error('no radar frame')}t=fr.time*1000;
   const mx=(lon,z)=>(lon+180)/360*256*2**z,my=(lat,z)=>{const s_=Math.sin(lat*Math.PI/180);return(0.5-Math.log((1+s_)/(1-s_))/(4*Math.PI))*256*2**z};
   let z=7;for(;z>2;z--){const n=(Math.floor(mx(b[1],z)/256)-Math.floor(mx(a[1],z)/256)+1)*(Math.floor(my(b[0],z)/256)-Math.floor(my(a[0],z)/256)+1);if(n<=16)break}
   const tx0=Math.floor(mx(a[1],z)/256),tx1=Math.floor(mx(b[1],z)/256),ty0=Math.floor(my(a[0],z)/256),ty1=Math.floor(my(b[0],z)/256);
   const mc=document.createElement('canvas');mc.width=(tx1-tx0+1)*256;mc.height=(ty1-ty0+1)*256;const mg=mc.getContext('2d');const jobs=[];
   for(let tx=tx0;tx<=tx1;tx++)for(let ty=ty0;ty<=ty1;ty++)jobs.push(new Promise(ok=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>{mg.drawImage(im,(tx-tx0)*256,(ty-ty0)*256);ok()};im.onerror=()=>ok();im.src=`${mj.host}${fr.path}/256/${z}/${tx}/${ty}/2/1_1.png`}));
   await Promise.all(jobs);if(id!==RREQ)return;
   const W=Math.min(1000,Math.max(300,Math.round(w))),H=W,oc=document.createElement('canvas');oc.width=W;oc.height=H;const og=oc.getContext('2d');og.imageSmoothingEnabled=true;
   const sx0=mx(a[1],z)-tx0*256,sw=mx(b[1],z)-mx(a[1],z);
   for(let j=0;j<H;j++){const lat=a[0]+(b[0]-a[0])*(j+.5)/H,sy=my(lat,z)-ty0*256;og.drawImage(mc,sx0,Math.floor(sy),sw,1,0,j,W,1)}
   rainColour(og,W,H,'radar');href=smoothUp(oc,1).toDataURL('image/png')}
  if(id!==RREQ)return;RIMG={href,x,y,w,h,t,slot:SIM?rainSlot():0};RAINLD=0;draw();u2upd();if(!lpop.hidden)lpRender()}
 catch(e){if(id===RREQ&&SIM){RAINLD=0;RNOFR=rainSlot();u2upd();return}if(id===RREQ){RAINLD=0;u2upd();asInfo(T('Rain data could not be loaded. Will try again in 5 min.'))}}}
// rain fades as it gets older (rain moves on within the hour) and is left out after 2 h; a label on the map says when it is from
const rainAge=()=>RIMG&&RIMG.t?Math.max(0,((SIM?Date.now():performance.timeOrigin+performance.now())-RIMG.t)/60000):null;
// replay: rain of the replayed time. Satellite estimate every 10 min (any time); radar only for the last 2 hours or so
function rainSlot(){const st=600e3;return Math.floor((Date.now()-60e3)/st)*st}
if(SIM)setInterval(()=>{if(RAIN&&(!RIMG||RIMG.slot!==rainSlot())&&RNOFR!==rainSlot()&&!RAINLD)rainLoad();if(WIND&&WDATA&&WDATA.hr!==Math.floor(Date.now()/3600e3))draw()},1000);
function rainAgeTxt(){const a=rainAge();if(a==null)return null;return{a,txt:a<90?Math.round(a)+'′':(a/60).toFixed(1)+'h',c:a>120?'#8a8a8a':a>45?'#e8892a':'#2e7d32'}}
function rainTag(){const rt_=$('u2rt');if(rt_)rt_.hidden=true;return;let b=$('u2rt');if(!b){b=document.createElement('div');b.id='u2rt';b.innerHTML='<i></i><span>0.2 → 20+ mm/h</span>';($('u2bl')||document.body).appendChild(b)}
 const a=rainAge();b.hidden=!RAIN||a==null||a>120;if(typeof u2upd==='function')u2upd()}
setInterval(()=>{if(RAIN)rainTag()},60000);
RAINDRAW=()=>{rainTag();if(!RAIN)return;const ra=rainAge();if(RIMG&&!(ra!=null&&ra>120)){const im=keepImg(RIMG);im.setAttribute('opacity',ra==null||ra<=30?1:Math.max(.35,1-(ra-30)/90*.65));g.appendChild(im)};if(!RIMG||!(vb.x>=RIMG.x&&vb.y>=RIMG.y&&vb.x+vb.w<=RIMG.x+RIMG.w&&vb.y+vb.h<=RIMG.y+RIMG.h))rainSoon()};
function rainSub(){if(!RAIN)return T(RSRC==='radar'?'Rain radar':'Satellite rain estimate (EUMETSAT, often 1–2 h behind)');if(SIM&&RNOFR===rainSlot())return T(RSRC==='radar'?'No radar for this time (radar keeps about 2 hours)':'No rain estimate for this time');if(RAINLD)return T('Loading rain…');const src=RSRC==='radar'?T('Radar')+' · RainViewer':T('Satellite estimate')+' · EUMETSAT';if(!RIMG||!RIMG.t)return src;const age=Math.max(0,Math.round((performance.timeOrigin+performance.now()-RIMG.t)/60000));return src+' · '+age+' '+T('min ago')}
if(RAIN)setTimeout(()=>rainSet(true),1500);
// RainViewer asks for a visible credit
const rcr=document.createElement('a');rcr.id='u2rcr';rcr.href='https://www.rainviewer.com/';rcr.target='_blank';rcr.rel='noopener';rcr.textContent='Weather data by RainViewer';($('u2bl')||mb).appendChild(rcr);
// ---- replay: one timeline ----
function tlUI(){const b=document.querySelector('.simbar');if(!b||b.dataset.u2)return!!b;b.dataset.u2='1';b.classList.remove('col');
 const sbh=b.querySelector('.sbh'),sbr=b.querySelector('.sbr'),sl=$('sims');if(!sbh||!sbr||!sl)return true;
 const tt=document.createElement('span');tt.className='u2tt';tt.innerHTML='<b></b><small></small>';const sp=$('simp');if(sp)sbh.insertBefore(sp,sbh.firstChild);sbh.insertBefore(tt,sp?sp.nextSibling:sbh.firstChild);
 const r2=document.createElement('div');r2.className='u2r2';for(const g of [...sbh.querySelectorAll('.sg3'),...sbr.querySelectorAll('.sg3')])r2.appendChild(g);sbh.after(r2);
 const wrap=document.createElement('div');wrap.className='u2tl';wrap.innerHTML='<div class="u2hist"></div>';sl.parentNode.insertBefore(wrap,sl);wrap.appendChild(sl);
 const ax=document.createElement('div');ax.className='u2ax';b.appendChild(ax);
 const upd=()=>{const t=new Date(Date.now());tt.querySelector('b').textContent=t.toLocaleTimeString(typeof LOC!=='undefined'?LOC:'en-GB',{timeZone:CFG.tz,hour:'2-digit',minute:'2-digit'});tt.querySelector('small').textContent=T(SIM.day<0?'Yesterday':'Today')+' · '+T('replay');hist()};
 let HK='';function hist(){if(typeof SIMD==='undefined'||!SIMD)return;const lo=+sl.min,hi=+sl.max;if(!(hi>lo))return;const n=48,st=(hi-lo)/n,key=Object.keys(SIMD).length+':'+lo+':'+hi+':'+Math.floor((+sl.value-lo)/st);if(key===HK)return;HK=key;
  const c=new Array(n).fill(0);for(const id in SIMD){const seen=new Set();for(const q of SIMD[id].p||[]){const k=Math.floor((q[0]-lo)/st);if(k>=0&&k<n&&!seen.has(k)){seen.add(k);c[k]++}}}
  const m=Math.max(1,...c),cur=Math.floor((+sl.value-lo)/st);b.querySelector('.u2hist').innerHTML=c.map((v,i)=>`<span class="${i<=cur?'p':''}" style="height:${Math.round(v/m*100)}%"></span>`).join('');
  const f=x=>new Date(x).toLocaleTimeString('en-GB',{timeZone:CFG.tz,hour:'2-digit',minute:'2-digit'});const H=3600e3,o=(()=>{const d=new Date(lo);return 0})();ax.innerHTML=[0,1,2,3].map(i=>{const t=lo+(hi-lo)*i/3;return `<span>${f(Math.round(t/H)*H)}</span>`}).join('')}
 // one compact bar: play · time · day ▾ · speed ▾ · Live, then the timeline; the status bar is right below it
 const chips=document.createElement('span');chips.className='u2rpc';chips.innerHTML='<button class="u2chip" id="u2rpd"></button><button class="u2chip" id="u2rps"></button>';
 const lx=$('simx');sbh.insertBefore(chips,lx);
 const pop=(btn,opts,cur,pick)=>{const o=document.querySelector('.u2rpop');if(o){const same=o.dataset.k===btn.id;o.remove();if(same)return}const m=document.createElement('div');m.className='u2rpop';m.dataset.k=btn.id;
  m.innerHTML=opts.map(([v,t])=>`<button data-v="${v}" aria-pressed="${v==cur}">${T(t)}</button>`).join('');document.body.appendChild(m);const r=btn.getBoundingClientRect();m.style.left=Math.min(innerWidth-m.offsetWidth-8,r.left)+'px';m.style.bottom=(innerHeight-r.top+6)+'px';
  for(const x of m.querySelectorAll('button'))x.onclick=e=>{e.stopPropagation();m.remove();pick(x.dataset.v)};setTimeout(()=>addEventListener('click',function cl(){m.remove();removeEventListener('click',cl)}),0)};
 const chipUpd=()=>{$('u2rpd').textContent=T(SIM.day<0?'Yesterday':'Today');$('u2rps').textContent=SIM.speed+'×'};
 $('u2rpd').onclick=e=>{e.stopPropagation();pop(e.currentTarget,[[-1,'Yesterday'],[0,'Today']],SIM.day,v=>{const b_=b.querySelector(`[data-day="${v}"]`);if(b_)b_.click();chipUpd()})};
 $('u2rps').onclick=e=>{e.stopPropagation();pop(e.currentTarget,[[1,'1×'],[10,'10×'],[60,'60×'],[200,'200×']],SIM.speed,v=>{const b_=b.querySelector(`[data-sp="${v}"]`);if(b_)b_.click();chipUpd()})};
 chipUpd();setInterval(chipUpd,1000);b.classList.add('u2rp2');
 new ResizeObserver(()=>{document.documentElement.style.setProperty('--u2tl',(b.offsetHeight||0)+'px');sizeUpd()}).observe(b);
 upd();setInterval(upd,1000);return true}
if(SIM){document.body.classList.add('u2sim');const iv=setInterval(()=>{if(tlUI())clearInterval(iv)},300)}
// a plane or field card hides the sheet; the traffic list inside it does not
{const cu=()=>{document.body.classList.toggle('u2card',['lvc','det','wpc'].some(i=>{const e=$(i);return e&&!e.hidden}));sizeUpd()};const ro=new ResizeObserver(()=>sizeUpd());for(const i of ['lvc','det','wpc']){const e=$(i);if(e)ro.observe(e)}const mo=new MutationObserver(cu);for(const i of ['lvc','det','wpc']){const e=$(i);if(e)mo.observe(e,{attributes:true,attributeFilter:['hidden']})}}
// guided tour for the new layout
if(typeof TOUR!=='undefined'){for(const b of document.querySelectorAll('#u2tabs [data-u2t]'))b.id='u2t_'+b.dataset.u2t;TOUR.splice(0,TOUR.length,...[["u2trb", "Traffic: every glider on the map, nearest first. Tap one to follow it; the star makes it a favourite with its full track."], ["fabV", "View: satellite, map with or without clouds, a heatmap of earlier climbs, or the thermal forecast."], ["fabY", "Layers: live thermals, tracks, airspace, wind, fields and more. Tap one to switch it and see its settings."], ["fabG", "GPS: shows where you are; tap again to stop."], ["u2rep", "Replay: play back today or yesterday on a timeline. Tap Live to come back."], ["u2menu", "Menu: choose the area, settings, language, your glider, trackers and the track server. If a connection is down or data is old, a note appears at the bottom left."]])}
setTab('tr',false);u2upd();sizeUpd();
window._u2={setFly,setTab,u2upd,asTest:(la,lo)=>{const p=P(la,lo);return [((D.ref||{}).as||[]).length,asHere(p[0],p[1]),asAt(p[0],p[1],false).length,ASM,L.as,ASLIM]}};
// ---- webcams: all cameras of a field below each other (two columns on wide screens), refreshed every minute ----
let CAMT=null;
function camOpen(fi){const FS=CFG.cams||[];if(!FS.length)return;let f=Math.min(fi||0,FS.length-1);
 let v=$('camv');if(!v){v=document.createElement('div');v.id='camv';v.setAttribute('role','dialog');document.body.appendChild(v)}
 const close=()=>{v.hidden=true;clearInterval(CAMT);CAMT=null;document.removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape')close()},
  url=c=>c.i+(c.i.includes('?')?'&':'?')+'t='+Math.floor(Date.now()/60000),
  show=()=>{const F=FS[f];
   v.innerHTML=`<div class="camh"><span><b>${esc(T('Webcams'))}</b> · ${esc(F.f)}</span><button class="camx" aria-label="${T('Close')}">✕</button></div>`+
   (FS.length>1?`<div class="camn">${FS.map((x,j)=>`<button data-f="${j}" aria-pressed="${j===f}">${esc(x.f)}</button>`).join('')}</div>`:'')+
   `<div class="caml">${F.c.map(c=>`<figure class="cami"><div class="camw"><img alt="${esc(F.f+' · '+T(c.n))}" loading="lazy"><div class="camst">${T('Loading…')}</div></div><figcaption><b>${esc(T(c.n))}</b>${c.v?`<a href="${c.v}" target="_blank" rel="noopener">${T('Timelapse, last 24 h')}</a>`:''}</figcaption></figure>`).join('')}</div>`+
   `<div class="camf">${T('Reloaded every minute')} · <a href="${F.url}" target="_blank" rel="noopener">${esc(F.src)}</a></div>`;
   v.querySelectorAll('.cami img').forEach((im,j)=>{const st=im.nextElementSibling;im.onload=()=>{st.hidden=true};im.onerror=()=>{st.hidden=false;st.textContent=T('Camera not reachable right now')};im.src=url(F.c[j]);im.onclick=()=>window.open(F.c[j].i,'_blank','noopener')});
   v.querySelector('.camx').onclick=close;
   for(const b of v.querySelectorAll('[data-f]'))b.onclick=()=>{f=+b.dataset.f;show()};
   clearInterval(CAMT);CAMT=setInterval(()=>{if(v.hidden||document.hidden)return;v.querySelectorAll('.cami img').forEach((im,j)=>{const n=new Image();n.onload=()=>{im.src=n.src};n.src=url(F.c[j])})},60000)};
 v.hidden=false;document.addEventListener('keydown',key);show()}
// ---- phone tracker guide (Traccar Client), inside Glidar; back returns to the menu ----
const GUIDE={
 about:{t:'About Glidar',grp:'about',b:()=>[
  ['p','Glidar is a free map for glider pilots, their crews and everyone following along: live traffic, where the thermals are, airspace made simple, outlanding fields within reach, the weather that matters for soaring, and a replay of the day.'],
  ['h','What it shows'],
  ['p','Live gliders from the Open Glider Network (FLARM and OGN trackers), topped up with ADS-B and with satellite and phone trackers where OGN has no coverage. A thermal heatmap built from logged flights, live thermals found in today\'s tracks, airspace in a simplified glider view, outlanding fields with your reach, satellite clouds, rain, wind and airfield webcams.'],
  ['h','Where the data comes from'],
  ['p','Open Glider Network and its device database; ADS-B from adsb.lol; Garmin inReach MapShare, SPOT and Traccar Client for trackers; EUMETSAT satellite images and rain estimates; RainViewer radar; Open-Meteo wind; Mapterhorn terrain; airspace and airfields from OpenAIP and published OpenAir files; roads and towns from XCSoar maps and OpenStreetMap. Thanks to all of them.'],
  ['p','Satellite photo base map: Sentinel-2 cloudless 2023 by EOX IT Services (s2maps.eu), contains modified Copernicus Sentinel data 2023.'],
  ['p','Pilots who set "no tracking" or "no identification" in their FLARM or in the OGN device database are not stored or not named.'],
  ['h','Not for navigation'],
  ['note','Glidar is for information and learning. It can be late, incomplete or wrong: coverage has gaps, heights are GPS heights and airspace is simplified. Always use your certified instruments, the official charts and NOTAMs. Glidar has no authority and judges no one.'],
  ['h','Contact'],
  ['p','Questions, ideas, a webcam or airfield to add, or something wrong on the map? Mail us.'],
  ['links',[['info@glidar.org','mailto:info@glidar.org']]]]},
 ph:{t:'Track your glider with your phone',b:()=>[
  ['p','Where OGN has no receivers, your phone can fill the gaps. The free Traccar Client app sends your position in the background and keeps it while you have no mobile reception, sending it as soon as you do.'],
  ['h','1. Install Traccar Client'],
  ['links',[['Android (Google Play)','https://play.google.com/store/apps/details?id=org.traccar.client'],['iPhone (App Store)','https://apps.apple.com/app/traccar-client/id843156974']]],
  ['h','2. Enter these settings'],
  ['tbl',[['Server URL',['url',SRV+'/api/phone']],['Device identifier','Your glider\'s registration (e.g. D-KDTS) or FLARM ID'],['Location accuracy','High'],['Frequency','10 seconds'],['Distance and angle','0'],['Offline buffering','On']]],
  ['h','3. Let it run in the background'],
  ['p','Android: allow location all the time, and set the app to Unrestricted in the battery settings.'],
  ['p','iPhone: allow location Always, with Precise Location on.'],
  ['p','Switch the service on before take-off and off after landing. Your phone points join your glider\'s OGN track.'],
  ['note','About 1 MB of mobile data per flight hour. A power bank helps on long flights.']]}};
let GOPEN=false;
function guideOpen(k){let v=$('u2guide');if(!v){v=document.createElement('div');v.id='u2guide';v.setAttribute('role','dialog');document.body.appendChild(v)}
 const G=GUIDE[k]||GUIDE.ph,el_=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=T(txt);return e};
 v.innerHTML='';const hd=el_('div','gh');const bk=el_('button','gbk');bk.textContent='‹ '+T('Settings');bk.onclick=()=>guideClose(true);const x=el_('button','gx');x.textContent='✕';x.setAttribute('aria-label',T('Close'));x.onclick=()=>guideClose(false);hd.append(bk,x);v.append(hd);
 const grp=Object.entries(GUIDE).filter(([kk,g])=>(g.grp||'')===(G.grp||''));if(grp.length>1){const tabs=el_('div','gtabs');for(const [kk,g] of grp){const b=el_('button','',g.t);b.setAttribute('aria-pressed',kk===k);b.onclick=()=>guideOpen(kk);tabs.append(b)}v.append(tabs);}
 const bd=el_('div','gbody');bd.append(el_('h2','',G.t));
 for(const [ty,c] of G.b()){
  if(ty==='p')bd.append(el_('p','',c));else if(ty==='h')bd.append(el_('h3','',c));else if(ty==='note')bd.append(el_('p','gnote',c));
  else if(ty==='links'){const p=el_('p','glinks');for(const [t,u] of c){const a=el_('a','',t);a.href=u;a.target='_blank';a.rel='noopener';p.append(a)}bd.append(p)}
  else if(ty==='tbl'){const tb=el_('table');for(const [a,b] of c){const tr=document.createElement('tr');tr.append(el_('td','',a));const td=document.createElement('td');
    if(Array.isArray(b)){const cd=el_('code');cd.textContent=b[1];const cp=el_('button','gcp','Copy');cp.onclick=()=>{try{navigator.clipboard.writeText(b[1]);cp.textContent=T('Copied')}catch(e){}};td.append(cd,cp)}else td.textContent=T(b);tr.append(td);tb.append(tr)}bd.append(tb)}
  else if(ty==='add'){const b=el_('button','gadd',MYSH?'Your tracker is already linked':c);b.disabled=!!MYSH||!SRV;b.onclick=()=>{window.MSGO=true;guideClose(true);setTimeout(()=>{const m=$('msb');if(m)m.click()},60)};bd.append(b)}}
 if(!SRV&&!G.grp)bd.prepend(el_('p','gnote','This needs a track server. Set one under Settings first.'));
 v.append(bd);v.hidden=false;bd.scrollTop=0;
 if(!GOPEN){GOPEN=true;try{history.pushState({u2g:1},'')}catch(e){}}if(typeof lshOpen==='function')lshOpen(false)}
function guideClose(back){const v=$('u2guide');if(v)v.hidden=true;if(GOPEN){GOPEN=false;try{if(history.state&&history.state.u2g)history.back()}catch(e){}}if(back&&typeof lshOpen==='function')lshOpen(true)}
addEventListener('popstate',()=>{if(GOPEN){GOPEN=false;const v=$('u2guide');if(v)v.hidden=true;if(typeof lshOpen==='function')lshOpen(true)}});
window.guideOpen=guideOpen;

// ---- wind: forecast arrows from Open-Meteo on a grid over the view, at a chosen height ----
const WLVS=[['10m','Ground'],['850','1,500 m'],['700','3,000 m'],['600','4,200 m']];
let WSTY=(()=>{try{return localStorage.getItem('wsty')||'flow'}catch(e){return 'flow'}})();
let WIND=(()=>{try{return localStorage.getItem('wind')==='1'}catch(e){return false}})(),WLV=(()=>{try{return localStorage.getItem('wlv')||(CFG.home&&CFG.home[0]<0?'700':'850')}catch(e){return '850'}})(),WDATA=null,WREQ=0,WDEB=0,WLD=0;
function windSub(){if(!WIND)return T('Forecast wind at a chosen height');const lv=(WLVS.find(x=>x[0]===WLV)||WLVS[0])[1];if(WLD)return T('Loading wind…');if(!WDATA)return T(lv);return T(lv)+' · '+new Date(WDATA.t).toLocaleTimeString(LOC,{timeZone:TZN,hour:'2-digit',minute:'2-digit'})+' · Open-Meteo'}
function windSet(v){WIND=v;try{localStorage.setItem('wind',v?'1':'0')}catch(e){}if(v)windLoad();else if(typeof wFlow==='function')wFlow(false);draw();u2upd()}
// with a track server: one shared grid for the whole area (all heights, refreshed hourly); without: points over the view
async function windGrid(){const hr=Math.floor(Date.now()/3600e3);if(WDATA&&WDATA.grid&&WDATA.hr===hr&&WDATA.lv===WLV&&WDATA.sty===WSTY)return true;
 const c=CFG.home,bb=[c[0]-5,c[1]-6,c[0]+5,c[1]+6].map(v=>v.toFixed(2)).join(',');let G=WGRID&&WGRID.hr===hr&&WGRID.bb===bb?WGRID.g:null;
 if(!G){WLD=Date.now();if(!lpop.hidden)lpRender();const r=await fetch(SRV+'/api/wind?bbox='+bb+(SIM?'&t='+hr*3600e3:''),{cache:'no-store'});WLD=0;if(!r.ok)throw new Error(r.status);G=await r.json();WGRID={hr,bb,g:G}}
 const L_=G.lv[WLV];if(!L_)throw new Error('no level');const nx=G.nx,ny=G.ny,d=G.d,p0=P(G.la1,G.lo0),p1=P(G.la1-d,G.lo0+d),dx=p1[0]-p0[0],dy=p1[1]-p0[1];
 const U=new Float32Array(nx*ny),V=new Float32Array(nx*ny),a=[];for(let k=0;k<nx*ny;k++){const sp=L_.s[k],dr=L_.dir[k];if(sp==null||dr==null)continue;const r_=dr*Math.PI/180;U[k]=-Math.sin(r_)*sp;V[k]=-Math.cos(r_)*sp;
  const j=Math.floor(k/nx),i=k%nx;if(WSTY!=='flow'&&i%2===0&&j%2===0)a.push([G.la1-j*d,G.lo0+i*d,sp,dr])}
 WDATA={grid:true,lv:WLV,hr,x:p0[0]-dx/2,y:p0[1]-dy/2,w:nx*dx,h:ny*dy,t:G.t,a,nx,ny,U,V,img:null,sty:WSTY};return true}
let WGRID=null;
async function windLoad(){if(!WIND||!vb)return;const hr=Math.floor(Date.now()/3600e3);
 if(SRV){try{await windGrid();WLD=0;draw();if(!lpop.hidden)lpRender();return}catch(e){WLD=0}}
 if(WDATA&&WDATA.lv===WLV&&WDATA.hr===hr&&vb.x>=WDATA.x&&vb.y>=WDATA.y&&vb.x+vb.w<=WDATA.x+WDATA.w&&vb.y+vb.h<=WDATA.y+WDATA.h)return;
 const id=++WREQ,m=.3,x=vb.x-vb.w*m,y=vb.y-vb.h*m,w=vb.w*(1+2*m),h=vb.h*(1+2*m),nx=WSTY==='flow'?10:7,ny=Math.max(4,Math.min(WSTY==='flow'?15:11,Math.round(nx*h/w))),pts=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const px=x+(i+.5)*w/nx,py=y+(j+.5)*h/ny,ll=unP(px,py);pts.push([+ll[0].toFixed(3),+ll[1].toFixed(3)])}
 const v=WLV==='10m'?['wind_speed_10m','wind_direction_10m']:[`wind_speed_${WLV}hPa`,`wind_direction_${WLV}hPa`];
 WLD=Date.now();lpRender&&!lpop.hidden&&lpRender();
 try{const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${pts.map(p=>p[0]).join(',')}&longitude=${pts.map(p=>p[1]).join(',')}&hourly=${v.join(',')}&wind_speed_unit=kmh&timezone=GMT&forecast_days=2`,{cache:'no-store'});
  if(!r.ok)throw new Error(r.status);let j=await r.json();if(!Array.isArray(j))j=[j];if(id!==WREQ)return;
  const now=Date.now(),arr=[];let tt=0;
  const U=new Float32Array(nx*ny),V=new Float32Array(nx*ny);
  j.forEach((o,k)=>{const H=o.hourly;if(!H)return;let bi=0,bd=1e15;H.time.forEach((t,i)=>{const d=Math.abs(Date.parse(t+'Z')-now);if(d<bd){bd=d;bi=i}});tt=Date.parse(H.time[bi]+'Z');const sp=H[v[0]][bi],dr=H[v[1]][bi];if(sp!=null&&dr!=null){arr.push([pts[k][0],pts[k][1],sp,dr]);const r_=dr*Math.PI/180;U[k]=-Math.sin(r_)*sp;V[k]=-Math.cos(r_)*sp}});
  WDATA={lv:WLV,hr,x,y,w,h,t:tt,a:arr,nx,ny,U,V,img:null,sty:WSTY}}catch(e){if(id===WREQ)asInfo(T('Could not load wind data. Will try again.'))}
 if(id===WREQ){WLD=0;draw();if(!lpop.hidden)lpRender()}}
function windSoon(){if(!WIND)return;clearTimeout(WDEB);WDEB=setTimeout(function f(){if(typeof ptrs!=='undefined'&&ptrs.size){WDEB=setTimeout(f,300);return}windLoad()},600)}
setInterval(()=>{if(WIND)windLoad()},10*60e3);
const wcol=s=>s<15?'#64748b':s<30?'#0f766e':s<45?'#d97706':'#dc2626';
// windy-style: speed as a smooth colour field under the map symbols, and drifting streaks that follow the wind
const WPAL=[[0,[88,64,170]],[10,[76,92,205]],[20,[64,134,214]],[30,[72,180,190]],[40,[110,205,140]],[55,[220,225,90]],[70,[245,165,70]],[90,[225,75,60]],[120,[190,40,140]]];
function wpal(s){if(s<=WPAL[0][0])return WPAL[0][1];for(let k=1;k<WPAL.length;k++)if(s<=WPAL[k][0]){const[a,c0]=WPAL[k-1],[b,c1]=WPAL[k],f=(s-a)/(b-a);return c0.map((x,i)=>x+(c1[i]-x)*f)}return WPAL[WPAL.length-1][1]}
function wAt(X,Y){const D_=WDATA;if(!D_||!D_.U)return null;let fi=(X-D_.x)/D_.w*D_.nx-.5,fj=(Y-D_.y)/D_.h*D_.ny-.5;fi=Math.max(0,Math.min(D_.nx-1.001,fi));fj=Math.max(0,Math.min(D_.ny-1.001,fj));
 const i=Math.floor(fi),j=Math.floor(fj),a=fi-i,b=fj-j,k=j*D_.nx+i,n=D_.nx;if(D_.nx<2||D_.ny<2)return[D_.U[0],D_.V[0]];
 const f=A=>(A[k]*(1-a)+A[k+1]*a)*(1-b)+(A[k+n]*(1-a)+A[k+n+1]*a)*b;return[f(D_.U),f(D_.V)]}
function wImg(){const D_=WDATA;if(D_.img)return D_.img;const W_=D_.nx*12,H_=D_.ny*12,c=document.createElement('canvas');c.width=W_;c.height=H_;const cg=c.getContext('2d'),im=cg.createImageData(W_,H_);
 for(let y=0;y<H_;y++)for(let x=0;x<W_;x++){const w_=wAt(D_.x+(x+.5)/W_*D_.w,D_.y+(y+.5)/H_*D_.h),sp=Math.hypot(w_[0],w_[1]),col=wpal(sp),o=(y*W_+x)*4;im.data[o]=col[0];im.data[o+1]=col[1];im.data[o+2]=col[2];im.data[o+3]=170}
 cg.putImageData(im,0,0);return D_.img=c.toDataURL()}
let WC=null,WCX=null,WP=[],WRAF=0,WVB='';
function wFlow(on){if(!WC){WC=document.createElement('canvas');WC.id='u2wc';(svg.parentNode||mb).insertBefore(WC,svg.nextSibling);WCX=WC.getContext('2d')}
 WC.hidden=!on;if(!on){cancelAnimationFrame(WRAF);WRAF=0;return}if(!WRAF)WRAF=requestAnimationFrame(wTick)}
function wTick(){WRAF=0;if(!WIND||WSTY!=='flow'||!WDATA||!WDATA.U||document.hidden){if(WIND&&WSTY==='flow')WRAF=requestAnimationFrame(wTick);return}
 const W_=SVW(),H_=SVH();if(WC.width!==W_||WC.height!==H_){WC.width=W_;WC.height=H_;WP=[]}
 const key=vb.x.toFixed(3)+vb.y.toFixed(3)+vb.w.toFixed(3);if(key!==WVB){WVB=key;WCX.clearRect(0,0,W_,H_)}
 const N=Math.round(Math.min(1400,W_*H_/550));while(WP.length<N)WP.push({x:Math.random()*W_,y:Math.random()*H_,a:Math.random()*80|0});
 WCX.globalCompositeOperation='destination-in';WCX.fillStyle='rgba(0,0,0,.88)';WCX.fillRect(0,0,W_,H_);WCX.globalCompositeOperation='source-over';
 WCX.strokeStyle='rgba(255,255,255,.9)';WCX.lineWidth=1.2;WCX.beginPath();const sx=vb.w/W_,sy=vb.h/H_;
 for(const p of WP){const w_=wAt(vb.x+p.x*sx,vb.y+p.y*sy);if(!w_||++p.a>60){p.x=Math.random()*W_;p.y=Math.random()*H_;p.a=0;continue}
  const k=.045,nx_=p.x+w_[0]*k,ny_=p.y-w_[1]*k;WCX.moveTo(p.x,p.y);WCX.lineTo(nx_,ny_);p.x=nx_;p.y=ny_;if(p.x<0||p.y<0||p.x>W_||p.y>H_){p.x=Math.random()*W_;p.y=Math.random()*H_;p.a=0}}
 WCX.stroke();WRAF=requestAnimationFrame(wTick)}
function wLeg(){let b=$('u2wl');if(!b){b=document.createElement('div');b.id='u2wl';b.innerHTML='<i></i><span></span>';($('u2bl')||mb).appendChild(b)}b.hidden=!(WIND&&WDATA)||document.body.classList.contains('u2fm');if(!b.hidden){const lv=(WLVS.find(x=>x[0]===WLV)||WLVS[0])[1].replace('Ground',T('Ground'));b.querySelector('i').style.display=WSTY==='flow'?'':'none';b.querySelector('span').textContent=WSTY==='flow'?T('Wind')+' '+lv+' · 0 → 90+ km/h':T('Wind barbs')+' '+lv+' · kt'}}
// barbs are drawn for the area in view: redraw (once the map stops) when it moves out of that area or the zoom changes a lot
let WBOX=null,WVT=0;window.WVIEW=()=>{if(!WIND||WSTY==='flow'||!WBOX||!vb)return;if(vb.x>=WBOX.x&&vb.y>=WBOX.y&&vb.x+vb.w<=WBOX.x+WBOX.w&&vb.y+vb.h<=WBOX.y+WBOX.h&&vb.w>WBOX.vw*.75)return;clearTimeout(WVT);WVT=setTimeout(function f(){if(typeof ptrs!=='undefined'&&ptrs.size){WVT=setTimeout(f,250);return}WBOX=null;draw()},250)};
WINDDRAW=()=>{wFlow(WIND&&WSTY==='flow');wLeg();if(!WIND)return;if(!WDATA||WDATA.lv!==WLV||WDATA.sty!==WSTY||WDATA.hr!==Math.floor(Date.now()/3600e3)||(!WDATA.grid&&!(vb.x>=WDATA.x&&vb.y>=WDATA.y&&vb.x+vb.w<=WDATA.x+WDATA.w&&vb.y+vb.h<=WDATA.y+WDATA.h)))windSoon();if(!WDATA)return;
 if(WSTY==='flow'){if(WDATA.U)g.appendChild(el('image',{href:wImg(),x:WDATA.x,y:WDATA.y,width:WDATA.w,height:WDATA.h,preserveAspectRatio:'none',opacity:.7,style:'pointer-events:none'}));return}
 // traditional wind barbs: the staff points to where the wind comes from; per 5 kt a half feather, per 10 kt a feather,
 // per 50 kt a flag; feathers on the left in the southern hemisphere. Thin, on a denser grid (grid points and midpoints).
 WBOX={x:vb.x-vb.w*.1,y:vb.y-vb.h*.1,w:vb.w*1.2,h:vb.h*1.2,vw:vb.w};
 const wg=el('g',{class:'wind',style:'pointer-events:none'}),sh_=CFG.home&&CFG.home[0]<0?-1:1,pts_=[];
 if(WDATA.grid&&WDATA.U){const D_=WDATA,sp_=54*vb.w/SVW(),x0=Math.max(D_.x+D_.w/D_.nx/2,WBOX.x),x1=Math.min(D_.x+D_.w-D_.w/D_.nx/2,WBOX.x+WBOX.w),y0=Math.max(D_.y+D_.h/D_.ny/2,WBOX.y),y1=Math.min(D_.y+D_.h-D_.h/D_.ny/2,WBOX.y+WBOX.h);
  // a fixed spacing on screen (about 54 px), on a grid tied to the map so barbs don't jump while panning
  for(let Y=Math.ceil(y0/sp_)*sp_;Y<=y1;Y+=sp_)for(let X=Math.ceil(x0/sp_)*sp_+((Math.round(Y/sp_)%2)?sp_/2:0);X<=x1;X+=sp_){const w_=wAt(X,Y);if(!w_)continue;const sp=Math.hypot(w_[0],w_[1]);pts_.push([X,Y,sp,(Math.atan2(-w_[0],-w_[1])*180/Math.PI+360)%360])}}
 else for(const[la,lo,sp,dr]of WDATA.a){const[x,y]=P(la,lo);pts_.push([x,y,sp,dr])}
 for(const[x,y,sp,dr]of pts_){const kt=Math.round(sp/1.852/5)*5,a=el('g',{class:'lv','data-x':x,'data-y':y,'data-r':dr,'data-s':.7});let d='';
  if(kt<3){d='M-2.6,0a2.6,2.6 0 1,0 5.2,0a2.6,2.6 0 1,0 -5.2,0'}else{const L=14;d=`M0,0L0,${-L}`;let r=kt,yk=-L,fl='';
   while(r>=50){fl+=`M0,${yk}L${7*sh_},${yk+2}L0,${yk+4}Z`;yk+=5;r-=50}
   while(r>=10){d+=`M0,${yk}L${7*sh_},${yk-2.5}`;yk+=2.6;r-=10}
   if(r>=5){if(yk===-L)yk+=2.6;d+=`M0,${yk}L${3.8*sh_},${yk-1.4}`}
   if(fl)a.dataset.fl=fl;a._fl=fl}
  a.innerHTML=`<path d="${d}${a._fl||''}" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="#fff"/><path d="${d}" stroke="#13242e" stroke-width="1.1" stroke-linecap="round" fill="none"/>${a._fl?`<path d="${a._fl}" fill="#13242e" stroke="none"/>`:''}${kt>=3?'<circle r="1.3" fill="#13242e" stroke="#fff" stroke-width=".8"/>':''}`;wg.appendChild(a)}
 g.appendChild(wg)};
if(WIND)setTimeout(windLoad,1500);
window.camOpen=camOpen;
if(typeof asInfo==='function'){asInfo=function(n){window.STMSG={txt:String(n),until:Date.now()+6000};const b=$('asinfo');if(b)b.hidden=true;u2upd();setTimeout(u2upd,6100)}}window.ASINFO=n=>asInfo(n);window.RAINON=()=>RAIN;addEventListener('online',u2upd);addEventListener('offline',u2upd);
// ---- safety (BETA): airspace entries and low points with no field in reach, worked out in the browser from the day's tracks ----
// Thresholds: airspace counts when the glider is 150 m (vertically) and 300 m (sideways) inside for 30 s, otherwise "possible";
// low = under 400 m above ground for 20 s with no outlanding field or airfield reachable even at L/D 30 arriving 50 m above it,
// ignored within 5 km of an airfield (launch, circuit, approach) and on the ground.
let SAF=(()=>{try{return localStorage.getItem('saf')==='1'}catch(e){return false}})(),SAFD=null,SAFEV=[],SAFT=0,SAFB=0,SAFSEL=null;
const SF={agl:400,ld:30,arr:50,asv:150,ash:.3,asdur:30e3,lodur:20e3,afr:5};
const safCol=k=>k==='no'?'#c62828':k==='call'?'#2a5fc8':'#e8892a';
const ETC=new Map(),EZ=10;
function eKey(la,lo,z){const n=2**z,x=(lo+180)/360*n,sn=Math.sin(la*Math.PI/180),y=(0.5-Math.log((1+sn)/(1-sn))/(4*Math.PI))*n;return[Math.floor(x),Math.floor(y),x,y]}
async function ePrefetch(pts,z){const need=new Set();for(const q of pts){const[tx,ty]=eKey(q[0],q[1],z);need.add(z+'/'+tx+'/'+ty)}
 await Promise.all([...need].filter(k=>!ETC.has(k)).map(async k=>{ETC.set(k,null);const[zz,tx,ty]=k.split('/').map(Number);try{ETC.set(k,await tTile(zz,tx,ty))}catch(e){}}))}
function elevAt(la,lo,z){const[tx,ty,x,y]=eKey(la,lo,z),a=ETC.get(z+'/'+tx+'/'+ty);if(!a)return null;return a[Math.min(255,Math.floor((y-ty)*256))*256+Math.min(255,Math.floor((x-tx)*256))]}
function edgeDist(p,x,y){let m=1e9;for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){const ax=p[j],ay=p[j+1],bx=p[i],by=p[i+1],dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy;let t=L?((x-ax)*dx+(y-ay)*dy)/L:0;t=Math.max(0,Math.min(1,t));m=Math.min(m,Math.hypot(ax+t*dx-x,ay+t*dy-y))}return m}
function safZones(){const RF=(D&&D.ref)||{};const bb=z=>{if(z._bb)return z._bb;let a=[1e9,1e9,-1e9,-1e9];for(let i=0;i<z.p.length;i+=2){a[0]=Math.min(a[0],z.p[i]);a[1]=Math.min(a[1],z.p[i+1]);a[2]=Math.max(a[2],z.p[i]);a[3]=Math.max(a[3],z.p[i+1])}return z._bb=a};
 return{zs:(RF.as||[]).filter(z=>{const k=asCat(z);return k==='no'||k==='call'}).map(z=>(bb(z),z)),gs:(RF.as||[]).filter(z=>z.gld).map(z=>(bb(z),z))}}
function safFields(){const RF=(D&&D.ref)||{},F=[];for(const o of RF.ol||[])if(o.x!=null)F.push({x:o.x,y:o.y,n:o.n,el:o.el||0,af:false});for(const o of RF.afi||[])F.push({x:o.x,y:o.y,n:o.n,el:o.el||0,af:true});
 for(const f of CFG.fields||[]){const q=P(f.la,f.lo);F.push({x:q[0],y:q[1],n:f.n,el:null,af:true})}return F}
// one glider's day: list of events
async function safGlider(id,v,Z,F){const a=(v.p||[]).filter(q=>q[3]>0);if(a.length<20)return[];const ev=[],xy=a.map(q=>P(q[1],q[2]));
 const push=(k,i0,i1,info)=>{if(a[i1][0]-a[i0][0]<(k==='low'?SF.lodur:SF.asdur))return;ev.push(Object.assign({id,k,t0:a[i0][0],t1:a[i1][0],i0,i1},info))};
 // airspace
 let cur=null;
 for(let i=0;i<a.length;i++){const[x,y]=xy[i],h=a[i][3];let hit=null;
  if(i&&a[i][0]-a[i-1][0]>120e3&&cur){push(cur.k,cur.i0,i-1,{z:cur.z,sure:cur.sure,iw:cur.iw,dep:cur.dep});cur=null}
  for(const z of Z.zs){const b=z._bb;if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;const l=asLim(z);if(h<l.lo.m-SF.asv||h>l.hi.m+SF.asv||!inPoly(z.p,x,y))continue;
   if(Z.gs.some(g=>{const gb=g._bb;if(x<gb[0]||x>gb[2]||y<gb[1]||y>gb[3])return false;const gl=asLim(g);return gsecOpen(g)&&h>=gl.lo.m-SF.asv&&h<=gl.hi.m+SF.asv&&inPoly(g.p,x,y)}))continue;
   const sure=h>l.lo.m+SF.asv&&h<l.hi.m-SF.asv&&edgeDist(z.p,x,y)>SF.ash,k=asCat(z);if(!hit||(k==='no'&&hit.k!=='no')||(sure&&!hit.sure))hit={z,k,sure,dep:Math.min(h-l.lo.m,l.hi.m-h)}}
  if(hit&&cur&&cur.z===hit.z){cur.sure=cur.sure||hit.sure;if(hit.dep>cur.dep){cur.dep=hit.dep;cur.iw=i}}
  else{if(cur)push(cur.k,cur.i0,i-1,{z:cur.z,sure:cur.sure,iw:cur.iw,dep:cur.dep});cur=hit?{z:hit.z,k:hit.k,sure:hit.sure,i0:i,iw:i,dep:hit.dep}:null}}
 if(cur)push(cur.k,cur.i0,a.length-1,{z:cur.z,sure:cur.sure,iw:cur.iw,dep:cur.dep});
 // low with no options (only where the area has an outlanding list)
 if(!((D&&D.ref&&D.ref.ol)||[]).length)return ev;
 await ePrefetch(a.filter((q,i)=>i%5===0).map(q=>[q[1],q[2]]),8);
 const cand=[];for(let i=0;i<a.length;i++){const e8=elevAt(a[i][1],a[i][2],8);if(e8!=null&&a[i][3]-e8<SF.agl+300)cand.push(i)}
 if(!cand.length)return ev;await ePrefetch(cand.map(i=>[a[i][1],a[i][2]]),EZ);
 let lo=null;const done=i=>{if(lo){push('low',lo.i0,i,{iw:lo.iw,agl:lo.agl,best:lo.best});lo=null}};let prev=-2;
 // the climb after a take-off (winch, tow or engine) is low on purpose: not counted until the glider first gets
 // well clear of the low band, or for at most 15 minutes. A track that starts low counts as starting with a launch.
 let climb=false,tl=0;
 for(const i of cand){const gap=i!==prev+1||(i&&a[i][0]-a[i-1][0]>120e3);if(gap){done(prev);climb=i===0;tl=a[i][0]}prev=i;
  const[x,y]=xy[i],h=a[i][3],gz=elevAt(a[i][1],a[i][2],EZ);if(gz==null){done(i-1);continue}const agl=h-gz;
  const sp=i?Math.hypot(xy[i][0]-xy[i-1][0],xy[i][1]-xy[i-1][1])/Math.max(1,(a[i][0]-a[i-1][0])/3600e3):99;
  if(agl<80&&sp<40){climb=true;tl=a[i][0];done(i-1);continue}
  if(climb&&a[i][0]-tl>15*60e3)climb=false;
  if(climb||agl>SF.agl||F.some(f=>f.af&&Math.hypot(f.x-x,f.y-y)<SF.afr)){done(i-1);continue}
  let ok=false,best=null;for(const f of F){const d=Math.hypot(f.x-x,f.y-y),fe=f.el!=null?f.el:gz;if(d*1000/SF.ld<=h-fe-SF.arr){ok=true;break}const need=(h-fe)>0?d*1000/(h-fe):1e9;if(!best||need<best.need)best={n:f.n,d,need}}
  if(ok){done(i-1);continue}
  if(!lo)lo={i0:i,iw:i,agl,best};else if(agl<lo.agl){lo.agl=agl;lo.iw=i;lo.best=best}}
 done(prev);return ev}
async function safRun(){if(!SAF||SAFB||!D||!D.ref)return;SAFB=1;try{
 let data=null;if(SIM)data=SIMD;else{const c=CFG.home,d=CFG.rings?4:3;try{data=await srvGet(`/api/tracks?bbox=${c[0]-d},${c[1]-d*1.5},${c[0]+d},${c[1]+d*1.5}&from=${tzMid()}&step=8`,60000)}catch(e){data=null}}
 if(!data){SAFB=0;return}
 const Z=safZones(),F=safFields(),out=[];for(const id in data){const v=data[id];if(v.src==='inreach'||v.src==='spot'||v.src==='phone')continue;if((v.y||1)!==1)continue;
  try{out.push(...await safGlider(id,v,Z,F))}catch(e){}await new Promise(r=>setTimeout(r,0))}
 SAFD=data;SAFEV=out;SAFT=Date.now();safRefresh()}finally{SAFB=0}}
function safSet(v){SAF=v;try{localStorage.setItem('saf',v?'1':'0')}catch(e){}if(v)safRun();else{const o=svg.querySelector('.u2saf');if(o)o.remove();safClose()}safPill();if(!lpop.hidden)lpRender()}
setInterval(()=>{if(SAF&&!document.hidden&&!SIM)safRun()},180e3);window.SAFST=()=>[SAF,SAFB,SAFT,SAFD?Object.keys(SAFD).length:-1,SAFEV.length];window.SAFINFO=()=>SAFEV.map(e=>[e.k,e.sure,SAFD&&SAFD[e.id]&&(SAFD[e.id].c||SAFD[e.id].r),Math.round((e.t1-e.t0)/60e3),e.z?asLim(e.z).nm:'',e.agl!=null?Math.round(e.agl):null,e.best?e.best.n+' '+e.best.d.toFixed(1):'']);if(SIM)setInterval(()=>{if(SAF){if(!SAFD&&SIMD)safRun();else safRefresh()}},2000);
window.SAFDRAW=()=>{if(!SAF)return;if(!SAFD&&!SAFB)safRun();const sg=safBuild();if(sg)g.appendChild(sg)};
function safRefresh(){safPill();const old=svg.querySelector('.u2saf');if(!SAF){if(old)old.remove();return}const sg=safBuild();if(!sg)return;if(old){old.replaceWith(sg);if(typeof placeLv==='function')placeLv()}else draw()}
function safBuild(){if(!SAFD)return null;const sg=el('g',{class:'u2saf'}),now=Date.now(),f=v=>v.toFixed(3),evs=SAFEV.filter(e=>e.t0<=now),by={};for(const e of evs)(by[e.id]=by[e.id]||[]).push(e);
 for(const id in by){const a=(SAFD[id].p||[]).filter(q=>q[3]>0&&q[0]<=now);if(a.length<2)continue;const k=Math.max(1,Math.ceil(a.length/700));let d='';a.forEach((q,i)=>{if(i%k&&i!==a.length-1)return;const p_=P(q[1],q[2]);d+=(d?'L':'M')+f(p_[0])+','+f(p_[1])});
  sg.appendChild(el('path',{d,fill:'none',stroke:'#13242e','stroke-width':1.6,opacity:.55,'vector-effect':'non-scaling-stroke','stroke-linejoin':'round'}));
  for(const e of by[id]){const seg=a.filter(q=>q[0]>=e.t0&&q[0]<=Math.min(e.t1,now));if(seg.length<2)continue;let d2='';for(const q of seg){const p_=P(q[1],q[2]);d2+=(d2?'L':'M')+f(p_[0])+','+f(p_[1])}
   sg.appendChild(el('path',{d:d2,fill:'none',stroke:safCol(e.k),'stroke-width':4,opacity:e.k==='low'||e.sure?.9:.55,'vector-effect':'non-scaling-stroke','stroke-linecap':'round','stroke-dasharray':e.k!=='low'&&!e.sure?'6 4':''}))}}
 evs.forEach((e,i)=>{const v=SAFD[e.id],q=v.p.filter(q=>q[3]>0)[e.iw]||v.p[0],[x,y]=P(q[1],q[2]),c=safCol(e.k);
  const m=el('g',{class:'lv u2sfm','data-x':x,'data-y':y,'data-r':0,'data-s':1,transform:`translate(${x},${y}) scale(${vb.w/SVW()*1.7})`,style:'cursor:pointer',opacity:e.k==='low'||e.sure?1:.75});
  m.innerHTML=`<path d="M0 -11L10 7H-10Z" fill="${c}" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/><text y="5" text-anchor="middle" style="font:900 10px Overpass,sans-serif;fill:#fff">${e.k==='low'?'↓':'!'}</text><circle r="13" fill="transparent"/>`;
  m.addEventListener('click',ev=>{if(typeof moved!=='undefined'&&moved)return;ev.stopPropagation();SAFSEL=e;safCard()});sg.appendChild(m)});
 return sg}
function safClose(){SAFSEL=null;const b=$('u2sfc');if(b)b.hidden=true}
// a pill bottom-left with the number of events; tapping it lists them, a row takes the map there
const safNow=()=>SAFEV.filter(e=>e.t0<=Date.now()).sort((a,b)=>b.t0-a.t0);
{const bl_=$('u2bl');if(bl_)new ResizeObserver(()=>mb.style.setProperty('--u2blh',bl_.offsetHeight+'px')).observe(bl_)}
window.SAFSUM=()=>SAF&&SAFD?{n:safNow().length}:null;window.SAFLIST=()=>safListOpen();
function safPill(){u2upd();if(!SAF||!SAFD){safListClose();return}{const d=$('u2sfd');if(d&&!d.hidden)safListOpen(true)}}
function safListClose(){const d=$('u2sfd');if(d)d.hidden=true}
function safListOpen(keep){let d=$('u2sfd');if(!d){d=document.createElement('div');d.id='u2sfd';d.className='u2ltc u2sfd';d.hidden=true;mb.appendChild(d)}if(!keep&&!d.hidden){d.hidden=true;return}
 const tm=t=>new Date(t).toLocaleTimeString(typeof LOC!=='undefined'?LOC:'en-GB',{timeZone:CFG.tz,hour:'2-digit',minute:'2-digit'}),evs=safNow();
 const nm=e=>{const v=SAFD[e.id]||{};return[v.c&&!String(v.c).startsWith('_')?v.c:'',v.r||''].filter(Boolean).join(' · ')||e.id},
  what=e=>e.k==='low'?T('Low, no field in reach')+' · '+Math.round(e.agl)+' m':(e.sure?'':T('Possible')+': ')+(asLim(e.z).nm||e.z.n);
 d.innerHTML=`<div class="u2lth"><i style="background:#c62828"></i><b>${T('Safety')} <span class="u2beta">BETA</span></b><button class="x" aria-label="${T('Close')}">✕</button></div>`+
  (evs.length?`<div class="u2ltg">${evs.map((e,i)=>`<button data-i="${i}"><span class="sfd" style="background:${safCol(e.k)}"></span>${esc(nm(e))} <small>${tm(e.t0)} · ${esc(what(e))}</small></button>`).join('')}</div>`:`<div class="u2ltl">${T('No safety events')}</div>`)+
  `<div class="u2ltw">${T('From public OGN data, for learning, not proof. Gaps in coverage and GPS height can mislead.')}</div>`;
 d.hidden=false;d.querySelector('.x').onclick=x=>{x.stopPropagation();d.hidden=true};
 for(const b of d.querySelectorAll('[data-i]'))b.onclick=x=>{x.stopPropagation();const e=evs[+b.dataset.i],v=SAFD[e.id],q=v.p.filter(q=>q[3]>0)[e.iw]||v.p[0],[px,py]=P(q[1],q[2]),w=Math.min(vb.w,30),h=vb.h*w/vb.w;
  d.hidden=true;setVB(px-w/2,py-h*.3,w,h);SAFSEL=e;safCard()}}
function safCard(){const e=SAFSEL;if(!e)return safClose();let b=$('u2sfc');if(!b){b=document.createElement('div');b.id='u2sfc';b.className='u2ltc';mb.appendChild(b)}
 const v=SAFD[e.id]||{},nm=[v.c&&!String(v.c).startsWith('_')?v.c:'',v.r||''].filter(Boolean).join(' · ')||e.id,tm=t=>new Date(t).toLocaleTimeString(typeof LOC!=='undefined'?LOC:'en-GB',{timeZone:CFG.tz,hour:'2-digit',minute:'2-digit'}),
  dur=Math.max(1,Math.round((e.t1-e.t0)/60e3)),q=(v.p||[]).filter(q=>q[3]>0)[e.iw],h=q?Math.round(q[3]):null;let head,lines=[];
 if(e.k==='low'){head=T('Low, no field in reach');lines.push(`${tm(e.t0)}–${tm(e.t1)} (${dur} min) · ${T('lowest')} ${Math.round(e.agl)} m ${T('above ground')}${h!=null?' ('+h+' m GPS)':''}`);
  if(e.best)lines.push(`${T('Nearest option')}: ${esc(e.best.n)}, ${e.best.d.toFixed(1)} km · ${T('needed glide')} 1:${e.best.need>99?'99+':Math.round(e.best.need)}`);
  lines.push(T('Checked against the outlanding list at L/D 30, arriving 50 m above the field.'))}
 else{const l=asLim(e.z);head=(e.sure?'':T('Possible')+': ')+T(e.k==='no'?'Entered no-entry airspace':'Entered controlled airspace');lines.push(`<b>${esc(l.nm||e.z.n)}</b> · ${T('Class')} ${esc(e.z.c)} · ${esc(l.lo.s)} – ${esc(l.hi.s)}`);
  lines.push(`${tm(e.t0)}–${tm(e.t1)} (${dur} min)${h!=null?' · '+h+' m GPS':''}${e.dep!=null?' · '+Math.round(e.dep)+' m '+T('inside the limits'):''}`);
  lines.push(T(e.k==='call'?'Clearance unknown: the pilot may have called ATC.':'GPS height; flight levels and above-ground limits are converted roughly.'))}
 b.innerHTML=`<div class="u2lth"><i style="background:${safCol(e.k)}"></i><b>${head} <span class="u2beta">BETA</span></b><button class="x" aria-label="${T('Close')}">✕</button></div><div class="u2ltl"><b>${esc(nm)}</b>${v.m?' · '+esc(v.m):''}</div>`+lines.map(x=>`<div class="u2ltl">${x}</div>`).join('')+
  `<div class="u2ltg"><button data-go="1">${T('Show this glider')} ›</button></div><div class="u2ltw">${T('From public OGN data, for learning, not proof. Gaps in coverage and GPS height can mislead.')}</div>`;
 b.hidden=false;b.querySelector('.x').onclick=x=>{x.stopPropagation();safClose()};
 b.querySelector('[data-go]').onclick=x=>{x.stopPropagation();const o=LD.find(z=>z.id===e.id||z.dev===e.id);if(o){LSEL=o.id;safClose();draw();lvCard()}else{const p_=q?P(q[1],q[2]):null;if(p_&&vb){setVB(p_[0]-vb.w/2,p_[1]-vb.h/2,vb.w,vb.h);safClose()}}}}
svg.addEventListener('click',()=>{if(!(typeof moved!=='undefined'&&moved))safClose()});
if(SAF)setTimeout(safRun,2500);

// ---- live thermals: where other gliders circled and climbed recently (track server /api/thermals) ----
// how long a thermal stays on the map (min) and whether it fades out as it gets older
let LTMAX=(()=>{try{return +localStorage.getItem('ltmax')||30}catch(e){return 30}})(),LTFADE=(()=>{try{return localStorage.getItem('ltfade')!=='0'}catch(e){return true}})();
let LTH=(()=>{try{return localStorage.getItem('lth')!=='0'}catch(e){return true}})(),LTD=null,LTT=0,LTB=0,LTSEL=null;
const ltCol=r=>r>=3?'#c81d25':r>=2?'#ee5a24':r>=1.2?'#f6a019':'#f3d046';
function ltAge(t){return Math.max(0,(Date.now()-t)/60e3)}
function ltAgo(t){const m=Math.round(ltAge(t));return m<1?T('just now'):m+' '+T('min ago')}
function ltName(dev){const o=typeof LD!=='undefined'&&LD.find(x=>x.dev===dev||x.id===dev);return o?lname(o):T('a glider')}
async function ltLoad(){if(!LTH||LTB||typeof SRV==='undefined'||!SRV)return;LTB=1;const at=Date.now();
 try{const r=await fetch(SRV+'/api/thermals'+(SIM?'?t='+Math.round(at):''),{cache:'no-store'});if(r.ok){const j=await r.json();LTD=j&&Array.isArray(j.th)?j:{th:[]};LTT=at;ltRefresh();if(LTSEL)ltCard()}}catch(e){}finally{LTB=0}}
function ltSet(v){LTH=v;try{localStorage.setItem('lth',v?'1':'0')}catch(e){}if(v)ltLoad();else ltClose();draw();const b=$('u2lth');if(b)b.setAttribute('aria-pressed',v)}
$('u2lth').setAttribute('aria-pressed',LTH);$('u2lth').onclick=()=>ltSet(!LTH);
setInterval(()=>{if(LTH&&!document.hidden&&!SIM)ltLoad()},30e3);
window.LTHDRAW=()=>{if(!LTH||!SRV)return;if(ntOn()){if(!NTD||Math.abs(Date.now()-NTT)>(SIM?120e3:115e3))ntLoad();if(NTI&&NTI.href)g.appendChild(keepImg(NTI,{class:'keep u2nt'}))}if(LTNM==='n')return;if(!LTD||Math.abs(Date.now()-LTT)>(SIM?60e3:35e3))ltLoad();const lg=ltBuild();if(lg){g.appendChild(lg);LTU=0;ltDecl()}};
// new data: swap only the thermal markers, not the whole map
function ltRefresh(){const old=svg.querySelector('.u2lt');if(!old||!LTH){draw();return}const lg=ltBuild();if(lg){old.replaceWith(lg);if(typeof placeLv==='function')placeLv();LTU=0;ltDecl()}else old.remove()}
if(SIM)setInterval(()=>{if(LTH&&SRV&&Math.abs(Date.now()-LTT)>60e3)ltLoad()},1000);
function ltBuild(){if(!LTD)return null;
 const lg=el('g',{class:'u2lt'}),now=Date.now();
 for(const[i,t]of LTD.th.entries()){if(t.t1>now+5e3)continue;const age=ltAge(t.t1);if(age>LTMAX)continue;
  const live=t.live&&age<1.5,f0=LTMAX*.15,op=!LTFADE||age<f0?1:Math.max(.22,1-.78*(age-f0)/(LTMAX-f0)),[x,y]=P(t.la,t.lo),c=ltCol(t.r);
  const m=el('g',{class:'lv u2ltm','data-x':x,'data-y':y,'data-r':0,'data-s':1,transform:`translate(${x},${y}) scale(${vb.w/SVW()*1.7})`,opacity:op.toFixed(2),style:'cursor:pointer'});
  let h='';
  // a short lean arrow: which way the thermal drifts as it rises (the wind measured from the gliders' circles)
  if(t.w&&Math.hypot(t.w[0],t.w[1])>1.5){const a=Math.atan2(t.w[0],t.w[1]),L_=Math.min(10,4+Math.hypot(t.w[0],t.w[1])),sx=Math.sin(a),sy=-Math.cos(a);h+=`<path class="ltd" d="M${(sx*9).toFixed(1)} ${(sy*9).toFixed(1)}L${(sx*(9+L_)).toFixed(1)} ${(sy*(9+L_)).toFixed(1)}" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`}
  h+=`<g class="ltb"><circle r="9" fill="${c}" fill-opacity=".88" stroke="#fff" stroke-width="1.4"/><text y="3.2" text-anchor="middle" style="font:800 8.5px Overpass,sans-serif;fill:${t.r<1.2?'#3a2a00':'#fff'};paint-order:stroke;stroke:${t.r<1.2?'transparent':'rgba(0,0,0,.35)'};stroke-width:1.4px">${t.r.toFixed(1)}</text>`;
  if(!live)h+=`<text class="ltx" x="11.5" y="-1" style="font:800 7px Overpass,sans-serif;fill:#13242e;paint-order:stroke;stroke:#fff;stroke-width:2.2px">${Math.round(t.a1/10)*10} m</text><text class="ltx" x="11.5" y="7" style="font:700 6px Overpass,sans-serif;fill:#3b4a52;paint-order:stroke;stroke:#fff;stroke-width:2px">${live?T('now'):Math.round(age)+'′'}${t.n>1?' · '+t.n+'×':''}</text>`;
  h+=`</g><text class="ltu" y="22" text-anchor="middle" style="display:none;font:800 9px Overpass,sans-serif;fill:#13242e;paint-order:stroke;stroke:#fff;stroke-width:2.6px">${t.r.toFixed(1)}</text><circle r="14" fill="transparent"/>`;m.innerHTML=h;
  m.dataset.sc=((live?4:1)*Math.max(.3,t.r)*(1-age/(LTMAX*1.34))*(1+.3*(t.n-1))).toFixed(3);
  m.addEventListener('click',e=>{if(typeof moved!=='undefined'&&moved)return;e.stopPropagation();LTSEL=i;window.LTEL=m;window.LTNEW=1;ltCard()});lg.appendChild(m)}
 return lg}
// with many thermals, keep the best one where markers would overlap (live, strong, recent, used by several)
let LTU=0,LTQ=0;function ltDecl(){if(!vb||!SVW())return;const u=vb.w/SVW();if(LTU&&Math.abs(LTU-u)<u*1e-6)return;LTU=u;
 const ms=[...svg.querySelectorAll('.u2ltm')].sort((a,b)=>b.dataset.sc-a.dataset.sc),kept=[],D2=(u*1.7*(svg.classList.contains('dense')?48:34))**2;
 for(const m of ms){const x=+m.dataset.x,y=+m.dataset.y,ok=!kept.some(k=>(k[0]-x)**2+(k[1]-y)**2<D2);m.style.display=ok?'':'none';if(ok)kept.push([x,y])}ltAvoid()}
// a glider circling in a thermal hides its number: then the number is also written just below the circle
function ltAvoid(){const lg=svg.querySelector('.u2lt');if(!lg||!vb)return;const u=vb.w/SVW(),gl=[...svg.querySelectorAll('#lvg .lv[data-id]')].map(e=>[+e.dataset.x,+e.dataset.y]),R2=(u*1.7*16)**2;
 for(const m of lg.querySelectorAll('.u2ltm')){if(m.style.display==='none')continue;const x=+m.dataset.x,y=+m.dataset.y,hid=gl.some(q=>(q[0]-x)**2+(q[1]-y)**2<R2),b=m.querySelector('.ltb');if(!b)continue;
  const lu=m.querySelector('.ltu');if(lu){const v=hid?'':'none';if(lu.style.display!==v)lu.style.display=v}const ld_=m.querySelector('.ltd');if(ld_)ld_.style.display=hid?'none':''}}
window.LTAVOID=ltAvoid;
window.LTDECL=f=>{if(f)LTU=0;if(!LTH||LTQ)return;LTQ=setTimeout(()=>{LTQ=0;ltDecl()},120)};
function ltClose(){LTSEL=null;const b=$('u2ltc');if(b)b.hidden=true}
function ltCard(){const t=LTD&&LTD.th[LTSEL];if(!t)return ltClose();let b=$('u2ltc');if(!b){b=document.createElement('div');b.id='u2ltc';b.className='u2ltc';mb.appendChild(b)}
 const live=t.live&&ltAge(t.t1)<1.5,dur=Math.round((t.t1-t.t0)/60e3);
 b.innerHTML=`<div class="u2lth"><i style="background:${ltCol(t.r)}"></i><b>${T('Thermal')} ${t.r.toFixed(1)} m/s <span class="u2beta">BETA</span></b><button class="x" aria-label="${T('Close')}">✕</button></div>`+
  `<div class="u2ltl">${live?`<span class="u2ltn">${T('circling now')}</span> · `:`${T('last climb')} ${ltAgo(t.t1)} · `}${T('best')} ${t.rmax.toFixed(1)} m/s</div>`+
  `<div class="u2ltl">${Math.round(t.a0/10)*10} → ${Math.round(t.a1/10)*10} m · ${t.n} ${T(t.n===1?'glider':'gliders')}${t.w&&Math.hypot(t.w[0],t.w[1])>1.5?` · ${T('drifts')} ${Math.round(Math.hypot(t.w[0],t.w[1])*3.6)} km/h ${C16[Math.round(((Math.atan2(t.w[0],t.w[1])*180/Math.PI+360)%360)/22.5)%16]}`:''}</div>`+
  `<div class="u2ltg">${t.c.map(x=>`<button data-dev="${esc(x.dev)}">${esc(ltName(x.dev))} <small>${x.r.toFixed(1)} m/s · ${Math.round(x.a0/10)*10}→${Math.round(x.a1/10)*10} m${x.live&&ltAge(x.t1)<1.5?' · '+T('now'):' · '+ltAgo(x.t1)}</small></button>`).join('')}</div><div class="u2ltw">${T('Beta: detected automatically from OGN tracks. Thermals move and die; not for navigation.')}</div>`;
 b.hidden=false;b.querySelector('.x').onclick=e=>{e.stopPropagation();ltClose()};
 for(const q of b.querySelectorAll('[data-dev]'))q.onclick=e=>{e.stopPropagation();const o=LD.find(z=>z.dev===q.dataset.dev||z.id===q.dataset.dev);if(o){LSEL=o.id;ltClose();draw();lvCard()}}}
svg.addEventListener('click',()=>{if(!(typeof moved!=='undefined'&&moved))ltClose()});
if(LTH)setTimeout(ltLoad,1200);
// ---- netto map: air going up (yellow, red) or down (blue) along the gliders' paths in the last hour (/api/netto) ----
let LTNM=(()=>{try{return localStorage.getItem('ltnm')||'b'}catch(e){return 'b'}})(),NTD=null,NTT=0,NTB=0,NTI=null;
function ntOn(){return LTH&&LTNM!=='c'}
async function ntLoad(){if(!ntOn()||NTB||typeof SRV==='undefined'||!SRV)return;NTB=1;const at=Date.now();NTT=at;
 try{const r=await fetch(SRV+'/api/netto?near='+HOME[0]+','+HOME[1]+(SIM?'&t='+Math.round(at):''),{cache:'no-store'});if(r.ok){const j=await r.json();NTD=j;NTT=at;
  if(j.img&&j.b){const a=P(j.b[2],j.b[1]),b=P(j.b[0],j.b[3]);NTI={href:j.img,x:a[0],y:a[1],w:b[0]-a[0],h:b[1]-a[1]}}else NTI=null;draw();if(typeof u2upd==='function')u2upd()}}catch(e){}NTB=0}
function ntSet(m){LTNM=m;try{localStorage.setItem('ltnm',m)}catch(e){}if(ntOn())ntLoad();draw()}
setInterval(()=>{if(ntOn()&&!document.hidden&&Math.abs(Date.now()-NTT)>(SIM?120e3:115e3))ntLoad()},SIM?2000:20e3);
})();

{const lc=$('lvc');if(lc)new MutationObserver(()=>{if(lc.hidden)document.body.classList.remove('lvtall')}).observe(lc,{attributes:true,attributeFilter:['hidden']})}

// ---- wide screens with a mouse: panels float. Drag one by its top, resize it from the bottom-right corner, double-click
// its top to put it back. Cards about one glider, field or airspace start bottom left; lists and menus start on the right,
// beside the buttons. Each panel remembers where you put it (the thermal box opens next to its thermal instead).
(function(){
 const MQ=matchMedia('(min-width:1000px) and (pointer:fine)'),R=68,TOP=68,
  PN={lvc:{d:{l:12,b:12,w:420}},det:{d:{l:12,b:12,w:420}},wpc:{d:{l:12,b:12,w:420}},
   u2sheet:{d:{r:R,t:TOP,w:400},on:e=>e.classList.contains('open')},
   lpop:{d:{r:R,b:12,w:420}},
   u2ltc:{d:{l:12,b:12,w:340},near:1}};
 const ST=(()=>{try{return JSON.parse(localStorage.getItem('fpos')||'{}')}catch(e){return{}}})(),save=()=>{try{localStorage.setItem('fpos',JSON.stringify(ST))}catch(e){}};
 const stb=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stb'))||0;
 const SP=['left','top','right','bottom','width','height','max-height','max-width'],set=(e,k,v)=>e.style.setProperty(k,v,'important');
 const vis=(id,e)=>e&&!e.hidden&&(!PN[id].on||PN[id].on(e))&&getComputedStyle(e).display!=='none';
 let Z=60,DRAG=null;
 function clear(e){for(const k of SP)e.style.removeProperty(k);e.classList.remove('fpd','fph')}
 function apply(id,e,r){// r: {l,t,w,h} in px of the panel's container
  const W=innerWidth,H=innerHeight-stb(),w=Math.min(r.w,W-24),h=r.h?Math.min(r.h,H-24):0,l=Math.max(8,Math.min(r.l,W-w-8));
  set(e,'width',w+'px');set(e,'max-width','none');if(!h){set(e,'height','auto');e.style.removeProperty('max-height')}
  const t=Math.max(8,Math.min(r.t,H-(h||Math.min(e.offsetHeight,H*.6))-8));
  set(e,'left',l+'px');set(e,'top',t+'px');set(e,'right','auto');set(e,'bottom','auto');
  if(h){set(e,'height',h+'px');set(e,'max-height','none');if(!e.classList.contains('fph'))e.classList.add('fph')}else{set(e,'height','auto');set(e,'max-height',(H-t-8)+'px');if(e.classList.contains('fph'))e.classList.remove('fph')}
  if(id==='lvc'){const m=e.classList.contains('lmin'),z=!!h&&!m;if(e.classList.contains('lvsz')!==z)e.classList.toggle('lvsz',z);if(m){e.style.removeProperty('height');if(e.classList.contains('fph'))e.classList.remove('fph')}}}
 function place(id){const e=$(id);if(!e||DRAG===id)return;if(!MQ.matches){if(e.classList.contains('fpd'))clear(e);return}
  if(!vis(id,e))return;
  if(id==='lpop'&&e.querySelector('.u2vws')){const b=$('fabV');if(e.classList.contains('fpd'))e.classList.remove('fpd','fph');if(!e.classList.contains('fpv'))e.classList.add('fpv');
   const r=b?b.getBoundingClientRect():{left:innerWidth-60,bottom:innerHeight-60};set(e,'width','380px');set(e,'max-width','none');set(e,'height','auto');set(e,'max-height',(innerHeight-24)+'px');
   set(e,'right',(innerWidth-r.left+10)+'px');set(e,'left','auto');set(e,'bottom',Math.max(8,innerHeight-r.bottom)+'px');set(e,'top','auto');return}
  if(e.classList.contains('fpv'))e.classList.remove('fpv');
  if(!e.classList.contains('fpd'))e.classList.add('fpd');grip(e);const s=ST[id];
  if(s&&!PN[id].near){apply(id,e,s);return}
  if(PN[id].near&&window.LTEL&&window.LTNEW){window.LTNEW=0;const m=window.LTEL.getBoundingClientRect(),w=340,W=innerWidth;let l=m.right+18;if(l+w>W-R-8)l=m.left-18-w;
   apply(id,e,{l,t:m.top+m.height/2-90,w});return}
  if(PN[id].near&&e.style.getPropertyValue('top'))return;
  const d=PN[id].d,H=innerHeight-stb(),h=d.h?Math.min(d.h,H-TOP-24):0;
  set(e,'width',d.w+'px');set(e,'max-width','none');
  if(d.l!=null){set(e,'left',d.l+'px');set(e,'right','auto')}else{set(e,'right',d.r+'px');set(e,'left','auto')}
  if(d.t!=null){set(e,'top',d.t+'px');set(e,'bottom','auto')}else{set(e,'bottom',(d.b+stb())+'px');set(e,'top','auto')}
  if(h){set(e,'height',h+'px');set(e,'max-height','none');if(!e.classList.contains('fph'))e.classList.add('fph')}else{set(e,'height','auto');set(e,'max-height',(H-TOP-24)+'px');if(e.classList.contains('fph'))e.classList.remove('fph')}
}
 function grip(e){if(e.querySelector(':scope>.fpgrip'))return;const g=document.createElement('div');g.className='fpgrip';g.setAttribute('aria-hidden','true');e.appendChild(g)}
 const box=e=>{const r=e.getBoundingClientRect(),o=e.offsetParent?e.offsetParent.getBoundingClientRect():{left:0,top:0};return{l:r.left-o.left,t:r.top-o.top,w:r.width,h:r.height}};
 const ban='button:not(.grab):not(.u2grab),input,select,textarea,a,label,.tg,[role=tab],.fpgrip';
 function hook(id){const e=$(id);if(!e||e.dataset.fp)return;e.dataset.fp=1;
  let q=0;new MutationObserver(()=>{if(!q)q=requestAnimationFrame(()=>{q=0;place(id)})}).observe(e,{attributes:true,attributeFilter:['hidden','class'],childList:true});
  e.addEventListener('pointerdown',ev=>{if(!MQ.matches||!e.classList.contains('fpd')||ev.button!==0)return;
   const rz=ev.target.closest('.fpgrip'),r=e.getBoundingClientRect();
   if(!rz&&(ev.clientY-r.top>46||ev.target.closest(ban)))return;
   ev.stopPropagation();ev.preventDefault();set(e,'z-index',String(++Z));DRAG=id;
   const b0=box(e),x0=ev.clientX,y0=ev.clientY,lmin=id==='lvc'&&e.classList.contains('lmin');let mv=false;
   const mvf=m=>{m.stopPropagation();const dx=m.clientX-x0,dy=m.clientY-y0;if(!mv&&Math.hypot(dx,dy)<4)return;mv=true;
    if(rz)apply(id,e,{l:b0.l,t:b0.t,w:Math.max(300,b0.w+dx),h:lmin?0:Math.max(160,b0.h+dy)});
    else apply(id,e,{l:b0.l+dx,t:b0.t+dy,w:b0.w,h:e.classList.contains('fph')?b0.h:0})};
   const up=u=>{u.stopPropagation();removeEventListener('pointermove',mvf,true);removeEventListener('pointerup',up,true);document.body.classList.remove('fpmv');DRAG=null;
    if(!mv)return;const b=box(e);if(!PN[id].near){ST[id]={l:Math.round(b.l),t:Math.round(b.t),w:Math.round(b.w),h:e.classList.contains('fph')?Math.round(b.h):0};save()}
    const k=c=>{c.stopPropagation();c.preventDefault()};addEventListener('click',k,{capture:true,once:true});setTimeout(()=>removeEventListener('click',k,true),300)};
   document.body.classList.add('fpmv');addEventListener('pointermove',mvf,true);addEventListener('pointerup',up,true)},true);
  e.addEventListener('dblclick',ev=>{if(!MQ.matches||ev.clientY-e.getBoundingClientRect().top>46||ev.target.closest(ban))return;delete ST[id];save();clear(e);place(id)},true);
  place(id)}
 const all=()=>{for(const id in PN){hook(id);place(id)}};
 setInterval(()=>{for(const id in PN)hook(id)},1000);
 addEventListener('resize',()=>{for(const id in PN)place(id)});MQ.addEventListener?.('change',all);setTimeout(all,600);
 document.body.classList.toggle('fpon',MQ.matches);MQ.addEventListener?.('change',()=>document.body.classList.toggle('fpon',MQ.matches));
})();
