// Corps articulé : centres, amplitudes, masses, poids de peau et dynamique. Sans DOM ni WebGL.
// Repère : mètres, Y vers le haut, Z vers l'avant, X vers la gauche du corps. Bassin fixe.
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),ss=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)},clamp=(x,a,b)=>x<a?a:x>b?b:x;
const G=9.81,BODY=75; // kg
const X=[1,0,0],nX=[-1,0,0],Y=[0,1,0],nY=[0,-1,0],Z=[0,0,1],nZ=[0,0,-1];
// nom | parent | centre | masse (fraction du corps, tables de Winter) | centre de masse
// degrés de liberté : [clé, axe, min°, max°, raideur passive, articulation, sens +, sens −]
const TRUNK=[
['pelvis',-1,[0,.93,-.03],0,[0,.93,0],[]],
['lumbar',0,[0,1,-.03],.139,[0,1.08,0],[['flex',X,-20,45,30,'Lombaires','flexion','extension'],['side',nZ,-20,20,30,'Lombaires','inclinaison gauche','inclinaison droite'],['twist',Y,-10,10,30,'Lombaires','rotation gauche','rotation droite']]],
['thorax',1,[0,1.155,-.03],.216,[0,1.3,0],[['flex',X,-15,30,30,'Thorax','flexion','extension'],['side',nZ,-20,20,30,'Thorax','inclinaison gauche','inclinaison droite'],['twist',Y,-30,30,30,'Thorax','rotation gauche','rotation droite']]],
['neck',2,[0,1.445,-.03],.02,[0,1.5,-.01],[['flex',X,-35,35,40,'Cou','flexion','extension'],['side',nZ,-30,30,40,'Cou','inclinaison gauche','inclinaison droite'],['twist',Y,-40,40,40,'Cou','rotation gauche','rotation droite']]],
['head',3,[0,1.555,-.03],.061,[0,1.63,0],[['flex',X,-20,20,40,'Tête','flexion','extension'],['side',nZ,-10,10,40,'Tête','inclinaison gauche','inclinaison droite'],['twist',Y,-35,35,40,'Tête','rotation gauche','rotation droite']]]];
const LIMB=[ // côté gauche ; le droit est en miroir
['girdle','thorax',[.02,1.41,.03],0,[.1,1.4,-.02],[]],
['uarm','girdle',[.155,1.388,-.02],.028,[.179,1.27,-.025],[['flex',nX,-45,145,.6,'Épaule','flexion','extension'],['abd',Z,0,125,.6,'Épaule','abduction','adduction'],['rot',nY,-40,60,25,'Épaule','rotation interne','rotation externe']]],
['farm','uarm',[.211,1.118,-.03],.016,[.229,1.02,-.01],[['flex',nX,0,145,.6,'Coude','flexion','extension']]],
['hand','farm',[.254,.888,.015],.0036,[.262,.835,.03],[['flex',nX,-65,75,40,'Poignet','flexion','extension']]],
['thigh','pelvis',[.081,.893,-.022],.1,[.078,.706,-.022],[['flex',nX,-20,120,.6,'Hanche','flexion','extension'],['abd',Z,-15,45,2,'Hanche','abduction','adduction'],['rot',nY,-40,35,25,'Hanche','rotation interne','rotation externe']]],
['shank','thigh',[.073,.462,-.026],.0465,[.077,.293,-.026],[['flex',X,0,140,.6,'Genou','flexion','extension']]],
['foot','shank',[.079,.072,-.03],.0145,[.1,.035,.03],[['flex',nX,-45,20,60,'Cheville','flexion dorsale','pointe de pied'],['inv',[.2,-.45,-.87],-15,30,60,'Arrière-pied','inversion','éversion']]]];
export const BONES=[],DOF={},DOFS=[];
const add=(name,parent,c,m,com,dofs,side,mir)=>{const b=BONES.length,f=mir?-1:1,p=typeof parent==='number'?parent:BONES.findIndex(o=>o.name===parent+(parent==='thorax'||parent==='pelvis'?'':side));
 BONES.push({name:name+side,p,c:V(c[0]*f,c[1],c[2]),m:m*BODY,g:V(com[0]*f,com[1],com[2]),dofs:[],sub:[]});
 for(const[k,a,min,max,stiff,j,pos,neg]of dofs){const d={id:name+side+'.'+k,b,k,a:V(a[0],a[1]*f,a[2]*f),min:min*Math.PI/180,max:max*Math.PI/180,stiff,j,pos,neg,side,q:0,v:0,act:0,held:false,w:V(),o:V(),J:V(),I:1};BONES[b].dofs.push(d);DOFS.push(d);DOF[d.id]=d}};
for(const r of TRUNK)add(...r,'',false);for(const s of['_l','_r'])for(const r of LIMB)add(...r,s,s==='_r');
// doigts : centres relevés entre les phalanges du modèle (mm, main gauche) ; base, articulations, bout
const DIGITS=[['pouce','Pouce',[275,872,29],[306,842,46],[315,818,60],[323,798,71]],['index','Index',[269,864,22],[288,798,37],[300,766,54],[306,751,71],[308,741,86]],['majeur','Majeur',[259,863,16],[267,800,38],[273,764,61],[277,742,78],[277,733,94]],['annulaire','Annulaire',[249,862,19],[248,804,37],[249,769,59],[251,749,78],[251,744,93]],['auriculaire','Auriculaire',[242,864,24],[230,811,40],[227,783,57],[224,766,69],[223,756,82]]].map(([n,j,...p])=>({n,j,p:p.map(q=>V(...q).divideScalar(1000)),b:[]}));
// amplitudes usuelles [min, max] ; la main du modèle est déjà un peu fléchie, on compte depuis cette pose
const RANGE={pouce:[[-15,30],[0,55],[-10,75]],doigt:[[-20,90],[0,100],[-5,75]]},PH=['base','2e phalange','3e phalange'];
export const FINGERS=n=>DIGITS.flatMap(d=>[1,2,3].map(i=>d.n+i+n));
for(const s of['_l','_r'])for(const d of DIGITS){const th=d.n==='pouce',first=th?0:1;for(let i=0;i<3;i++){
 const c=d.p[first+i],e=d.p[first+i+1],t=e.clone().sub(c).normalize(),m=th?V(-1,0,.3):V(0,0,1),a=t.clone().cross(m).normalize(),prev=first+i?c.clone().sub(d.p[first+i-1]).normalize():t,r0=th&&!i?0:Math.asin(clamp(prev.clone().cross(t).dot(a),-1,1))*180/Math.PI,[lo,hi]=(RANGE[d.n]||RANGE.doigt)[i];
 const dofs=[['flex',a.toArray(),Math.min(0,lo-r0),hi-r0,250,d.j,'flexion, '+PH[i],'extension, '+PH[i]]];
 if(!i){const w=th?t.clone().cross(V(0,0,1)):V(0,0,1);dofs.push(['ecart',w.normalize().toArray(),th?-10:-12,th?45:12,250,d.j,th?'opposition':d.n==='annulaire'||d.n==='auriculaire'?'rapproché':'écarté',th?'retour dans le plan':d.n==='annulaire'||d.n==='auriculaire'?'écarté':'rapproché'])}
 add(d.n+(i+1),i?d.n+i:'hand',c.toArray(),.00016,c.clone().add(e).multiplyScalar(.5).toArray(),dofs,s,s==='_r');DOF[d.n+(i+1)+s+'.flex'].r0=r0*Math.PI/180;if(i===2&&!th)DOF[d.n+3+s+'.flex'].tie=DOF[d.n+2+s+'.flex'];if(s==='_l')d.b.push(BONES.length-1);else(d.br??=[]).push(BONES.length-1)}
 d.f=d.p.slice(first,-1).map((c,i)=>({c,u:d.p[first+i+1].clone().sub(c).normalize().add(first+i?c.clone().sub(d.p[first+i-1]).normalize():V()).normalize()}))}
// orteils : articulation à la base (mm, pied gauche) ; le gros orteil à part, les quatre autres ensemble
const TOES=[[[98,16,88],[121,11,134]],[[118,17,85],[143,9,131]],[[130,16,77],[155,9,122]],[[139,16,66],[161,9,106]],[[148,14,52],[168,10,84]]].map(([a,b])=>{const c=V(...a).divideScalar(1000),e=V(...b).divideScalar(1000);return{c,e,u:e.clone().sub(c).normalize()}}),TI={};
for(const s of['_l','_r']){TI[s]=[];for(const[n,j,t,c]of[['hallux','Gros orteil',TOES[0],TOES[0].c],['orteils','Petits orteils',TOES[2],TOES[2].c]]){const ax=n==='hallux'?[t.u.z,0,-t.u.x]:V().copy(TOES[4].c).sub(TOES[1].c).setY(0).normalize().toArray();
 add(n,'foot',c.toArray(),.0004,c.clone().add(t.e).multiplyScalar(.5).toArray(),[['flex',ax,-60,35,250,j,'flexion','extension']],s,s==='_r');TI[s].push(BONES.length-1)}
 add('genou','thigh',[.073,.462,-.026],0,[.073,.462,-.026],[],s,s==='_r');TI[s].push(BONES.length-1)} // porte la rotule et le devant du genou
export const N=BONES.length,ix=n=>BONES.findIndex(b=>b.name===n);
// les charnières (coude, poignet) sont perpendiculaires à l'os qui précède
for(const s of['_l','_r'])for(const n of['farm','hand']){const b=BONES[ix(n+s)],u=b.c.clone().sub(BONES[b.p].c).normalize(),d=b.dofs[0];d.a.addScaledVector(u,-d.a.dot(u)).normalize()}
BONES.forEach((b,i)=>{for(let p=i;p>=0;p=BONES[p].p)BONES[p].sub.push(i)});

// os principal d'un petit os : main, pied ou jambe
export const root=i=>{const n=BONES[i].name,s=n.slice(-2);return i<19?i:n.startsWith('genou')?ix('shank'+s):/hallux|orteils/.test(n)?ix('foot'+s):ix('hand'+s)};

/* ---- poids de peau ---- */
const RIGID={head:'skull mandible teeth brain cerebellum brainstem eye pituitary salivary_glands head_muscles tongue n_optic n_facial n_trigeminal',thorax:'ribs sternum costal_cart intercostals heart lung thymus coronary_arteries bronchi diaphragm pulmonary_vessels n_intercostal',pelvis:'pelvis pelvic_floor prostate bladder reproductive appendix ln_pelvis',girdle:'scapula clavicle',uarm:'humerus',farm:'forearm',hand:'hand',thigh:'femur',shank:'lower_leg',foot:'foot'};
const RB={};for(const b in RIGID)for(const k of RIGID[b].split(' '))RB[k]=b;
const ARM=/_arm$|arm_muscles|hand_muscles|deltoid|rotator|n_(brachial|musculocut|ulnar|axillary|radial|median)/,LEG=/_leg$|calf|shin|quad|hamst|adduct|glute|foot_|iliopsoas|_pelvis$|n_(femoral|obturator|sciatic|fibular|tibial|sacral|lumbar)/,BOTH=/chest|back_m|shoulder|trapez/;
const S=BONES[ix('uarm_l')].c,E=BONES[ix('farm_l')].c,H=BONES[ix('hand_l')].c,uE=H.clone().sub(S).normalize(),uH=V(.263,.76,.07).sub(E).normalize();
const L0=ix('girdle_l'),R0=ix('girdle_r');
const seg=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy+(p.z-a.z)*dz)/(dx*dx+dy*dy+dz*dz),0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy,p.z-a.z-t*dz)},hp=V();
// répartit w entre la paume et les phalanges du doigt le plus proche (les deux plus proches à la commissure) ; hard = os
function fingers(W,o,ax,y,z,w,hard){hp.set(ax,y,z);let a=null,b=null,da=9,db=9;for(const d of DIGITS){let m=9;for(let i=1;i<d.p.length;i++)m=Math.min(m,seg(hp,d.p[i-1],d.p[i]));if(m<da){b=a;db=da;a=d;da=m}else if(m<db){b=d;db=m}}
 const t=hard?1:.5+.5*Math.min(1,(db-da)/(a===DIGITS[0]||b===DIGITS[0]?.012:.003));
 for(const[d,q]of[[a,w*t],[b,w*(1-t)]]){if(q<=0)continue;const k=o===R0?d.br:d.b;let r=q;for(let i=2;i>=0;i--){const f=d.f[i],h=hard?.0005:i?.005:d===DIGITS[0]?.012:.009,s=ss(-h,h,(ax-f.c.x)*f.u.x+(y-f.c.y)*f.u.y+(z-f.c.z)*f.u.z);W[k[i]]+=r*s;r*=1-s}W[o+3]+=r}}
const T=o=>TI[o===R0?'_r':'_l'];
function toes(W,o,ax,y,z,w,h){let f=0,m=9,b=null;if(z>.04&&y<.07){hp.set(ax,y,z);for(const t of TOES){const d=seg(hp,t.c,t.e);if(d<m){m=d;b=t}}f=w*ss(-h,h,(ax-b.c.x)*b.u.x+(y-b.c.y)*b.u.y+(z-b.c.z)*b.u.z);W[T(o)[b===TOES[0]?0:1]]+=f}W[o+6]+=w-f}
// remplit W[os] pour un point au repos ; k = clé de la structure sans _l/_r
export function weigh(k,x,y,z,W){W.fill(0);const o=x<0?R0:L0,ax=Math.abs(x),rb=RB[k];
 if(rb==='foot'){toes(W,o,ax,y,z,1,.0005);return W}
 if(rb==='hand'){fingers(W,o,ax,y,z,1,true);return W}
 if(rb){W[/head|thorax|pelvis/.test(rb)?ix(rb):o+['girdle','uarm','farm','hand','thigh','shank','foot'].indexOf(rb)]=1;return W}
 if(k==='patella'){W[T(o)[2]]=1;return W}
 const arm=ARM.test(k),leg=!arm&&(k==='skin'||LEG.test(k)),mix=k==='skin'||BOTH.test(k);let r=1;
 if(arm||mix){const xb=.19-.17*clamp(y-.95,0,.36),h=.006+.034*ss(1.18,1.34,y),A=y<.7?0:ss(-h,h,ax-xb+(arm&&y<1.3?.02:0))*(1-ss(1.45,1.5,y));
  if(A>0){const el=ss(-.04,.04,(ax-E.x)*uE.x+(y-E.y)*uE.y+(z-E.z)*uE.z),wr=ss(-.02,.02,(ax-H.x)*uH.x+(y-H.y)*uH.y+(z-H.z)*uH.z);W[o+1]=A*(1-el);W[o+2]=A*el*(1-wr);if(wr>0)fingers(W,o,ax,y,z,A*el*wr)}
  r=1-A;const g=r*ss(.03,.13,ax)*ss(1.22,1.36,y)*(1-ss(1.45,1.5,y));W[o]=g;r-=g}
 if(leg&&r>0){const l=r*ss(-.05,.05,(.8+.88*ax-y)*.75)*(1-(1-ss(.025,.05,ax))*ss(0,.04,y-.8+.06*ss(.03,.06,z)));
  if(l>0){const kn=ss(-.05,.05,.462-y),an=y<.17?ss(-.025,.025,.075-y+.6*(z+.03)):0;const v=1-kn;W[o+4]=l*v*v;W[T(o)[2]]=2*l*v*kn;W[o+5]=l*kn*kn*(1-an);if(an>0)toes(W,o,ax,y,z,l*kn*kn*an,.006);r-=l}}
 if(r>0){const a=ss(.93,1.07,y),b=ss(1.08,1.22,y),c=ss(1.41,1.49,y),h=ss(-.03,.03,y-1.545+.9*Math.max(0,z+.01));W[0]+=r*(1-a);W[1]+=r*a*(1-b);W[2]+=r*b*(1-c);W[3]+=r*c*(1-h);W[4]+=r*c*h}
 return W}
// fléchisseurs devant (+), extenseurs derrière (−) pour les groupes qui mêlent les deux
export const front=(k,y,z)=>k==='upper_arm_muscles'?ss(-.01,.01,z+.026)*2-1:k==='forearm_muscles'?ss(-.01,.01,z-(-.03+(1.118-y)*.196))*2-1:1;

// part charnue : 0 sur les tendons, qui ne gonflent pas
export const flesh=(k,y)=>k==='forearm_muscles'?ss(.91,1,y):k==='calf'||k==='shin_muscles'?ss(.1,.2,y):k==='hand_muscles'?.2*ss(.79,.82,y):1;

/* ---- muscles : [degré, sens, part] ; f = faisceau avant, b = arrière ---- */
const sp=(k,s,w=1)=>['lumbar.'+k,'thorax.'+k].map(i=>[i,s,w]);
const dg=(s,j,k,w,h='flex')=>DIGITS.slice(1).map(d=>[d.n+j+s+'.'+h,k,w]);
const MUS=s=>({iliopsoas:{f:[['thigh'+s+'.flex',1,1]]},
 upper_arm_muscles:{f:[['farm'+s+'.flex',1,1]],b:[['farm'+s+'.flex',-1,1]]},forearm_muscles:{f:[['hand'+s+'.flex',1,1],...dg(s,2,1,.9),...dg(s,3,1,.9),...dg(s,1,1,.5),['pouce3'+s+'.flex',1,.8]],b:[['hand'+s+'.flex',-1,1],...dg(s,1,-1,.9),...dg(s,2,-1,.6)]},hand_muscles:{f:[...dg(s,1,1,.8),...dg(s,1,1,.6,'ecart'),...dg(s,1,-1,.6,'ecart'),['pouce1'+s+'.flex',1,.9],['pouce1'+s+'.ecart',1,1],['pouce2'+s+'.flex',1,.8]]},deltoid:{f:[['uarm'+s+'.abd',1,1],['uarm'+s+'.flex',1,.7]]},chest_muscles:{f:[['uarm'+s+'.flex',1,.5],['uarm'+s+'.abd',-1,.6],['uarm'+s+'.rot',1,.6]]},rotator_cuff:{f:[['uarm'+s+'.abd',1,.6],['uarm'+s+'.rot',-1,.8]]},shoulder_muscles:{f:[['uarm'+s+'.flex',1,.5],['uarm'+s+'.abd',1,.5]]},trapezius:{f:[['uarm'+s+'.abd',1,.6],['neck.flex',-1,.7]]},
 back_muscles:{f:[...sp('flex',-1),...sp('side',s==='_l'?1:-1,.7)]},neck_muscles:{f:[['neck.flex',1,.7],['head.flex',1,.4],['neck.side',s==='_l'?1:-1,.8],['neck.twist',s==='_l'?-1:1,.7]]}});
// jambe : un faisceau par muscle, reconnu au centre de son morceau de maillage (mm, côté gauche)
const LEGS=s=>{const h='thigh'+s+'.',k='shank'+s+'.flex',f='foot'+s+'.',H='hallux'+s+'.flex',O='orteils'+s+'.flex';return{
quadriceps:[['Droit fémoral',[[98,650,7]],[k,-1,1],[h+'flex',1,.6]],['Vaste latéral',[[113,583,-1]],[k,-1,1]],['Vaste intermédiaire',[[104,639,-1]],[k,-1,.9]],['Vaste médial',[[84,610,7]],[k,-1,1]],['Sartorius',[[95,716,18]],[h+'flex',1,.6],[h+'abd',1,.4],[k,1,.3]]],
hamstrings:[['Semi-membraneux',[[44,679,-40]],[k,1,1],[h+'flex',-1,.7]],['Semi-tendineux',[[59,522,-25]],[k,1,1],[h+'flex',-1,.7]],['Biceps fémoral, chef long',[[101,555,-48]],[k,1,1],[h+'flex',-1,.7]],['Biceps fémoral, chef court',[[103,593,-26]],[k,1,1]]],
calf:[['Gastrocnémien latéral',[[99,424,-44]],[f+'flex',-1,1],[k,1,.3]],['Gastrocnémien médial',[[53,410,-37],[60,257,-50]],[f+'flex',-1,1],[k,1,.3]],['Soléaire',[[94,374,-41]],[f+'flex',-1,1]],['Poplité',[[80,410,-25]],[k,1,.3]],['Tibial postérieur',[[76,97,5]],[f+'inv',1,1],[f+'flex',-1,.4]],['Long fléchisseur des orteils',[[113,71,41]],[O,1,1]],['Long fléchisseur de l’hallux',[[96,197,-18]],[H,1,1]],['Tendon calcanéen',[[61,121,-64]]]],
shin_muscles:[['Tibial antérieur',[[86,176,17],[76,45,46]],[f+'flex',1,1],[f+'inv',1,.5]],['Long extenseur des orteils',[[125,180,37],[131,23,86]],[O,-1,1],[f+'flex',1,.7]],['Long extenseur de l’hallux',[[99,167,2]],[H,-1,1],[f+'flex',1,.5]],['Muscles fibulaires',[[99,172,-24],[103,154,-36],[108,69,-14],[102,226,-50]],[f+'inv',-1,1],[f+'flex',-1,.3]]],
adductors:[['Adducteurs et pectiné',[[50,851,14],[96,763,-23],[88,761,-9],[63,752,11],[76,634,-19]],[h+'abd',-1,1]],['Gracile',[[51,516,0],[68,362,-4]],[h+'abd',-1,.8],[k,1,.3]]],
gluteal:[['Grand fessier',[[105,885,-64]],[h+'flex',-1,1],[h+'rot',-1,.5]],['Moyen et petit fessiers',[[113,966,-44],[111,942,-30]],[h+'abd',1,1]],['Tenseur du fascia lata',[[150,906,4]],[h+'flex',1,.5],[h+'abd',1,.5],[h+'rot',1,.5]],['Rotateurs profonds de la hanche',[[52,929,-67],[70,891,-55],[47,882,-11],[70,866,-63],[49,857,-22],[116,852,-52]],[h+'rot',-1,.9]],['Tractus ilio-tibial',[[117,627,-9]]]],
foot_muscles:[['Muscles du pied',[[100,25,30]],[O,1,.8],[H,1,.8]]]}};
const SPLIT={upper_arm_muscles:['Biceps et brachial','Triceps'],forearm_muscles:['Fléchisseurs du poignet et des doigts','Extenseurs du poignet et des doigts']};
// MUSCLES[structure] = [{name, t: termes, at: centres, bi: longueur additionnée sur ses articulations}]
export const MUSCLES={};for(const s of['_l','_r']){const m=MUS(s),l=LEGS(s);for(const k in m)MUSCLES[k+s]=['f','b'].filter(f=>m[k][f]).map((f,i)=>({name:SPLIT[k]?.[i],t:m[k][f]}));for(const k in l)MUSCLES[k+s]=l[k].map(([name,at,...t])=>({name,at,t,bi:true}))}
MUSCLES.abdominal_muscles=[{t:[...sp('flex',1),...sp('twist',1,.6),...sp('twist',-1,.6)]}];
// travail (0..1) et longueur (− raccourci, + étiré) d'un faisceau
export const off=new Set; // muscles privés de leur nerf
export const read=m=>{let act=0,len=0;for(const[i,s,w]of m.t){const d=DOF[i],r=d.q/(d.q>0?d.max:-d.min||1),l=-r*s*w;if(!off.has(m))act=Math.max(act,d.act*s*w);if(m.bi)len+=l;else if(Math.abs(l)>Math.abs(len))len=l}return{act:clamp(act,0,1),len:clamp(len,-1,1)}};
export const bundles=[];for(const k in MUSCLES)for(const m of MUSCLES[k])if(m.t.length)bundles.push({key:k,base:k.replace(/_[lr]$/,''),name:m.name,m});
// morceau connexe de chaque sommet (indice d'un sommet représentant)
export function islands(pos,idx){const n=pos.length/3;
 const f=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(f[i]!==i)i=f[i]=f[f[i]];return i},weld=new Map; // morceaux connexes, sommets confondus soudés
 for(let i=0;i<n;i++){const k=Math.round(pos[i*3]*2e4)+','+Math.round(pos[i*3+1]*2e4)+','+Math.round(pos[i*3+2]*2e4),j=weld.get(k);if(j===undefined)weld.set(k,i);else f[find(i)]=find(j)}
 for(let i=0;i<idx.length;i+=3){f[find(idx[i])]=find(idx[i+1]);f[find(idx[i+1])]=find(idx[i+2])}
 for(let i=0;i<n;i++)f[i]=find(i);return f}
// numéro de faisceau de chaque sommet ; pos = x,y,z au repos, idx = triangles
export function parts(key,pos,idx){const M=MUSCLES[key],n=pos.length/3,out=new Uint8Array(n),base=key.replace(/_[lr]$/,'');if(M.length<2)return out;
 if(!M[0].at){for(let i=0;i<n;i++)out[i]=front(base,pos[i*3+1],pos[i*3+2])<0?1:0;return out}
 const r=islands(pos,idx);
 const c=new Map;for(let i=0;i<n;i++){const k=r[i];let a=c.get(k);if(!a)c.set(k,a=[0,0,0,0]);a[0]+=Math.abs(pos[i*3]);a[1]+=pos[i*3+1];a[2]+=pos[i*3+2];a[3]++}
 for(const a of c.values()){let d=1e9;M.forEach((m,i)=>{for(const p of m.at){const e=Math.hypot(a[0]/a[3]*1e3-p[0],a[1]/a[3]*1e3-p[1],a[2]/a[3]*1e3-p[2]);if(e<d){d=e;a[4]=i}}})}
 for(let i=0;i<n;i++)out[i]=c.get(r[i])[4];return out}

/* ---- dynamique : inertie diagonale par articulation, Euler semi-implicite ---- */
// shortcut: couplages d'inertie entre segments ignorés, à remplacer par Featherstone si l'on veut des valeurs mesurables
const P=BONES.map(b=>b.c.clone()),Q=BONES.map(()=>new THREE.Quaternion),C=BONES.map(b=>b.g.clone()),Cv=BONES.map(()=>V()),Co=BONES.map(b=>b.g.clone());
export const lag=BONES.map(()=>V()),lagV=BONES.map(()=>V());
export const lagRest=BONES.map(()=>V()); // le même retard, ramené dans la pose de repos
export const pose={P,Q};
const t1=V(),t2=V(),qa=new THREE.Quaternion,down=V(0,-1,0);
export const FX=[]; // FX[os] = {F, R} : déplacement dû à une fracture ou une luxation en amont
export function kin(){for(let i=0;i<N;i++){const b=BONES[i];
  if(b.p<0){P[i].copy(b.c);Q[i].identity();C[i].copy(b.g);continue}
  const x=FX[i];Q[i].copy(Q[b.p]);P[i].copy(b.c);if(x){P[i].applyMatrix4(x.F);Q[i].multiply(x.R)}P[i].sub(BONES[b.p].c).applyQuaternion(Q[b.p]).add(P[b.p]);
  if(b.name.startsWith('girdle')){const s=b.name.slice(6),e=Math.max(DOF['uarm'+s+'.abd'].q,DOF['uarm'+s+'.flex'].q*.8);Q[i].multiply(qa.setFromAxisAngle(t1.set(0,0,s==='_l'?1:-1),clamp((e-.52)/3.5,0,.6)))} // la scapula suit le bras au-delà de 30°
  if(b.name.startsWith('genou')){const d=DOF['shank'+b.name.slice(5)+'.flex'];Q[i].multiply(qa.setFromAxisAngle(d.a,d.q*.7))} // la rotule glisse d'environ 0,7 fois la flexion
  for(const d of b.dofs){d.w.copy(d.a).applyQuaternion(Q[i]);d.o.copy(P[i]);Q[i].multiply(qa.setFromAxisAngle(d.a,d.q))}
  C[i].copy(b.g).sub(b.c).applyQuaternion(Q[i]).add(P[i])}}
export const toWorld=(b,p,out=V())=>out.copy(p).sub(BONES[b].c).applyQuaternion(Q[b]).add(P[b]);
export const toRest=(b,p,out=V())=>out.copy(p).sub(P[b]).applyQuaternion(qa.copy(Q[b]).invert()).add(BONES[b].c);
let hand=null;
// chaîne tirée : un membre bouge seul, le tronc bouge avec la tête
export const chain=b=>{const out=[],limb=/_[lr]$/.test(BONES[b].name)&&!BONES[b].name.startsWith('girdle');for(let i=b;i>0;i=BONES[i].p){if(limb&&BONES[i].name.startsWith('girdle'))break;out.push(...BONES[i].dofs);}return out};
// ok : filtre des articulations autorisées à bouger
export const grab=(b,p,ok=()=>true)=>{const c=chain(b).filter(ok);if(!c.length)return false;hand={b,p:toRest(b,p),to:p.clone(),c};for(const d of c)d.held=true;return true};
export const pull=p=>{if(hand)hand.to.copy(p)};
export const drop=keep=>{if(!hand)return;wake();if(!keep)for(const d of hand.c)d.held=false;hand=null};
export const relax=()=>{for(const d of DOFS)d.held=false};
export const reset=()=>{hand=null;for(const d of DOFS)d.q=d.v=d.act=0,d.held=false;for(let i=0;i<N;i++)lag[i].set(0,0,0),lagV[i].set(0,0,0);kin();C.forEach((c,i)=>{Co[i].copy(c);Cv[i].set(0,0,0)})};
export const grabbed=()=>hand;
function sub(h){kin();let e=0;
 for(const d of DOFS){d.hi=d.tie?Math.min(d.max,Math.max(0,d.tie.q)*.8+.1):d.max;let I=0,m=0; // la dernière phalange ne plie qu'avec la deuxième
  t1.set(0,0,0);for(const j of BONES[d.b].sub){const mj=BONES[j].m;if(!mj)continue;t2.copy(C[j]).sub(d.o);const al=t2.dot(d.w);I+=mj*(t2.lengthSq()-al*al+.006);m+=mj;t1.addScaledVector(C[j],mj)}
  d.I=I||1;t1.multiplyScalar(1/(m||1)).sub(d.o);const arm=t1.length();d.tg=t1.cross(down).dot(d.w)*m*G-(d.tg0||0);d.tm=m*G*Math.max(arm,.05);d.J.set(0,0,0)}
 // muscles à deux articulations : trop étirés, ils tirent sur les deux
 for(const d of DOFS)d.tp=0;for(const s of['_l','_r']){const h=DOF['thigh'+s+'.flex'],k=DOF['shank'+s+'.flex'],f=DOF['foot'+s+'.flex'];
  let e=h.q-.7*k.q-1.3;if(e>0){h.tp-=250*e;k.tp+=175*e} // ischio-jambiers : 75° de hanche genou tendu
  e=k.q-.5*h.q-2;if(e>0){k.tp-=120*e;h.tp+=60*e} // droit fémoral : 115° de genou hanche droite
  e=f.q-.35*k.q-.2;if(e>0){f.tp-=60*e;k.tp+=21*e}} // gastrocnémiens : 11° de cheville genou tendu
 let F=null;if(hand){const p=toWorld(hand.b,hand.p);let free=hand.c;for(const d of free)d.J.copy(d.w).cross(t2.copy(p).sub(d.o));
  // une articulation en butée passe le relais aux autres
  for(let k=0;k<4;k++){const v=V();let mob=0;for(const d of free){mob+=d.J.lengthSq()/d.I;v.addScaledVector(d.J,d.v)}
   F=V().copy(hand.to).sub(p).clampLength(0,.35).multiplyScalar(200).addScaledVector(v,-28).multiplyScalar(1/Math.max(mob,1e-3));
   const n=free.filter(d=>{const f=d.J.dot(F);return!(d.q<=d.min&&f<0||d.q>=d.hi&&f>0)});if(n.length===free.length||!n.length)break;free=n}}
 for(const d of DOFS){const inHand=F&&hand.c.includes(d),trunk=d.b<5;let a;
  if(inHand)a=(d.J.dot(F)+d.tp)/d.I-3*d.v;
  else if(d.held)a=-25*d.v; // les muscles tiennent la pose
  else if(trunk)a=-d.stiff*d.q-2*Math.sqrt(d.stiff)*.7*d.v; // tonus postural
  else a=(d.tg+d.tp)/d.I-d.stiff*d.q-(d.k==='rot'?6:BONES[d.b].m<1.1?Math.sqrt(d.stiff):1.1)*d.v;
  d.v+=a*h;d.q+=d.v*h;if(d.q<d.min){d.q=d.min;d.v*=d.v<0?-.15:1}else if(d.q>d.hi){d.q=d.hi;d.v*=d.v>0?-.15:1}
  // main et pied pèsent peu : leur effort suit l'amplitude
  // un muscle travaille s'il porte le membre contre la gravité ou s'il va vers la butée
  const rs=d.q/(d.q>0?d.max:-d.min||1),light=BONES[d.b].m<1.1,need=d.held||trunk?light?rs:.8*-d.tg/d.tm*(trunk?.5:1)+.5*rs:0;d.act+=(clamp(need,-1,1)-d.act)*Math.min(1,h*8);
  e=Math.max(e,Math.abs(d.v),Math.abs(a)*.02,Math.abs(need-d.act)>.01&&!trunk?.05:0)}
 for(let i=1;i<N;i++){t1.copy(C[i]).sub(Co[i]).divideScalar(h||1);Co[i].copy(C[i]);t2.copy(t1).sub(Cv[i]).divideScalar(h||1).clampLength(0,40);Cv[i].copy(t1); // inertie des tissus mous
  lagV[i].addScaledVector(t2,-h*.35).addScaledVector(lag[i],-600*h).multiplyScalar(1-9*h);lag[i].addScaledVector(lagV[i],h).clampLength(0,BONES[i].m<1.1?.001:.012);e=Math.max(e,lag[i].length()*30)}
 return e}
// la posture debout du modèle est l'équilibre de repos
sub(0);for(const d of DOFS)d.tg0=d.tg;reset();
let rest=0;export const wake=()=>{rest=0},awake=()=>rest<=.5||!!hand;
// avance de dt secondes ; rend false quand tout est immobile
export function step(dt){if(rest>.5&&!hand)return false;let e=0;const n=Math.max(1,Math.round(dt*120));for(let i=0;i<n;i++)e=sub(dt/n);kin();rest=e<.02?rest+dt:0;return true}
