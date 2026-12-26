// Each residence is generated from a real, distinct architectural typology.
// Coordinates are normalized and then scaled to the footprint.
const r=(id,label,type,x0,z0,x1,z1)=>({id,label,type,b:[x0,z0,x1,z1]});
const types=[
 {name:'Studio loft',size:[9.6,8.2],rooms:[r('living','Loft lounge','living',0,0,.62,.56),r('kitchen','Galley & dining','kitchen',.62,0,1,.56),r('bedroom','Sleeping alcove','bedroom',0,.56,.63,1),r('bath','Bathroom','bath',.63,.65,1,1),r('entry','Arrival','entry',.63,.56,1,.65)]},
 {name:'One-bedroom residence',size:[12.4,9.3],rooms:[r('living','Living room','living',0,0,.58,.55),r('bedroom','Bedroom','bedroom',.58,0,1,.64),r('kitchen','Kitchen & dining','kitchen',0,.55,.42,1),r('entry','Hallway','entry',.42,.55,.58,1),r('bath','Bathroom','bath',.58,.64,1,1)]},
 {name:'Two-bedroom family residence',size:[16.4,12.4],rooms:[r('living','Family lounge','living',0,0,.55,.49),r('dining','Dining room','dining',.55,0,.78,.49),r('kitchen','Kitchen','kitchen',.78,0,1,.49),r('bedroom','Primary bedroom','bedroom',0,.59,.39,1),r('bedroom2','Second bedroom','bedroom',.60,.59,1,1),r('bath','Bathroom','bath',.39,.72,.60,1),r('entry','Gallery hall','entry',0,.49,1,.59)]},
 {name:'Corner residence',size:[15.1,11.4],rooms:[r('living','Corner lounge','living',0,0,.56,.65),r('bedroom','Panorama suite','bedroom',.56,0,1,.54),r('dining','Dining gallery','dining',0,.65,.31,1),r('kitchen','Kitchen','kitchen',.31,.65,.56,1),r('bath','Spa bathroom','bath',.68,.54,1,1),r('entry','Private gallery','entry',.56,.54,.68,1)]},
 {name:'Executive residence',size:[15,11.5],rooms:[r('living','Salon','living',0,0,.56,.57),r('kitchen','Entertaining kitchen','kitchen',.56,0,1,.57),r('bedroom','Bedroom','bedroom',0,.57,.45,1),r('entry','Hall','entry',.45,.57,.57,1),r('office','Private study','office',.57,.57,1,.79),r('bath','Bathroom','bath',.57,.79,1,1)]},
 {name:'Sky penthouse',size:[21,15],rooms:[r('living','Grand salon','living',0,0,.55,.48),r('dining','Formal dining','dining',.55,0,1,.26),r('kitchen','Chef’s kitchen','kitchen',.55,.26,1,.48),r('bedroom','Primary suite','bedroom',0,.59,.44,1),r('bedroom2','Guest suite','bedroom',.67,.59,1,1),r('bath','Private spa','bath',.44,.69,.67,1),r('entry','Art gallery','entry',0,.48,1,.59)]},
 {name:'Rooftop sky club',size:[25,19],rooms:[r('pool','Infinity pool','pool',0,0,.63,.53),r('terrace','Sky terrace','terrace',.63,0,1,.53),r('lounge','Open-air lounge','terrace',0,.53,.63,1),r('bar','Pool bar','bar',.63,.53,1,1)]},
 {name:'Grand entrance',size:[26,18],rooms:[r('arrival','Grand arrival','arrival',0,.56,1,1),r('reception','Concierge','reception',0,0,.40,.56),r('waiting','Lobby lounge','waiting',.40,0,.76,.56),r('elevator','Elevator bank','elevator',.76,0,1,.56)]}
];
export function layoutFor(unit){
 const kind=unit.kind||'residence';const i=kind==='roof'?6:kind==='lobby'?7:unit.layoutIndex??0,t=types[i];
 const h=kind==='lobby'?6.4:kind==='roof'?4: i===5?3.9:3.3;
 const factor=kind==='residence'?1+((unit.unit??1)%4)*.045:1;
 const [w,d]=t.size.map(v=>v*factor);
 const mirror=kind==='residence'&&(unit.unit??1)%2===0;
 const rooms=t.rooms.map(o=>{let [x0,z0,x1,z1]=o.b;if(mirror)[x0,x1]=[1-x1,1-x0];const x=(x0+x1-1)*w/2,z=(z0+z1-1)*d/2;return {...o,b:[x0,z0,x1,z1],x,z,w:(x1-x0)*w,d:(z1-z0)*d,minX:(x0-.5)*w,maxX:(x1-.5)*w,minZ:(z0-.5)*d,maxZ:(z1-.5)*d};});
 return {name:t.name,kind,index:i,w,d,h,rooms,mirror};
}
export function residenceType(floor,unit){
 if(floor<=2)return {kind:'lobby',layoutIndex:7,style:'Grand entrance'};
 if(floor>=52)return {kind:'roof',layoutIndex:6,style:'Rooftop sky club'};
 const i=floor>=49?5:(floor*7+unit*3+(Math.floor(floor/5)))%5;
 return {kind:'residence',layoutIndex:i,style:types[i].name};
}
export function initialRoom(unit){const l=layoutFor(unit);if(l.kind==='roof')return ['pool','terrace','lounge','bar'][(unit.window-1)%4];if(l.kind==='lobby')return ['arrival','reception','waiting','elevator'][(unit.window-1)%4];const front=l.rooms.filter(r=>r.b[1]===0);return front[Math.floor((unit.window-1)*front.length/4)]?.id||'living';}
