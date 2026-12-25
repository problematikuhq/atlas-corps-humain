import assert from 'assert';import{M,I,THREE}from'./load.mjs';import*as B from'../physique.js';
const deg=x=>x*180/Math.PI,run=(s,f)=>{for(let i=0;i<s*60;i++){f?.(i/60);B.step(1/60);for(const d of B.DOFS){assert(Number.isFinite(d.q)&&d.q>=d.min-1e-9&&d.q<=d.max+1e-9,d.id+' '+d.q)}}};
// poids : somme 1, cote coherent
const W=new Float32Array(B.N);let t=performance.now(),n=0;for(const k in M){const b=k==='skin_1'?'skin':k.replace(/_[lr]$/,''),a=M[k];for(let i=0;i<a.length;i+=3){B.weigh(b,a[i],a[i+1],a[i+2],W);n++;let s=0;for(const w of W)s+=w;assert(Math.abs(s-1)<1e-4,k+' '+s)}}console.log(n,'sommets',(performance.now()-t|0)+'ms');
for(const[b,k,lo,hi]of[['foot_l','foot_muscles_l',.028,.05],['shank_r','calf_r',.14,.4],['farm_r','forearm_muscles_r',.93,1.06],['thigh_l','quadriceps_l',.53,.78],['uarm_l','upper_arm_muscles_l',1.17,1.3],['pelvis','reproductive',0,1]]){const a=M[k];let s=0,n=0;for(let i=0;i<a.length;i+=3)if(a[i+1]>lo&&a[i+1]<hi){n++;s+=B.weigh(k.replace(/_[lr]$/,''),a[i],a[i+1],a[i+2],W)[B.ix(b)]}console.log(k,'->',b,(s/n).toFixed(2));assert(s/n>.85,k)}
// peau : le crâne suit la tête, l'intérieur de la cuisse suit la cuisse
{const a=M.skin_1;let h=1,c=1;for(let i=0;i<a.length;i+=3){const[x,y,z]=[a[i],a[i+1],a[i+2]];if(y>1.6)h=Math.min(h,B.weigh('skin',x,y,z,W)[4]);if(y<.7&&y>.55&&Math.abs(x)<.19)c=Math.min(c,B.weigh('skin',x,y,z,W)[x<0?B.ix('thigh_r'):B.ix('thigh_l')])}console.log('peau tete',h.toFixed(2),'cuisse',c.toFixed(2));assert(h>.9&&c>.9)}
// chaque os de la main suit sa phalange, jamais deux
{const n={};for(const[k,s]of[['hand_l','_l'],['hand_r','_r']]){const a=M[k];for(let i=0;i<a.length;i+=3){B.weigh('hand',a[i],a[i+1],a[i+2],W);const m=W.indexOf(Math.max(...W));assert(W[m]>.95||a[i+1]>.7,'os partage');n[B.BONES[m].name]=(n[B.BONES[m].name]||0)+1}}console.log(Object.entries(n).map(e=>e.join(':')).join(' '));for(const s of['_l','_r'])for(const f of B.FINGERS(s))assert(n[f]>20,f)}
for(const f of B.FINGERS('_l')){const d=B.DOF[f+'.flex'];console.log(f,'repos',deg(d.r0).toFixed(0),'plage',deg(d.min).toFixed(0),deg(d.max).toFixed(0));assert(d.min<=0&&d.max>0)}
// rotule : elle garde son écart au centre du genou
for(const a of[0,60,130]){B.reset();const d=B.DOF['shank_l.flex'];d.q=a*Math.PI/180;B.kin();const p=B.toWorld(B.ix('genou_l'),new THREE.Vector3(.084,.461,.011));const r=p.distanceTo(B.BONES[B.ix('shank_l')].c);console.log('rotule',a,(r*1000).toFixed(0)+'mm',p.toArray().map(x=>(x*1000).toFixed(0)).join());assert(Math.abs(r-.0386)<.002)}B.reset();
// muscles de la jambe : chaque faisceau trouve son morceau, pareil des deux côtés
for(const k of['quadriceps','hamstrings','calf','shin_muscles','adductors','gluteal']){const c={};for(const s of['_l','_r']){const p=B.parts(k+s,M[k+s],I[k+s]),n=B.MUSCLES[k+s].map(()=>0);for(const i of p)n[i]++;c[s]=n;assert(n.every(x=>x>60),k+s+' '+n)}console.log(k,B.MUSCLES[k+'_l'].map((m,i)=>m.name+' '+c._l[i]+'/'+c._r[i]).join(', '));B.MUSCLES[k+'_l'].forEach((m,i)=>assert(Math.abs(c._l[i]-c._r[i])<.25*c._l[i]+40,m.name))}
// repos
run(3);assert(B.DOFS.every(d=>Math.abs(deg(d.q))<.5),'derive au repos');console.log('repos',B.DOFS.filter(d=>Math.abs(deg(d.q))>1).map(d=>d.id+' '+deg(d.q).toFixed(1)).join(', ')||'ok');
const go=(bone,p0,to,lbl)=>{B.reset();B.wake();const b=B.ix(bone),p=B.toWorld(b,new THREE.Vector3(...p0));assert(B.grab(b,p));const q=p.clone();run(2.5,t=>{q.lerpVectors(p,new THREE.Vector3(...to),Math.min(1,t));B.pull(q)});const got=B.toWorld(b,new THREE.Vector3(...p0));console.log('\n'+lbl,'ecart',(got.distanceTo(q)*1000).toFixed(0)+'mm',B.DOFS.filter(d=>Math.abs(deg(d.q))>2).map(d=>d.id+' '+deg(d.q).toFixed(0)+' act '+d.act.toFixed(2)).join(' | '));
 console.log('  travaille',B.bundles.map(x=>[x.name||x.key,B.read(x.m)]).filter(x=>x[1].act>.15).map(x=>x[0]+' '+x[1].act.toFixed(2)).join(', '),'// etire',B.bundles.map(x=>[x.name||x.key,B.read(x.m)]).filter(x=>x[1].len>.2).map(x=>x[0]+' '+x[1].len.toFixed(2)).join(', '))};
go('shank_l',[.079,.11,-.03],[.079,.45,-.35],'talon vers fesse');assert(B.DOF['shank_l.flex'].q>.8);
B.drop(true);const q0=B.DOF['shank_l.flex'].q;run(1);assert(Math.abs(B.DOF['shank_l.flex'].q-q0)<.1);
B.relax();B.wake();let cross=0,pv=0;run(12,()=>{const v=B.DOF['shank_l.flex'].v;if(v*pv<0)cross++;pv=v});console.log('  lache : genou',deg(B.DOF['shank_l.flex'].q).toFixed(1),'inversions',cross);assert(B.DOF['shank_l.flex'].q<.15);
go('thigh_l',[.073,.47,0],[.09,.85,.42],'genou leve');assert(B.DOF['thigh_l.flex'].q>1);
go('farm_r',[-.254,.9,.015],[-.23,1.3,.2],'main droite a l epaule');assert(B.DOF['farm_r.flex'].q>.8);
go('farm_l',[.254,.9,.015],[.65,1.4,0],'bras ecarte');assert(B.DOF['uarm_l.abd'].q>1);
go('foot_l',[.1,.02,.13],[.1,-.05,.05],'pointe de pied');
assert(B.read(B.MUSCLES.calf_l[2]).act>.2,'mollet');go('index3_l',[.308,.741,.086],[.285,.81,.075],'index plie');assert(B.DOF['index2_l.flex'].q>B.DOF['index3_l.flex'].q,'2e phalange avant la 3e');assert(Math.abs(B.DOF['majeur2_l.flex'].q)<.05,'voisin immobile');
{const q=B.toWorld(B.ix('index3_l'),new THREE.Vector3(.308,.741,.086));B.drop(false);run(3);assert(Math.abs(B.DOF['index2_l.flex'].q)<.05,'retour doigt')}
go('index3_l',[.308,.741,.086],[.6,1.35,.1],'bras tire par l index');assert(B.DOF['uarm_l.abd'].q>.4&&B.DOF['farm_l.flex'].q>.3,'relais butee');assert(B.DOFS.filter(d=>/^(majeur|annul)/.test(d.id)).every(d=>Math.abs(deg(d.q))<25),'doigts mous');
go('pouce3_l',[.323,.798,.071],[.25,.79,.09],'pouce vers auriculaire');
go('foot_l',[.1,.035,.03],[.1,.95,.8],'jambe tendue levee');assert(B.DOF['shank_l.flex'].q>.15,'les ischio-jambiers plient le genou');
go('foot_l',[.13,.02,.03],[.13,.06,.03],'bord externe releve');assert(B.DOF['foot_l.inv'].q<-.1);
go('hallux_l',[.121,.011,.134],[.115,.05,.115],'gros orteil releve');assert(B.DOF['hallux_l.flex'].q<-.3&&Math.abs(B.DOF['orteils_l.flex'].q)<.1);
go('head',[0,1.7,0],[.12,1.65,.08],'tete');
go('thorax',[0,1.4,.08],[0,1.25,.35],'penche avant');
B.drop(false);run(5);console.log('retour tronc',deg(B.DOF['thorax.flex'].q).toFixed(1));
B.reset();run(1);t=performance.now();B.wake();B.grab(B.ix('hand_l'),B.toWorld(B.ix('hand_l'),new THREE.Vector3(.26,.8,.04)));for(let i=0;i<600;i++)B.step(1/60);console.log('cout par image',((performance.now()-t)/600).toFixed(3)+'ms');

/* ---- blessures ---- */
{const X=await import('../blessures.js'),{SCEN}=await import('../scenarios.js'),fs=await import('fs'),html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),MM={},get=k=>M[k]?MM[k]??={key:k,pos:M[k],idx:I[k]}:null;
const want={edh:'Os temporal',emb:'Os pariétal',lf1:'Maxillaire',zygo:'Os zygomatique',orb:'Maxillaire',nez:'Os nasal',c1:'Atlas (C1)',dens:'Axis (C2)',hang:'Axis (C2)',comp:'Vertèbre L1',burst:'Vertèbre L1',cote:'6e côte',stern:'Corps du sternum',rate:'9e côte',ole:'Ulna',tete:'Radius',mont:'Ulna',gal:'Radius',colles:'Radius',smith:'Radius',scaph:'Scaphoïde',boxe:'5e métacarpien',benn:'1er métacarpien',bassin:'Os coxal',plateau:'Tibia',tibia:'Fibula',fibcol:'Fibula',bimal:'Tibia',webA:'Fibula',trimal:'Fibula',mais:'Fibula',pilon:'Tibia',calc:'Calcanéus',talus:'Talus',lisf:'2e métatarsien',jones:'5e métatarsien'};
assert(new Set(SCEN.map(s=>s.id)).size===SCEN.length);
for(const s of SCEN){for(const k of'n nbk z v f a m s i c t w r'.split(' '))assert(s[k]!==undefined,s.id+' sans '+k);for(const k of s.r)assert(html.includes('\n'+k.replace(/\*$|_[lr]$/,'')+'|')||html.includes('`'+k.replace(/\*$|_[lr]$/,'')+'|'),s.id+' structure inconnue '+k);
 for(const n of s.off||[]){const[k,q]=n.split(':');assert((B.MUSCLES[k+'_l']||[]).some(m=>!q||m.name.startsWith(q)),s.id+' muscle '+n)}
 for(const k in s.pose||{})assert(B.DOF[k],s.id+' articulation '+k);
 const n={};for(const sd of s.mid?['_l']:['_l','_r']){const b=X.build(s.l.map(l=>({...l})),sd,get);n[sd]=b.parts.reduce((a,p)=>a+p.cuts.length,0)+'/'+b.fx.map(f=>f.kids.length);assert(b.parts.length||b.fx.length||s.blood||s.blob,s.id+' vide');if(want[s.id])assert(b.parts.some(p=>p.comp.name.startsWith(want[s.id])&&(s.mid||!/gauche|droit/.test(p.comp.name)||p.comp.name.endsWith(sd==='_l'?'gauche':'droit'))),s.id+sd+' : '+b.parts.map(p=>p.comp.name));for(const p of b.parts){const x=p.cuts.filter(c=>!c.whole).length;assert(x<=4,s.id+' traits '+x)}
  // réduit = os intact ; déplacé = aucun fragment à plus de 6 cm
  for(const p of b.parts)for(const c of p.cuts){const v=p.comp.c.clone();assert(v.clone().applyMatrix4(X.matrix(c,0)).distanceTo(v)<1e-6);if(!c.crack)assert(v.clone().applyMatrix4(X.matrix(c,1)).distanceTo(v)<.09,s.id+' fragment trop loin')}}
 if(!s.mid&&s.id!=='base'&&s.id!=='edh')assert(n._l===n._r,s.id+' gauche/droite '+JSON.stringify(n))}
// modèle incomplet : rien ne casse
const w0=console.warn;console.warn=()=>{};for(const s of SCEN)X.build(s.l.map(l=>({...l})),'_l',()=>null);console.warn=w0;
// tout os touché donne un trait, dans chaque type
let k=0;for(const key of Object.keys(M).filter(k=>/^(skull|mandible|spine|ribs|sternum|clavicle|scapula|humerus|forearm|hand|pelvis|femur|patella|lower_leg|foot)(_[a-z]+)?$/.test(k)&&!/muscles/.test(k)))for(const c of X.split(get(key)).filter(c=>c.n>40))for(const t of(k%4?['trans']:Object.keys(X.TYPES))){const p=new THREE.Vector3().fromArray(M[key],I[key][c.tri[c.tri.length>>1]]*3),b=X.build([{k:key,p,world:1,t}],/_r$/.test(key)?'_r':'_l',get);assert(b.parts.some(p=>p.comp===c||t==='fis'),key+' '+c.name+' '+t);for(const f of b.fx)assert(f.mv.length()<.05&&Number.isFinite(f.deg));k++}
console.log('blessures',SCEN.length,'scenarios,',k,'fractures libres')}

// Direct3D : pas de dérivée, de discard ni de borne variable dans une boucle des nuanceurs
{const h=(await import('fs')).readFileSync(new URL('../index.html',import.meta.url),'utf8');const g=h.slice(h.indexOf('const DEF='),h.indexOf("'#include <dithering_fragment>'"));let n=0;for(const m of g.matchAll(/for\(int \w=0;\w<(\w+);/g)){assert(/^\d+$/.test(m[1]),'borne '+m[1]);n++;let i=g.indexOf('{',m.index),d=0,e=i;do{if(g[e]==='{')d++;if(g[e]==='}')d--;e++}while(d);assert(!/fwidth|dFd|discard/.test(g.slice(i,e)),g.slice(i,i+80))}console.log('Direct3D',n,'boucles')}
