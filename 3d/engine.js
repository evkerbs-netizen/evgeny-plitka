/**
 * EVGENY 3D STUDIO — geometry and tile-layout core.
 * All dimensions are millimetres. No rendering assumptions in this module.
 */
export const EPS = 1e-7;
export const mm = n => Number.isFinite(Number(n)) ? Number(n) : 0;
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function validateRoom(room) {
  const errors = [];
  const points = room?.points;
  if (!Array.isArray(points) || points.length < 3) errors.push('Комната должна иметь минимум три вершины.');
  if (!(room?.height > 0)) errors.push('Высота стен должна быть больше нуля.');
  if (!Array.isArray(room?.walls) || room.walls.length !== points?.length) errors.push('Для каждой стороны нужен отдельный объект стены.');
  if (!Array.isArray(points) || points.some(p => !Number.isFinite(p?.x) || !Number.isFinite(p?.y))) errors.push('Координаты вершин должны быть числами.');
  if (Array.isArray(points) && points.length >= 3 && points.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.y))) {
    if (points.some((p,i) => Math.hypot(p.x-points[(i+1)%points.length].x,p.y-points[(i+1)%points.length].y) < EPS)) errors.push('Контур содержит повторяющиеся соседние вершины или нулевую сторону.');
    if (new Set(points.map(p => p.x+','+p.y)).size !== points.length) errors.push('Контур содержит повторяющиеся вершины.');
    if (Math.abs(polygonArea(points)) < EPS) errors.push('Площадь комнаты равна нулю.');
    if (selfIntersects(points)) errors.push('Контур комнаты пересекает сам себя или касается несоседней стороны.');
    if (hasOverlappingAdjacentEdges(points)) errors.push('Соседние стороны накладываются друг на друга.');
  }
  return [...new Set(errors)];
}

export function polygonArea(points) {
  let a = 0;
  for (let i=0;i<points.length;i++) {
    const p=points[i], q=points[(i+1)%points.length];
    a += p.x*q.y-q.x*p.y;
  }
  return a/2;
}
export function polygonPerimeter(points) {
  return points.reduce((s,p,i)=>{const q=points[(i+1)%points.length];return s+Math.hypot(q.x-p.x,q.y-p.y)},0);
}
function orient(a,b,c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)}
function onSegment(a,b,p){return Math.abs(orient(a,b,p))<EPS&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&p.y>=Math.min(a.y,b.y)-EPS&&p.y<=Math.max(a.y,b.y)+EPS}
function segmentsCross(a,b,c,d){
  const x1=orient(a,b,c),x2=orient(a,b,d),x3=orient(c,d,a),x4=orient(c,d,b);
  if(((x1>EPS&&x2< -EPS)||(x1< -EPS&&x2>EPS))&&((x3>EPS&&x4< -EPS)||(x3< -EPS&&x4>EPS)))return true;
  return onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b);
}
function hasOverlappingAdjacentEdges(points) {
  const n=points.length;
  for(let i=0;i<n;i++){
    const a=points[(i+n-1)%n],b=points[i],c=points[(i+1)%n];
    if(Math.abs(orient(a,b,c))<EPS){
      const dot=(a.x-b.x)*(c.x-b.x)+(a.y-b.y)*(c.y-b.y);
      if(dot>EPS)return true;
    }
  }
  return false;
}
export function pointInPolygon(point, polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if(onSegment(a,b,point))return true;
    if(((a.y>point.y)!==(b.y>point.y))&&(point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x))inside=!inside;
  }
  return inside;
}
export function polygonFitsInsideRoom(shape, roomPoints) {
  if(!Array.isArray(shape)||shape.length<3||!Array.isArray(roomPoints)||roomPoints.length<3)return false;
  if(shape.some(p=>!pointInPolygon(p,roomPoints)))return false;
  for(let i=0;i<shape.length;i++){
    const a=shape[i],b=shape[(i+1)%shape.length],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    if(!pointInPolygon(mid,roomPoints))return false;
    for(let j=0;j<roomPoints.length;j++){
      const c=roomPoints[j],d=roomPoints[(j+1)%roomPoints.length];
      if(segmentsCross(a,b,c,d)&&!onSegment(c,d,a)&&!onSegment(c,d,b))return false;
    }
  }
  return true;
}
export function rectanglePolygon({x,y,width,depth,rotation=0}) {
  const a=rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  return [[-width/2,-depth/2],[width/2,-depth/2],[width/2,depth/2],[-width/2,depth/2]].map(([dx,dy])=>({x:x+dx*co-dy*si,y:y+dx*si+dy*co}));
}
export function selfIntersects(points) {
  const n=points.length;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    if(j===i||j===(i+1)%n||i===(j+1)%n)continue;
    if(segmentsCross(points[i],points[(i+1)%n],points[j],points[(j+1)%n]))return true;
  }
  return false;
}
export function createRoom(points, height=2700) {
  return {id:uid(),height,points:points.map(p=>({x:mm(p.x),y:mm(p.y)})),walls:points.map((_,i)=>({id:uid(),height,thickness:100,materialId:'wall-default',openings:[]})),floor:{materialId:'floor-default',level:0}};
}
export function wallLength(room, i) {
  const a=room.points[i],b=room.points[(i+1)%room.points.length];
  return Math.hypot(b.x-a.x,b.y-a.y);
}
export function addOpening(room, wallIndex, opening) {
  const len=wallLength(room,wallIndex);
  const o={id:uid(),kind:'opening',shape:'rect',offset:0,width:800,bottom:0,height:2000,...opening};
  if(o.offset<0||o.width<=0||o.offset+o.width>len||o.bottom<0||o.height<=0||o.bottom+o.height>room.walls[wallIndex].height) throw new Error('Проём выходит за границы стены.');
  room.walls[wallIndex].openings.push(o);
  return o;
}
export function validateOpenings(room) {
  const errors=[];
  room.walls.forEach((w,i)=>{
    const os=[...w.openings].sort((a,b)=>a.offset-b.offset);
    for(let j=0;j<os.length;j++){
      const o=os[j],len=wallLength(room,i);
      if(o.offset<0||o.width<=0||o.offset+o.width>len||o.bottom<0||o.bottom+o.height>w.height)errors.push(`Проём ${o.id} выходит за границы стены ${i+1}.`);
      if(j&&os[j-1].offset+os[j-1].width>o.offset)errors.push(`Проёмы на стене ${i+1} пересекаются по ширине.`);
    }
  });
  return errors;
}
export function makeTileSpec({width=600,height=600,grout=2,pattern='straight',offset=0,rotation=0}={}) {
  if(!(width>0&&height>0)||grout<0)throw new Error('Проверьте формат плитки и ширину шва.');
  return {width,height,grout,pattern,offset,rotation};
}
/**
 * Exact rectangular grid schedule for one rectangular surface.
 * Returns each tile's intersection with the surface; openings are subtracted
 * as rectangular cutouts in surface-local coordinates.
 */
export function layoutSurface({width,height,tile,originX=0,originY=0,openings=[]}) {
  const {width:tw,height:th,grout,pattern,offset}=tile;
  const pitchX=tw+grout,pitchY=th+grout;
  const shift=pattern==='brick'?pitchX/2:pattern==='third'?pitchX/3:offset;
  const minCol=Math.floor((-shift-tw)/pitchX),maxCol=Math.ceil((width+tw)/pitchX);
  const minRow=Math.floor(-th/pitchY),maxRow=Math.ceil(height/pitchY);
  const pieces=[];
  for(let row=minRow;row<=maxRow;row++)for(let col=minCol;col<=maxCol;col++){
    const x=col*pitchX+(row%2?shift:0),y=row*pitchY;
    const x0=Math.max(0,x),y0=Math.max(0,y),x1=Math.min(width,x+tw),y1=Math.min(height,y+th);
    if(x1-x0<EPS||y1-y0<EPS)continue;
    let regions=[{x:x0,y:y0,w:x1-x0,h:y1-y0}];
    for(const hole of openings){
      const hx0=Math.max(0,hole.x),hy0=Math.max(0,hole.y),hx1=Math.min(width,hole.x+hole.width),hy1=Math.min(height,hole.y+hole.height);
      if(hx1<=hx0||hy1<=hy0)continue;
      regions=regions.flatMap(r=>subtractRect(r,{x:hx0,y:hy0,w:hx1-hx0,h:hy1-hy0}));
    }
    const area=regions.reduce((s,r)=>s+r.w*r.h,0);
    if(area>EPS)pieces.push({id:uid(),row,col,x,y,nominalWidth:tw,nominalHeight:th,regions,area,cut:area<tw*th-EPS});
  }
  const totalArea=pieces.reduce((s,p)=>s+p.area,0);
  return {pieces,totalArea,nominalCount:pieces.length,cutCount:pieces.filter(p=>p.cut).length,fullCount:pieces.filter(p=>!p.cut).length,areaM2:totalArea/1e6};
}
function subtractRect(a,b){
  const ix0=Math.max(a.x,b.x),iy0=Math.max(a.y,b.y),ix1=Math.min(a.x+a.w,b.x+b.w),iy1=Math.min(a.y+a.h,b.y+b.h);
  if(ix1<=ix0||iy1<=iy0)return [a];
  const out=[];
  if(iy0>a.y)out.push({x:a.x,y:a.y,w:a.w,h:iy0-a.y});
  if(iy1<a.y+a.h)out.push({x:a.x,y:iy1,w:a.w,h:a.y+a.h-iy1});
  if(ix0>a.x)out.push({x:a.x,y:iy0,w:ix0-a.x,h:iy1-iy0});
  if(ix1<a.x+a.w)out.push({x:ix1,y:iy0,w:a.x+a.w-ix1,h:iy1-iy0});
  return out;
}
export function roomReport(room,tileSpec,wastePercent=10) {
  const roomErrors=validateRoom(room),openingErrors=validateOpenings(room);
  if(roomErrors.length||openingErrors.length) return {valid:false,errors:[...roomErrors,...openingErrors]};
  const floorArea=Math.abs(polygonArea(room.points));
  const wallArea=room.walls.reduce((sum,w,i)=>sum+wallLength(room,i)*w.height-w.openings.reduce((a,o)=>a+o.width*o.height,0),0);
  const tileArea=tileSpec.width*tileSpec.height;
  return {valid:true,floorAreaMm2:floorArea,wallAreaMm2:wallArea,floorAreaM2:floorArea/1e6,wallAreaM2:wallArea/1e6,perimeterMm:polygonPerimeter(room.points),floorNominalTiles:Math.ceil(floorArea/tileArea),wallNominalTiles:Math.ceil(wallArea/tileArea),floorWithWaste:Math.ceil(floorArea/tileArea*(1+wastePercent/100)),wallWithWaste:Math.ceil(wallArea/tileArea*(1+wastePercent/100)),wastePercent};
}
export function exportProjectJSON(project) {
  return JSON.stringify({schema:'evgeny-3d-studio',version:1,exportedAt:new Date().toISOString(),project},null,2);
}
