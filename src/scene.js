import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import {ASSETS,MODELS,modelURL} from './assets.js';
import {layoutFor} from './layouts.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const clamp=T.MathUtils.clamp;
const lerp=T.MathUtils.lerp;
export async function createScene(el,joy,callbacks={},unit={floor:50,styleIndex:0,room:'living',id:'5001'}){
 const themeIndex=unit.styleIndex??0;
 const themes=[['#d7cdbb','#c5b6a2','#e1bf9c','#decbac'],['#e1e2de','#aebbbd','#e6dccc','#eeeae4'],['#d9c9b5','#bba78f','#d3ac7f','#c3ab8d'],['#a7a5a2','#8a8b8b','#8b766b','#b6ad9e'],['#e4d4bb','#b0c1bb','#d8b27b','#d9cbb4'],['#c4c6b7','#82968b','#aa7859','#e0ca9f'],['#bcb8ae','#b5a69c','#a49a87','#b9b1a4'],['#ded7c9','#a8b59b','#c9a981','#ddd1be']];
 const theme=themes[themeIndex%themes.length];
 const mobile=matchMedia('(pointer:coarse)').matches;
 const R=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 R.setPixelRatio(Math.min(devicePixelRatio,mobile?1.35:1.75));
 R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
 R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=.98;R.outputColorSpace=T.SRGBColorSpace;
 el.appendChild(R.domElement);
 const S=new T.Scene(),cam=new T.PerspectiveCamera(61,1,.05,180);cam.rotation.order='YXZ';
 S.background=new T.Color('#9cacc1');
 function resize(){R.setSize(el.clientWidth||innerWidth,el.clientHeight||innerHeight);cam.aspect=(el.clientWidth||innerWidth)/(el.clientHeight||innerHeight);cam.fov=cam.aspect<1?72:58;cam.updateProjectionMatrix();}
 resize();addEventListener('resize',resize);
 const TL=new T.TextureLoader(),GL=new GLTFLoader();
 const loaded={}; let completed=0;
 const layout=layoutFor(unit);
 const jobs=Object.keys(MODELS).filter(k=>layout.kind==='residence'||(layout.kind==='roof'?['coffee','sink','cabinet','drawers','stool','plant','vase','diningChair','table'].includes(k):['chair','lounge','sofa','loveseat','lamp','plant','smallPlant','vase'].includes(k)));
 const report=()=>callbacks.progress?.(Math.min(99,Math.round(++completed/(jobs.length+5)*100)));
 const loadModel=async key=>{try{loaded[key]=(await GL.loadAsync(modelURL(key))).scene;}catch(e){console.warn('Asset failed',key,e);}finally{report();}};
 const loadMat=async(name,repeatX,repeatY,roughness=1)=>{
  const maps=await Promise.all(['Diffuse','Rough','nor_gl'].map(n=>TL.loadAsync(ASSETS+'PBR/'+name+'/'+n+'.jpg')));
  maps.forEach((m,i)=>{m.colorSpace=i===0?T.SRGBColorSpace:T.NoColorSpace;m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(repeatX,repeatY);m.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());});
  return new T.MeshStandardMaterial({map:maps[0],roughnessMap:maps[1],normalMap:maps[2],normalScale:new T.Vector2(.45,.45),roughness});
 };
 const [wood,marble,linen,sky,skyline]=await Promise.all([
  loadMat('walnut_veneer',4,4,.85).finally(report),
  loadMat('marble_01',3,3,.55).finally(report),
  loadMat('rough_linen',3,3,.95).finally(report),
  Promise.all([new RGBELoader().loadAsync(ASSETS+'Environment/'+(layout.kind==='lobby'?'shanghai_bund':'homecoming_center_rooftop')+'.hdr'),TL.loadAsync(ASSETS+'Environment/'+(layout.kind==='lobby'?'shanghai_bund':'homecoming_center_rooftop')+'.jpg')]).finally(report),
  TL.loadAsync(ASSETS+'Environment/aureon-skyline.png').finally(report),
  ...jobs.map(loadModel)
 ]);
 const [hdr,pano]=sky; hdr.mapping=T.EquirectangularReflectionMapping; pano.mapping=T.EquirectangularReflectionMapping;pano.colorSpace=T.SRGBColorSpace;
 S.environment=hdr;S.background=pano;S.environmentIntensity=.75;S.backgroundRotation.y=.5;S.environmentRotation.y=.5;
 // A distant high-rise skyline, rather than a street-level photograph.
 skyline.colorSpace=T.SRGBColorSpace;const skylineMat=new T.MeshBasicMaterial({map:skyline,side:T.DoubleSide,toneMapped:false});const skylinePlane=new T.Mesh(new T.PlaneGeometry(190,95),skylineMat);skylinePlane.position.set(0,-5+(50-unit.floor)*.72,-65);if(layout.kind!=='lobby')S.add(skylinePlane);const westSky=skylinePlane.clone();westSky.position.set(-65,skylinePlane.position.y,2);westSky.rotation.y=Math.PI/2;if(layout.kind!=='lobby')S.add(westSky);
 const solids=[],pickables=[],lamps=[],emissions=[],moving=[];
 const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
 const sc=shadowCanvas.getContext('2d');const sg=sc.createRadialGradient(64,64,5,64,64,63);sg.addColorStop(0,'rgba(22,18,14,.32)');sg.addColorStop(.55,'rgba(22,18,14,.22)');sg.addColorStop(1,'rgba(22,18,14,0)');sc.fillStyle=sg;sc.fillRect(0,0,128,128);
 const shadowTex=new T.CanvasTexture(shadowCanvas);shadowTex.colorSpace=T.SRGBColorSpace;
 const contactMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});
 function contact(x,z,w,d,y=.04){const c=new T.Mesh(new T.PlaneGeometry(w,d),contactMat);c.rotation.x=-Math.PI/2;c.position.set(x,y,z);c.renderOrder=2;S.add(c);}

 const mat=(color,roughness=.7,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const plaster=mat(theme[0],.95),ceiling=mat('#e6dfd0',.95),charcoal=mat('#242625',.55,.18),bronze=mat('#8b7456',.32,.72),cream=mat('#e3d6c6',.9),dark=mat('#332b24',.65);
 const glass=new T.MeshPhysicalMaterial({color:0xc2dcdf,roughness:.08,metalness:.1,transparent:true,opacity:.10,depthWrite:false,side:T.DoubleSide});
 const rugMat=linen.clone();rugMat.color.set(theme[1]);wood.color.set(theme[2]);marble.color.set(theme[3]);
 const woodWall=wood.clone();woodWall.map=wood.map.clone();woodWall.map.repeat.set(2,2);
 const marbleWall=marble.clone();marbleWall.map=marble.map.clone();marbleWall.map.repeat.set(1.5,1.5);
 const obj=(g,m,x,y,z,parent=S)=>{const a=new T.Mesh(g,m);a.position.set(x,y,z);a.castShadow=a.receiveShadow=true;parent.add(a);return a;};
 const block=(w,h,d,m,x,y,z,parent=S)=>obj(new T.BoxGeometry(w,h,d),m,x,y,z,parent);
 const cyl=(r,h,m,x,y,z,parent=S)=>obj(new T.CylinderGeometry(r,r,h,40),m,x,y,z,parent);
 const collide=(mesh,expand=.18)=>{mesh.updateMatrixWorld(true);const b=new T.Box3().setFromObject(mesh);b.min.x-=expand;b.max.x+=expand;b.min.z-=expand;b.max.z+=expand;solids.push(b);};
 const wall=(w,h,d,m,x,y,z)=>{let a=block(w,h,d,m,x,y,z);collide(a,.15);return a;};
 const model=(key,x,z,rotation=0,y=0,scale=1,solid=true,action)=>{
  if(!loaded[key])return null;
  const a=loaded[key].clone(true);a.rotation.y=rotation;a.scale.setScalar(scale);a.updateMatrixWorld(true);
  const b=new T.Box3().setFromObject(a),c=b.getCenter(new T.Vector3());a.position.set(x-c.x,y-b.min.y,z-c.z);
  a.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true;if(action){m.userData.action=action;pickables.push(m);}}});S.add(a);if(solid){collide(a);if(y===0){const d=b.getSize(new T.Vector3());contact(x,z,d.x*1.35,d.z*1.35);}}return a;
 };
 const plan=layoutFor(unit),{w:W,d:D,h:H}=plan,roof=plan.kind==='roof',lobby=plan.kind==='lobby';
 const seats={},drapes=[],waterMeshes=[],screens=[],leds={},elevatorDoors=[],bedsideLights=[];
 const VIEWS={};const accent=mat(theme[1],.82),darkMetal=mat('#252e31',.35,.72),stone=marble.clone();
 const upholstery=linen.clone();upholstery.color.set(themeIndex%3===0?'#d8cbb5':themeIndex%3===1?'#aab7b2':'#a89988');
 const soft=(w,h,d,m,x,y,z,parent=S,r=.08)=>obj(new RoundedBoxGeometry(w,h,d,4,Math.min(r,h*.47,d*.25,w*.25)),m,x,y,z,parent);
 const pick=(o,k)=>{if(o)o.traverse(m=>{if(m.isMesh){m.userData.action=k;pickables.push(m);}});return o;};
 // Each model is fitted to furniture-scale dimensions, not arbitrarily enlarged.
 function fit(key,x,z,rot=0,y=0,maxW=99,maxD=99,maxH=99,solid=true,action){
  if(!loaded[key])return null;const tmp=loaded[key].clone(true);tmp.rotation.y=rot;tmp.updateMatrixWorld(true);const b=new T.Box3().setFromObject(tmp).getSize(new T.Vector3());const scale=Math.min(maxW/b.x,maxD/b.z,maxH/b.y,1.3);
  const a=model(key,x,z,rot,y,scale,solid,action);if(action?.startsWith('sit-'))seats[action]=[[x,1.1,z],[x,1.3,z+2]];return a;
 }
 function floor(x,z,w,d,m){return block(w,.16,d,m,x,-.08,z);}
 floor(0,0,W,D,roof?wood:marble);
 // Finely spaced, recessed flooring joints and skirting.
 const seam=mat('#504b42',.98);
 for(let x=-W/2+.6;x<W/2;x+=.6)block(.008,.002,D,seam,x,.003,0);
 const wallH=H-.1;
 function partition(ax,az,bx,bz,gap=true){
  const horizontal=Math.abs(bx-ax)>Math.abs(bz-az),len=Math.hypot(bx-ax,bz-az);
  if(len<.38)return;const door=gap?Math.min(1.13,len*.71):0;
  const seg=(start,end,height=wallH,y=wallH/2)=>{if(end-start<.06)return;const mid=(start+end)/2;const x=ax+(bx-ax)*mid/len,z=az+(bz-az)*mid/len; if(height===wallH)wall(horizontal?end-start:.13,height,horizontal?.13:end-start,plaster,x,y,z);else block(horizontal?end-start:.13,height,horizontal?.13:end-start,plaster,x,y,z);};
  if(door){const center=len/2;seg(0,center-door/2);seg(center+door/2,len);seg(center-door/2,center+door/2,wallH-2.24,(wallH+2.24)/2);let x=(ax+bx)/2,z=(az+bz)/2;block(horizontal?door+.10:.2,.065,horizontal?.2:door+.10,wood,x,2.24,z);}
  else seg(0,len);
 }
 function glazing(z,w,height,centerX=0){
  const count=Math.ceil(w/1.53),step=w/count;
  for(let i=0;i<count;i++){const x=centerX-w/2+(i+.5)*step;const a=block(step-.07,height-.15,.025,glass,x,height/2,z);a.castShadow=false;block(.065,height,.13,bronze,x-step/2,height/2,z);}
  block(.065,height,.13,bronze,centerX+w/2,height/2,z);block(w,.075,.16,bronze,centerX,.04,z);block(w,.075,.16,bronze,centerX,height-.04,z);
 }
 if(!roof){
  block(W+.35,.22,D+.35,ceiling,0,H,0);
  wall(.22,H,D,plaster,W/2+.055,H/2,0);
  if(plan.index===3||plan.index===5){const x=-W/2;for(let z=-D/2;z<D/2;z+=1.3){const a=block(.025,H-.14,1.24,glass,x,H/2,z+.65);a.castShadow=false;block(.13,H,.065,bronze,x,H/2,z);} } else wall(.22,H,D,plaster,-W/2-.055,H/2,0);
  glazing(-D/2,W,H);
  if(lobby)glazing(D/2,W,H);else wall(W+.25,H,.2,plaster,0,H/2,D/2+.06);
  for(const x of [-W/2+.10,W/2-.10])block(.06,.13,D,wood,x,.065,0);
  block(W,.13,.06,wood,0,.065,D/2-.1);
  // Only private rooms get partitions. Each boundary has a real open doorway.
  if(!lobby){
   const drawn=new Set();
   for(const room of plan.rooms){if(!['bedroom','bath','office'].includes(room.type)||(plan.index===0&&room.type==='bedroom'))continue;
    const {minX:a,maxX:b,minZ:c,maxZ:d}=room;
    for(const [x0,z0,x1,z1] of [[a,c,b,c],[a,d,b,d],[a,c,a,d],[b,c,b,d]]){
     if((x0===x1&&Math.abs(Math.abs(x0)-W/2)<.01)||(z0===z1&&Math.abs(Math.abs(z0)-D/2)<.01))continue;
     // Deduplicate exact overlapping private boundaries.
     const k=[x0,z0,x1,z1].map(n=>n.toFixed(3)).join(':');if(drawn.has(k))continue;drawn.add(k);partition(x0,z0,x1,z1,true);
    }
   }
  }
  // Real folded drapes on north glazing, with a matching rail.
  const curtainMat=new T.MeshPhysicalMaterial({color:theme[0],roughness:1,sheen:.85,sheenColor:new T.Color('#e6d8bf'),side:T.DoubleSide});
  for(const room of plan.rooms.filter(r=>r.b[1]===0&&['living','bedroom','dining'].includes(r.type))){
   block(room.w-.16,.045,.045,bronze,room.x,H-.15,-D/2+.18);
   for(const side of [-1,1]){const m=obj(new T.PlaneGeometry(1,H-.28,64,1),curtainMat,0,H/2-.08,-D/2+.18);m.frustumCulled=false;pick(m,'curtain');drapes.push({m,side,x:room.x,w:room.w});}
  }
 }
 function updateDrapes(q){for(const {m,side,x,w} of drapes){const p=m.geometry.attributes.position,panel=.52+(w/2-.54)*q;for(let i=0;i<p.count;i++){const u=(i%65)/64;p.setX(i,x+side*(w/2-.08-u*panel));p.setZ(i,Math.sin(u*48)*(.045+.035*(1-q)));}p.needsUpdate=true;m.geometry.computeVertexNormals();m.geometry.computeBoundingSphere();}}
 updateDrapes(0);let curtainWidth=0;
 // Architecture-scaled furniture with fabric seams, cushion bevels, contact shadows.
 function sofa(x,z,w,rot,color=upholstery,key='sit-sofa'){
  const g=new T.Group();S.add(g);g.position.set(x,0,z);g.rotation.y=rot;
  soft(w,.25,.9,color,0,.28,0,g,.13);soft(w,.55,.24,color,0,.62,.34,g,.12);
  for(const x1 of [-w/2+.13,w/2-.13])soft(.25,.43,.90,color,x1,.51,0,g,.11);
  const n=w>2.7?3:2,cw=(w-.52)/n;
  for(let i=0;i<n;i++){const cx=(i-(n-1)/2)*cw;soft(cw-.025,.17,.63,color,cx,.47,-.07,g,.07);const cushion=soft(cw-.04,.42,.18,color,cx,.73,.24,g,.08);cushion.rotation.x=-.12;}
  for(const x1 of [-w/2+.16,w/2-.16])for(const z1 of [-.32,.32])block(.12,.13,.14,darkMetal,x1,.07,z1,g);
  pick(g,key);collide(g);contact(x,z,w*1.1,1.13);
  seats[key]=[[x,1.12,z],[x+Math.sin(rot)*-3,1.25,z-Math.cos(rot)*3]];
 }
 function table(x,z,w,d,top=marble,y=.44){
  const g=new T.Group();S.add(g);g.position.set(x,0,z);soft(w,.085,d,top,0,y,0,g,.06);soft(w*.52,y-.05,d*.54,darkMetal,0,(y-.05)/2,0,g,.08);collide(g);contact(x,z,w*1.2,d*1.2);return g;
 }
 function art(x,y,z,rot,width=1.2){
  const g=new T.Group();S.add(g);g.position.set(x,y,z);g.rotation.y=rot;block(width,.83,.035,darkMetal,0,0,0,g);block(width-.065,.765,.015,cream,0,0,.028,g);
  const a=soft(width*.47,.42,.018,accent,-width*.12,0,.045,g,.006);a.rotation.z=.33;
  const b=soft(width*.22,.44,.018,bronze,width*.25,-.11,.048,g,.007);b.rotation.z=-.42;
 }
 function light(x,z,power=20,height=H-.18){
  const bulb=new T.MeshStandardMaterial({color:'#fff4df',emissive:'#ffdb9c',emissiveIntensity:2,roughness:.5});emissions.push(bulb);cyl(.075,.03,bronze,x,height+.02,z).castShadow=false;const disk=cyl(.055,.027,bulb,x,height,z);pick(disk,'lights');disk.castShadow=false;
  const l=new T.SpotLight('#ffe3bd',power,Math.max(8,height+2),Math.PI/3,.8,2);l.position.set(x,height-.07,z);l.target.position.set(x,0,z);S.add(l,l.target);lamps.push(l);
 }
 const glowMat=new T.MeshStandardMaterial({color:'#ffe5c2',emissive:'#ffc994',emissiveIntensity:1.75});emissions.push(glowMat);
 function hinge(m,match,side,action,angle){if(!m)return;m.updateMatrixWorld(true);const candidates=[];m.traverse(o=>{if(o.isMesh&&match(o.name))candidates.push(o);});for(const mesh of candidates){mesh.geometry.computeBoundingBox();const b=mesh.geometry.boundingBox,p=new T.Vector3(side>0?b.max.x:b.min.x,b.min.y,(b.min.z+b.max.z)/2);mesh.localToWorld(p);const pivot=new T.Group();pivot.position.copy(p);S.add(pivot);pivot.updateMatrixWorld(true);pivot.attach(mesh);pick(mesh,action);moving.push({pivot,action,angle});}}
 function addTV(x,z,rot){
  const g=new T.Group();g.rotation.y=rot;g.position.set(x,0,z);S.add(g);const body=soft(1.9,1.15,.075,charcoal,0,1.41,0,g,.035);pick(body,'tv');
  const sc=new T.CanvasTexture(Object.assign(document.createElement('canvas'),{width:512,height:288}));sc.colorSpace=T.SRGBColorSpace;
  const screen=obj(new T.PlaneGeometry(1.84,1.08),new T.MeshBasicMaterial({map:sc}),0,1.41,.044,g);screen.visible=false;pick(screen,'tv');screens.push({screen,sc,ctx:sc.image.getContext('2d')});
  soft(2.1,.31,.40,woodWall,0,.36,.15,g,.055);
 }
 const at=(r,fx,fz)=>[r.minX+r.w*fx,r.minZ+r.d*fz];
 const fitAt=(r,key,fx,fz,rot=0,y=0,mw=99,md=99,mh=99,solid=true,act)=>fit(key,...at(r,fx,fz),rot,y,mw,md,mh,solid,act);
 const rug=(r,fx=.5,fz=.52,ww=.72,dd=.61)=>{const [x,z]=at(r,fx,fz);block(r.w*ww,.018,r.d*dd,rugMat,x,.016,z);};
 for(const r of plan.rooms){
  const {x,z,w,d,minX,maxX,minZ,maxZ,type,id}=r;
  const key='sit-'+id;
  // Exactly one material treatment and furniture arrangement per room type.
  if(['living','bedroom','office','waiting','dining'].includes(type))block(w-.09,.020,d-.09,wood,x,.011,z);
  if(!roof){light(x,z,lobby?90:24);if(w>5)light(x-w*.27,z,lobby?80:23);}
  if(type==='living'||type==='waiting'){
   rug(r);const wide=w>5.5,diff=(plan.index+unit.styleIndex)%3;
   const [sx,sz]=at(r,diff===0?.37:.55,.70);
   if(plan.index===1||plan.index===4||type==='waiting')fit(plan.index===4?'sofa':'loveseat',sx,sz,Math.PI,0,Math.min(w*.73,3.8),1.25,1.15,true,key);else sofa(sx,sz,Math.min(w*.67,wide?3.7:2.6),0,upholstery,key);
   if(wide&&d>4.8){if(plan.index===3||plan.index===5)sofa(minX+.7,z-.35,Math.min(d*.55,3.2),Math.PI/2,cream,key+'-sectional');else fitAt(r,'lounge',.15,.31,Math.PI*.4,0,1.15,1.15,1.15,true,key+'-chair');}
   const [cx,cz]=at(r,.52,.44);table(cx,cz,Math.min(w*.32,1.55),Math.min(d*.19,.92));fit('vase',cx+.14,cz,0,.49,.28,.28,.37,false);block(.22,.035,.15,accent,cx-.21,.50,cz);
   if(plan.index===5||plan.index===3){fitAt(r,'pendant',.48,.45,0,H-1.10,1.2,1.2,.70,false,'lights');}
   fitAt(r,'plant',.88,.14,0,0,.7,.7,1.9,true);if(wide)fitAt(r,'chair',.84,.44,Math.PI*-.25,0,.95,.95,.95,true,key+'-armchair');
   // Television on an integrated low console; it faces seating, not the wall.
   if(type==='living'&&d>3){addTV(x,minZ+.6,0);}
   if(type==='waiting')fitAt(r,'smallPlant',.12,.84,0,0,.55,.55,1,false);
  } else if(type==='dining'){
   rug(r,.5,.5,.88,.85);const tw=Math.min(w*.58,2.6),td=Math.min(d*.39,1.15);
   fit('table',x,z,0,0,tw,td,.83,true);for(const dx of [-tw*.28,tw*.28])for(const zz of [-td*.76,td*.76])fit('diningChair',x+dx,z+zz,zz<0?Math.PI:0,0,.57,.60,.92,true,key+'-'+dx+'-'+zz);
   fit('vase',x,z,0,.82,.22,.22,.32,false);fit('pendant',x,z,0,H-1.10,1.0,1,.65,false,'lights');
  } else if(type==='kitchen'||type==='bar'){
   const long=w>d, n=Math.max(2,Math.min(6,Math.floor((long?w:d)/.68)-1)),step=.62;
   const wx=long?x:maxX-.42,wz=long?minZ+.45:z,rot=long?0:-Math.PI/2;
   let sinkModel=null;
   for(let j=0;j<n;j++){const offset=(j-(n-1)/2)*step,px=wx+(long?offset:0),pz=wz+(long?0:offset);const m=fit(j===1?'sink':j===2?'drawers':'cabinet',px,pz,rot,0,long?step:.73,long?.73:step,.92,true);if(j===1)sinkModel=m;}
   block(long?n*step+.08:.79,.065,long?.79:n*step+.08,marble,wx,.95,wz);
   if(type==='kitchen'){
    if(!long)for(let j=0;j<n-1;j++)fit('upper',wx+.12,wz+(j-(n-1)/2)*step,rot,1.55,.50,.61,.72,false);
    const [fx,fz]=long?[minX+.48,wz]:[wx,maxZ-.48];fit('fridge',fx,fz,rot,0,.85,.85,2.05,true);
    const ax=wx+(long?step*.7:0),az=wz+(long?0:step*.7);fit('cooktop',ax,az,rot,1,.55,.55,.12,false,'cooktop');leds.cooktop=obj(new T.RingGeometry(.105,.12,32),new T.MeshBasicMaterial({color:'#ff6e35',side:T.DoubleSide}),ax,1.06,az);leds.cooktop.rotation.x=-Math.PI/2;
   }
   const cx=wx+(long?-step*.9:0),cz=wz+(long?0:-step*.9);fit('coffee',cx,cz,rot,.99,.43,.43,.44,false,'coffee');leds.coffee=obj(new T.SphereGeometry(.014,10,8),new T.MeshBasicMaterial({color:'#49ef9f'}),cx+.13,1.13,cz+.14);
   hinge(sinkModel,n=>n.toLowerCase().includes('opening_on_hinge_1'),1,'cabinet',1.05);hinge(sinkModel,n=>n.toLowerCase().includes('opening_on_hinge_2'),-1,'cabinet',-1.05);
   if(w>3.9&&d>3.9){const ox=long?x:x-.45,oz=long?z+.45:z;const iw=Math.min(2.4,w*.55),depth=.86;const island=soft(iw,.88,depth,woodWall,ox,.45,oz,S,.06);collide(island);soft(iw+.12,.08,depth+.13,marble,ox,.93,oz,S,.035);for(const dx of [-iw*.28,iw*.28])fit('stool',ox+dx,oz+.85,Math.PI,0,.50,.52,.81,true,key+'-'+dx);}
   else if(w>3.4&&d>2.7)fit('table',x-.75,z+.65,0,0,1,.70,.78,true);
  } else if(type==='bedroom'){
   rug(r,.5,.55,.83,.75);const bw=Math.min(2,w*.56),bd=Math.min(2.22,d*.60);
   // Headboard in the room, bed and linens from supplied actual models.
   const bz=maxZ-bd/2-.28, bx=x;soft(Math.min(w-.3,bw+1.25),1.45,.14,linen,bx,.82,maxZ-.12,S,.065);
   fit('bed',bx,bz,Math.PI,0,bw,bd,1.24,true,key);
   for(const side of [-1,1])if(w>3.5){const nx=bx+side*(bw/2+.31);fit('nightstand',nx,maxZ-.48,0,0,.53,.49,.57,true);fit('lamp',nx,maxZ-.48,0,.57,.29,.29,.45,false,'lamp');const l=new T.PointLight('#ffd6aa',2.4,4,2);l.position.set(nx,1,maxZ-.48);S.add(l);bedsideLights.push(l);}
   if(w>3.5)art(bx,2.1,maxZ-.205,Math.PI,Math.min(1.7,w*.48));
   const ward=fit('wardrobe',minX+.45,minZ+.62,Math.PI/2,0,.67,Math.min(1.3,d*.35),2.1,true);hinge(ward,n=>/Door[_.]?000/.test(n),1,'wardrobe',1.2);hinge(ward,n=>/Door[_.]?001/.test(n),-1,'wardrobe',-1.2);
  } else if(type==='bath'){
   block(w-.15,.03,d-.15,marble,x,.014,z);block(w-.2,Math.min(H-.3,2.7),.045,marbleWall,x,Math.min(H-.3,2.7)/2,maxZ-.12);
   if(w>3.5&&d>3.5)fit('bath',minX+.75,z,Math.PI/2,0,1.05,1.82,.81,true);
   const sh=fit('shower',maxX-.57,maxZ-.58,Math.PI,0,.98,.98,2.18,true);hinge(sh,n=>n.toLowerCase().includes('stall_door'),1,'shower',1.1);
   fit('toilet',minX+.48,maxZ-.48,Math.PI,0,.68,.79,.78,true);
   const basin=fit('basin',x,minZ+.42,0,0,Math.min(1.1,w*.52),.68,1.18,true,'water');
   const mirror=soft(Math.min(1,w*.45),.77,.035,new T.MeshStandardMaterial({color:'#c7cdcc',roughness:.055,metalness:1}),x,1.65,minZ+.12,S,.015);pick(mirror,'water');
   if(basin){const b=new T.Box3().setFromObject(basin),p=b.getCenter(new T.Vector3());const a=obj(new T.CylinderGeometry(.013,.009,.18,12),new T.MeshPhysicalMaterial({color:'#afe4f3',transparent:true,opacity:.67,roughness:.1}),p.x,b.max.y-.15,p.z);a.visible=false;waterMeshes.push(a);}
  } else if(type==='office'){
   const desk=soft(Math.min(w*.65,1.8),.07,.72,wood,x,.79,maxZ-.52);collide(desk);for(let dx of [-.63,.63])block(.07,.75,.66,darkMetal,x+dx,.38,maxZ-.52);
   fit('diningChair',x,maxZ-1.35,Math.PI,0,.63,.68,1,true,key);fit('lamp',x+.49,maxZ-.52,0,.83,.35,.35,.5,false,'lamp');fit('plant',minX+.45,minZ+.45,0,0,.60,.6,1.7,true);
  } else if(type==='entry'){
   if(w>2.8&&d>1.8){const c=soft(Math.min(1.5,w*.5),.09,.39,wood,x,.83,maxZ-.35);collide(c);fit('vase',x,maxZ-.35,0,.89,.23,.23,.42,false);}
  } else if(type==='pool'){
   const pw=w*.84,pd=d*.73;const coping=soft(pw+.34,.68,pd+.34,marble,x,.35,z,S,.08);collide(coping,.30);block(pw,.035,pd,mat('#254e54',.24,.3),x,.71,z);
   const water=new T.MeshPhysicalMaterial({color:'#1d7288',roughness:.13,metalness:.18,clearcoat:1,transparent:true,opacity:.88});
   const wg=new T.PlaneGeometry(pw,pd,42,30);wg.rotateX(-Math.PI/2);const wm=obj(wg,water,x,.753,z);wm.castShadow=false;wm.userData.pool=true;
   for(let i=0;i<5;i++){const rr=soft(1.25,.06,.47,marble,minX+.7,.13+i*.11,z-pd/2+i*.47,S,.025);}
  } else if(type==='terrace'){
   for(let j=0;j<(id==='terrace'?3:2);j++){const xx=minX+w*(j+.5)/(id==='terrace'?3:2),zz=z;const chair=new T.Group();S.add(chair);chair.position.set(xx,0,zz);soft(.83,.22,1.96,woodWall,0,.29,0,chair,.065);soft(.76,.15,1.82,cream,0,.48,0,chair,.07);const back=soft(.76,.14,.86,cream,0,.65,.58,chair,.07);back.rotation.x=-.45;for(const dx of [-.32,.32])for(const dz of [-.7,.7])block(.10,.19,.1,darkMetal,dx,.10,dz,chair);pick(chair,key+j);seats[key+j]=[[xx,1.02,zz],[xx,1.4,zz-4]];collide(chair);}
   if(id==='lounge'){sofa(x,maxZ-.8,Math.min(w*.65,3.7),0,cream,key);table(x,maxZ-2.05,1.5,.9,woodWall);}
   for(const [fx,fz] of [[.12,.15],[.88,.85]])fitAt(r,'plant',fx,fz,0,0,1.1,1.1,2.3,true);
  } else if(type==='arrival'){
   rug(r,.5,.5,.73,.76);for(const f of [.13,.87]){fitAt(r,'plant',f,.6,0,0,1.1,1.1,2.4,true);const [px,pz]=at(r,f,.18);cyl(.24,H,marbleWall,px,H/2,pz);}
   // Glass entrance leaves slide independently and respond to taps.
   for(const side of [-1,1]){const g=new T.Group();g.position.set(side*.78,0,D/2-.18);S.add(g);block(1.5,3.0,.04,glass,0,1.5,0,g);for(const xx of [-.74,.74])block(.055,3.02,.08,bronze,xx,1.51,0,g);block(1.5,.06,.08,bronze,0,3.02,0,g);block(.05,.46,.12,bronze,-side*.54,1.35,.055,g);pick(g,'doors');elevatorDoors.push({g,x:g.position.x,dx:side*1.55});}
  } else if(type==='reception'){
   const desk=soft(w*.76,1.13,1.08,marble,x, .565,z+.2,S,.10);collide(desk);block(w*.68,.06,1.12,bronze,x,1.12,z+.2);fit('lamp',x+.8,z+.2,0,1.18,.4,.4,.53,false,'lamp');fit('chair',x,z-1.0,0,0,.8,.8,1,true,key);
   const sign=document.createElement('canvas');sign.width=1024;sign.height=256;const c=sign.getContext('2d');c.fillStyle='#2e3031';c.fillRect(0,0,1024,256);c.fillStyle='#e7cda3';c.font='69px Georgia';c.textAlign='center';c.fillText('A U R E O N',512,147);const t=new T.CanvasTexture(sign);t.colorSpace=T.SRGBColorSpace;
   block(w*.84,2.3,.16,woodWall,x,2.2,minZ+.12);obj(new T.PlaneGeometry(w*.68,w*.17),new T.MeshBasicMaterial({map:t}),x,2.7,minZ+.215);
  } else if(type==='elevator'){
   block(w-.2,H-.15,.40,marbleWall,x,H/2,minZ+.2);
   for(const k of [-1,1]){const ex=x+k*w*.24,ew=w*.33;block(ew+.15,3.2,.2,bronze,ex,1.6,minZ+.43);for(const side of [-1,1]){const g=new T.Group();S.add(g);g.position.set(ex+side*ew*.24,0,minZ+.58);block(ew*.48,2.94,.075,darkMetal,0,1.47,0,g);pick(g,'doors');elevatorDoors.push({g,x:g.position.x,dx:side*ew*.43});}block(.11,.29,.06,glowMat,ex+ew*.57,1.3,minZ+.62);}
  }
  // Safe viewpoints at several candidate locations, verified against collision boxes.
  const candidates=type==='pool'?[[.5,.96],[.5,.04],[.03,.5],[.97,.5]]:[[.5,.24],[.5,.75],[.20,.50],[.8,.5],[.5,.5],[.15,.15],[.85,.85],[.75,.22]];for(let a=.08;a<.96;a+=.08)for(let b=.08;b<.96;b+=.08)candidates.push([a,b]);
  const avail=(xx,zz)=>Math.abs(xx)<W/2-.29&&Math.abs(zz)<D/2-.29&&!solids.some(b=>xx>b.min.x&&xx<b.max.x&&zz>b.min.z&&zz<b.max.z);
  const candidate=candidates.map(([a,b])=>at(r,a,b)).find(([xx,zz])=>avail(xx,zz))||at(r,.5,.24);
  VIEWS[id]={label:r.label,position:[candidate[0],1.66,candidate[1]],target:[x,1.25,z]};
 }
 if(roof){
  const railing=1.15;
  for(const side of [-1,1]){
   for(let x=-W/2;x<W/2;x+=1.5){const q=block(Math.min(1.42,W/2-x),railing,.035,glass,x+.70,railing/2,side*(D/2-.08));q.castShadow=false;block(.055,railing,.09,bronze,x,railing/2,side*(D/2-.08));}
   block(W,.065,.09,bronze,0,railing,side*(D/2-.08));
   for(let z=-D/2;z<D/2;z+=1.5){const q=block(.035,railing,Math.min(1.42,D/2-z),glass,side*(W/2-.08),railing/2,z+.70);q.castShadow=false;block(.09,railing,.055,bronze,side*(W/2-.08),railing/2,z);}
   block(.09,.065,D,bronze,side*(W/2-.08),railing,0);
  }
  const bar=plan.rooms.find(r=>r.id==='bar');for(let dx of [-bar.w*.42,bar.w*.42])for(let dz of [-bar.d*.40,bar.d*.40])cyl(.13,3,bronze,bar.x+dx,1.5,bar.z+dz);
  for(let i=-5;i<=5;i++)block(bar.w*.88,.12,.17,woodWall,bar.x,3.0,bar.z+i*bar.d*.072);
  for(const r of plan.rooms){const b=cyl(.14,.64,bronze,r.maxX-.42,.32,r.maxZ-.42);const lamp=cyl(.11,.16,glowMat,b.position.x,.70,b.position.z);pick(lamp,'lights');const l=new T.PointLight('#ffe2bc',6,6);l.position.copy(lamp.position);S.add(l);lamps.push(l);}
 }
 if(lobby){for(const side of [-1,1])for(let z=-D/2+2;z<D/2;z+=5)cyl(.22,H,marbleWall,side*(W/2-.9),H/2,z);
  for(let j=-2;j<=2;j++){const a=cyl(.44,.07,glowMat,j*1.65,H-.75,2);a.castShadow=false;block(.025,.75,.025,bronze,j*1.65,H-.37,2);}
 }
 if(!roof){for(const r of plan.rooms.filter(q=>['living','bedroom','dining','reception'].includes(q.type))){block(Math.max(.4,r.w-.45),.022,.045,glowMat,r.x,H-.135,r.minZ+.14);}}
 for(const r of plan.rooms){const v=VIEWS[r.id],ok=(x,z)=>Math.abs(x)<W/2-.27&&Math.abs(z)<D/2-.27&&!solids.some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z);if(!ok(v.position[0],v.position[2])){let best=null;for(let a=.06;a<.96;a+=.055)for(let b=.06;b<.96;b+=.055){const [x,z]=at(r,a,b);if(ok(x,z)){const dist=Math.hypot(x-v.position[0],z-v.position[2]);if(!best||dist<best.dist)best={x,z,dist};}}if(!best){for(let x=-W/2+.5;x<W/2-.5;x+=.35)for(let z=-D/2+.5;z<D/2-.5;z+=.35)if(ok(x,z)){const dist=Math.hypot(x-r.x,z-r.z);if(!best||dist<best.dist)best={x,z,dist};}}if(best)v.position=[best.x,1.66,best.z];}}
 const sun=new T.DirectionalLight('#ffe0b7',2.45);sun.position.set(-W*.65,9,-D*1.8);sun.target.position.set(1,0,2);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);sun.shadow.camera.left=-W;sun.shadow.camera.right=W;sun.shadow.camera.top=D;sun.shadow.camera.bottom=-D;sun.shadow.bias=-.00015;sun.shadow.normalBias=.021;S.add(sun,sun.target);
 const ambient=new T.HemisphereLight('#d6e5f6','#b39d86',.8);S.add(ambient);
 const tvGlow=new T.PointLight('#96b5ff',0,4);S.add(tvGlow);
 const state={doors:false,lights:true,curtain:false,tv:false,night:false,coffee:false,cooktop:false,wardrobe:false,shower:false,lamp:true,cabinet:false,water:false,seated:false};
 try{const saved=JSON.parse(localStorage.getItem('aureon-residence-'+unit.id)||'{}');for(const k of Object.keys(state))if(k!=='seated'&&typeof saved[k]==='boolean')state[k]=saved[k];}catch{}

 function sync(){callbacks.state?.({...state});}
 const statusLabels={doors:'Doors',lights:'Lighting',curtain:'Curtains',tv:'Television',night:'Evening mode',coffee:'Coffee machine',cooktop:'Cooktop',wardrobe:'Wardrobe',shower:'Shower door',lamp:'Bedside lamps',cabinet:'Sink cabinet',water:'Faucet'};
 function toggle(k){if(k==='stand'){stand();return;}if(k.startsWith('sit-')){sit(k);return;}if(!(k in state))return;state[k]=!state[k];callbacks.notice?.(statusLabels[k]+(['curtain','wardrobe','shower','cabinet','doors'].includes(k)?(state[k]?(k==='curtain'?' closed':' open'):(k==='curtain'?' open':' closed')):state[k]?' on':' off'));try{localStorage.setItem('aureon-residence-'+unit.id,JSON.stringify({...state,seated:false}));}catch{}sync();}
 const pos=new T.Vector3(),keys={},stick={x:0,y:0};let yaw=0,pitch=0,travel=null,active='living',last=null,moved=0,standingPos=null;
 function angles(p,target){const v=new T.Vector3(...target).sub(p);return{yaw:Math.atan2(-v.x,-v.z),pitch:Math.atan2(v.y,Math.hypot(v.x,v.z))};}
 function setView(key,instant=false){const v=VIEWS[key];if(!v)return;if(state.seated){state.seated=false;standingPos=null;sync();}active=key;const end=new T.Vector3(...v.position),a=angles(end,v.target);if(instant){pos.copy(end);yaw=a.yaw;pitch=a.pitch;}else{const d=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw));travel={start:pos.clone(),end,yaw,dy:d,pitch,ep:a.pitch,t:0,teleport:true};}callbacks.room?.(key);}
 setView(VIEWS[unit.room]?unit.room:Object.keys(VIEWS)[0],true);
 function sit(k){if(state.seated){stand();return;}const p=seats[k];if(!p)return;standingPos=pos.clone();state.seated=true;const end=new T.Vector3(...p[0]),a=angles(end,p[1]),d=Math.atan2(Math.sin(a.yaw-yaw),Math.cos(a.yaw-yaw));travel={start:pos.clone(),end,yaw,dy:d,pitch,ep:a.pitch,t:0};sync();callbacks.notice?.('Seated · Move or choose Stand up to continue');}
 function stand(){if(!state.seated)return;state.seated=false;if(standingPos){pos.copy(standingPos);pos.y=1.63;}standingPos=null;travel=null;sync();callbacks.notice?.('Standing');}

 const cv=R.domElement,ray=new T.Raycaster();let hintTime=0;
 function rayAction(e){const b=cv.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
  const hit=ray.intersectObjects(S.children,true).find(a=>a.object.visible&&a.distance<9&&(!a.object.material?.transparent||a.object.userData.action));
  return hit?.object.userData.action;
 }
 function actionLabel(k){if(k.startsWith('sit-'))return state.seated?'Stand up':k==='sit-bed'?'Sit on the bed':'Take a seat';if(k==='lights'||k==='lamp'||k==='tv'||k==='water')return (state[k]?'Turn off ':'Turn on ')+statusLabels[k].toLowerCase();if(k==='curtain')return state[k]?'Open curtains':'Close curtains';if(['wardrobe','shower','cabinet','doors'].includes(k))return (state[k]?'Close ':'Open ')+statusLabels[k].toLowerCase();return statusLabels[k];}

 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);last={id:e.pointerId,x:e.clientX,y:e.clientY};moved=0;travel=null;callbacks.transition?.(0);});
 cv.addEventListener('pointermove',e=>{if(!last){if(e.pointerType==='mouse'&&performance.now()-hintTime>85){hintTime=performance.now();const k=rayAction(e);cv.style.cursor=k?'pointer':'grab';callbacks.hint?.(k?{label:actionLabel(k),x:e.clientX,y:e.clientY}:null);}return;}if(last.id!==e.pointerId)return;callbacks.hint?.(null);const dx=e.clientX-last.x,dy=e.clientY-last.y;moved+=Math.abs(dx)+Math.abs(dy);yaw-=dx*.004;pitch=clamp(pitch-dy*.003,-1,1);last.x=e.clientX;last.y=e.clientY;});
 cv.addEventListener('pointerup',e=>{last=null;if(moved>8)return;const k=rayAction(e);if(k)toggle(k);});
 cv.addEventListener('pointerleave',()=>callbacks.hint?.(null));cv.addEventListener('pointercancel',()=>{last=null;callbacks.hint?.(null);});cv.addEventListener('webglcontextlost',e=>{e.preventDefault();R.setAnimationLoop(null);callbacks.fallback?.();});
 const down=e=>{keys[e.code]=1;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();};
 const up=e=>keys[e.code]=0;addEventListener('keydown',down);addEventListener('keyup',up);addEventListener('blur',()=>Object.keys(keys).forEach(k=>keys[k]=0));
 const knob=joy.firstElementChild;
 function joystick(e){if(e.type==='pointerdown'){joy.setPointerCapture(e.pointerId);travel=null;callbacks.transition?.(0);}if(!joy.hasPointerCapture(e.pointerId))return;const b=joy.getBoundingClientRect();let x=(e.clientX-b.left-b.width/2)/(b.width*.32),y=(e.clientY-b.top-b.height/2)/(b.height*.32);const n=Math.max(1,Math.hypot(x,y));stick.x=x/n;stick.y=y/n;knob.style.transform='translate('+stick.x*28+'px,'+stick.y*28+'px)';}
 function resetStick(){stick.x=stick.y=0;knob.style.transform='translate(0,0)';}
 joy.addEventListener('pointerdown',joystick);joy.addEventListener('pointermove',joystick);joy.addEventListener('pointerup',resetStick);joy.addEventListener('pointercancel',resetStick);joy.addEventListener('lostpointercapture',resetStick);
 function free(x,z){return Math.abs(x)<W/2-.27&&Math.abs(z)<D/2-.27&&!solids.some(b=>x>b.min.x&&x<b.max.x&&z>b.min.z&&z<b.max.z);}
 const clock=new T.Clock();let lastTV=-1,firstFrame=true;
 R.setAnimationLoop(()=>{const dt=Math.min(.05,clock.getDelta()),t=clock.elapsedTime;
  const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y;
  const s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x;
  if(f||s){if(state.seated)stand();travel=null;callbacks.transition?.(0);const n=Math.max(1,Math.hypot(f,s));let nx=pos.x+(-Math.sin(yaw)*f+Math.cos(yaw)*s)*dt*1.9/n,nz=pos.z+(-Math.cos(yaw)*f-Math.sin(yaw)*s)*dt*1.9/n;if(free(nx,pos.z))pos.x=nx;if(free(pos.x,nz))pos.z=nz;}
  if(travel){travel.t=Math.min(1,travel.t+dt*1.05);const k=travel.t*travel.t*(3-2*travel.t);if(travel.teleport){callbacks.transition?.(Math.sin(Math.PI*travel.t));if(travel.t>=.5){pos.copy(travel.end);yaw=travel.yaw+travel.dy;pitch=travel.ep;}}else{pos.lerpVectors(travel.start,travel.end,k);yaw=travel.yaw+travel.dy*k;pitch=lerp(travel.pitch,travel.ep,k);}if(travel.t===1){travel=null;callbacks.transition?.(0);}}
  const desired=state.curtain?1:0;
  if(Math.abs(desired-curtainWidth)>.008){curtainWidth=lerp(curtainWidth,desired,dt*2.7);updateDrapes(curtainWidth);}
  const outside=state.night?.17:1;sun.intensity=lerp(sun.intensity,(state.curtain&&!roof?.35:2.45)*outside,dt*3);
  ambient.intensity=lerp(ambient.intensity,(state.lights?.76:.45)*outside+.18,dt*3);
  S.environmentIntensity=lerp(S.environmentIntensity,(state.curtain&&!roof?.30:.68)*outside+.10,dt*3);
  S.backgroundIntensity=lerp(S.backgroundIntensity,state.night?.24:1,dt*3);skylineMat.color.lerp(new T.Color(state.night?'#596d98':'#ffffff'),dt*2);
  moving.forEach(m=>m.pivot.rotation.y=lerp(m.pivot.rotation.y,state[m.action]?m.angle:0,dt*4));
  elevatorDoors.forEach(({g,x,dx})=>g.position.x=lerp(g.position.x,x+(state.doors?dx:0),dt*4));
  lamps.forEach(l=>l.visible=state.lights);bedsideLights.forEach(l=>l.visible=state.lamp);waterMeshes.forEach(a=>a.visible=state.water);emissions.forEach(m=>m.emissiveIntensity=state.lights?1.9:0);
  for(const [k,a] of Object.entries(leds))a.visible=state[k];
  for(const {screen} of screens)screen.visible=state.tv;
  if(state.tv&&Math.floor(t*15)!==lastTV){lastTV=Math.floor(t*15);for(const {sc,ctx:tc} of screens){const grad=tc.createLinearGradient(0,0,512,288);grad.addColorStop(0,'#1c2936');grad.addColorStop(1,'#815f36');tc.fillStyle=grad;tc.fillRect(0,0,512,288);tc.fillStyle='#e3cfac';tc.font='28px Georgia';tc.textAlign='center';tc.fillText('A U R E O N',256,135);sc.needsUpdate=true;}}
  if(roof)S.traverse(o=>{if(o.userData.pool){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,Math.sin(x*3+t*1.3)*.008+Math.cos(z*4-t*.8)*.005);}p.needsUpdate=true;o.geometry.computeVertexNormals();}});
  cam.position.copy(pos);cam.rotation.set(pitch,yaw,0,'YXZ');try{R.render(S,cam);}catch(e){console.error(e);R.setAnimationLoop(null);callbacks.fallback?.();return;}if(firstFrame){firstFrame=false;callbacks.progress?.(100);callbacks.ready?.();}
 });
 sync();return{toggle,state,setView,dispose(){R.setAnimationLoop(null);const gs=new Set(),ms=new Set(),ts=new Set();S.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material){for(const m of Array.isArray(o.material)?o.material:[o.material]){ms.add(m);for(const v of Object.values(m))if(v?.isTexture)ts.add(v);}}});if(S.environment)ts.add(S.environment);if(S.background?.isTexture)ts.add(S.background);gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());ts.forEach(t=>t.dispose());R.dispose();cv.remove();removeEventListener('resize',resize);removeEventListener('keydown',down);removeEventListener('keyup',up);joy.removeEventListener('pointerdown',joystick);joy.removeEventListener('pointermove',joystick);joy.removeEventListener('pointerup',resetStick);joy.removeEventListener('pointercancel',resetStick);joy.removeEventListener('lostpointercapture',resetStick);}};
}
