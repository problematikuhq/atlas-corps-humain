// archive .zip à un seul fichier, sans compression (le modèle est déjà compressé)
export const zip=(name,d)=>{let c=~0;for(let i=0;i<d.length;i++){c^=d[i];for(let k=0;k<8;k++)c=c>>>1^(c&1?0xEDB88320:0)}c=~c>>>0;
 const n=new TextEncoder().encode(name),head=[20,0x800,0,0,33,c,d.length,d.length,n.length,0],sizes=[2,2,2,2,2,4,4,4,2,2];
 const pack=(v,s)=>{const o=new DataView(new ArrayBuffer(s.reduce((a,b)=>a+b)));let p=0;v.forEach((x,i)=>{s[i]===2?o.setUint16(p,x,true):o.setUint32(p,x,true);p+=s[i]});return o};
 const local=pack([0x04034b50,...head],[4,...sizes]),central=pack([0x02014b50,20,...head,0,0,0,0,0],[4,2,...sizes,2,2,2,4,4]);
 const at=30+n.length+d.length,end=pack([0x06054b50,0,0,1,1,46+n.length,at,0],[4,2,2,2,2,4,4,2]);
 return new Blob([local,n,d,central,n,end],{type:'application/zip'})};
