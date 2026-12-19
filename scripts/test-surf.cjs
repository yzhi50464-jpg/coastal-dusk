'use strict';
// A straight cliff and a sheltered pool isolate foam transport from scenery.
const assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
global.window={};
require('../ocean.js');
const {CoastalOcean}=window;
const width=96,height=128,waterline=32;
const rgba=new Uint8Array(width*height*4);
for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const land=i<waterline;
  const d=land?0:Math.min(8,(i-waterline+1)*.15);
  rgba.set([Math.round(255*d/8),land?255:0,land?60:0,255],4*(i+j*width));
}
const field={texture:new THREE.DataTexture(rgba,width,height),bounds:new THREE.Vector4(-waterline*.15,-9.6,1/(width*.15),1/(height*.15))};
const scene=new THREE.Scene();
const ocean=CoastalOcean.create({THREE,scene,timeUniform:{value:0},nightUniform:{value:0},skyGLSL:''});
ocean.uniforms.uInlet.value.set(0,-5,.27,.48);
const update=ocean.createSurf(field);
const wash=ocean.uniforms.uWash.value;
const burst=scene.getObjectByName('Shore spray').geometry.attributes.burst;
assert(burst.count>0);
const foam=wash.image.data;
const offset=(x,z)=>4*(z*wash.image.width+waterline/2+x);

function run(fps,wind){
  // Rewind to the same initial phase, then advance by a fixed scene duration.
  update(31,wind);
  const events=new Set();
  let total=0,across=0,oldFoam=0,pool=0;
  for(let frame=1;frame<=fps*30;frame++){
    update(31+frame/fps,wind);
    if(frame%(fps/5)===0){
      if(burst.getY(0)>0)events.add(burst.getX(0));
      total+=foam[offset(0,44)];
      for(let x=0;x<16;x++)across+=foam[offset(x,44)];
      pool+=foam[offset(0,15)];
      const back=offset(4,44);
      if(foam[back]>20&&foam[back+1]<10)oldFoam++;
      for(let z=0;z<wash.image.height;z++)assert.equal(foam[offset(-1,z)],0);
    }
  }
  assert(pool<total,'Sheltered water should be calmer than the exposed shore');
  assert(oldFoam>0,'Backwash should outlast the impact and reach open water');
  return {events:[...events],total,across,foam:foam.slice(),jets:burst.array.slice()};
}

const slow=run(15,.85);
const fast=run(60,.85);
assert.deepEqual(slow,fast,'The same scene time should give the same foam and bursts');
assert(slow.events.length>=4);
const gaps=slow.events.slice(1).map((e,k)=>e-slow.events[k]);
assert(Math.max(...gaps)-Math.min(...gaps)>.5,'Impacts should not repeat at a fixed interval');
const frozen=wash.version;
update(61,.85);
assert.equal(wash.version,frozen);
assert.deepEqual(foam,fast.foam);
assert.deepEqual(burst.array,fast.jets);
const strong=run(30,1.55),calm=run(30,.26);
assert(strong.total>calm.total,'More wind should generate more foam');
assert(strong.across>calm.across,'Stronger surf should also cover more of the channel');
console.log('OK: intermittent spray, sheltered inlet, retreat, rock boundary, wind, pause and 15/60 fps equivalence.');
