// Blessures : noms des os, découpe des fractures, scénarios cliniques. Sans DOM ni WebGL.
// Coordonnées en mm, corps debout au repos, côté gauche ; le droit est en miroir (x → −x).
import * as THREE from 'three';
import{BONES,ix,islands,weigh,N}from'./physique.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),mm=a=>V(...a).divideScalar(1000);

/* ---- nom de chaque os, reconnu au centre de son morceau de maillage ---- */
const PAIR=(n,[x,y,z])=>[[n+' gauche',[x,y,z]],[n+' droit',[-x,y,z]]],NM={
skull:[...PAIR('Os pariétal',[26,1672,-49]),['Os frontal',[2,1640,37]],['Os occipital',[1,1601,-76]],['Os sphénoïde',[0,1594,16]],...PAIR('Os temporal',[51,1593,-17]),['Os ethmoïde',[0,1591,42]],...PAIR('Os zygomatique',[46,1585,44]),['Vomer',[0,1573,34]],...PAIR('Cornet nasal inférieur',[11,1570,53]),...PAIR('Os palatin',[13,1569,30]),...PAIR('Maxillaire',[17,1560,57]),...PAIR('Os nasal',[3,1596,78])],
forearm:[['Ulna',[220,1036,-20]],['Radius',[248,996,-7]]],lower_leg:[['Tibia',[73,286,-21]],['Fibula',[102,250,-39]]],
pelvis:[['Sacrum',[0,945,-73]],['Os coxal gauche',[70,920,-28]],['Os coxal droit',[-68,922,-28]]],sternum:[['Manubrium sternal',[0,1373,57]],['Corps du sternum',[3,1298,94]]],
hand:[['Scaphoïde',[262,883,18]],['Lunatum',[247,880,19]],['Trapèze (carpe)',[273,875,27]],['Pisiforme',[236,874,31]],['Triquetrum',[239,873,21]],['Capitatum',[256,869,19]],['Trapézoïde',[268,867,20]],['Hamatum',[246,867,20]],
 ...[[292,857,38],[278,834,29],[262,836,25],[249,839,26],[237,838,31]].map((c,i)=>[(i?i+1+'e':'1er')+' métacarpien',c]),['Phalange proximale du pouce',[310,827,54]],['Phalange distale du pouce',[318,809,65]],
 ...[['index',[294,784,45],[302,759,61],[307,747,77]],['majeur',[269,780,51],[274,756,68],[277,739,85]],['annulaire',[248,787,49],[250,762,67],[250,747,86]],['auriculaire',[229,800,48],[226,775,64],[223,761,76]]].flatMap(([d,...p])=>p.map((c,i)=>[['Phalange proximale','Phalange intermédiaire','Phalange distale'][i]+(/^[ai]/.test(d)?' de l’':' du ')+d,c]))],
foot:[['Talus',[72,62,-21]],['Calcanéus',[75,39,-37]],['Naviculaire',[78,59,6]],['Cunéiforme médial',[82,50,26]],['Cunéiforme intermédiaire',[91,54,20]],['Cunéiforme latéral',[99,49,13]],['Cuboïde',[99,41,-1]],
 ...[[92,30,63],[105,42,42],[116,34,43],[122,29,35],[129,22,23]].map((c,i)=>[(i?i+1+'e':'1er')+' métatarsien',c]),['Sésamoïde médial',[91,14,79]],['Sésamoïde latéral',[99,13,77]],['Phalange proximale de l’hallux',[104,16,101]],['Phalange distale de l’hallux',[115,12,124]],
 ...[[[124,17,96],[133,14,114],[139,11,125]],[[136,15,88],[145,13,104],[152,11,116]],[[145,15,73],[155,13,90],[161,11,98]],[[155,12,61],[163,10,74],[167,10,82]]].flatMap((p,d)=>p.map((c,i)=>[['Phalange proximale','Phalange intermédiaire','Phalange distale'][i]+' du '+(d+2)+'e orteil',c]))],
ribs:[[43,1423,-11],[55,1403,-7],[63,1380,-15],[71,1351,-14],[77,1321,-23],[84,1289,-27],[83,1261,-37],[82,1230,-40],[76,1206,-52],[70,1178,-54],[64,1149,-53],[50,1133,-53]].map((c,i)=>[(i?i+1+'e':'1re')+' côte',c]),
spine_cervical:[['Atlas (C1)',[1,1549,-33]],['Axis (C2)',[0,1531,-32]],...[[-1,1514,-32],[-1,1499,-29],[-1,1484,-27],[2,1469,-28],[0,1457,-33]].map((c,i)=>['Vertèbre C'+(i+3),c])],
spine_thoracic:[[-1,1441,-40],[-1,1425,-45],[0,1403,-56],[-1,1381,-67],[0,1353,-70],[2,1326,-74],[1,1297,-75],[1,1270,-72],[1,1242,-68],[0,1213,-63],[1,1184,-54],[1,1156,-44]].map((c,i)=>['Vertèbre T'+(i+1),c]),
spine_lumbar:[[-2,1126,-36],[-2,1098,-33],[-2,1069,-33],[-1,1043,-37],[-2,1013,-49]].map((c,i)=>['Vertèbre L'+(i+1),c])};
const base=k=>k.replace(/_[lr]$/,''),DISC=/^spine/;
// nom d'un morceau ; '' si aucun os connu n'est assez proche
export const nameOf=(key,c)=>{const s=key.endsWith('_r')?-1:1;let b='',d=.013;for(const[n,p]of NM[base(key)]||[]){const e=Math.hypot(c.x*s-p[0]/1e3,c.y-p[1]/1e3,c.z-p[2]/1e3);if(e<d){d=e;b=n}}return b||(DISC.test(key)?'Disque intervertébral':'')};
export const NAMES=NM;

/* ---- maillage : morceaux connexes, distance, section ---- */
// mesh = {key, pos (x,y,z au repos), idx}
export function split(mesh){if(mesh.comps)return mesh.comps;const{pos,idx}=mesh,r=islands(pos,idx),m=new Map,out=[];for(let i=0;i<idx.length;i+=3){const k=r[idx[i]];let c=m.get(k);if(!c){m.set(k,c={i:out.length,tri:[],c:V(),n:0});out.push(c)}c.tri.push(i)}
 for(let i=0;i<r.length;i++){const c=m.get(r[i]);if(c){c.c.x+=pos[i*3];c.c.y+=pos[i*3+1];c.c.z+=pos[i*3+2];c.n++}}
 for(const c of out){c.c.divideScalar(c.n);c.name=nameOf(mesh.key,c.c)}return mesh.comps=out}
const T=new THREE.Triangle,q=V();
const tri=(mesh,i)=>{T.a.fromArray(mesh.pos,mesh.idx[i]*3);T.b.fromArray(mesh.pos,mesh.idx[i+1]*3);T.c.fromArray(mesh.pos,mesh.idx[i+2]*3);return T};
export function dist(mesh,c,p){let d=9,n=null;for(const i of c.tri){tri(mesh,i);if(Math.min(T.a.y,T.b.y,T.c.y)>p.y+d||Math.max(T.a.y,T.b.y,T.c.y)<p.y-d)continue;const e=T.closestPointToPoint(p,q).distanceTo(p);if(e<d){d=e;n=i}}return{d,i:n}}
export const nearest=(mesh,p)=>{let b=null,d=9;for(const c of split(mesh)){const e=dist(mesh,c,p).d;if(e<d){d=e;b=c}}return b};
// centre et rayon de la section par le plan (p, u), à moins de R de p
export function section(mesh,c,p,u,R){const s=V(),a=V(),b=V(),pts=[];let L=0;for(const i of c.tri){tri(mesh,i);const v=[T.a,T.b,T.c],h=v.map(x=>x.dot(u)-p.dot(u)),o=[];for(let k=0;k<3;k++){const j=(k+1)%3;if(h[k]*h[j]<0)o.push(a.clone().copy(v[k]).lerp(v[j],h[k]/(h[k]-h[j])))}if(o.length<2)continue;b.copy(o[0]).add(o[1]).multiplyScalar(.5);if(b.distanceTo(p)>R)continue;const l=o[0].distanceTo(o[1]);L+=l;s.addScaledVector(b,l);pts.push(b.clone(),l)}
 if(!L)return null;s.divideScalar(L);let r=0;for(let i=0;i<pts.length;i+=2)r+=pts[i].distanceTo(s)*pts[i+1];return{c:s,r:r/L}}
const LONG=/femur|humerus|lower_leg|forearm/;
// axe local de l'os orienté vers la distalité, centre et rayon
export function axis(mesh,c,p){const k=base(mesh.key),big=LONG.test(k),R=big?.05:k==='ribs'?.012:k==='clavicle'?.02:/hand|foot/.test(k)?.016:.03;
 // axe principal des sommets (au voisinage pour une côte, courbe)
 const near=k==='ribs'?.03:9,m=[0,0,0,0,0,0],o=V();let n=0;const seen=new Set,vs=[];for(const i of c.tri)for(let j=0;j<3;j++){const x=mesh.idx[i+j];if(seen.has(x))continue;seen.add(x);const v=V().fromArray(mesh.pos,x*3);if(v.distanceTo(p)<near){vs.push(v);o.add(v);n++}}o.divideScalar(n||1);
 for(const v of vs){v.sub(o);m[0]+=v.x*v.x;m[1]+=v.y*v.y;m[2]+=v.z*v.z;m[3]+=v.x*v.y;m[4]+=v.x*v.z;m[5]+=v.y*v.z}
 let u=V(.3,.8,.5);for(let i=0;i<60;i++)u.set(m[0]*u.x+m[3]*u.y+m[4]*u.z,m[3]*u.x+m[1]*u.y+m[5]*u.z,m[4]*u.x+m[5]*u.y+m[2]*u.z).normalize();
 const h=big?.025:.006;for(let i=0;i<2;i++){const a=section(mesh,c,q.copy(p).addScaledVector(u,h).clone(),u,R),b=section(mesh,c,q.copy(p).addScaledVector(u,-h).clone(),u,R);if(a&&b&&a.c.distanceTo(b.c)>h)u.copy(a.c).sub(b.c).normalize()}
 const s=k==='clavicle'?u.x*(p.x<0?-1:1):/foot|ribs/.test(k)?u.z:-u.y;if(s<0)u.negate();
 const z=section(mesh,c,p,u,R)||{c:p.clone(),r:.008};let lo=9,hi=-9;for(const x of seen){const t=q.fromArray(mesh.pos,x*3).dot(u);lo=Math.min(lo,t);hi=Math.max(hi,t)}
 return{u,c:z.c,r:z.r,t:(z.c.dot(u)-lo)/(hi-lo),long:(hi-lo)/z.r>7}}

/* ---- lésions → coupes ----
 coupe : n,w plan ; n2,w2 second plan ; c,r sphère ; jag dentelure ; pitch pas de spire ; crack simple trait ; mv, rot, deg, about déplacement */
export const TYPES={trans:['transversale','Choc direct ou flexion pure : le trait est perpendiculaire à l’axe de l’os. Assez stable après réduction.'],obl:['oblique','Flexion et compression combinées : trait incliné, qui tend à glisser et à raccourcir le membre.'],spi:['spiroïde','Torsion : le trait s’enroule autour de l’os. Chez le nourrisson ou si le récit ne colle pas, évoquer une maltraitance.'],com:['comminutive','Haute énergie : plus de deux fragments. Instable, avec souvent des parties molles très abîmées.'],fis:['non déplacée (fissure)','Trait simple sans déplacement. Peut passer inaperçue sur la première radiographie.']};
const CARRY=/^(femur|humerus)$/;
const perp=u=>{const p=Math.abs(u.x)<.8?V(1,0,0):V(0,0,1);return p.addScaledVector(u,-p.dot(u)).normalize()};
const cut=o=>({n:V(0,1,0),w:0,n2:V(),w2:9,c:V(),r:9,jag:.0008,pitch:0,e:V(1,0,0),crack:0,mv:V(),rot:V(1,0,0),deg:0,about:null,...o});
// get(clé) rend le maillage ; side = '_l' ou '_r'. Résultat : {parts:[{key,comp,cuts}], fx:[…], sites:[…]}
export function build(lesions,side,get){const f=side==='_r'?-1:1,P=a=>{const v=mm(a);v.x*=f;return v},D=a=>V(a[0]*f,a[1],a[2]),A=a=>V(a[0],a[1]*f,a[2]*f),parts=[],fx=[],sites=[];
 const put=(key,c,cu)=>{let p=parts.find(p=>p.key===key&&p.comp===c);if(!p)parts.push(p={key,comp:c,cuts:[]});p.cuts.push(cu)};
 for(const l of lesions){
  const mv=l.mv?P(l.mv):V(),[rx,ry,rz,deg]=l.rot||[1,0,0,0],rot=A([rx,ry,rz]).normalize(),ab=l.about&&P(l.about);
  if(l.b){const b=ix(l.b+side),i=b<0?ix(l.b):b;fx.push({kids:[i],mv,rot,deg,about:ab||BONES[i].c.clone()});sites.push(BONES[i].c.clone());continue} // luxation : tout le segment se déplace
  const key=get(l.k+side)?l.k+side:l.k,mesh=get(key);if(!mesh){console.warn('os absent',key);continue}
  if(l.ps||l.up){for(const c of l.up?split(mesh).filter(c=>c.c.y*1e3>l.up):l.ps.map(a=>nearest(mesh,P(a)))){put(key,c,cut({whole:1,jag:0,mv,rot,deg,about:ab||c.c.clone()}))}sites.push(l.ps?P(l.ps[0]):V());continue}
  const p=l.world?l.p.clone():P(l.p);
  if(l.t==='fis'){const near=split(mesh).map(c=>[c,dist(mesh,c,p)]).filter(x=>x[1].d<(l.r||20)/1e3),b=near.reduce((a,b)=>b[1].d<a[1].d?b:a,near[0]);if(!b){console.warn('hors de l’os',key);continue}
   const nn=l.n?D(l.n).normalize():(tri(mesh,b[1].i).getNormal(q),V().crossVectors(q,LONG.test(base(key))?axis(mesh,b[0],p).u.clone().cross(q):V(.25,1,.1))).normalize();
   for(const[c]of near)put(key,c,cut({n:nn,w:-nn.dot(p),c:p.clone(),r:(l.r||28)/1e3,jag:.0025,crack:1}));sites.push(p);continue}
  const c=nearest(mesh,l.on?P(l.on):p),a=axis(mesh,c,p),u=l.n?D(l.n).normalize():a.u,at=l.n&&!l.mid?p:a.c,v=perp(u),jag=Math.min(.0018,Math.max(.0005,a.r*.13));
  // déplacement par défaut, à l'échelle de l'os
  const m=l.mv?mv:V().addScaledVector(v,a.r*.7*f).addScaledVector(u,-a.r*.35),R=l.rot?rot:u.clone().cross(v).normalize(),g=l.rot?deg:l.mv?0:7;
  const mk=o=>{const k=cut({n:u,c:at,jag,mv:m,rot:R,deg:g,about:ab||at.clone(),...o});if(!('w'in o))k.w=-k.n.dot(o.at||at);return k};
  if(l.r)put(key,c,mk({c:p.clone(),r:l.r/1e3,w:9,n:V()})); // enfoncement
  else if(l.t==='obl')put(key,c,mk({n:u.clone().addScaledVector(v,.95).normalize()}));
  else if(l.t==='spi')put(key,c,mk({pitch:a.r*(a.long?5:2.5),e:v}));
  else if(l.t==='com'){const h=a.r*.95,up=at.clone().addScaledVector(u,-h),dn=at.clone().addScaledVector(u,h),n1=u.clone().addScaledVector(v,.5).normalize(),n3=u.clone().addScaledVector(v,-.5).normalize(),w=u.clone().cross(v).normalize();
   put(key,c,mk({n:n1,at:up,mv:m.clone().multiplyScalar(.4).addScaledVector(w,a.r*.35),deg:g+6,rot:v}));
   put(key,c,mk({n:n1,at:up,n2:w,w2:-w.dot(at),mv:m.clone().multiplyScalar(.6).addScaledVector(w,-a.r*.4),deg:g+8,rot:w}));
   put(key,c,mk({n:n3,at:dn}))}
  else put(key,c,mk(l.n2?{n2:D(l.n2).normalize(),w2:-D(l.n2).normalize().dot(l.p2?P(l.p2):p)}:{}));
  sites.push(at.clone());
  // la partie du membre située après la fracture suit le fragment distal
  const w=weigh(base(key),at.x,at.y,at.z,new Float32Array(N)),b=w.indexOf(Math.max(...w)),nm=c.name;
  const kids=l.kids?l.kids.map(n=>ix(n+side)):(l.carry??(CARRY.test(base(key))||nm==='Tibia'||nm==='Radius'||b>18&&/hand/.test(key)))?BONES.flatMap((x,i)=>x.p===b&&q.copy(x.c).sub(at).dot(u)>0?[i]:[]):[];
  if(kids.length)fx.push({kids,soft:!l.kids,b,n:a.u.dot(u)>.5?a.u:u,at:at.clone(),wide:Math.max(.006,a.r),mv:m,rot:R,deg:g,about:ab||at.clone(),long:a.long});
  l.info={mesh:key,name:nm,...a}}
 return{parts,fx,sites}}
// matrice d'un déplacement pour une part k (0 réduit, 1 déplacé)
const m1=new THREE.Matrix4;
export const matrix=(o,k,out=new THREE.Matrix4)=>{const a=o.about||V();return out.makeTranslation(a.x+o.mv.x*k,a.y+o.mv.y*k,a.z+o.mv.z*k).multiply(m1.makeRotationAxis(o.rot,o.deg*k*Math.PI/180)).multiply(m1.makeTranslation(-a.x,-a.y,-a.z))};
export const turn=(o,k)=>new THREE.Quaternion().setFromAxisAngle(o.rot,o.deg*k*Math.PI/180);

/* ---- hématome intracrânien : coque entre la table interne et l'encéphale ---- */
export const BRAIN=mm([0,1645,-20]);
export function clot(skull,dir,ang,th,flat){const d=dir.clone().normalize(),a=perp(d),b=d.clone().cross(a),R=14,S=28,ray=new THREE.Ray(BRAIN.clone(),V()),hit=V(),rad=[],dirs=[],tri3=[];
 for(let i=0;i<skull.idx.length;i+=3){tri(skull,i);if(T.a.clone().sub(BRAIN).normalize().dot(d)>Math.cos(ang)-.35)tri3.push([T.a.clone(),T.b.clone(),T.c.clone()])}
 for(let i=0;i<=R;i++)for(let j=0;j<S;j++){const t=ang*i/R,o=j/S*2*Math.PI,v=d.clone().multiplyScalar(Math.cos(t)).addScaledVector(a,Math.sin(t)*Math.cos(o)).addScaledVector(b,Math.sin(t)*Math.sin(o));let e=9;ray.direction.copy(v);for(const x of tri3)if(ray.intersectTriangle(x[0],x[1],x[2],false,hit))e=Math.min(e,hit.distanceTo(BRAIN));dirs.push(v);rad.push(e)}
 const ok=rad.filter(x=>x>.045&&x<.13).sort((x,y)=>x-y),med=ok[ok.length>>1]||.075;for(let i=0;i<rad.length;i++)if(!(rad[i]>.045&&rad[i]<.13))rad[i]=med;
 for(let k=0;k<6;k++){const s=rad.slice();for(let i=1;i<R;i++)for(let j=0;j<S;j++)rad[i*S+j]=(s[i*S+j]*2+s[(i-1)*S+j]+s[(i+1)*S+j]+s[i*S+(j+1)%S]+s[i*S+(j+S-1)%S])/6}
 const pos=[],idx=[];for(const o of[0,1])for(let i=0;i<=R;i++)for(let j=0;j<S;j++){const x=i/R,t=th*(flat?1-x**6:1-x*x),r=rad[i*S+j]-.0008-(o?t:0);const v=dirs[i*S+j];pos.push(BRAIN.x+v.x*r,BRAIN.y+v.y*r,BRAIN.z+v.z*r)}
 const M=(R+1)*S;for(let i=0;i<R;i++)for(let j=0;j<S;j++){const p=i*S+j,r=i*S+(j+1)%S;idx.push(p,p+S,r,r,p+S,r+S,M+p,M+r,M+p+S,M+r,M+r+S,M+p+S)}
 return{pos:new Float32Array(pos),idx}}
