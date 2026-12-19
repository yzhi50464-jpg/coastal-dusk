'use strict';
// Deterministic movement checks, independent of browser speed. Deliberately
// simple test surfaces isolate the step, slope, water and collision rules.
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const world=vm.createContext({console});
world.window=world;
for(const file of ['vendor/three.min.js','hillside.js','walk.js','backshore.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),world,{filename:file});
}
const {THREE,CoastalWalk,CoastalBackshore,CoastalHillside}=world;
const walk=CoastalBackshore.approach(THREE);
const house=new THREE.Group();
house.rotation.y=Math.PI/2;
house.position.set(-10.6,0,-2.9);
const ground=(x,z)=>{
  if(z< -35&&z> -55&&x>=30.12&&x<=32.18)return z< -45?2.48:1.54;
  if(z>15)return x<=32?1:-1;
  if(z>5)return 1+Math.max(0,x-32)*1.36;
  return 1;
};
const agent=CoastalWalk.traveller({
  THREE,house,terrain:{walk,groundY:(x,z)=>z< -35?1:ground(x,z),plantingHeight:ground},layout:{bounds:{}}
});
const p=agent.position;
function place(x,z){Object.assign(p,{x,y:ground(x,z),z})}
function close(a,b,tol=.001){assert(Math.abs(a-b)<tol,'Expected '+a+' near '+b)}

const ridge=walk.paths.find(s=>s.name==='ridge').curve;
const site=CoastalHillside.site;
const entry=CoastalHillside.steps(THREE).getPointAt(0);
const exit=ridge.getPointAt(0);
close(2*site.x,entry.x+exit.x);close(2*site.z,entry.z+exit.z);
close(site.y,entry.y);close(site.y,exit.y);
close(ridge.getPointAt(1).distanceTo(walk.station(walk.length).p),0);
for(const path of walk.paths){
  for(const pt of path.curve.getSpacedPoints(200)){
    const near=walk.closest(pt.x,pt.z,.21);
    assert(near,path.name+' lost grade');
    close(near.y,pt.y,.036);
  }
}

// Long frame, oblique slide and sustained pressure against the same thin rail.
walk.barrier({x:32,z:-4},{x:32,z:4},.10);
for(const frames of [1,15,60,120]){
  place(30,0);
  for(let i=0;i<frames;i++)agent.move(6/frames,2/frames);
  close(p.x,31.625);close(p.z,2);
}
walk.solid(32,-10,1.6,1.6,Math.PI/4);
place(29,-10);agent.move(12,0);
assert(p.x<31&&p.x>30);
walk.pole(32,-20,.12);
place(30,-20);agent.move(4,0);
close(p.x,31.605);
place(30,20);agent.move(12,0);
assert(p.x>31&&p.x<32&&p.y===1,'entered the water');
place(30,10);agent.move(6,0);
assert(p.x>31&&p.x<32.3,'crossed a steep bank');

// Overlapping treads always use the higher floor. A sudden drop at the
// landing is too tall, but the same stairs remain passable in reverse.
for(let j=1;j<=5;j++)walk.floor(30+.5*j,-30,.52,1.45,1+.22*j);
place(30,-30);agent.move(4,0);
close(p.y,2.10);assert(p.x>=32.5&&p.x<32.77);
agent.move(-2.8,0);close(p.y,1);
console.log('OK: route joins, terrain index, rail slide, rotated objects, trunks, water, slopes and stairs.');

// The landing and the trajectory must agree at widely different display rates.
function jumpTrace(fps,speed=0){
  assert(agent.jump(speed,0));
  const at=p.y,x=p.x;
  let peak=0,frames=0;
  do {
    agent.advance(1/fps,speed,0);frames++;
    assert(Number.isFinite(p.y)&&frames<fps*2);
    assert(p.y+agent.eyeHeight+.175<=walk.ceilingAt(p.x,p.z)+1e-9,'head clipped a beam');
    if(agent.airborne)assert(!agent.jump(speed,0),'jumped again in mid-air');
    peak=Math.max(peak,p.y-at);
  }while(agent.airborne);
  return {peak,travel:p.x-x,time:frames/fps};
}
for(const fps of [15,30,60,120,144]){
  place(26,-14);
  const arc=jumpTrace(fps);
  close(arc.peak,1.083,.014);close(arc.time,.76,1/fps+.009);close(p.y,1);close(arc.travel,0);
  place(26,-14);
  const jog=jumpTrace(fps,3.04);
  close(jog.travel,2.73,3.04/fps+.04);
  place(26,-14);
  const sprint=jumpTrace(fps,5.12);
  close(sprint.travel,4.59,5.12/fps+.06);
}
// Dropped frames, a steering change and releasing all movement keys in flight.
place(30,0);jumpTrace(30,5.12);close(p.x,31.625);
place(30,0);assert(agent.jump(4,2));agent.advance(.96,4,2);
assert(!agent.airborne&&p.z>2);close(p.x,31.625);close(p.y,1);
place(24,-14);assert(agent.jump(3.04,0));agent.advance(.30,3.04,0);
agent.advance(.5,0,3.04);assert(!agent.airborne&&p.x>24.90&&p.z> -13);
place(24,-14);assert(agent.jump(3.04,0));agent.advance(.8);
assert(!agent.airborne&&p.x>25&&p.x<26.73);close(p.y,1);
place(30,-20);jumpTrace(15,5.12);close(p.x,31.605);
place(30,10);jumpTrace(30,5.12);assert(p.x<32.3,'jumped onto the cliff');
place(30,20);jumpTrace(30,5.12);assert(p.x<32&&p.y===1,'jumped into the sea');
place(29,-40);agent.move(4,0);assert(p.x<30.12,'test rock did not block walking');
place(29,-40);jumpTrace(30,3.04);close(p.y,1.54);assert(p.x>30.5&&p.x<31.89);
place(29,-40);jumpTrace(30,5.12);close(p.y,1);assert(p.x>33.5,'failed to clear the long rock');
place(29,-40);assert(agent.jump(5.12,0));
agent.advance(.14,5.12,0);
for(let i=0;i<90;i++)agent.advance(1/60,0,0);
assert(!agent.airborne);close(p.y,ground(p.x,p.z));
assert(p.x<29.84||p.x>30.4,'stranded on a broken edge');
place(29,-50);jumpTrace(30,5.12);assert(p.x<30.12,'crossed a tall rock');
// A narrow barrier within a steep lip must also invalidate the crossing.
walk.barrier({x:30.11,z:-41},{x:30.11,z:-39},.04);
place(29,-40);jumpTrace(15,5.12);assert(p.x<29.80);close(p.y,1);
walk.ceiling(30,-60,4,3,3.96);
place(30,-60);const short=jumpTrace(60);assert(short.peak>0&&short.peak<.36);
place(26,-60);jumpTrace(60,5.12);assert(p.x<28,'passed through a low beam');
walk.ceiling(30,-65,2,3,3.63,Math.PI/4);
place(30,-65);assert(!agent.jump());assert(!agent.airborne);close(p.y,1);
place(30,-70);assert(agent.jump());agent.advance(.3,0,0);assert(agent.airborne);
agent.start('wide');assert(!agent.airborne);close(p.y,1);agent.advance(.15,0,0);close(p.y,1);
console.log('OK: sprint and walking arcs, stable landings, wet edge, slopes, rock clearance, headroom and reset.');
