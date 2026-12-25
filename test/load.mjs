import fs from 'fs';import * as THREE from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const b=fs.readFileSync(new URL('../atlas.glb',import.meta.url));
const g=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');g.scene.updateMatrixWorld(true);
export const M={},I={};g.scene.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,v=new THREE.Vector3,a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).toArray(a,i*3)}M[o.name]=a;I[o.name]=o.geometry.index.array});export{THREE};
