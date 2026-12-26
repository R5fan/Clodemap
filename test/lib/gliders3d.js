// Glidar's 3D gliders, built from numbers when 3D opens: no model files to download.
// Metres, nose along +y, right wing +x, up +z, wing root at the origin. Span, length and wing area are the makers' figures; the outlines
// (sweep, taper, tips, canopy, tail) follow the three-view drawings. One mesh per type with its colours in it, so a type is one draw call.
(()=>{
const WHITE=[.965,.97,.98],FLAP=[.885,.9,.925],RED=[.83,.13,.16],CREAM=[.95,.91,.76],DARK=[.13,.14,.16];
const lerp=(a,b,t)=>a+(b-a)*t;
// value at x from a table of [x,…values], along a smooth curve that never overshoots the table (monotone cubic)
function curve(T,x,k){let i=0;while(i<T.length-2&&x>T[i+1][0])i++;const a=T[i],b=T[i+1],h=b[0]-a[0],t=Math.max(0,Math.min(1,(x-a[0])/h)),d=(b[k]-a[k])/h,
  sl=j=>{if(j<=0||j>=T.length-1)return j<=0?(T[1][k]-T[0][k])/(T[1][0]-T[0][0]):(T[j][k]-T[j-1][k])/(T[j][0]-T[j-1][0]);const p=(T[j][k]-T[j-1][k])/(T[j][0]-T[j-1][0]),q=(T[j+1][k]-T[j][k])/(T[j+1][0]-T[j][0]);return p*q<=0?0:2*p*q/(p+q)},
  m0=sl(i),m1=sl(i+1),t2=t*t,t3=t2*t;return d===0?a[k]:(2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*h*m0+(3*t2-2*t3)*b[k]+(t3-t2)*h*m1}
// a surface from rows of points: smooth normals (points in the same place share one), one flat colour per face, facing outwards
function grid(M,R,col){const P=[],n=R[0].length,F=[],key=p=>Math.round(p[0]*2e3)+','+Math.round(p[1]*2e3)+','+Math.round(p[2]*2e3),NM=new Map();
 const c=[0,0,0];let q=0;for(const r of R)for(const p of r){c[0]+=p[0];c[1]+=p[1];c[2]+=p[2];q++}c[0]/=q;c[1]/=q;c[2]/=q;let vol=0;
 const tri=(a,b,d,cl)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(Math.hypot(...N)<1e-7)return;
  vol+=(a[0]-c[0])*N[0]+(a[1]-c[1])*N[1]+(a[2]-c[2])*N[2];F.push([a,b,d,cl]);for(const p of[a,b,d]){const k=key(p),s=NM.get(k)||[0,0,0];s[0]+=N[0];s[1]+=N[1];s[2]+=N[2];NM.set(k,s)}};
 for(let i=0;i<R.length-1;i++)for(let j=0;j<n-1;j++){const cl=col(i,j),a=R[i][j],b=R[i][j+1],d=R[i+1][j+1],e=R[i+1][j];tri(a,b,d,cl);tri(a,d,e,cl)}
 const s=vol<0?-1:1,V=new Map();for(const[a,b,d,cl]of F){const id=[a,b,d].map(p=>{const k=key(p),C=typeof cl==='function'?cl(p):cl,kk=k+'|'+C;let v=V.get(kk);if(v==null){const N=NM.get(k),l=Math.hypot(...N)*s||1;v=M.P.length/3;M.P.push(...p);M.N.push(N[0]/l,N[1]/l,N[2]/l);M.C.push(...C);V.set(kk,v)}return v});M.I.push(...(s>0?id:[id[0],id[2],id[1]]))}}
// wing, fin or tailplane through stations {p: leading edge, c: chord, n: direction of the upper side, t: thickness / chord}
const UP=[[1,.006],[.78,.32],[.5,.78],[.25,1],[.08,.68],[.015,.3]],UPL=[[1,.006],[.78,.32],[.35,1],[.03,.42]];
function foil(M,S,col,cam,lo){const U=lo?UPL:UP,L=[...U.map(([x,z])=>[x,z*(1+cam)]),[0,0],...U.slice().reverse().map(([x,z])=>[x,-z*(1-cam)])],nu=U.length;
 const row=(s,k=1)=>L.map(([x,z])=>{const h=z*s.t*s.c*.5*k;return[s.p[0]+s.n[0]*h,s.p[1]-x*s.c,s.p[2]+s.n[2]*h]});
 grid(M,[row(S[0],0),...S.map(s=>row(s)),row(S[S.length-1],0)],(i,j)=>col(Math.max(0,Math.min(S.length-2,i-1)),j===0||j===L.length-2,j))}

// fuselage outlines along the length (0 nose, .28 widest, 1 tail): half width, top and bottom as parts of the largest
const FUS={
 glass:[[0,0,-.12,-.12],[.006,.13,.03,-.26],[.02,.27,.18,-.4],[.05,.49,.42,-.6],[.1,.74,.7,-.8],[.16,.91,.91,-.94],[.23,1,1,-1],[.3,.97,.97,-.98],[.38,.76,.8,-.84],[.46,.52,.61,-.62],[.56,.36,.48,-.42],[.72,.28,.41,-.24],[.88,.22,.38,-.1],[1,.12,.36,-.02]],
 wood:[[0,0,-.3,-.3],[.008,.22,-.08,-.5],[.03,.42,.1,-.72],[.07,.66,.34,-.9],[.13,.87,.72,-1],[.2,1,1,-1],[.28,1,1,-.96],[.38,.84,.86,-.8],[.5,.6,.7,-.56],[.65,.4,.55,-.32],[.82,.24,.44,-.12],[1,.08,.36,.02]]};

// T: leading edge station (0 root … 1 tip), metres forward of the root's leading edge, chord against the root's
// cp: canopy from, to (metres behind the nose), half angle from the top, frames in between. nw: nose to wing leading edge at the root
const G={
 arcus:{span:20,S:15.6,len:8.73,nw:2.62,ck:.35,W:.36,H:.5,T:[[0,0,1],[.45,.03,.9],[.7,-.02,.76],[.86,-.14,.57],[1,-.36,.34]],wl:[.5,.42],dih:2.5,flex:.0072,cp:[.62,3.0,58],hs:[2.9,.52],fh:1.2},
 twinshark:{span:20,S:15.3,len:8.95,nw:2.72,ck:.35,W:.36,H:.5,T:[[0,0,1],[.35,-.03,.94],[.62,-.1,.81],[.82,-.24,.6],[1,-.55,.3]],wl:[.52,.62],dih:2.3,flex:.0078,cp:[.55,3.25,60],hs:[2.8,.5],hsw:.13,hsd:.14,fh:1.25,acc:[.93,.36,.1]},
 duo:{span:20,S:16.4,len:8.73,nw:2.72,ck:.35,W:.36,H:.5,T:[[0,0,1],[.4,.1,.91],[.74,.17,.68],[.91,.07,.48],[1,-.08,.3]],wl:[.3,.25],dih:2.8,flex:.0065,cp:[.62,3.0,58],hs:[2.9,.54],fh:1.2},
 asg32:{span:20,S:15.7,len:8.9,nw:2.7,ck:.35,W:.36,H:.5,T:[[0,0,1],[.45,-.02,.89],[.75,-.09,.68],[.92,-.18,.5],[1,-.27,.36]],wl:[.46,.26],dih:2.6,flex:.0068,cp:[.6,3.1,58],hs:[2.8,.5],fh:1.2},
 dg1000:{span:20,S:17.53,len:8.57,nw:2.68,ck:.35,W:.365,H:.52,T:[[0,0,1],[.55,-.02,.82],[.85,-.1,.58],[1,-.22,.32]],wl:[.32,.22],dih:3,flex:.005,cp:[.5,2.85,60,1.62],hs:[3.2,.55],fh:1.25},
 ask21:{span:17,S:17.95,len:8.35,nw:2.55,ck:.36,W:.37,H:.56,T:[[0,0,1],[.6,.03,.82],[.95,-.06,.47],[1,-.14,.36]],wl:[-.12,.08],dih:4,flex:.0035,cp:[.62,2.75,58,1.72],hs:[3.1,.62],fh:1.15,wh:[[2.95,.2],[1.05,.13]]},
 ash25:{span:25.6,S:16.5,len:8.97,nw:2.75,ck:.35,W:.36,H:.5,T:[[0,0,1],[.45,-.03,.88],[.75,-.11,.66],[.93,-.2,.47],[1,-.28,.36]],wl:[.45,.25],dih:2.6,flex:.0075,cp:[.5,2.95,60,1.72],hs:[2.9,.52],fh:1.25},
 js3:{span:18,S:9.95,len:6.86,nw:1.98,ck:.27,W:.31,H:.41,T:[[0,0,1],[.4,-.03,.91],[.68,-.1,.74],[.86,-.2,.55],[1,-.36,.3]],wl:[.42,.36],dih:2.8,flex:.0072,cp:[.36,2.0,62],hs:[2.35,.42],fh:1},
 js1:{span:18,S:11.25,len:7.17,nw:2.05,ck:.27,W:.32,H:.42,T:[[0,0,1],[.45,-.04,.88],[.75,-.12,.68],[.9,-.22,.5],[1,-.33,.32]],wl:[.45,.28],dih:2.8,flex:.0068,cp:[.38,2.05,62],hs:[2.5,.44],fh:1.05},
 ventus3:{span:18,S:10.84,len:6.8,nw:1.98,ck:.27,W:.31,H:.41,T:[[0,0,1],[.4,0,.92],[.64,-.07,.78],[.82,-.23,.58],[1,-.58,.26]],wl:[.42,.48],dih:2.8,flex:.0075,cp:[.38,1.98,60],hs:[2.35,.43],fh:1},
 asg29:{span:18,S:10.5,len:6.59,nw:1.92,ck:.27,W:.32,H:.41,T:[[0,0,1],[.45,-.03,.89],[.75,-.1,.68],[.92,-.18,.5],[1,-.26,.37]],wl:[.45,.22],dih:2.8,flex:.0066,cp:[.36,1.95,62],hs:[2.4,.43],fh:1.02},
 discus2:{span:15,S:10.16,len:6.41,nw:1.9,ck:.27,W:.31,H:.41,T:[[0,0,1],[.5,-.04,.87],[.76,-.18,.65],[1,-.52,.26]],wl:[.3,.3],dih:3.4,flex:.006,cp:[.38,1.9,60],hs:[2.3,.44],fh:1},
 discus:{span:15,S:10.58,len:6.58,nw:1.95,ck:.27,W:.31,H:.41,T:[[0,0,1],[.55,0,.87],[.8,-.14,.65],[1,-.42,.3]],wl:[0,0],dih:3,flex:.0055,cp:[.38,1.92,60],hs:[2.35,.46],fh:1},
 ls8:{span:15,S:10.5,len:6.72,nw:1.98,ck:.27,W:.32,H:.41,T:[[0,0,1],[.6,-.04,.76],[.95,-.12,.45],[1,-.18,.38]],wl:[.34,.2],dih:3.2,flex:.0055,cp:[.36,1.98,62],hs:[2.4,.46],fh:1.05},
 std:{span:15,S:10.5,len:6.8,nw:2,ck:.28,W:.32,H:.42,T:[[0,0,1],[.6,-.04,.77],[.96,-.13,.44],[1,-.2,.34]],wl:[0,0],dih:3.2,flex:.005,cp:[.38,1.98,60],hs:[2.4,.48],fh:1.08},
 ka8:{span:15,S:14.15,len:7,nw:1.95,ck:.28,W:.31,H:.5,f:'wood',T:[[0,0,1],[.4,0,1],[.94,-.18,.5],[1,-.32,.24]],wl:[0,0],dih:3,flex:.002,hi:.42,cp:[.75,1.75,66],hs:[2.7,.72],low:1,fh:1.15,wing:CREAM,body:CREAM,acc:[.8,.2,.13],flap:[.9,.85,.68],nose:.55,wh:[[2.2,.17]]},
 ask13:{span:16,S:17.5,len:8.18,nw:2.7,ck:.34,W:.37,H:.58,f:'wood',T:[[0,0,1],[.5,.32,.83],[.95,.62,.5],[1,.56,.34]],wl:[0,0],dih:5,flex:.002,cp:[.85,2.75,66],hs:[3,.75],low:1,fh:1.2,wing:CREAM,body:[.8,.16,.13],acc:[.8,.16,.13],flap:[.9,.85,.68],wh:[[2.9,.2]]}
};

function build(g,lo){const M={P:[],N:[],C:[],I:[]},acc=g.acc||RED,wingC=g.wing||WHITE,body=g.body||WHITE,flap=g.flap||FLAP,half=g.span/2,L=g.len,yN=g.nw,A=FUS[g.f||'glass'];
 // chords scaled so that the wing has its real area
 let ar=0;for(let i=0;i<g.T.length-1;i++)ar+=(g.T[i+1][0]-g.T[i][0])*(g.T[i+1][2]+g.T[i][2]);const wh=Math.max(0,g.wl[0]),hx=half-(wh?.2:0),c0=g.S/(ar*hx),zW=(g.hi||.08)*1,
  zAt=x=>zW+x*Math.tan(g.dih*Math.PI/180)+g.flex*x*x;
 // ---- fuselage with the canopy cut into it ----
 const fr=d=>{const t=d/L;return t<g.ck?t/g.ck*.28:.28+(t-g.ck)/(1-g.ck)*.72},[c1,c2,ca,...frames]=g.cp;
 let D=(lo?[0,.02,.05,.1,.2,.3,.42,.56,.76,1]:[0,.006,.02,.045,.08,.13,.19,.25,.31,.37,.43,.5,.6,.72,.86,1]).map(f=>f<.28?f/.28*g.ck*L:(g.ck+(f-.28)/.72*(1-g.ck))*L);
 const cn=lo?5:9,Dc=[];for(let i=0;i<=cn;i++){const d=c1+(c2-c1)*(1-Math.cos(i/cn*Math.PI))/2;if(!frames.some(f=>Math.abs(f-d)<.12))Dc.push(d)}for(const f of frames)Dc.push(f-.05,f+.05);
 D=D.filter(d=>d<c1-.06||d>c2+.06).concat(Dc).sort((a,b)=>a-b);
 const open=d=>d<=c1||d>=c2?0:ca*Math.pow(Math.sin(Math.pow((d-c1)/(c2-c1),.75)*Math.PI),.42)*Math.PI/180,nC=lo?4:6,nB=lo?9:14;
 const R=D.map(d=>{const f=fr(d),w=curve(A,f,1)*g.W,t=curve(A,f,2)*g.H,b=curve(A,f,3)*g.H,zc=t<0||b>0?(t+b)/2:lerp(0,(t+b)/2,.35),a=open(d),pt=q=>[w*Math.sin(q),yN-d,zc+(Math.cos(q)>0?t-zc:zc-b)*Math.cos(q)],r=[];
  for(let j=0;j<=nC;j++)r.push(pt(-a+2*a*j/nC));for(let j=1;j<=nB;j++)r.push(pt(a+(2*Math.PI-2*a)*j/nB));r.a=a;return r});
 const zTop=d=>curve(A,fr(d),2)*g.H,glassC=p=>{const q=Math.max(0,Math.min(1,(p[2]-.12*g.H)/(.88*g.H))),k=q*q*.75;return[lerp(.1,.5,k),lerp(.17,.66,k),lerp(.27,.8,k)]};
 grid(M,R,(i,j)=>{const m=(D[i]+D[i+1])/2;if(j<nC&&!frames.some(f=>Math.abs(f-m)<.05))return glassC;return m<(g.nose||.2)?acc:body});
 // ---- wing, one piece from tip to tip, bent up as in flight ----
 const st=[],xs=new Set(g.T.map(t=>t[0]));if(!lo)for(const x of[.22,.58,.8,.94])if(![...xs].some(y=>Math.abs(y-x)<.05))xs.add(x);
 for(const x of[...xs].sort((a,b)=>a-b)){const X=x*hx,s=Math.atan(Math.tan(g.dih*Math.PI/180)+2*g.flex*X);st.push({p:[X,curve(g.T,x,1),zAt(X)],c:curve(g.T,x,2)*c0,n:[-Math.sin(s),0,Math.cos(s)],t:lerp(.15,.12,x),wl:0})}
 if(g.wl[0]){// the winglet: the tip turns up over a short bend, then runs on, swept back
  const e=st[st.length-1],h=g.wl[0],r=h>0?.16:.1,a0=Math.atan2(-e.n[0],e.n[2]),a1=(h>0?78:-50)*Math.PI/180,k=lo?2:3;let x=e.p[0],z=e.p[2],y=e.p[1],pa=a0;
  for(let i=1;i<=k;i++){const a=lerp(a0,a1,i/k),m=(a+pa)/2,ds=r*Math.abs(a-pa)/1.1;x+=Math.cos(m)*ds;z+=Math.sin(m)*ds;y-=g.wl[1]*.12;pa=a;st.push({p:[x,y,z],c:e.c*lerp(1,.8,i/k),n:[-Math.sin(a),0,Math.cos(a)],t:.11,wl:1})}
  const b=st[st.length-1],H=Math.abs(h)*.8;for(const q of lo?[1]:[.5,1])st.push({p:[x+Math.cos(a1)*H*q,y-g.wl[1]*Math.pow(q,1.25)*.75,z+Math.sin(a1)*H*q],c:b.c*lerp(1,.42,Math.pow(q,1.3)),n:b.n,t:.1,wl:1})}
 const mir=s=>({...s,p:[-s.p[0],s.p[1],s.p[2]],n:[-s.n[0],0,s.n[2]]}),W=[...st.slice(1).reverse().map(mir),st[0],...st.slice(1)];W[st.length-1]={...st[0],n:[0,0,1]};
 // red tips: the winglets, or the last bit of the wing where there are none
 foil(M,W,(i,te)=>{const q=Math.max(Math.abs(W[i].p[0]),Math.abs(W[i+1].p[0]));if(g.wl[0]>0?W[i].wl||W[i+1].wl:q>hx*.96)return acc;return te?flap:wingC},.3,lo);
 // ---- fin and tailplane ----
 const yT=yN-L,zb=zTop(L*.97)-.05,zt=zb+g.fh,fb=g.low?.95:.98,ft=g.low?.55:.62,n=[1,0,0];
 const F=g.low?[{p:[0,yT+fb,zb-.12],c:fb,n,t:.1},{p:[0,yT+fb*.86,zb+g.fh*.45],c:fb*.86,n,t:.1},{p:[0,yT+.62,zb+g.fh*.88],c:.6,n,t:.09},{p:[0,yT+.45,zt],c:.36,n,t:.08}]
  :[{p:[0,yT+fb+.12,zb-.1],c:fb+.12,n,t:.11},{p:[0,yT+fb*.9,zb+.18],c:fb*.92,n,t:.11},{p:[0,yT+ft-.03,zt],c:ft,n,t:.11}];
 foil(M,F,(i,te)=>te?(g.low?acc:flap):g.low?body:WHITE,0,lo);
 const zs=g.low?zb+.02:zt+.01,[sp,hc]=g.hs,sw=g.hsw||.1,yS=g.low?yT+fb+hc*.55:yT+ft+.03,up=[0,0,1],hw=g.low?wingC:WHITE;
 const Q=[{p:[0,yS,zs],c:hc,n:up,t:.11},{p:[sp*.36,yS-sw*.55,zs],c:hc*.76,n:up,t:.1},{p:[sp*.47,yS-sw*1.05,zs-(g.hsd||0)*.25],c:hc*.56,n:up,t:.1},{p:[sp*.5,yS-sw*1.5,zs-(g.hsd||0)],c:hc*.36,n:up,t:.08}],HS=[...Q.slice(1).reverse().map(mir),...Q];
 foil(M,HS,(i,te)=>te?flap:hw,0,lo);
 // fixed wheels, half in the fuselage
 if(!lo)for(const[d,r]of g.wh||[]){const f=fr(d),z=curve(A,f,3)*g.H+r*.35,R2=[];for(let i=0;i<=4;i++){const a=i/4*Math.PI,q=[];for(let j=0;j<=10;j++){const b=j/10*2*Math.PI;q.push([.06*Math.cos(a),yN-d+r*Math.sin(a)**.4*Math.cos(b),z+r*Math.sin(a)**.4*Math.sin(b)])}R2.push(q)}grid(M,R2,()=>DARK)}
 return{attributes:{POSITION:{value:new Float32Array(M.P),size:3},NORMAL:{value:new Float32Array(M.N),size:3},COLOR_0:{value:new Float32Array(M.C),size:3}},indices:new Uint32Array(M.I)}}

// which model for which type name (OGN / FlarmNet spelling): [name, model, span, length]; span and length stretch a sister type
const MAP=[
 [/twin ?shark|304 ?TS/i,'twinshark'],[/arcus/i,'arcus'],[/duo ?discus/i,'duo'],[/janus/i,'duo',18.2,8.62],[/AS[GH]?[- ]?32/i,'asg32'],
 [/DG[- ]?(1000|1001|500|505)/i,'dg1000'],[/ASK?[- ]?21/i,'ask21'],[/twin ?(astir|ii)|G[- ]?103/i,'ask21',17.5,8.18],[/perkoz|SZD[- ]?54/i,'ask21',17.5,8.4],[/puchacz|SZD[- ]?50/i,'ask21',16.7,8.4],[/PW[- ]?6/i,'ask21',16,7.85],[/marianne/i,'ask21',18.5,9],[/alliance|SF[- ]?34/i,'ask21',15.8,7.5],[/IS[- ]?28|calif/i,'ask21',17,8.45],
 [/ASH?[- ]?(25|30)/i,'ash25'],[/EB ?2[89]/i,'ash25',28.3,9],[/nimbus[- ]?[34] ?D/i,'ash25',26,8.6],[/nimbus[- ]?[34]/i,'ash25',26,7.8],[/quintus|concordia/i,'ash25',23,7.8],[/ASW[- ]?22/i,'ash25',25,8.1],[/stemme/i,'ash25',23,8.42],
 [/JS[- ]?3.*15/i,'js3',15],[/JS[- ]?3|JS[- ]?2|rapture/i,'js3'],[/JS[- ]?5|rey/i,'js1',24,7.8],[/JS[- ]?1.*21|JS[- ]?1 ?C$/i,'js1',21],[/JS[- ]?[14]|revelation|rengeti/i,'js1'],
 [/ventus[- ]?3/i,'ventus3'],[/ventus[- ]?2/i,'discus2',18,6.8],[/discus[- ]?2/i,'discus2'],[/discus/i,'discus'],[/ventus/i,'std',16.6,6.6],
 [/LS[- ]?8.*18/i,'ls8',18],[/LS[- ]?8/i,'ls8'],[/LS[- ]?10|LS[- ]?6.*18/i,'asg29',18,6.75],
 [/304 ?[ECM]?S\b|shark/i,'asg29',18,6.79],[/AS[GHW]?[- ]?(26|29|31|33|34|28.*18)/i,'asg29'],[/DG[- ]?80|antares|LAK[- ]?(17|19)/i,'asg29',18,6.8],[/ASW[- ]?2[78]/i,'asg29',15,6.55],
 [/ASK[- ]?13|K[- ]?13\b|K(a|A)?[- ]?[27]\b|bergfalke|bocian|SZD[- ]?9|rh.nlerche/i,'ask13'],[/blanik|L[- ]?13|L[- ]?23|SGS ?2|2-33/i,'ask13',16.2,8.4],[/K(a|A)?[- ]?[68]\b|K(a|A)?[- ]?6|spatz|zugvogel|skylark|1-26|oldtimer|swallow|gobe/i,'ka8'],
 [/kestrel|LAK[- ]?12|^nimbus|jantar ?2|SZD[- ]?42|ASW[- ]?(12|17)/i,'asg29',20,7],[/PW[- ]?5/i,'std',13.4,6.2],[/.?LAK|silent|apis|DG[- ]?400|ASW[- ]?20.*L/i,'std',16.6,6.8],
 [/LS[- ]?\d|ASW|ASK|DG[- ]?\d|astir|cirrus|libelle|pegase|SZD|jantar|junior|hornet|mosquito|PIK|pilatus ?B4|B4\b|VSO|orlik|phoebus|glasfl|304|mini ?nimbus|H[- ]?\d|pirat|cobra|salto|vega|fox|acro|elfe|SHK|marabu|club/i,'std']];
const CACHE=new Map(),MESH={};
window.GL3D={types:G,
 // the model for a type name: m = mesh key, kx / ky = how much wider / longer than the model, half = half span in metres
 of(name){name=name||'';let r=CACHE.get(name);if(r)return r;const h=name&&MAP.find(x=>x[0].test(name)),k=h?h[1]:'asg29',g=G[k],s=h&&h[2]||g.span,l=h&&h[3]||g.len;r={m:k,kx:s/g.span,ky:l/g.len,half:s/2,known:!!h};CACHE.set(name,r);return r},
 mesh(k,lo){const id=k+(lo?'-':'');return MESH[id]||(MESH[id]=build(G[k],lo))}};
})();
