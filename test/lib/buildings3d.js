// Glidar's airfield buildings in 3D, built from numbers: no model files to download.
// Metres, x east, y north, z up, from the airfield's own origin. All buildings of an airfield become one mesh with its colours in it: one draw call.
(()=>{
const COL={teal:[.2,.55,.45],blue:[.3,.38,.5],cream:[.85,.82,.72],thatch:[.47,.41,.35],thatchd:[.4,.35,.3],zinc:[.66,.7,.74],white:[.9,.9,.87],sand:[.87,.79,.63],wall:[.86,.78,.64],clay:[.72,.5,.36],dark:[.16,.16,.17],red:[.62,.27,.2],green:[.2,.42,.3],brown:[.45,.33,.24],water:[.2,.34,.3],pool:[.35,.68,.8],panel:[.13,.2,.34],frame:[.6,.64,.68],post:[.35,.33,.3],grey:[.55,.55,.54],slate:[.25,.28,.31],yellow:[.86,.62,.16]};
const RAD=Math.PI/180;
// one building: [kind, x, y, direction of its long side (degrees from north), length, width, height of the walls, height of the roof above them, roof colour, wall colour, more]
//  gable   a pitched roof with the ridge along the length; more: {door:1 or -1} a hangar door along the long side on the right (1) or left (-1), {end:1 or -1} one in the gable at the far (1) or near (-1) end,
//          {st: [colour, number]} strips of a second colour across the roof
//  shed    a flat roof, sloping a little (roof height) to the right; more: {door} as above
//  thatch  a thatched roof with rounded ends; more: {bend} the long side curves by so many degrees (horseshoe huts)
//  sail    shade cloth on posts, open below
//  tank    a round tank or basin, length = diameter; more: {z} stands that high
//  pool    water level with the ground
//  solar   rows of tilted panels
//  flags   a row of flagpoles along the length; more: {f: [flags, each three stripes of colour, v = upright stripes]}
function make(b){const[kind,x,y,hd,L,W,h,r,rc,wc,o={}]=b,s=Math.sin(hd*RAD),c=Math.cos(hd*RAD),F=[],roof=[],R=COL[rc]||COL.zinc,Wl=COL[wc]||COL.wall,z0=o.z||0;
 // u along the length, v to the right of it
 const at=(u,v,z)=>[x+u*s+v*c,y+u*c-v*s,z+z0];
 // a flat face, its normal away from the point q (the middle of the building)
 const face=(P,col,q,top)=>{const a=P[0],b=P[1],d=P[P.length-1],e=[0,1,2].map(i=>b[i]-a[i]),f=[0,1,2].map(i=>d[i]-a[i]);let n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];const l=Math.hypot(...n)||1,m=n[0]*(a[0]-q[0])+n[1]*(a[1]-q[1])+n[2]*(a[2]-q[2])<0?-1:1;n=n.map(k=>k/l*m);F.push({p:P,n,c:col});if(top)roof.push({p:P,n,c:col})};
 const mid=at(0,0,h*.5),box=(l,w,z1,z2,col,cu=0,cv=0,lid)=>{const q=at(cu,cv,(z1+z2)/2),C=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[cu+i*l/2,cv+j*w/2]);C.forEach((a,i)=>{const b=C[(i+1)%4];face([at(...a,z1),at(...b,z1),at(...b,z2),at(...a,z2)],col,q)});if(lid)face(C.map(a=>at(...a,z2)),lid,q,true)};
 const ngon=(d,z,k=20)=>Array.from({length:k},(_,i)=>at(d/2*Math.sin(i*2*Math.PI/k),d/2*Math.cos(i*2*Math.PI/k),z)),low=at(0,0,-99);
 const door=()=>{if(!o.door)return;const v=o.door*(W/2+.06);face([at(-L*.46,v,0),at(L*.46,v,0),at(L*.46,v,h*.88),at(-L*.46,v,h*.88)],COL.dark,mid)};
 if(kind==='gable'){const e=.5,l=L/2+e,w=W/2+e,k=h-r*e/(W/2);box(L,W,-1.5,h,Wl);
  for(const j of[-1,1]){{const n=o.st?o.st[1]:1;for(let i=0;i<n;i++){const a=l*(2*i/n-1),b=l*(2*(i+1)/n-1);face([at(a,j*w,k),at(b,j*w,k),at(b,0,h+r),at(a,0,h+r)],i%2?COL[o.st[0]]:R,mid,true)}}face([at(j*L/2,-W/2,h),at(j*L/2,W/2,h),at(j*L/2,0,h+r)],Wl,mid)}
  door();if(o.end){const u=o.end*(L/2+.06);face([at(u,-W*.42,0),at(u,W*.42,0),at(u,W*.42,h*.88),at(u,-W*.42,h*.88)],COL.dark,mid)}}
 else if(kind==='shed'){const l=L/2+.4,w=W/2+.4;box(L,W,-1.5,h,Wl);for(const j of[-1,1])face([at(j*L/2,-W/2,h),at(j*L/2,W/2,h),at(j*L/2,-W/2,h+r)],Wl,mid);face([at(-L/2,-W/2,h),at(L/2,-W/2,h),at(L/2,-W/2,h+r),at(-L/2,-W/2,h+r)],Wl,mid);face([at(-l,-w,h+r),at(l,-w,h+r),at(l,w,h),at(-l,w,h)],R,low,true);door()}
 else if(kind==='thatch'){// outline: straight or bent middle line with a half circle at each end
  const bd=(o.bend||0)*RAD,m=Math.max(.01,L-W),n=bd?6:1,line=t=>{if(!bd)return[t*m,0,0];const a=t*bd,q=m/bd;return[q*Math.sin(a),q*(1-Math.cos(a))-q*(1-Math.cos(bd/2))*.5,a]},ring=(w,z)=>{const P=[];
    for(let i=0;i<=n;i++){const[u,v,a]=line(i/n-.5);P.push([u-Math.sin(a)*w,v+Math.cos(a)*w])}{const[u,v,a]=line(.5);for(let i=1;i<6;i++){const g=a+Math.PI/2-i*Math.PI/6;P.push([u+Math.cos(g)*w,v+Math.sin(g)*w])}}
    for(let i=n;i>=0;i--){const[u,v,a]=line(i/n-.5);P.push([u+Math.sin(a)*w,v-Math.cos(a)*w])}{const[u,v,a]=line(-.5);for(let i=1;i<6;i++){const g=a-Math.PI/2-i*Math.PI/6;P.push([u+Math.cos(g)*w,v+Math.sin(g)*w])}}return P.map(p=>at(p[0],p[1],z))};
  const A=ring(W/2-1,-1.5),B=ring(W/2-1,h+.3),E=ring(W/2,h),M=ring(W*.24,h+r*.62),T=ring(.35,h+r),N=A.length,cen=i=>{const j=i<=n?i:i<n+6?n:i<=2*n+6?2*n+6-i:0,[u,v]=line(j/n-.5);return at(u,v,h*.3)};
  for(let i=0;i<N;i++){const k=(i+1)%N,q=cen(i);face([A[i],A[k],B[k],B[i]],Wl,q);face([E[i],E[k],M[k],M[i]],R,q,true);face([M[i],M[k],T[k],T[i]],R,q,true)}
  // the middle strip of the ridge
  for(let i=0;i<n;i++)face([T[i],T[i+1],T[2*n+5-i],T[2*n+6-i]],COL.thatchd,low,true);face(T.slice(n,n+7),COL.thatchd,low,true);face([...T.slice(2*n+6),T[0]],COL.thatchd,low,true)}
 else if(kind==='sail'){const nu=Math.max(1,Math.round(L/6)),nv=Math.max(1,Math.round(W/6));for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++)if(i===0||i===nu||j===0||j===nv)box(.18,.18,0,h,COL.post,(i/nu-.5)*L,(j/nv-.5)*W);
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const u=(i/nu-.5)*L,v=(j/nv-.5)*W,g=(i+j)%2?R:R.map(k=>k*.95);face([at(u,v,h),at(u+L/nu,v,h),at(u+L/nu,v+W/nv,h+(j%2?0:r)),at(u,v+W/nv,h+(j%2?0:r))],g,low,true)}}
 else if(kind==='tank'){const A=ngon(L,0),B=ngon(L,h),q=at(0,0,h/2);A.forEach((a,i)=>{const k=(i+1)%A.length;face([a,A[k],B[k],B[i]],Wl,q)});if(r<0){face(B,Wl,low,true);face(ngon(L-.7,h+.05),R,low,true)}else{const top=at(0,0,h+r);B.forEach((a,i)=>face([a,B[(i+1)%B.length],top],R,q,true))}}
 else if(kind==='pool'){box(L+1.6,W+1.6,0,.12,COL.sand,0,0,COL.sand);face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>at(i*L/2,j*W/2,.2)),COL.pool,low,true)}
 else if(kind==='solar'){const n=Math.max(1,Math.round(W/6.5)),d=W/n;for(let i=0;i<n;i++){const v=(i-(n-1)/2)*d,k=Math.max(1,Math.round(L/9));for(let j=0;j<k;j++){const u=((j+.5)/k-.5)*L,l=L/k*.47;face([at(u-l,v-d*.36,h),at(u+l,v-d*.36,h),at(u+l,v+d*.36,h+r),at(u-l,v+d*.36,h+r)],COL.panel,low,true)}}}
 else if(kind==='flags'){(o.f||[]).forEach((f,i,a)=>{const u=a.length>1?(i/(a.length-1)-.5)*L:0;box(.14,.14,0,h,COL.white,u,0);const q=f.split(' '),up=q[0]==='v',S=q.slice(up?1:0),n=S.length;S.forEach((k,j)=>{const g=[1,3,5].map(m=>parseInt(k.slice(m-1,m+1),16)/255),[a0,a1]=[j/n,(j+1)/n],w=2.4,t=1.6;face(up?[at(u+w*a0,0,h),at(u+w*a1,0,h),at(u+w*a1,0,h-t),at(u+w*a0,0,h-t)]:[at(u,0,h-t*a0),at(u+w,0,h-t*a0),at(u+w,0,h-t*a1),at(u,0,h-t*a1)],g,mid)})})}
 return{x,y,F,roof,kind}}
// the outline of a set of points (for the shadow)
function hull(P){P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const X=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=Q=>{const H=[];for(const p of Q){while(H.length>1&&X(H[H.length-2],H[H.length-1],p)<=0)H.pop();H.push(p)}H.pop();return H};return[...half(P),...half(P.slice().reverse())]}
// The airfields, by site. at: origin [lon, lat]. Footprints from OpenStreetMap (ODbL), what stands on them from satellite pictures and, for Bitterwasser,
// Bert's aerial photos. Heights are estimates.
const hut=(x,y)=>['thatch',x,y,67,20,8.5,2.3,3.6,'thatch','cream',{bend:75}],cot=(x,y,hd,L,W)=>['thatch',x,y,hd,L+1,W+1.5,2.3,3.2,'thatch','cream'],zn=(x,y,hd,L,W,rc,wc)=>['gable',x,y,hd,L,W,2.8,1.3,rc||'zinc',wc||'cream'];
// a caravan or a glider trailer: x, y, direction, length, width
const van=(x,y,hd,L,W)=>['shed',x,y,hd,L-.8,W-.8,2.5,.15,'white','cream'],trl=(x,y,hd,L=8)=>['shed',x,y,hd,L-.8,1.1,1.5,.1,'white','white'];
const FIELDS={ontario:[
 {n:'Rockton',at:[-80.176,43.322],b:[
  ['gable',-150,114,178,37,25,5.5,2.2,'white','zinc',{end:1}],['gable',-161.5,193,22.5,31,16,4.5,2.2,'white','zinc',{end:-1}],// the two hangars
  ['gable',-171.5,105,178,14,9.5,3,1.5,'slate','zinc'],['shed',-134,117,178,11,1.8,2.9,.1,'yellow','yellow'],// garage; a long yellow vehicle that stands there on both satellite pictures
  ['gable',-212,-17,22,16,14,3,2.2,'slate','cream'],['shed',-231,-16,20,8,3,2.6,.3,'grey','cream'],['sail',-174,-20,14,7,4.5,2.5,.6,'green'],// SOSA's clubhouse, a shed and a shelter
  ['sail',14.5,350,20,6,5,2.4,.4,'white'],['sail',-108.5,-295.5,0,5,4,2.4,.4,'white'],// shelters at the ends of runway 18/36
  // glider trailers, from a satellite picture taken in summer
  ...[[-157,290,97],[-158,284,97],[-159.5,279,97],[-153.5,252.5,97,10],[-162.5,241,108],[-163,237.5,108],[-164,234.5,108],[-165.5,231.5,108],[-166,229,108],[-171,209,20],[-178.5,189.5,20],
   [-185,177,108],[-185.5,174.5,108],[-186,172,108],[-187,169.5,108],[-190,163.5,108],[-191,161,108],[-191.5,158,108],[-192,155.5,108],[-193,153,108,9],[-194,149.5,108,9],[-195.5,146.5,108,9],
   [-160,148.5,88],[-160,145.5,88],[-160,143,88],[-160,140,88]].map(q=>trl(...q)),
  // the club's campground
  ...[[-287,-77,130,9,3.5],[-252,-81,120,9,3.5],[-229.5,-75.5,90,6.5,3],[-215,-77,90,5,2.5],[-286,-95,160,8,3.5],[-259,-95,135,8,3],[-219,-92.5,90,6,3],[-231,-111,135,6,3],[-238.5,-121.5,25,10,2.5],
   [-216,-129.5,30,8,4],[-233.5,-148.5,90,5,3],[-255,-158.5,90,5,2.5],[-244,-163,130,6.5,3],[-247,-54,90,6,2.5],[-235,-91,150,6,3],[-222,-65,90,5,2.3],[-266,-106.5,120,4.5,2.8],[-299,-108,90,4.5,2.8]].map(q=>van(...q)),
  // houses and sheds of the neighbours, their roofs a guess except for the first two
  zn(-317,8.5,81,20,10,'grey'),['gable',-382.5,9,7,17,12,3.2,1.6,'white','white'],
  ...[[395,583,80,9,8],[402,559,76,11,6],[365,581,169,10,5],[-67,616,92,17,4],[-743,-257,110,22,9],[-439,-365,109,9,9],[-226,-506,108,18,4],[-223,-527,108,21,5],[-199,-530,15,15,6],[-192,-532,16,15,6],[140,-462,107,17,15],[87,-486,108,19,3],[-449,-446,16,21,20],[452,-97,126,11,7],[-303,-333,104,9,8],[-321,-333,109,15,10],[-431,-331,106,10,9],[-427,-317,15,15,10],[-100,-575,19,17,13],[-279,-388,109,21,19],[-395,-400,15,10,8],[-442,-377,107,12,11],[-737,-175,111,16,11],[281,-339,170,13,10],[-171,-542,18,18,17],[411,-88,53,11,8],[-398,-354,19,21,17],[224,-433,13,10,8],[69,-511,21,11,9],[129,-484,110,14,10],[111,-474,106,11,7],[149,-439,103,14,7],[-247,-521,16,15,7],[-221,-539,106,17,13],[267,-335,80,14,11],[-144,-549,109,11,10],[92,-438,16,16,10],[176,-680,112,21,10],[6,-488,110,13,12],[-1,-529,16,11,10],[94,-560,108,25,18],[203,-444,16,13,13],[217,-409,21,18,15],[325,-325,78,16,12],[396,-105,54,16,12]].map((q,i)=>zn(...q,['grey','slate','brown','slate','grey'][i%5]))]}],
 veronica:[
 {n:'Bitterwasser',at:[17.9960,-23.8656],b:[
  ['gable',-713,153,72,113,32,6,3.2,'zinc','zinc',{door:1,st:['teal',9]}],// the big hangar on runway 09/27
  ['thatch',-29,115,118,22,16,2.8,5,'thatch','cream'],['thatch',-12,107,118,15,12,2.8,4.2,'thatch','cream'],// the lodge with the restaurant
  ...[[-24,99],[-19,96],[-14,93],[-3,101],[-1,106]].map(q=>['sail',...q,118,3.6,3.6,2.4,.3,'sand']),
  ['gable',-74,101,72,24,19,3.6,2,'zinc','cream'],['gable',-67,112,72,9,9,3.4,1.3,'zinc','cream'],['gable',-96,100,71,19,10,3.2,1.4,'zinc','cream'],['sail',-86,86,72,15,16,3.6,.5,'sand'],// workshop, with its shade roof
  zn(-112,121,77,15,8,'white'),zn(-175,127,100,16,13,'white'),zn(-78,140,163,7,6),zn(-50,133,75,7,6),zn(-46,197,73,34,4),zn(-85,122,76,7,4),
  ['tank',-65,158,0,11,1,1.5,-1,'water','cream'],['shed',-54,163,120,5,4,3,.2,'zinc','cream'],['tank',-53,164,0,1.9,1,2.2,.4,'green','green',{z:3.2}],['tank',-56,162.5,0,1.9,1,2.2,.4,'green','green',{z:3.2}],
  ['sail',-133,220,144,52,33,3,.2,'grey'],['solar',-82,236,65,36,10,.7,1.6],
  ['thatch',24,51,101,21,13,2.8,4.6,'thatch','dark'],['gable',83,42,86,13,12,3,1.6,'zinc','cream'],
  hut(-254,75),hut(-322,15),hut(-280,38),hut(-240,36),hut(-248,-11),hut(-266,-37),hut(-309,-30),hut(-349,-26),
  cot(-285,-7,65,11,6),cot(-260,10,64,11,6),cot(-218,-46,13,11,6),cot(-179,-37,16,10,8),cot(-176,-3,74,10,5),cot(-184,10,71,11,7),cot(-144,27,64,11,6),cot(-155,13,74,9,5),cot(-185,23,71,12,6),cot(-186,43,19,10,7),cot(-138,44,56,10,6),cot(-173,55,34,12,5),cot(-155,62,33,11,7),cot(-130,81,140,8,6),
  ['pool',-216,-11,62,10,6.5,0,0],
  ['flags',-98,54,163,34,1,8,0,'','',{f:['v 1a1a1a ffd90c ef3340','ed2939 ffffff ed2939','v 0055a4 ffffff ef4135','0057b7 ffd700','v 009246 ffffff ce2b37','1a1a1a dd0000 ffce00']}],
  zn(110,134,91,13,11,'white'),zn(84,145,138,10,8),zn(74,156,45,8,6),zn(102,190,89,13,12,'white'),zn(158,231,179,22,11,'white'),zn(169,225,90,9,10,'white'),zn(34,170,73,15,7),zn(-22,203,156,8,5)]},
 {n:'Veronica',at:[18.2714,-23.4334],b:[
  ['gable',-283,-62,72,26,17,4.5,2.2,'teal','teal',{door:1}],['sail',-308,-66,162,12,6,3,.4,'white'],// the hangar where the runways meet, with a shade roof behind it
  ['tank',-186,14,0,16,1,2.5,.8,'cream','cream'],
  ['gable',-478,-213,67,14,8,3,2,'teal','cream'],['gable',-470,-201,157,12,7,3,2,'zinc','cream'],zn(-495,-183,70,9,7),
  zn(-623,-349,73,18,12,'blue'),zn(-617,-384,70,18,12,'teal'),['shed',-474,-337,125,20,14,3,.6,'grey','cream'],['shed',-383,-350,70,14,10,3,.4,'grey','cream']]},
 {n:'Kiripotib',at:[17.9467,-23.3285],b:[
  ['gable',276,65,85,17,16,4.5,1.6,'panel','cream',{door:-1}],// hangar with solar panels on its roof
  ['gable',322,73,84,29,10,3.2,1.8,'red','cream'],['gable',370,100,87,25,14,4,2,'zinc','cream',{door:-1}],['gable',345,99,177,13,11,4,1.6,'white','white'],zn(317,55,90,9,9,'white'),['shed',363,51,92,22,4,2.8,.3,'white','white'],zn(357,25,86,9,7,'red'),
  zn(415,60,177,24,9,'cream'),zn(428,46,88,13,12,'white'),['gable',440,91,89,26,14,3.2,2.6,'red','clay'],['thatch',418,108,90,12,11,2.6,3.8,'thatch','clay'],zn(471,51,87,16,14),zn(463,40,87,9,8),
  ['gable',514,144,79,21,19,3.6,2.2,'white','cream'],['gable',507,65,84,23,14,3.2,2,'white','cream'],zn(461,151,88,13,9,'white'),zn(470,178,92,14,9,'white'),
  zn(512,-79,77,14,11,'white'),zn(448,-79,81,12,9,'white'),
  zn(160,-113,85,17,10),zn(209,-113,34,10,10),zn(266,-122,131,11,10),zn(215,-213,32,11,11),zn(270,-203,82,12,11),['thatch',215,-167,0,12,12,2.4,3.8,'thatch','clay'],
  zn(606,-67,80,11,8,'white'),zn(604,-77,170,7,4,'white'),...[[606,-33],[657,-3],[710,-11]].map(q=>['tank',...q,0,4.2,1,2.2,1.5,'white','white'])]},// the astronomers' observatories
 {n:'Pokweni',at:[17.7241,-23.6434],b:[
  ['gable',790,-243,103,31,24,5,2.4,'cream','zinc',{door:1}],['shed',687,-385,28,244,7,4.2,-.9,'zinc','zinc',{door:1}],['shed',595,-504,75,60,6,4.2,-.9,'grey','zinc',{door:1}]]}]};// long open glider sheds along the pan
window.BLD3D={fields:FIELDS,make:l=>l.map(make),
 // one mesh for a whole airfield. ground: height under each building, k: how much heights are exaggerated
 mesh(B,ground,k){const P=[],N=[],C=[],I=[];B.forEach((b,i)=>{for(const f of b.F){const o=P.length/3,l=Math.hypot(f.n[0],f.n[1],f.n[2]/k)||1;for(const p of f.p){P.push(p[0],p[1],p[2]*k+ground[i]);N.push(f.n[0]/l,f.n[1]/l,f.n[2]/k/l);C.push(...f.c)}for(let j=1;j<f.p.length-1;j++)I.push(o,o+j,o+j+1)}});
  return{attributes:{POSITION:{value:new Float32Array(P),size:3},NORMAL:{value:new Float32Array(N),size:3},COLOR_0:{value:new Float32Array(C),size:3}},indices:new Uint32Array(I)}},
 // shadows on level ground: outlines in metres, the sun's direction and length per metre of height as in D3.SUNV
 shadows(B,k,[sx,sy,tl]){const t=Math.min(tl,3)*k,out=[];B.forEach((b,i)=>{if(b.kind==='pool')return;const put=F=>{const Q=[];for(const f of F)for(const p of f.p)Q.push([p[0]+sx*t*Math.max(0,p[2]),p[1]+sy*t*Math.max(0,p[2])]);out.push({i,p:hull(Q)})};
   if(b.kind==='flags'||b.kind==='solar')for(const f of b.F)put([f]);else put(b.F)});return out},
 // seen from above for the 2D map: roof faces with light from the north-west, as map maker's hill shading has it
 top(B){return B.flatMap(b=>b.roof.map(f=>{const s=.72+.34*Math.max(0,-.5*f.n[0]+.5*f.n[1]+.7*f.n[2]);return{p:f.p.map(q=>[q[0],q[1]]),c:'#'+f.c.map(v=>Math.round(Math.min(1,v*s)*255).toString(16).padStart(2,'0')).join('')}}))}};
})();
