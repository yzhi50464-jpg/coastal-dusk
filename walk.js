/* Grounded first-person travel. All coordinates and sizes are in scene units. */
(() => {
  'use strict';

  // A small spatial index keeps both planting and collision tests local.
  // Bucket keys cover the full coast, including negative coordinates.
  function spatialIndex(){
    const buckets=new Map();
    const key=(i,j)=>4096*i+j;
    const tile=n=>Math.floor(n/3);
    function put(item,x,z,rx,rz){
      for(let i=tile(x-rx);i<=tile(x+rx);i++)for(let j=tile(z-rz);j<=tile(z+rz);j++){
        const id=key(i,j);
        if(!buckets.has(id))buckets.set(id,[]);
        buckets.get(id).push(item);
      }
    }
    return {
      put,
      at:(x,z)=>buckets.get(key(tile(x),tile(z))),
      nearby(x,z,r,visit){
        for(let i=tile(x-r);i<=tile(x+r);i++)for(let j=tile(z-r);j<=tile(z+r);j++){
          const items=buckets.get(key(i,j));
          if(items)for(const item of items)visit(item);
        }
      }
    };
  }

  function connect(THREE,approach,lane) {
    const {clamp,lerp}=THREE.MathUtils;
    const site=CoastalHillside.site;
    const forestDoor=[site.x-(site.halfDepth+.06)*Math.sin(site.yaw),site.y,site.z-(site.halfDepth+.06)*Math.cos(site.yaw)];
    const trail=(name,points,width)=>({
      name,width,curve:new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)))
    });
    // The grade is continuous through every junction, including the back
    // threshold of the greenhouse and the old last tread in the cedar stand.
    const paths=[
      trail('ridge',[forestDoor,[-34.28,6.65,2.22],[-36.26,6.87,2.78],[-37.7,6.96,5.74],
        [-37.42,7.14,8.94],[-39.09,7.78,11.67],[-40.74,8.49,14.55],[-40.21,8.17,17.24],
        [-38.23,7.26,20.12],[-37.7,6.97,23.36],[-39.04,7.63,27.01],[-41.87,8.35,29.92],
        [-42.04,8.11,33.55],[-40.46,7.61,35.38],[-39.41,7.3,38.76],[-39.66,7.04,42.46],
        [-38.17,6.75,44.12],approach.station(approach.length).p.toArray()],.76),
      trail('north',[[-21.42,3.68,1.76],[-21.02,3.39,.04],[-20.26,3.09,-1.6],
        [-19.91,2.93,-3.89],[-17.23,2.45,-4.63],[-15.32,2.04,-6.2],[-13.51,1.81,-7.27],
        [-11.01,1.09,-6.63],[-9.58,.82,-5.35],[-8.71,.69,-4.85]],.68),
      trail('south',[approach.station(8.55).p.toArray(),[-11.16,2.36,24.69],[-9.05,2.4,26.07],
        [-7.42,2.09,26.33],[-6.43,1.79,25.10],[-5.62,1.36,24.82]],.69)
    ];
    const grades=[1.40,1.374,1.46,1.59,1.75,1.83,1.87,1.94,2.07,2.45,2.91,3.09,3.27,3.46,3.58,3.68,3.94,4.32];
    const roads=[{name:'approach',curve:approach.curve},trail('lane',lane.map(([x,z],i)=>[x,grades[i],z])),...paths];
    const seat={x:-42.22,z:14.86,y:8.48};
    const clearing=(x,z)=>1-THREE.MathUtils.smoothstep(Math.hypot((x-seat.x)*1.33,z-seat.z),1.8,3.20);
    const seaView=(x,z)=>x>-41&&x< -28&&Math.abs(z-(seat.z-(x-seat.x)*.38))<2.45+(x+41)*.14;
    const segments=spatialIndex();
    for(const {name,curve} of roads){
      const points=curve.getSpacedPoints(Math.ceil(curve.getLength()/.35));
      for(let j=1;j<points.length;j++){
        const a=points[j-1],b=points[j],dx=b.x-a.x,dz=b.z-a.z;
        segments.put({a,b,dx,dz,name},(a.x+b.x)/2,(a.z+b.z)/2,Math.abs(dx)/2,Math.abs(dz)/2);
      }
    }
    function closest(x,z,radius) {
      let d2=radius*radius,best=null;
      segments.nearby(x,z,radius,({a,b,dx,dz,name})=>{
        const u=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
        const px=a.x+u*dx,pz=a.z+u*dz,dist=(x-px)**2+(z-pz)**2;
        if(dist<d2){
          d2=dist;
          best={x:px,y:lerp(a.y,b.y,u),z:pz,name};
        }
      });
      return best;
    }

    // The builders register their footprints before static batching. A solid
    // has a rounded collision margin. Walkable rectangles keep their own top.
    const solids=spatialIndex(),surfaces=spatialIndex(),overheads=spatialIndex();
    const radius=.275;
    function rectangle(x,z,w,d,yaw){
      return {x,z,a:w/2,b:d/2,c:Math.cos(yaw),s:Math.sin(yaw)};
    }
    function solid(x,z,w,d,yaw=0,round=0){
      const shape=rectangle(x,z,w,d,yaw);
      shape.r=radius+round;
      const reach=Math.hypot(w,d)*.5+shape.r;
      solids.put(shape,x,z,reach,reach);
    }
    function pole(x,z,r){solid(x,z,0,0,0,r)}
    function barrier(a,b,r) {
      solid((a.x+b.x)/2,(a.z+b.z)/2,Math.hypot(b.x-a.x,b.z-a.z),0,Math.atan2(a.z-b.z,b.x-a.x),r);
    }
    function plane(index,x,z,w,d,y,yaw){
      const shape=rectangle(x,z,w,d,yaw);
      shape.y=y;
      const reach=Math.hypot(w,d)*.5;
      index.put(shape,x,z,reach,reach);
    }
    function floor(x,z,w,d,y,yaw=0){plane(surfaces,x,z,w,d,y,yaw)}
    function ceiling(x,z,w,d,y,yaw=0){
      // Keep the edge of a light or lintel clear of the near clipping plane.
      plane(overheads,x,z,w+.42,d+.42,y,yaw);
    }
    function planeAt(index,x,z){
      const above=index===overheads;
      let nearest=above?Infinity:-Infinity;
      const group=index.at(x,z);
      if(group)for(const f of group){
        const dx=x-f.x,dz=z-f.z;
        if(Math.abs(dx*f.c-dz*f.s)<=f.a&&Math.abs(dx*f.s+dz*f.c)<=f.b)
          nearest=above?Math.min(f.y,nearest):Math.max(f.y,nearest);
      }
      return nearest;
    }
    const floorAt=(x,z)=>planeAt(surfaces,x,z);
    const ceilingAt=(x,z)=>planeAt(overheads,x,z);

    // Resolve the normal component of a step and keep the tangential part.
    // Small substeps keep the centre outside the unexpanded solid even at
    // low frame rates, so a post cannot be skipped between two key events.
    function slide(p){
      for(let pass=0;pass<3;pass++){
        const group=solids.at(p.x,p.z);
        if(!group)return true;
        let moved=false;
        for(const f of group){
          const dx=p.x-f.x,dz=p.z-f.z;
          let u=dx*f.c-dz*f.s,v=dx*f.s+dz*f.c;
          u-=clamp(u,-f.a,f.a);v-=clamp(v,-f.b,f.b);
          const d=u*u+v*v;
          if(d>=f.r*f.r-1e-9)continue;
          if(d<1e-12||pass===2)return false;
          const adjust=f.r/Math.sqrt(d)-1;
          p.x+=(u*f.c+v*f.s)*adjust;
          p.z+=(v*f.c-u*f.s)*adjust;
          moved=true;
        }
        if(!moved)return true;
      }
      return false;
    }
    return {...approach,paths,seat,clearing,seaView,closest,solid,pole,barrier,floor,floorAt,ceiling,ceilingAt,slide};
  }

  function traveller({terrain,layout,house,THREE}){
    const {groundY,plantingHeight,walk}=terrain;
    function interiorPoint(x,z){
      return house.localToWorld(new THREE.Vector3(x,0,z));
    }
    for(const {min,max} of Object.values(layout.bounds)){
      const p=interiorPoint((min[0]+max[0])/2,(min[2]+max[2])/2);
      walk.solid(p.x,p.z,max[0]-min[0],max[2]-min[2],house.rotation.y);
    }
    for(const x of [-10.48,-6.82]){
      const p=interiorPoint(x,-7.23);
      walk.solid(p.x,p.z,.74,.70);
    }
    for(const [x,z,r] of [[-4.4,-1.42,.33],[-10.45,-1.25,.35],[-5.82,-7.23,.39]]){
      const p=interiorPoint(x,z);walk.pole(p.x,p.z,r);
    }
    const surface=(x,z)=>Math.max(groundY(x,z),plantingHeight(x,z));
    const eyeHeight=2.47;
    const p={x:0,y:0,z:0},candidate={x:0,z:0};
    function elevation(x,z){
      const floor=walk.floorAt(x,z);
      if(Number.isFinite(floor))return floor;
      const h=surface(x,z);
      if(h<.32)return NaN;
      const path=walk.closest(x,z,.50);
      if(path&&Math.abs(path.y-h)<.27)return path.name==='approach'?Math.max(h,path.y+.024):h+.04;
      return stable(surface,x,z)?h:NaN;
    }
    function stable(heightAt,x,z){
      // Sample the space under both feet. The wave line, unsupported edges
      // and grades steeper than about 39 degrees bound the natural surface.
      const r=.29;
      const east=heightAt(x+r,z),west=heightAt(x-r,z),south=heightAt(x,z+r),north=heightAt(x,z-r);
      return Math.min(east,west,south,north)>=.15&&Math.hypot(east-west,south-north)<=.47&&
        Math.max(east,west,south,north)-Math.min(east,west,south,north)<=.44;
    }
    function attempt(dx,dz){
      candidate.x=p.x+dx;candidate.z=p.z+dz;
      if(!walk.slide(candidate))return false;
      const y=elevation(candidate.x,candidate.z);
      if(!Number.isFinite(y)||Math.abs(y-p.y)>.334)return false;
      p.x=candidate.x;p.z=candidate.z;p.y=y;
      return true;
    }
    function move(dx,dz){
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.071));
      for(let i=0;i<n;i++){
        const x=dx/n,z=dz/n;
        if(attempt(x,z))continue;
        if(x)attempt(x,0);
        if(z)attempt(0,z);
      }
    }
    // The eye is 2.47 scene units above the soles. Integrate the feet in
    // world space, independently of the ground passing underneath them.
    const tick=1/120,gravity=15,launchSpeed=5.7,carry=1.18;
    let airborne=false,timeLeft=0,airX=0,airZ=0,up=0,crossing=0;
    const roomForFeet=(x,z)=>walk.ceilingAt(x,z)-eyeHeight-.175;
    function jump(vx=0,vz=0){
      if(airborne)return false;
      const room=roomForFeet(p.x,p.z)-p.y;
      if(room<=0)return false;
      up=Math.min(launchSpeed,Math.sqrt(2*gravity*room));
      airX=vx*carry;airZ=vz*carry;
      timeLeft=crossing=0;airborne=true;
      return true;
    }

    // A boulder can have a steep lip, even on level ground. Only carry the
    // player over the lip if the whole arc clears it up to the next patch
    // of reliable footing. Never treat water or an actual cliff as a rock.
    const probe={x:0,z:0};
    function acrossRock(dx,dz){
      if(Math.hypot(dx,dz)<.001)return 0;
      let x=p.x,z=p.z;
      for(let i=1;i<=120;i++){
        const t=i*tick,feet=p.y+up*t-.5*gravity*t*t;
        if(feet<.32)return 0;
        x+=dx;z+=dz;
        probe.x=x;probe.z=z;
        if(!walk.slide(probe)||probe.x!==x||probe.z!==z||feet>roomForFeet(x,z))return 0;
        const y=elevation(x,z);
        if(Number.isFinite(y))return y<=feet?i:0;
        if(groundY(x,z)<.32||!stable(groundY,x,z)||surface(x,z)>feet)return 0;
      }
      return 0;
    }
    function flightStep(vx,vz){
      // Keep the short, already tested passage over a rocky edge intact.
      // Elsewhere, let the player steer and retain momentum on key release.
      if(!crossing){
        const steer=(vx||vz) ? .08 : .007;
        airX+=(vx*carry-airX)*steer;airZ+=(vz*carry-airZ)*steer;
      }
      const dx=airX*tick,dz=airZ*tick;
      const nextY=p.y+up*tick-.5*gravity*tick*tick;
      candidate.x=p.x+dx;candidate.z=p.z+dz;
      if((dx||dz)&&walk.slide(candidate)){
        const {x,z}=candidate;
        const y=elevation(x,z);
        if(!crossing&&!Number.isFinite(y))crossing=acrossRock(dx,dz);
        if(roomForFeet(x,z)<nextY){
          // Stop against a lintel. Rebuild speed once the head fits below it.
          airX=airZ=0;
        }else if(crossing||y<=Math.max(p.y,nextY)){
          p.x=x;p.z=z;
          if(crossing)crossing--;
        }
      }
      up-=gravity*tick;
      const cap=roomForFeet(p.x,p.z);
      p.y=Math.min(cap,nextY);
      if(nextY>=cap)up=Math.min(0,up);
      if(!crossing&&up<=0){
        const ground=elevation(p.x,p.z);
        if(p.y<=ground){
          p.y=ground;airborne=false;
        }
      }
    }
    function advance(seconds,vx=0,vz=0){
      if(!airborne){
        if(vx||vz)move(vx*seconds,vz*seconds);
        return;
      }
      // Fixed substeps also cover a long animation frame. Spend the part
      // after touchdown walking, without giving a long frame extra range.
      timeLeft+=seconds;
      while(airborne&&timeLeft>=tick){
        flightStep(vx,vz);
        timeLeft-=tick;
      }
      if(!airborne&&(vx||vz))move(vx*timeLeft,vz*timeLeft);
    }
    function start(view){
      airborne=false;timeLeft=crossing=0;
      // Avoid starting inside the bed, the study chair or the entrance pots.
      const locations={
        deck:[-9.26,9.76,-10.36,4.60],wide:[-10,17.09,-10,10],
        room:[-12.50,5.40,-16.7,5.77],bedsea:[-13.68,4.26,-8.76,4.49],
        desk:[-15.79,3.61,-17.1,.83],plan:[-10.17,4.90,-14.75,4.2],
        trail:[-21.04,8.26,-21.21,4.82]
      };
      const [x,z,tx,tz]=locations[view];
      p.x=x;p.z=z;p.y=elevation(x,z);
      if(!Number.isFinite(p.y)||!walk.slide(p))throw new Error('No standing room at '+view);
      p.y=elevation(p.x,p.z);
      return {yaw:Math.atan2(p.x-tx,p.z-tz),pitch:view==='wide'?.048:-.18};
    }
    function inside(){return p.x< -11.1&&p.x> -18.98&&p.z>.02&&p.z<8.22}
    return {position:p,move,start,inside,eyeHeight,jump,advance,get airborne(){return airborne}};
  }

  window.CoastalWalk={connect,traveller};
})();
