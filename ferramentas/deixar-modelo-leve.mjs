// Uso: node leve.mjs entrada saida clipe razaoMalha tamanhoTextura
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {prune,dedup,weld,simplify,quantize,textureCompress,resample} from '@gltf-transform/functions';import {MeshoptSimplifier} from 'meshoptimizer';import sharp from 'sharp';
const [,,ent,sai,clipe,raz,tam]=process.argv;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);const d=await io.read(ent);
console.log(ent.split('/').pop(),d.getRoot().listAnimations().map(a=>a.getName()).join(' '));
for(const a of d.getRoot().listAnimations())if(a.getName()!==clipe)a.dispose();
await MeshoptSimplifier.ready;
await d.transform(dedup(),prune(),resample(),weld(),simplify({simplifier:MeshoptSimplifier,ratio:+raz,error:.002}),textureCompress({encoder:sharp,targetFormat:'webp',resize:[+tam,+tam],quality:80}),prune(),quantize());
await io.write(sai,d);
