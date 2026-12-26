// Geometry and interaction regression test: uses real Three.js meshes/raycasting,
// with no GPU drawing. Covers selection mapping and transition logic.
import fs from 'node:fs/promises';
import * as Three from 'three';
import assert from 'node:assert/strict';
const width=1363,height=936;
class FakeCanvas {
 constructor(){this.listeners={};this.style={};}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f);}
 removeEventListener(){}
 getBoundingClientRect(){return{left:0,top:0,width,height};}
 setPointerCapture(){}
 dispatch(n,e){for(const f of this.listeners[n]??[])f(e);}
 remove(){}
 getContext(){const g={addColorStop(){}};return{fillRect(){},clearRect(){},fillText(){},createLinearGradient(){return g;}}}
}
let renderer;
globalThis.MockRenderer=class{
 constructor(){this.domElement=new FakeCanvas();renderer=this;}
 setPixelRatio(){}setSize(){}setAnimationLoop(fn){this.loop=fn}dispose(){}
 render(s,c){s.updateMatrixWorld(true);c.updateMatrixWorld(true);this.s=s;this.c=c;}
};
globalThis.MockLoader=class{load(path,cb){const t=new Three.Texture();cb?.(t);return t;}};
globalThis.MockRGBE=class{load(path,cb){cb(new Three.Texture());}};
globalThis.MockClock=class{constructor(){this.elapsedTime=0;}getDelta(){this.elapsedTime+=.02;return .02;}};
globalThis.window=new EventTarget();
globalThis.document={createElement(){return new FakeCanvas()}};
globalThis.devicePixelRatio=1;globalThis.innerWidth=width;globalThis.innerHeight=height;globalThis.matchMedia=()=>({matches:false});
const path=new URL('../src/.qa-tower.mjs',import.meta.url);
const raw=await fs.readFile(new URL('../src/tower.js',import.meta.url),'utf8');
await fs.writeFile(path,raw.replace("import * as T from 'three';","import * as Real from 'three'; const T={...Real,WebGLRenderer:globalThis.MockRenderer,TextureLoader:globalThis.MockLoader,Clock:globalThis.MockClock};").replace("import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';","const RGBELoader=globalThis.MockRGBE;"));
try{
 const {createTower,FLOORS,PANES,apartment}=await import(path.href);
 const host={clientWidth:width,clientHeight:height,appendChild(){}};
 let arrived=null,selected=null;
 const api=await createTower(host,{select:a=>selected=a,enter:a=>arrived=a});
 for(let i=0;i<5;i++)renderer.loop();
 const groups=[];renderer.s.traverse(o=>{if(o.isInstancedMesh&&o.userData.ids)groups.push(o)});
 assert.equal(groups.reduce((sum,g)=>sum+g.count,0),2160);
 assert.equal(new Set(groups.flatMap(g=>g.userData.ids.map(a=>a.join(':')))).size,2160);
 // Focus floor 28, choose a visible pane, project a center and pointer-click it.
 api.focusFloor(28);api.chooseWing(9);for(let i=0;i<100;i++)renderer.loop();
 const g=groups.find(g=>g.userData.ids.some(([f,p])=>f===28&&p===9));
 const i=g.userData.ids.findIndex(([f,p])=>f===28&&p===9),m=new Three.Matrix4();g.getMatrixAt(i,m);
 const projected=new Three.Vector3().setFromMatrixPosition(m).project(renderer.c);
 assert(Math.abs(projected.x)<1&&Math.abs(projected.y)<1);
 const event={clientX:(projected.x+1)*width/2,clientY:(1-projected.y)*height/2,pointerId:1,pointerType:'touch'};
 renderer.domElement.dispatch('pointerdown',event);renderer.domElement.dispatch('pointerup',event);
 for(let i=0;i<150;i++)renderer.loop();
 assert(arrived,'Pointer click should enter an apartment');
 assert.equal(arrived.floor,28);
 assert.equal(arrived.pane,9);
 assert.equal(arrived.id,apartment(28,9).id);
 console.log('PASS:',FLOORS,'floors;',PANES,'panes per floor; all 2160 geometry instance IDs unique; projected window pointer hit entered',arrived.id,'window',arrived.window);
 api.dispose();
}finally{await fs.unlink(path);}
