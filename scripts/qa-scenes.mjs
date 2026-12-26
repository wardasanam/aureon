import fs from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {layoutFor} from '../src/layouts.js';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.self=globalThis;
globalThis.addEventListener=()=>{};
globalThis.removeEventListener=()=>{};
globalThis.matchMedia=()=>({matches:false});
globalThis.devicePixelRatio=1;globalThis.innerWidth=1024;globalThis.innerHeight=768;
globalThis.localStorage={getItem:()=>null,setItem(){}};
class Canvas {constructor(){this.style={};}addEventListener(){} removeEventListener(){} remove(){} getContext(){return{createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(){},fillText(){}}}}
globalThis.document={createElement:()=>new Canvas()};
let renderer;
globalThis.Renderer=class{constructor(){renderer=this;this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};this.domElement=new Canvas();}setPixelRatio(){}setSize(){}setAnimationLoop(fn){this.loop=fn;}render(s,c){s.updateMatrixWorld(true);c.updateMatrixWorld(true);this.s=s;this.c=c;}dispose(){}};
globalThis.TextureLoader=class{async loadAsync(){return new T.Texture();}};
globalThis.RGBELoader=globalThis.TextureLoader;
const cache=new Map();
// Parse actual GLB meshes/accessors and hierarchy using Three's real loader;
// strip only GPU texture dependencies for this no-WebGL QA.
globalThis.Loader=class{async loadAsync(path){if(!cache.has(path)){cache.set(path,(async()=>{
 const buf=await fs.readFile(new URL('../public/'+path.slice(2),import.meta.url));
 const len=buf.readUInt32LE(12),doc=JSON.parse(buf.subarray(20,20+len).toString());delete doc.images;delete doc.textures;delete doc.samplers;
 doc.materials?.forEach(m=>{delete m.normalTexture;delete m.occlusionTexture;delete m.emissiveTexture;delete m.extensions;if(m.pbrMetallicRoughness){delete m.pbrMetallicRoughness.baseColorTexture;delete m.pbrMetallicRoughness.metallicRoughnessTexture;}});
 const j=Buffer.from(JSON.stringify(doc)),pad=Buffer.alloc((4-j.length%4)%4,32),json=Buffer.concat([j,pad]),header=Buffer.alloc(20);header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);header.writeUInt32LE(20+json.length+buf.length-(20+len),8);header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);const out=Buffer.concat([header,json,buf.subarray(20+len)]);return await new GLTFLoader().parseAsync(out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength),'');
 })());}return cache.get(path);}};
globalThis.Clock=class{constructor(){this.elapsedTime=0;}getDelta(){this.elapsedTime+=.02;return .02;}};
const source=new URL('../src/scene.js',import.meta.url),temp=new URL('../src/.qa-scene.mjs',import.meta.url);
const raw=await fs.readFile(source,'utf8');
await fs.writeFile(temp,raw.replace("import * as T from 'three';","import * as Real from 'three';const T={...Real,WebGLRenderer:globalThis.Renderer,TextureLoader:globalThis.TextureLoader,Clock:globalThis.Clock};").replace("import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';","const GLTFLoader=globalThis.Loader;").replace("import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';","const RGBELoader=globalThis.RGBELoader;").replace('return{toggle,state,setView,dispose()', 'return{toggle,state,setView,debug:{VIEWS,free,solids},dispose()'));
try{
 const {createScene}=await import(temp.href);const joy={firstElementChild:{style:{}},addEventListener(){},removeEventListener(){}};
 for(let index=0;index<8;index++)for(const unitNo of index<6?[1,2]:[1]){
 const u={floor:index===6?52:index===7?1:35,unit:unitNo,id:'test',kind:index===6?'roof':index===7?'lobby':'residence',layoutIndex:index,styleIndex:index,window:1};
 const l=layoutFor(u);let ready=false;
 const api=await createScene({clientWidth:1024,clientHeight:768,appendChild(){}},joy,{ready:()=>ready=true},u);renderer.loop();assert(ready);
 assert.equal(Object.keys(api.debug.VIEWS).length,l.rooms.length);
 for(const [key,v] of Object.entries(api.debug.VIEWS)){assert(v.position.every(Number.isFinite));assert(api.debug.free(v.position[0],v.position[2]),'Unsafe '+l.name+' '+key+' '+v.position);api.setView(key,true);renderer.loop();}
 for(const k of ['lights','night','curtain','tv','doors','water','cabinet','coffee','wardrobe','shower']){const before=api.state[k];api.toggle(k);assert.notEqual(before,api.state[k]);renderer.loop();}
 api.dispose();console.log('PASS scene geometry/interactions:',l.name,unitNo);
 }
}finally{await fs.unlink(temp);}
