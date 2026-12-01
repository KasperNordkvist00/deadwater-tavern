// prep.mjs: slim a downloaded GLB for the game.
// node tools/models/prep.mjs <in.glb> <out.glb> [--keep regex] [--drop regex] [--ratio 0.25] [--tex 1024] [--noskin]
//  --keep / --drop  keep or drop meshes by node or mesh name (e.g. drop a pedestal, keep only the character)
//  --ratio          simplify to about this share of the triangles (1 = no simplification)
//  --tex            largest texture side in pixels (textures are re-encoded as WebP, or JPEG with --jpeg)
//  --noskin         drop skeletons and animations, leaving the mesh in its bind pose (the game rigs it itself)
// Meshes that share a material are joined, so a character usually ends up as one mesh.
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,weld,simplify,join,flatten,textureCompress,resample} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const a=process.argv.slice(2),inp=a[0],out=a[1],opt=k=>{const i=a.indexOf('--'+k);return i<0?null:(a[i+1]&&!a[i+1].startsWith('--')?a[i+1]:true)};
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const doc=await io.read(inp);const root=doc.getRoot();
const keep=opt('keep')&&new RegExp(opt('keep'),'i'),drop=opt('drop')&&new RegExp(opt('drop'),'i');
for(const n of root.listNodes()){const m=n.getMesh();if(!m)continue;const nm=n.getName()+' '+m.getName();
  if(keep&&!keep.test(nm)||drop&&drop.test(nm)){n.setMesh(null)}}
if(opt('noskin')){for(const n of root.listNodes())n.setSkin(null);for(const s of root.listSkins())s.dispose();for(const an of root.listAnimations())an.dispose()}
else for(const an of root.listAnimations())an.dispose();
await MeshoptSimplifier.ready;
const ratio=+(opt('ratio')||1),tex=+(opt('tex')||1024);
const steps=[prune(),dedup()];if(!root.listSkins().length)steps.push(flatten(),join());steps.push(weld({tolerance:.0001}));
if(ratio<1)steps.push(simplify({simplifier:MeshoptSimplifier,ratio,error:.002,lockBorder:false}));
steps.push(textureCompress({encoder:sharp,targetFormat:opt('jpeg')?'jpeg':'webp',resize:[tex,tex],quality:82}),prune());
await doc.transform(...steps);
let tris=0,meshes=0;for(const m of root.listMeshes()){meshes++;for(const p of m.listPrimitives()){const i=p.getIndices();tris+=(i?i.getCount():p.getAttribute('POSITION').getCount())/3}}
await io.write(out,doc);
const {statSync}=await import('node:fs');console.log(`${out}: ${meshes} meshes, ${Math.round(tris)} triangles, ${(statSync(out).size/1048576).toFixed(2)} MB, materials ${root.listMaterials().length}`);
