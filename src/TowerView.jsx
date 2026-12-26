import React,{useEffect,useRef,useState} from 'react';
import {createTower,apartment,FLOORS,PANES} from './tower.js';

const featured=[52,50,46,44,40,38,32,28,25,21,18,12,2];
export default function TowerView({onEnter,returning}){
 const host=useRef(null),api=useRef(null),still=useRef(null),active=useRef(true);
 const [ready,setReady]=useState(false),[fallback,setFallback]=useState(false),[chosen,setChosen]=useState(returning??apartment(40,5));
 const [tip,setTip]=useState(null),[flying,setFlying]=useState(false),[fly,setFly]=useState(0),[isZoomed,setIsZoomed]=useState(false),[chooseOpen,setChooseOpen]=useState(false),[stillZoom,setStillZoom]=useState(1);
 useEffect(()=>{
  active.current=true;
  const fail=()=>{if(!active.current)return;setFallback(true);setReady(true);host.current?.replaceChildren();};
  createTower(host.current,{ready:()=>active.current&&setReady(true),fallback:fail,select:a=>active.current&&setChosen(a),hover:(a,x,y)=>active.current&&setTip(a?{a,x,y}:null),enter:a=>{if(active.current)onEnter(a)},fly:t=>{if(active.current){setFlying(true);setFly(t);setTip(null)}},zoom:setIsZoomed},returning).then(a=>{if(active.current)api.current=a;else a.dispose()}).catch(e=>{console.warn('Tower WebGL unavailable',e);fail();});
  return()=>{active.current=false;api.current?.dispose();};
 },[]);
 function select(floor){
  setTip(null);
  if(fallback){setChosen(apartment(floor,chosen.pane));}
  else api.current?.focusFloor(floor);
 }
 function selectPane(pane){
  if(fallback)setChosen(apartment(chosen.floor,pane));
  else api.current?.chooseWing(pane);
 }
 const spaceTitle=a=>a.kind==='residence'?'Residence '+a.id:a.style;
 function enter(a=chosen){
  if(flying)return;setChosen(a);setChooseOpen(false);setTip(null);
  if(fallback){setChosen(a);setFlying(true);setFly(1);setTimeout(()=>{if(active.current)onEnter(a)},330);}
  else api.current?.enter(a);
 }
 function clickStill(e){
  if(!fallback||flying)return;const im=still.current;if(!im||!im.naturalWidth)return;
  const b=im.getBoundingClientRect(),aspect=im.naturalWidth/im.naturalHeight,view=b.width/b.height;
  const sw=view>aspect?b.width:b.height*aspect,sh=view>aspect?b.width/aspect:b.height;
  const u=(e.clientX-b.left+(sw-b.width)/2)/sw,v=(e.clientY-b.top+(sh-b.height)/2)/sh;
  // The illustration contains one visible curved façade. Its approximate clickable span
  // is deliberately labelled illustrative, not the real WebGL picking system.
  const top=.113,bottom=.825,left=.437,right=.555;
  if(u>=left&&u<=right&&v>=top&&v<=bottom){
   const f=Math.max(1,Math.min(FLOORS,Math.floor((bottom-v)/(bottom-top)*FLOORS)+1));
   const pane=4+Math.max(0,Math.min(11,Math.floor((u-left)/(right-left)*12)));
   enter(apartment(f,pane));
  }
 }
 const zoom=(d)=>{if(fallback)setStillZoom(z=>Math.max(1,Math.min(2.4,z*d)));else api.current?.zoom(1/d);};
 const reset=()=>{setTip(null);setChooseOpen(false);if(fallback)setStillZoom(1);else api.current?.reset();};
 return <main className="app tower-app">
   <div ref={host} className="world" aria-label="Interactive 3D AUREON skyscraper"/>
   {(!ready||fallback)&&<div className="tower-still-wrap"><img className="tower-still" ref={still} src="./stills/aureon-tower.png" alt="Illustrative AUREON tower at blue hour" style={{transform:'scale('+stillZoom+')'}} onClick={clickStill}/></div>}
   <div className="tower-top-shade"/><div className="tower-bottom-shade"/>
   <header className="tower-header"><div className="brand"><div className="mark">AUREON<span></span></div><div className="brand-sub">ABOVE THE ORDINARY</div></div><div className="tower-head-right"><button className="tower-link amenity-link" onClick={()=>enter(apartment(52,0))} disabled={!ready||flying}>Rooftop</button><button className="tower-link amenity-link" onClick={()=>enter(apartment(1,0))} disabled={!ready||flying}>Entrance</button><button className="tower-link" onClick={()=>setChooseOpen(!chooseOpen)} disabled={!ready||flying}>Explore residences <span>＋</span></button></div></header>
   <div className={'tower-intro '+(isZoomed?'compact':'')} style={{opacity:flying?0:1}}>
    <div className="tower-eyebrow">PRIVATE RESIDENCES</div><h1>Above<br/>the ordinary.</h1><p>Choose any window — and step into the residence beyond.</p>
    <div className="tower-instruction">{fallback?'Select a residence or tap the illustrated tower.':'Drag to orbit · Scroll or pinch to zoom · Tap a window to enter'}</div>
   </div>
   <div className="tower-floor-panel" style={{opacity:flying?0:1}}>
    <div className="tower-floor-caption">EXPLORE BY FLOOR</div>
    <div className="tower-floor-number"><b>{String(chosen.floor).padStart(2,'0')}</b><span>/ {FLOORS}</span></div>
    <input className="floor-range" type="range" min="1" max={FLOORS} value={chosen.floor} aria-label="Select floor" onChange={e=>select(+e.target.value)} disabled={!ready||flying}/>
    <div className="floor-favourites">{featured.map(n=><button key={n} className={chosen.floor===n?'chosen':''} onClick={()=>select(n)} disabled={!ready||flying}>{n}</button>)}</div>
    <div className="selected-residence"><div><b>{spaceTitle(chosen)}</b><span>{chosen.kind==='residence'?chosen.style+' · Window '+chosen.window:'Level '+chosen.floor}</span></div><button onClick={()=>enter()} disabled={!ready||flying}>Enter</button></div>
   </div>
   <div className="tower-tools"><button onClick={()=>zoom(1.25)} aria-label="Zoom in" disabled={!ready||flying}>+</button><button onClick={()=>zoom(.8)} aria-label="Zoom out" disabled={!ready||flying}>−</button><button onClick={reset} aria-label="Reset tower view" disabled={!ready||flying}>⌂</button></div>
   {!ready&&<div className="tower-loading" role="status">Preparing the city…</div>}
   {fallback&&<div className="tower-fallback-label">Architectural illustration · WebGL unavailable</div>}
   {tip&&!flying&&!fallback&&<div className="window-tip" style={{left:Math.min(tip.x+12,innerWidth-190),top:Math.max(75,tip.y-54)}}><b>Floor {tip.a.floor} · Window {tip.a.window}</b><span>{spaceTitle(tip.a)} / {tip.a.kind==='residence'?tip.a.style:'Amenity'}</span></div>}
   {chooseOpen&&<div className="overlay tower-overlay" onClick={()=>setChooseOpen(false)}><section className="plan-panel tower-picker" onClick={e=>e.stopPropagation()}><div className="panel-head"><div><div className="index-label">AUREON</div><h2>Find a residence</h2></div><button className="close" onClick={()=>setChooseOpen(false)} aria-label="Close residence picker">×</button></div><div className="picker-grid"><label>Floor<select value={chosen.floor} onChange={e=>select(+e.target.value)}>{Array.from({length:FLOORS},(_,i)=><option key={i+1} value={i+1}>Level {i+1}</option>).reverse()}</select></label><label>Window<select value={chosen.pane} onChange={e=>selectPane(+e.target.value)}>{Array.from({length:PANES},(_,i)=><option key={i} value={i}>Unit {Math.floor(i/4)+1} / Window {i%4+1}</option>)}</select></label></div><p>{chosen.style} · {chosen.kind==='residence'?'Residence '+chosen.id:'Shared amenity'}</p><button className="enter-wide" onClick={()=>enter()}>Enter {spaceTitle(chosen)}</button></section></div>}
   {flying&&<div className="arrival-transition" style={{opacity:Math.max(0,(fly-.72)/.28)}}><div><span>ENTERING</span><h2>{spaceTitle(chosen)}</h2><p>Level {chosen.floor} · {chosen.style}</p></div></div>}
 </main>;
}
