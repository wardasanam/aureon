import * as T from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {ASSETS} from './assets.js';
import {residenceType,initialRoom} from './layouts.js';

// Based on the supplied AUREON exterior: 54 floors, a tapered elliptical façade,
// 40 independently selectable window panes per floor and a surrounding city.
export const FLOORS=54, PANES=40, FLOOR_HEIGHT=3.35;
const TAU=Math.PI*2, V=(x,y,z)=>new T.Vector3(x,y,z), clamp=T.MathUtils.clamp;
const styles=['Japandi','Scandinavian','Italian luxury','Dark modern','Mediterranean','Art Deco','Industrial loft','Organic modern'];
export function apartment(floor,pane){
 floor=clamp(Math.round(floor),1,FLOORS);pane=((Math.round(pane)%PANES)+PANES)%PANES;
 const unit=Math.floor(pane/4)+1;
 const type=residenceType(floor,unit);
 const data={floor,pane,unit,id:String(floor).padStart(2,'0')+String(unit).padStart(2,'0'),window:pane%4+1,...type,styleIndex:((floor-1)*3+unit-1)%styles.length};
 return {...data,room:initialRoom(data)};
}
function random(seed=8133){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}}
function tex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
const profile=f=>1+.055*Math.sin(Math.PI*(f/FLOORS))-.39*Math.pow(f/FLOORS,3);
const centerX=f=>3.2*Math.sin(f/FLOORS*Math.PI*.72);
function pt(a,f,extra=0){const r=profile(f);return V(centerX(f)+Math.cos(a)*(19*r+extra),f*FLOOR_HEIGHT,Math.sin(a)*(13.1*r+extra));}
function paneGeometry(floor,pane){
 const f=floor-1, a=pt(pane/PANES*TAU,f+.5),b=pt((pane+1)/PANES*TAU,f+.5);
 const c=a.clone().add(b).multiplyScalar(.5),rot=Math.atan2(a.z-b.z,b.x-a.x);
 const normal=V(Math.cos((pane+.5)/PANES*TAU)/19,0,Math.sin((pane+.5)/PANES*TAU)/13.1).normalize();
 return {c,rot,normal,width:a.distanceTo(b)*.965};
}
function ringsGeometry(extra=0){
 const vertices=[],idx=[],segments=80;
 for(let f=0;f<=FLOORS;f++){for(let i=0;i<segments;i++){const p=pt(i/segments*TAU,f,extra);vertices.push(p.x,p.y,p.z);}}
 for(let f=0;f<FLOORS;f++)for(let i=0;i<segments;i++){const a=f*segments+i,b=f*segments+(i+1)%segments;idx.push(a,a+segments,b,b,a+segments,b+segments);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export async function createTower(host,callbacks={},initial){
 const mobile=matchMedia('(pointer:coarse)').matches;
 const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 R.setPixelRatio(Math.min(devicePixelRatio,mobile?1.35:1.75));R.outputColorSpace=T.SRGBColorSpace;R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.02;
 host.appendChild(R.domElement);
 const S=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.1,2200);S.fog=new T.FogExp2('#314652',.00155);S.background=new T.Color('#243844');
 const canvas=R.domElement;const rng=random();let disposed=false;
 const on=(target,event,fn,opts)=>{target.addEventListener(event,fn,opts);listeners.push([target,event,fn,opts]);};const listeners=[];
 const size=()=>{const w=host.clientWidth||innerWidth,h=host.clientHeight||innerHeight;R.setSize(w,h);camera.aspect=w/h;camera.fov=camera.aspect<.8?52:45;camera.updateProjectionMatrix();};
 size();on(window,'resize',size);
 const mat=(color,rough=.7,metal=0)=>new T.MeshStandardMaterial({color,roughness:rough,metalness:metal});
 const mesh=(g,m,x=0,y=0,z=0,parent=S)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);parent.add(a);return a;};
 const block=(w,h,d,m,x,y,z,parent=S)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,parent);
 const d=new T.Object3D();
 const set=(inst,index,x,y,z,sx,sy,sz,ry=0)=>{d.position.set(x,y,z);d.rotation.set(0,ry,0);d.scale.set(sx,sy,sz);d.updateMatrix();inst.setMatrixAt(index,d.matrix);};
 const basic=(color)=>new T.MeshBasicMaterial({color});
 const ambient=new T.HemisphereLight('#a3bed8','#53453d',1.05);S.add(ambient);
 const light=new T.DirectionalLight('#f0c399',2.25);light.position.set(-180,240,110);S.add(light);
 const sky=new T.Mesh(new T.SphereGeometry(1300,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color('#172b46')},bottom:{value:new T.Color('#a1a0a4')},horizon:{value:new T.Color('#627e96')}},vertexShader:'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 v;uniform vec3 top,bottom,horizon;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){float y=clamp(v.y,0.,1.);vec3 c=mix(horizon,top,smoothstep(0.,.85,y));c=mix(bottom,c,smoothstep(-.18,.08,v.y));vec2 uv=v.xz/(abs(v.y)+.4)*4.;float cloud=n(uv)*.6+n(uv*2.7)*.25+n(uv*6.)*.15;float a=smoothstep(.55,.79,cloud)*.22*smoothstep(-.02,.15,v.y);c=mix(c,vec3(.62,.67,.72),a);gl_FragColor=vec4(c,1.);}' }));
 S.add(sky);
 // Reflections use the supplied HDR; the procedural sky is intentionally independent.
 new RGBELoader().load(ASSETS+'Environment/homecoming_center_rooftop.hdr',hdr=>{if(disposed){hdr.dispose();return;}hdr.mapping=T.EquirectangularReflectionMapping;S.environment=hdr;S.environmentIntensity=.86;},undefined,()=>{});
 // Detailed façade textures for the surrounding city, not a featureless box skyline.
 const facade=tex(256,512,(c,w,h)=>{
  c.fillStyle='#28363f';c.fillRect(0,0,w,h);
  for(let row=0;row<32;row++){for(let col=0;col<10;col++){const x=col*25.6,y=row*16,t=rng();c.fillStyle=t>.76?'#6a7f8a':t>.4?'#405668':'#1f3240';c.fillRect(x+3,y+1,20,13);c.fillStyle='#73838c30';c.fillRect(x+4,y+2,1,12);}
   c.fillStyle='#111b24';c.fillRect(0,row*16+14,w,2);
  }
  for(let x=0;x<w;x+=25.6){c.fillStyle='#9da8aa40';c.fillRect(x,0,2,h);}
 });
 const glow=tex(256,512,(c,w,h)=>{c.fillStyle='black';c.fillRect(0,0,w,h);for(let y=0;y<32;y++)for(let x=0;x<10;x++)if(rng()>.68){c.fillStyle=rng()>.25?'#ffc078':'#d7e8ee';c.fillRect(x*25.6+4,y*16+2,18,11);c.fillStyle='#5e402a';c.fillRect(x*25.6+12,y*16+2,1,11);}});
 const cityMat=new T.MeshStandardMaterial({map:facade,color:'#85929b',roughness:.36,metalness:.45,emissive:'#ffe4b9',emissiveMap:glow,emissiveIntensity:.75});
 const residentialFacade=tex(256,512,(c,w,h)=>{
 c.fillStyle='#777b77';c.fillRect(0,0,w,h);for(let y=0;y<32;y++){for(let x=0;x<8;x++){const xx=x*32,yy=y*16;c.fillStyle='#333f42';c.fillRect(xx+6,yy+2,20,11);c.fillStyle=rng()>.8?'#d4b68a':'#5f7479';c.fillRect(xx+7,yy+3,18,8);c.fillStyle='#a8a59a';c.fillRect(xx+15,yy+2,2,9);}c.fillStyle='#9c9b8e';c.fillRect(0,y*16+13,w,2);}});
 const officeFacade=tex(256,512,(c,w,h)=>{c.fillStyle='#52616a';c.fillRect(0,0,w,h);for(let y=0;y<40;y++){for(let x=0;x<10;x++){const xx=x*25.6,yy=y*12.8;c.fillStyle=rng()>.78?'#b4a58c':'#304a5e';c.fillRect(xx+1,yy+1,23,10.5);c.fillStyle='#7d8f99';c.fillRect(xx+1,yy+1,1,10.5);}c.fillStyle='#8c9697';c.fillRect(0,y*12.8+11,w,1.3);}});
 const cityVariants=[cityMat,new T.MeshStandardMaterial({map:residentialFacade,color:'#a2a19a',roughness:.75,metalness:.05}),new T.MeshStandardMaterial({map:officeFacade,color:'#99a5a9',roughness:.27,metalness:.6})];
 const roofMat=mat('#303b40',.82,.05),groundMat=mat('#263235',.92),streetMat=mat('#212b30',.56),sidewalk=mat('#535d5f',.82);
 block(1300,1,1300,groundMat,0,-.55,0);
 const count=mobile?320:535,buildings=cityVariants.map(m=>new T.InstancedMesh(new T.BoxGeometry(1,1,1),m,count)),roofs=new T.InstancedMesh(new T.BoxGeometry(1,1,1),roofMat,count*4);
 S.add(...buildings,roofs);let bi=0,ri=0;const variantCounts=[0,0,0];
 const grid=46,half=mobile?9:12;
 for(let i=-half;i<=half;i++)for(let j=-half;j<=half;j++){
  if(bi>=count||Math.hypot(i,j)<1.9)continue;
  const x=i*grid+(rng()-.5)*8,z=j*grid+(rng()-.5)*8;
  const w=17+rng()*14,d0=18+rng()*12,near=Math.hypot(x,z);
  let h=14+Math.pow(rng(),1.75)*111;if(near<155)h*=.48;if(rng()>.965&&near>320)h+=38;if(near<310)h=Math.min(h,84);
  const variant=(i*i+j*j+Math.abs(i*j))%3,building=buildings[variant],idx=variantCounts[variant]++;set(building,idx,x,h/2,z,w,h,d0);building.setColorAt(idx,new T.Color().setHSL(.56+rng()*.06,.07,.72+rng()*.23));bi++;
  set(roofs,ri++,x,h+.35,z,w+.6,.7,d0+.6);set(roofs,ri++,x+(rng()-.5)*w*.3,h+1.6,z,w*.32,2.4,d0*.29);set(roofs,ri++,x,Math.min(h*.18,8)/2,z,w*1.12,Math.min(h*.18,8),d0*1.1);if(i%3===0)set(roofs,ri++,x,h+5,z,w*.48,9,d0*.55);
 }
 buildings.forEach((b,i)=>b.count=variantCounts[i]);roofs.count=ri;
 const roadLight=basic('#b1a38c');const line=new T.InstancedMesh(new T.BoxGeometry(1,1,1),roadLight,(half*2+1)*2*90);let li=0;
 for(let i=-half;i<half;i++){
  const p=(i+.5)*grid;block(9,.04,grid*half*2.2,streetMat,p,.014,0);block(grid*half*2.2,.04,9,streetMat,0,.02,p);
  for(let j=-half*3;j<half*3;j++){if(li+2>=line.count)break;set(line,li++,p,.042,j*14,.10,.01,4.7);set(line,li++,j*14,.045,p,4.7,.01,.10);}
 }
 line.count=li;S.add(line);
 // Street lamps are tiny warm sources; cars are moving, independently instanced pairs of light trails.
 const roadBulb=basic('#ffca82');const lamps=new T.InstancedMesh(new T.SphereGeometry(.55,8,6),roadBulb,(half*2+1)*2*36);let lc=0;
 for(let i=-half;i<half;i++){const px=(i+.5)*grid;for(let j=-half;j<half&&lc+2<lamps.count;j++){set(lamps,lc++,px-5,3.3,j*grid,1,1,1);set(lamps,lc++,j*grid,3.3,px+5,1,1,1);}}
 lamps.count=lc;S.add(lamps);
 const treeTrunk=mat('#4b4237'),treeLeaf=mat('#354d42',.97);
 const trees=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),treeLeaf,180),trunks=new T.InstancedMesh(new T.CylinderGeometry(.13,.22,1,7),treeTrunk,180);
 for(let i=0;i<180;i++){const a=rng()*TAU,r=25+rng()*17,x=Math.cos(a)*r,z=Math.sin(a)*r,h=2+rng()*1.5;set(trees,i,x,h,z,1.5,h*.7,1.4);set(trunks,i,x,h*.43,z,1,h*.87,1);}
 S.add(trees,trunks);
 const cars=new T.InstancedMesh(new T.BoxGeometry(1,.5,1.8),new T.MeshBasicMaterial({color:'#ffffff'}),mobile?145:250),traffic=[];
 for(let i=0;i<cars.count;i++){const axis=i%2,road=(Math.floor(rng()*(half*2))-half+.5)*grid,dir=rng()>.5?1:-1;traffic.push({axis,road,dir,start:(rng()-.5)*grid*half*2,speed:13+rng()*17});cars.setColorAt(i,new T.Color(dir>0?'#ead9b6':'#ff623e'));}
 cars.frustumCulled=false;S.add(cars);
 // Podium / forecourt.
 const podium=mat('#1e292d',.5,.4),stone=mat('#b4ad9e',.65),bronze=mat('#a18b6e',.27,.85),bronzeLight=new T.MeshStandardMaterial({color:'#dbc69b',emissive:'#f7bf6d',emissiveIntensity:.75,roughness:.3,metalness:.65}),dark=mat('#25343d',.32,.62),black=mat('#17252d',.48,.5);
 const tower=new T.Group();S.add(tower);block(57,.55,43,stone,0,.2,0,tower);
 const joint=mat('#747875',.93);for(let x=-27;x<=27;x+=1.8)block(.015,.006,42,joint,x,.48,0,tower);for(let z=-20;z<=20;z+=1.8)block(56,.006,.015,joint,0,.48,z,tower);
 for(const side of [-1,1]){for(let j=0;j<4;j++){const x=side*(11+j*3.4);block(2.5,.51,1.65,stone,x,.73,19.5,tower);block(2.28,.08,1.42,treeLeaf,x,1.0,19.5,tower);}block(10,.12,.42,bronze,side*16,.66,23,tower);}

 const base=mesh(new T.CylinderGeometry(1,1,1,96),podium,0,2.65,0,tower);base.scale.set(24,5.9,18);base.position.y=2.95;
 const podiumTop=mesh(new T.CylinderGeometry(1,1,1,96),bronze,0,5.37,0,tower);podiumTop.scale.set(24.2,.34,18.3);podiumTop.position.y=5.96;
 for(let j=0;j<20;j++){const a=j/20*TAU;block(.5,4.7,.5,bronze,Math.cos(a)*23.2,2.56,Math.sin(a)*17.2,tower);}
 // A dark structural core sits behind the reflecting panels.
 mesh(ringsGeometry(-.59),black,0,0,0,tower);
 const panes=new T.BoxGeometry(1,1,.13);
 const windowMat=new T.MeshPhysicalMaterial({color:'#416175',roughness:.06,metalness:.94,clearcoat:.8,clearcoatRoughness:.055,envMapIntensity:1.3});
 const darkPanes=new T.InstancedMesh(panes,windowMat,FLOORS*PANES),windowGroups=[darkPanes];darkPanes.userData.ids=[];
 const liveTexture=tex(192,144,(c,w,h)=>{c.fillStyle='#9a8065';c.fillRect(0,0,w,h);const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#e1c4a0');g.addColorStop(.38,'#9b7955');g.addColorStop(1,'#433c35');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#4b3b33';c.fillRect(0,h*.66,w,h*.34);c.fillStyle='#dac5a5';c.fillRect(10,h*.54,82,27);c.fillStyle='#6b5140';c.fillRect(102,h*.26,60,58);c.fillStyle='#f6d29a';c.fillRect(0,4,w,3);});
 // Glazing reveals warm, varied interior silhouettes instead of repeating an apartment photo.
 const roomMaps=Array.from({length:8},(_,k)=>tex(192,144,(c,w,h)=>{
 c.fillStyle=k%2?'#73614e':'#504c43';c.fillRect(0,0,w,h);
 const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,k%3?'#d9b78c':'#b8c5c6');g.addColorStop(1,'#43372d');c.fillStyle=g;c.fillRect(3,3,w-6,h-6);
 c.fillStyle='#504b43';c.fillRect(0,112,w,32);c.fillStyle=k%2?'#b8ad96':'#7f7567';c.fillRect(14+k*7,85,58,27);c.fillRect(13+k*7,76,15,36);c.fillStyle='#d3c4a4';c.fillRect(128,18,3,83);c.fillRect(117,16,24,8);c.fillStyle='#4b4c42';c.fillRect(145-k*9,42,19,71);c.fillStyle='#efe2c7';c.fillRect(0,0,w,3);
 }));
 for(let k=0;k<8;k++){
  const m=new T.MeshBasicMaterial({color:'#b5aea2',map:roomMaps[k]||liveTexture,toneMapped:true});
  const inst=new T.InstancedMesh(panes,m,FLOORS*PANES);inst.userData.ids=[];windowGroups.push(inst);
 }
 const mullions=new T.InstancedMesh(new T.BoxGeometry(1,1,1),bronze,FLOORS*PANES),bands=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,80),dark,FLOORS+1);
 tower.add(...windowGroups,mullions,bands);
 for(let f=1;f<=FLOORS;f++){
  for(let i=0;i<PANES;i++){
   const p=paneGeometry(f,i),occupied=((Math.floor(i/4)*47+f*113)%101)<21||[2,12,25,38,50,52].includes(f)&&i%7===0;
   const inst=occupied?windowGroups[1+((f*3+Math.floor(i/4)*5)%8)]:darkPanes,idx=inst.userData.ids.length;
   set(inst,idx,p.c.x,p.c.y,p.c.z,p.width,3.10,1,p.rot);inst.userData.ids.push([f,i]);
   if(inst===darkPanes)inst.setColorAt(idx,new T.Color().setHSL(.56+(rng()-.5)*.045,.24,.68+rng()*.22));
   const a=pt(i/PANES*TAU,f-.5,.07);
   set(mullions,(f-1)*PANES+i,a.x,a.y,a.z,.065,3.35,.26,p.rot);
  }
  const r=profile(f-1);set(bands,f-1,centerX(f-1),(f-1)*FLOOR_HEIGHT,.0,19*r+.14,.14,13.1*r+.14);
 }
 const rt=profile(FLOORS);set(bands,FLOORS,centerX(FLOORS),FLOORS*FLOOR_HEIGHT,0,19*rt+.25,.55,13.1*rt+.25);
 for(const inst of windowGroups){inst.count=inst.userData.ids.length;inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();}
 // Original asymmetric tapering champagne fins; luminous accents emphasize the silhouette.
 for(const a of [-.68,.56,2.52,3.85]){
  const points=[];for(let i=0;i<=FLOORS;i++)points.push(pt(a+.14*Math.sin(i/FLOORS*Math.PI),i,.33));
  const curve=new T.CatmullRomCurve3(points);mesh(new T.TubeGeometry(curve,125,.21,8),bronze,0,0,0,tower);
  const verts=[],ix=[];for(let f=0;f<=FLOORS;f++){const shift=.14*Math.sin(f/FLOORS*Math.PI),w=.028+.023*Math.sin(f/FLOORS*Math.PI);for(const sign of [-1,1]){const p=pt(a+shift+sign*w,f,.43);verts.push(p.x,p.y,p.z);}if(f<FLOORS){const k=f*2;ix.push(k,k+2,k+1,k+1,k+2,k+3);}}
  const fin=new T.BufferGeometry();fin.setAttribute('position',new T.Float32BufferAttribute(verts,3));fin.setIndex(ix);fin.computeVertexNormals();const bm=bronze.clone();bm.side=T.DoubleSide;mesh(fin,bm,0,0,0,tower);

  const goldCurve=new T.CatmullRomCurve3(points.map((p,i)=>p.clone().addScaledVector(V(Math.cos(a),0,Math.sin(a)),.19)));
  mesh(new T.TubeGeometry(goldCurve,125,.065,7),bronzeLight,0,0,0,tower);
 }
 // Crown and landscaped roof: clean sloped lattice rather than a copied outline.
 const roofY=FLOORS*FLOOR_HEIGHT;const cap=mesh(new T.CylinderGeometry(1,1,1,80),bronze,centerX(FLOORS),roofY+.27,0,tower);cap.scale.set(19*rt+.36,.55,13.1*rt+.36);
 const pool=block(9.9,.18,4.7,new T.MeshPhysicalMaterial({color:'#498d9c',roughness:.095,metalness:.28,clearcoat:1}),centerX(FLOORS)-.8,roofY+.75,-1.7,tower);
 block(10.3,.22,5.1,stone,centerX(FLOORS)-.8,roofY+.59,-1.7,tower);
 for(let i=0;i<5;i++){block(.62,.10,1.55,stone,centerX(FLOORS)-3+i*1.35,roofY+.64,3.6,tower);}
 for(let i=0;i<5;i++){block(.09,2.1,.09,bronze,centerX(FLOORS)+4.8,roofY+1.6,-4+i*1.25,tower);block(4.5,.08,.14,bronze,centerX(FLOORS)+3.6,roofY+2.7,-4+i*1.25,tower);}
 const rooftopPick=[cap,pool];
 const railPoints=[];for(let i=0;i<=80;i++){const p=pt(i/80*TAU,FLOORS,.26);p.y+=1.17;railPoints.push(p);}
 mesh(new T.TubeGeometry(new T.CatmullRomCurve3(railPoints),100,.07,6),bronzeLight,0,0,0,tower);
 const crownPath=[];for(let i=0;i<=36;i++){const a=-.72+i/36*2.15,p=pt(a,FLOORS,.35);p.y+=1.3+6.6*Math.sin(i/36*Math.PI);crownPath.push(p);}
 mesh(new T.TubeGeometry(new T.CatmullRomCurve3(crownPath),60,.19,8),bronzeLight,0,0,0,tower);
 for(let i=0;i<=36;i+=3){const p=crownPath[i],base=pt(-.72+i/36*2.15,FLOORS,.35),height=p.y-base.y;block(.15,height,.15,bronze,p.x,base.y+height/2,p.z,tower);}
 for(let i=0;i<24;i++){const a=i/24*TAU,p=pt(a,FLOORS,-1.1);mesh(new T.CylinderGeometry(.04,.04,1.1,5),bronze,p.x,roofY+.73,p.z,tower);}
 // Lobby entrance with a real, recessed canopy.
 block(14,.34,5.3,bronzeLight,0,5.45,17.2,tower);for(const x of [-6.6,6.6])block(.35,5,.35,bronze,x,2.65,19.5,tower);
 const sign=tex(512,96,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='34px Georgia';c.fillStyle='#f6d7a2';c.textAlign='center';c.fillText('A U R E O N',w/2,58);});
 const signMesh=mesh(new T.PlaneGeometry(10.4,1.9),new T.MeshBasicMaterial({map:sign,transparent:true,depthWrite:false}),0,4.25,18.12,tower);

 // A fully glazed double-height street frontage with structural columns and a recessed warm interior.
 const lobbyGlass=new T.MeshPhysicalMaterial({color:'#8bafa9',roughness:.12,metalness:.62,transparent:true,opacity:.54,clearcoat:1});
 const lobbyLight=new T.MeshStandardMaterial({color:'#d8b48a',emissive:'#c48f55',emissiveIntensity:.48,roughness:.65});
 block(15,4.6,.24,lobbyLight,0,2.6,15.2,tower);
 for(let x=-7.5;x<=7.5;x+=1.25){block(.085,5.25,.25,bronze,x,2.7,18.1,tower);if(x<7.5)block(1.17,4.95,.07,lobbyGlass,x+.625,2.65,18.04,tower);}
 const entrancePick=block(2.9,3.8,.05,lobbyGlass,0,2.0,18.17,tower);block(.065,3.8,.13,bronze,0,2.0,18.23,tower);block(15.6,.12,.38,bronze,0,5.18,18.1,tower);block(15.6,.14,.38,bronze,0,.18,18.1,tower);
 for(let i=0;i<5;i++)block(17+i*1.1,.13,1.3,stone,0,.13*(5-i),19.6+i*.63,tower);
 
 // Hover feedback is a slim gold frame attached to the exact selected pane.
 const outline=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1,1,.17)),new T.LineBasicMaterial({color:'#ffe5ae',depthTest:false,transparent:true,opacity:.94}));
 outline.visible=false;outline.renderOrder=10;tower.add(outline);
 const ray=new T.Raycaster(),ptr=new Map();let moved=0,pinch=0,hoverLast='',animation=null,selected=initial||apartment(40,5),hoverTime=0;
 const orbit={theta:.22,targetTheta:.22,phi:.075,targetPhi:.075,distance:282,targetDistance:282,height:90,targetHeight:90};
 const camPos=(theta,phi,d,h)=>V(Math.sin(theta)*d*Math.cos(phi),h+Math.sin(phi)*d,Math.cos(theta)*d*Math.cos(phi));
 const look=(position,target)=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(position,target,V(0,1,0)));
 function setCamera(){const p=camPos(orbit.theta,orbit.phi,orbit.distance,orbit.height);camera.position.copy(p);camera.lookAt(0,orbit.height,0);}
 setCamera();
 function highlight(a,notify=true){
  selected=a;const p=paneGeometry(a.floor,a.pane);outline.visible=true;outline.position.copy(p.c).addScaledVector(p.normal,.145);outline.rotation.y=p.rot;outline.scale.set(p.width,3.04,1);
  if(notify)callbacks.select?.(a);
 }
 function closestPane(){return ((Math.round((Math.PI/2-orbit.theta)/TAU*PANES)-1)%PANES+PANES)%PANES;}
 highlight(selected);if(!initial)outline.visible=false;
 function focusFloor(floor){
  const a=apartment(floor,closestPane());highlight(a);orbit.targetHeight=(a.floor-.5)*FLOOR_HEIGHT;orbit.targetDistance=113;orbit.targetPhi=.025;callbacks.zoom?.(true);
 }
 function chooseWing(pane){const a=apartment(selected.floor,pane);highlight(a);const p=paneGeometry(a.floor,a.pane);const theta=Math.atan2(p.normal.x,p.normal.z);orbit.targetTheta=orbit.theta+Math.atan2(Math.sin(theta-orbit.theta),Math.cos(theta-orbit.theta));orbit.targetHeight=p.c.y;orbit.targetDistance=100;orbit.targetPhi=.02;callbacks.zoom?.(true);}
 function pick(e){
  const b=canvas.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),camera);
  const hit=ray.intersectObjects([...windowGroups,...rooftopPick,entrancePick],false)[0];if(hit?.object===entrancePick)return apartment(1,0);if(hit&&rooftopPick.includes(hit.object))return apartment(52,0);if(hit&&hit.instanceId!=null){const id=hit.object.userData.ids[hit.instanceId];if(id)return apartment(...id);}return null;
 }
 function enter(a=selected){
  if(animation)return;highlight(a);const frame=a.kind==='roof'?{c:V(centerX(FLOORS),roofY+.8,0),normal:V(.05,.92,.4).normalize()}:a.kind==='lobby'?{c:V(0,2.4,18.2),normal:V(0,0,1)}:paneGeometry(a.floor,a.pane);
  const start=camera.position.clone(),q0=camera.quaternion.clone();
  const near=frame.c.clone().addScaledVector(frame.normal,7),through=frame.c.clone().addScaledVector(frame.normal,-.65);
  const mid=frame.c.clone().addScaledVector(frame.normal,Math.max(28,start.distanceTo(frame.c)*.36));mid.y=frame.c.y+3;
  const q1=look(near,frame.c);animation={type:'enter',t:0,run(dt){
    this.t=Math.min(1,this.t+dt/(matchMedia('(prefers-reduced-motion: reduce)').matches?.7:2.6));const s=this.t*this.t*(3-2*this.t),u=1-s;
    camera.position.copy(start).multiplyScalar(u*u*u).addScaledVector(mid,3*u*u*s).addScaledVector(near,3*u*s*s).addScaledVector(through,s*s*s);
    camera.quaternion.slerpQuaternions(q0,q1,Math.min(1,s*1.35));callbacks.fly?.(this.t);
    if(this.t===1){const finished=a;animation={type:'ended',run(){}};callbacks.enter?.(finished);}
   }};
 }
 function zoom(mult){orbit.targetDistance=clamp(orbit.targetDistance*mult,42,390);callbacks.zoom?.(orbit.targetDistance<180);}
 function reset(){orbit.targetDistance=282;orbit.targetHeight=90;orbit.targetPhi=.075;orbit.targetTheta=orbit.theta+Math.atan2(Math.sin(.22-orbit.theta),Math.cos(.22-orbit.theta));callbacks.zoom?.(false);}
 if(initial){
  const p=paneGeometry(initial.floor,initial.pane),start=p.c.clone().addScaledVector(p.normal,8),end=p.c.clone().addScaledVector(p.normal,100);end.y=p.c.y+5;
  camera.position.copy(start);camera.lookAt(p.c);const qa=camera.quaternion.clone(),qb=look(end,V(0,p.c.y,0));
  orbit.theta=orbit.targetTheta=Math.atan2(p.normal.x,p.normal.z);orbit.height=orbit.targetHeight=p.c.y;orbit.distance=orbit.targetDistance=100;orbit.phi=orbit.targetPhi=.05;
  animation={type:'return',t:0,run(dt){this.t=Math.min(1,this.t+dt/1.45);const s=this.t*this.t*(3-2*this.t);camera.position.lerpVectors(start,end,s);camera.quaternion.slerpQuaternions(qa,qb,s);if(this.t===1)animation=null;}};
 }
 on(canvas,'pointerdown',e=>{if(animation)return;canvas.setPointerCapture(e.pointerId);ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});moved=0;pinch=0;});
 on(canvas,'pointermove',e=>{if(animation)return;const p=ptr.get(e.pointerId);
  if(!p){if(e.pointerType==='mouse'&&performance.now()-hoverTime>72){hoverTime=performance.now();const a=pick(e);canvas.style.cursor=a?'pointer':'grab';if(a){const k=a.floor+':'+a.pane;highlight(a,false);if(k!==hoverLast)callbacks.hover?.(a,e.clientX,e.clientY);else callbacks.hover?.(a,e.clientX,e.clientY);hoverLast=k;}else{outline.visible=false;callbacks.hover?.(null);hoverLast='';}}return;}
  const dx=e.clientX-p.x,dy=e.clientY-p.y;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});moved+=Math.abs(dx)+Math.abs(dy);
  if(ptr.size>1){const [a,b]=[...ptr.values()],q=Math.hypot(a.x-b.x,a.y-b.y);if(pinch)zoom(pinch/q);pinch=q;return;}
  orbit.targetTheta-=dx*.006;orbit.targetPhi=clamp(orbit.targetPhi+dy*.004,-.18,.67);callbacks.hover?.(null);outline.visible=false;
 });
 on(canvas,'pointerup',e=>{if(animation)return;ptr.delete(e.pointerId);if(moved<10&&ptr.size===0){const a=pick(e);if(a)enter(a);}pinch=0;});
 on(canvas,'pointercancel',e=>{ptr.delete(e.pointerId);pinch=0;});
 on(canvas,'wheel',e=>{e.preventDefault();if(!animation)zoom(Math.exp(e.deltaY*.0012));},{passive:false});
 on(canvas,'pointerleave',()=>callbacks.hover?.(null));
 on(canvas,'webglcontextlost',e=>{e.preventDefault();R.setAnimationLoop(null);callbacks.fallback?.();});
 const clock=new T.Clock();let first=true;
 R.setAnimationLoop(()=>{if(disposed)return;const dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime;
  if(animation)animation.run(dt);else{const s=1-Math.exp(-dt*5.7);orbit.theta=T.MathUtils.lerp(orbit.theta,orbit.targetTheta,s);orbit.phi=T.MathUtils.lerp(orbit.phi,orbit.targetPhi,s);orbit.distance=T.MathUtils.lerp(orbit.distance,orbit.targetDistance,s);orbit.height=T.MathUtils.lerp(orbit.height,orbit.targetHeight,s);setCamera();}
  for(let i=0;i<traffic.length;i++){const a=traffic[i],bound=grid*half*2,z=((a.start+bound/2+t*a.speed*a.dir)%bound+bound)%bound-bound/2;set(cars,i,a.axis?z:a.road+a.dir*1.9,.37,a.axis?a.road+a.dir*1.9:z,1.15,.62,2.4,a.axis?Math.PI/2:0);}cars.instanceMatrix.needsUpdate=true;
  try{R.render(S,camera);}catch(e){console.error(e);R.setAnimationLoop(null);callbacks.fallback?.();return;}
  if(first){first=false;callbacks.ready?.();}
 });
 return {focusFloor,chooseWing,enter,zoom,reset,selected:()=>selected,dispose(){disposed=true;R.setAnimationLoop(null);listeners.forEach(([t,e,f,o])=>t.removeEventListener(e,f,o));const gs=new Set(),ms=new Set(),ts=new Set();S.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}}});if(S.environment)ts.add(S.environment);gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());R.dispose();canvas.remove();}};
}
