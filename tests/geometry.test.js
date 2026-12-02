import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,validateRoom,polygonArea,polygonPerimeter,pointInPolygon,polygonFitsInsideRoom,rectanglePolygon,layoutSurface,makeTileSpec,roomReport} from '../3d/engine.js';

const rectangle=[{x:0,y:0},{x:3200,y:0},{x:3200,y:2400},{x:0,y:2400}];
test('rectangle geometry area and perimeter',()=>{
 assert.equal(Math.abs(polygonArea(rectangle)),7680000);
 assert.equal(polygonPerimeter(rectangle),11200);
 assert.deepEqual(validateRoom(createRoom(rectangle)),[]);
});
test('rejects repeated vertices and zero-length edges',()=>{
 const room=createRoom([{x:0,y:0},{x:100,y:0},{x:100,y:0},{x:0,y:100}]);
 assert.ok(validateRoom(room).some(x=>x.includes('повторяющиеся')));
});
test('rejects bow-tie self-intersecting contour',()=>{
 const room=createRoom([{x:0,y:0},{x:100,y:100},{x:0,y:100},{x:100,y:0}]);
 assert.ok(validateRoom(room).some(x=>x.includes('пересекает')));
});
test('point-in-polygon includes boundary and excludes outside',()=>{
 assert.equal(pointInPolygon({x:10,y:10},rectangle),true);
 assert.equal(pointInPolygon({x:0,y:10},rectangle),true);
 assert.equal(pointInPolygon({x:3300,y:10},rectangle),false);
});
test('rotated fixture footprint rejects edges crossing a concave cutout',()=>{
 const uShape=[{x:0,y:0},{x:400,y:0},{x:400,y:400},{x:300,y:400},{x:300,y:100},{x:100,y:100},{x:100,y:400},{x:0,y:400}];
 const footprint=rectanglePolygon({x:200,y:200,width:300,depth:60,rotation:0});
 assert.equal(footprint.every(p=>pointInPolygon(p,uShape)),true);
 assert.equal(polygonFitsInsideRoom(footprint,uShape),false);
});
test('straight tile schedule subtracts opening area exactly',()=>{
 const tile=makeTileSpec({width:100,height:100,grout:0});
 const result=layoutSurface({width:200,height:100,tile,openings:[{x:50,y:25,width:50,height:50}]});
 assert.equal(result.totalArea,17500);
 assert.equal(result.areaM2,0.0175);
});
test('room report rejects invalid room',()=>{
 const room=createRoom(rectangle);
 room.walls[0].openings.push({id:'bad',offset:3100,width:300,bottom:0,height:2000});
 const result=roomReport(room,{width:600,height:600});
 assert.equal(result.valid,false);
 assert.ok(result.errors.length>0);
});
