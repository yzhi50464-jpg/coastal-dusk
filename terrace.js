(() => {
  'use strict';

  function createPlatform({ THREE, scene, materials, geometry, rr }) {
    const { box, rounded, cylinder, timber, timberBrace } = geometry;
    const cabin=new THREE.Group();cabin.name='Terrace and cabin';cabin.userData.batchZone='terrace';scene.add(cabin);
    const deckY=2.45;
    // Supporting posts and individually laid deck planks.
    box(6.6,.32,12.7,materials.trim,cabin,-8.2,deckY-.27,4.85);
    const plankMats=Array.from({length:9},(_,i)=>{const m=materials.deck.clone();m.color.setHSL(.081+rr(-.008,.008),.21+rr(0,.08),.40+rr(-.04,.05));return m;});
    for(let row=0;row<21;row++){
      const x=-11.35+row*.309;let z=-1.5;
      while(z<11.19){const len=Math.min(rr(2.3,4.8),11.2-z);if(len<.025)break;
        rounded(.304,.15,len-.006,.006,plankMats[(row+Math.floor(z+2))%9],cabin,x,deckY,z+len/2);
        for(const zz of [z+.065,z+len-.065])for(const xx of [x-.085,x+.085])cylinder(.0055,.0055,.002,materials.metal,cabin,xx,deckY+.077,zz,6);
        z+=len;
      }
    }
    for(const x of [-11.2,-8.2,-5.15])for(const z of [-.9,3.9,11.0])timber(.3,3.2,.32,materials.darkWood,cabin,x,.7,z);
    timber(6.6,.3,.22,materials.darkWood,cabin,-8.2,2.05,11.19);
    timber(.22,.3,12.7,materials.darkWood,cabin,-4.95,2.05,4.85);
    // A few supporting knees and recessed joists give the platform real depth.
    for(const z of [1.2,4.0,6.8])timber(6.5,.22,.15,materials.darkWood,cabin,-8.2,1.91,z);
    for(const x of [-11.2,-8.2,-5.15]){
      const direction=x< -6?1:-1;
      timberBrace([x,.98,11],[x+direction*.88,1.92,11],.13,.15,materials.darkWood,cabin);
      timber(.46,.10,.43,materials.trim,cabin,x,1.78,11);
    }
    for(const z of [3.9,11])timberBrace([-5.15,.98,z],[-5.15,1.92,z-.82],.13,.15,materials.darkWood,cabin);
    return { cabin, deckY };
  }

  function decorate({ THREE, scene, cabin, deckY, materials, makeMaterial, geometry, lighting, terrain, landHeight, rr }) {
    const { mesh, box, rounded, puffy, cylinder, sphere, rod, tube } = geometry;
    const { warmLight, halo, glowTexture } = lighting;
    const lanternGlass = new THREE.MeshBasicMaterial({name:'Square lantern amber glass',color:'#ffbf65',transparent:true,opacity:.26,depthWrite:false,toneMapped:false});
    function lantern(parent,x,y,z,scale=1,light=true,power=16,shadow=false){
      const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
      box(.44,.06,.44,materials.metal,g,0,.03,0);box(.43,.06,.43,materials.metal,g,0,.66,0);
      for(const a of [-.19,.19])for(const b of [-.19,.19])box(.035,.62,.035,materials.metal,g,a,.34,b);
      box(.35,.54,.35,lanternGlass,g,0,.34,0,false);cylinder(.09,.1,.33,materials.cream,g,0,.21,0);
      sphere(.055,materials.glow,g,0,.42,0,.7,1.7,.7);
      const handle=mesh(new THREE.TorusGeometry(.13,.018,6,20,Math.PI),materials.metal,g,0,.75,0);handle.rotation.z=0;
      cylinder(.32,.24,.13,materials.metal,g,0,.75,0,4).rotation.y=Math.PI/4;
      halo(g,0,.4,0,1.15,.50);if(light)warmLight(g,0,.46,0,power,7,shadow);return g;
    }
    // One post per joint, with a recessed light facing the terrace, not a bright
    // block passing all the way through the timber. Rail heights stay unchanged.
    const railPosts=new Map(),railDiffuser=new THREE.MeshBasicMaterial({name:'Warm recessed rail diffuser',color:'#ffce82',toneMapped:true});
    railDiffuser.color.multiplyScalar(1.55);
    const railBezel=makeMaterial('#58412a',.68,{metalness:.35});railBezel.name='Recessed rail lamp bronze bezel';
    function railLine(a,b,n){
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      let nx=-dz/len,nz=dx/len;
      if((-8.2-(a[0]+b[0])/2)*nx+(4.85-(a[1]+b[1])/2)*nz<0){nx=-nx;nz=-nz;}
      for(let i=0;i<=n;i++){
        const t=i/n,x=THREE.MathUtils.lerp(a[0],b[0],t),z=THREE.MathUtils.lerp(a[1],b[1],t);
        const key=x.toFixed(4)+','+z.toFixed(4),previous=railPosts.get(key);
        if(previous){previous.nx+=nx;previous.nz+=nz;previous.lit=previous.lit||i%2===0;previous.joints++;}
        else railPosts.set(key,{x,z,nx,nz,lit:i%2===0,joints:1});
      }
      for(const y of [deckY+1.12,deckY+.49]){const rail=rounded(len,.13,.105,.018,materials.wood,cabin,(a[0]+b[0])/2,y,(a[1]+b[1])/2);rail.rotation.y=-Math.atan2(dz,dx);}
    }
    railLine([-8.65,11],[-5.15,11],3);railLine([-5.15,11],[-5.15,-1.3],7);
    railLine([-11.15,-1.3],[-5.15,-1.3],4);railLine([-11.15,11],[-11.15,8.5],2);
    const railFixtureRecords=[];
    for(const p of railPosts.values()){
      rounded(.29,1.5,.29,.015,materials.darkWood,cabin,p.x,deckY+.74,p.z);rounded(.32,.07,.32,.015,materials.wood,cabin,p.x,deckY+1.5,p.z);
      const inward=new THREE.Vector3(p.nx,0,p.nz).normalize(),g=new THREE.Group();
      // A joined square post still needs a flat mounting face, not a plate
      // floating diagonally across its uncut corner. Prefer the long sea rail.
      if(p.joints>1)inward.set(Math.abs(p.nx)>=Math.abs(p.nz)?Math.sign(p.nx):0,0,Math.abs(p.nx)>=Math.abs(p.nz)?0:Math.sign(p.nz));
      g.name='Inward recessed rail lamp';g.position.set(p.x,deckY+1.31,p.z);g.rotation.y=Math.atan2(inward.x,inward.z);cabin.add(g);
      const faceDepth=.145;
      rounded(.17,.115,.018,.006,railBezel,g,0,0,faceDepth-.003).castShadow=false;
      rounded(.125,.074,.006,.002,railDiffuser,g,0,0,faceDepth+.008).castShadow=false;
      halo(g,0,0,faceDepth+.025,.45,.24);
      // The unshadowed point is a broad spill proxy, kept away from the wood to
      // avoid an inverse-square hot pixel directly above the inset diffuser.
      if(p.lit)warmLight(g,0,.04,faceDepth+.30,2.8,4.3);
      g.userData.railFixture={site:[p.x,p.z],inward:inward.toArray(),faceDepth,joints:p.joints,light:p.lit};
      railFixtureRecords.push(g.userData.railFixture);
    }
    scene.userData.railFixtures={uniquePosts:railPosts.size,joinedCorners:railFixtureRecords.filter(p=>p.joints>1).length,records:railFixtureRecords};
    // Open approach at the landward corner, with grounded stone steps.
    for(let i=0;i<5;i++){
      const z=11.55+i*.68,top=2.32-i*.22,base=landHeight(-10,z)-.2;
      box(2.3,Math.max(.18,top-base),.75,materials.rock,cabin,-10,(top+base)/2,z);
    }
    for(let i=0;i<3;i++)box(1.5,.09,.74,materials.rock,cabin,-10,landHeight(-10,15.2+i*.8)+.03,15.2+i*.8);
    for(const [x,z,s]of[[-11.35,11.7,.70],[-8.6,13.1,.65],[-11.2,15.8,.65]])
      lantern(cabin,x,landHeight(x,z)+.05,z,s,true,5.8);

    // Woven rattan chairs: curved timber frame plus individual warp/weft strands.
    const wickerMats=Array.from({length:5},(_,i)=>{const m=materials.wicker.clone();m.color.multiplyScalar(.94+i*.025);return m;});
    function chair(x,z,angle,zone){
      const g=new THREE.Group();g.userData.batchZone=zone;g.position.set(x,deckY+.08,z);g.rotation.y=angle;cabin.add(g);
      // Chair-only ribbon frame: broad across the surface, thin along its normal.
      // Six perimeter vertices retain soft edge bevels without round-rope bulk.
      function strip(sample,width,thickness,steps,mat,normal=new THREE.Vector3(0,.30,1)){
        const positions=[],uvs=[],indices=[],sides=6;
        for(let i=0;i<=steps;i++){
          const t=i/steps,p=sample(t),tangent=sample(Math.min(1,t+.0001)).sub(sample(Math.max(0,t-.0001))).normalize();
          const n=normal.clone().addScaledVector(tangent,-normal.dot(tangent)).normalize(),across=new THREE.Vector3().crossVectors(n,tangent).normalize();
          for(let j=0;j<sides;j++){const a=j/sides*Math.PI*2,q=p.clone().addScaledVector(across,Math.cos(a)*width*.5).addScaledVector(n,Math.sin(a)*thickness*.5);positions.push(q.x,q.y,q.z);uvs.push(j/sides,t);}
          if(i<steps)for(let j=0;j<sides;j++){const a=i*sides+j,b=i*sides+(j+1)%sides;indices.push(a,b,a+sides,b,b+sides,a+sides);}
        }
        for(const end of[0,1]){const p=sample(end),center=positions.length/3,start=end*steps*sides;positions.push(p.x,p.y,p.z);uvs.push(.5,end);for(let j=0;j<sides;j++){const a=start+j,b=start+(j+1)%sides;indices.push(center,end?a:b,end?b:a);}}
        const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
        const part=mesh(geometry,mat,g);part.castShadow=part.receiveShadow=true;return part;
      }
      function taperedMember(a,b,w,d){
        const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),direction=B.clone().sub(A),length=direction.length();
        const part=rounded(w,length,d,.012,materials.darkWood,g,...A.clone().add(B).multiplyScalar(.5).toArray()),p=part.geometry.attributes.position,n=part.geometry.attributes.normal;
        for(let i=0;i<p.count;i++){
          const f=.78+.22*(p.getY(i)/length+.5),xx=p.getX(i),zz=p.getZ(i),normal=new THREE.Vector3(n.getX(i)/f,n.getY(i)-.22/length*(xx*n.getX(i)+zz*n.getZ(i))/f,n.getZ(i)/f).normalize();
          p.setXYZ(i,xx*f,p.getY(i),zz*f);n.setXYZ(i,normal.x,normal.y,normal.z);
        }
        part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());return part;
      }
      for(const side of [-1,1]){
        taperedMember([side*.64,.086,.65],[side*.56,1.18,.42],.085,.065);
        taperedMember([side*.62,.086,-.65],[side*.57,1.14,-.48],.085,.065);
        const backStile=taperedMember([side*.55,1.02,-.56],[side*.67,2.03,-.79],.085,.065);backStile.material=materials.wood;
        const armCurve=new THREE.CatmullRomCurve3([[side*.64,1.40,.57],[side*.70,1.48,.06],[side*.66,1.54,-.5],[side*.66,1.8,-.76]].map(p=>new THREE.Vector3(...p)));
        strip(t=>armCurve.getPointAt(t),.108,.052,24,materials.wood,new THREE.Vector3(0,1,0));
        for(let i=0;i<8;i++){
          const t=.07+i*.022,p=armCurve.getPointAt(t),tangent=armCurve.getTangentAt(t),normal=new THREE.Vector3(0,1,0).addScaledVector(tangent,-tangent.y).normalize(),across=new THREE.Vector3().crossVectors(normal,tangent).normalize();
          const wrap=mesh(new THREE.TorusGeometry(.055,.0035,4,10),materials.wicker,g,...p.toArray());wrap.scale.y=.48;wrap.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,normal,tangent));
        }
        const support=taperedMember([side*.56,.93,.5],[side*.64,1.4,.52],.063,.055);support.material=materials.wood;
      }
      rounded(1.36,.12,1.28,.05,materials.darkWood,g,0,.88,0);
      const cushionGroup=new THREE.Group();cushionGroup.position.set(0,1.055,.035);cushionGroup.rotation.x=.025;g.add(cushionGroup);
      const cushionGeometry=new THREE.SphereGeometry(1,32,20),cushionPoints=cushionGeometry.attributes.position;
      for(let i=0;i<cushionPoints.count;i++){
        const xx=Math.sign(cushionPoints.getX(i))*Math.pow(Math.abs(cushionPoints.getX(i)),.42)*.62,yy=Math.sign(cushionPoints.getY(i))*Math.pow(Math.abs(cushionPoints.getY(i)),.42)*.125,zz=Math.sign(cushionPoints.getZ(i))*Math.pow(Math.abs(cushionPoints.getZ(i)),.42)*.565;
        const settling=yy>0?.018*Math.exp(-((xx/.31)**2)-((zz/.29)**2))*(yy/.125):0;
        cushionPoints.setXYZ(i,xx,yy-settling,zz);
      }
      cushionGeometry.computeVertexNormals();const cushion=mesh(cushionGeometry,materials.cushion,cushionGroup);cushion.castShadow=cushion.receiveShadow=true;
      const seam=makeMaterial('#b7a585',.93);
      const edgeScale=Math.pow(1-Math.pow(.075/.125,2/.42),.42/2);
      for(const y of [-.075,.075]){const edge=[];for(let i=0;i<=40;i++){const a=i/40*Math.PI*2;edge.push([Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.42)*.62*edgeScale,y,Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.42)*.565*edgeScale]);}tube(edge,.007,seam,cushionGroup,56);}
      tube([[-.67,2.03,-.79],[-.36,2.13,-.88],[0,2.17,-.9],[.36,2.13,-.88],[.67,2.03,-.79]],.065,materials.wood,g);
      function wovenPoint(u,t,phase){
        const bend=1-u*u,xx=u*(.52+.13*t),yy=1.035+t*(1+bend*.12),zz=-.53-t*(.26+bend*.10),over=Math.sin(phase)*.0042;
        return new THREE.Vector3(xx,yy+over*.28,zz+over);
      }
      const warpCount=33,weftCount=27;
      for(let i=0;i<warpCount;i++){
        const u=-1+2*i/(warpCount-1);strip(t=>wovenPoint(u,t,(t*(weftCount-1)+i)*Math.PI+Math.PI*.5),.026,.006,52,wickerMats[i%5]);
      }
      for(let i=0;i<weftCount;i++){
        const t=i/(weftCount-1);strip(s=>wovenPoint(-1+2*s,t,(s*(warpCount-1)+i)*Math.PI-Math.PI*.5),.025,.006,64,wickerMats[(i+2)%5]);
      }
      // A slightly tilted linen pillow leaves the tapered woven outline visible.
      const pillow=puffy(.78,.73,.28,materials.cushion,g,-.03,1.50,-.43);pillow.rotation.x=-.20;pillow.rotation.z=.09;
      return g;
    }
    // Leave a usable landing outside the newly opened bedroom doorway.
    chair(-9.2,3.0,Math.atan2(.5,1.8),'chair-left').scale.set(1.1,1.0,1.1);
    chair(-7.3,7.0,2.45,'chair-right').scale.set(1.1,1.0,1.1);
    // Round slatted tea table, crossed trestle legs and tea service.
    const table=new THREE.Group();table.name='Terrace tea table';table.userData.batchZone='tea-table';table.position.set(-8.7,deckY+.08,4.8);cabin.add(table);
    cylinder(1.06,1.045,.10,materials.darkWood,table,0,1.29,0,96);
    const tableEdge=[[1.005,1.31],[1.052,1.31],[1.071,1.325],[1.075,1.36],[1.060,1.383],[1.005,1.383],[1.005,1.31]].map(p=>new THREE.Vector2(...p));
    const easedRim=mesh(new THREE.LatheGeometry(tableEdge,96),materials.darkWood,table);easedRim.castShadow=easedRim.receiveShadow=true;
    for(let i=-7;i<=7;i++){
      const x=i*.133,halfLength=Math.sqrt(1.04**2-x*x),len=halfLength*2;
      const slat=rounded(.127,.075,len,.012,materials.wood,table,x,1.35,0);
      const positions=slat.geometry.attributes.position,normals=slat.geometry.attributes.normal;
      // Follow the actual circular rim across each board's width, not just its
      // centre. The softened ends cannot protrude as squared, stair-step corners.
      for(let j=0;j<positions.count;j++){
        const localZ=positions.getZ(j),worldX=x+positions.getX(j);
        const edge=Math.sqrt(Math.max(.0001,1.04**2-worldX*worldX)),scale=edge/halfLength;
        const nx=normals.getX(j),ny=normals.getY(j),nz=normals.getZ(j);
        const normal=new THREE.Vector3(nx+localZ*worldX/(edge*edge)*nz,ny,nz/scale).normalize();
        positions.setZ(j,localZ*scale);normals.setXYZ(j,normal.x,normal.y,normal.z);
      }
      positions.needsUpdate=normals.needsUpdate=true;slat.geometry.computeBoundingSphere();
      for(const z of [-len*.38,len*.38])cylinder(.009,.009,.002,materials.metal,table,x,1.389,z,6);
    }
    for(const z of [-.45,.45]){rod([-.63,0,z],[.63,1.26,z],.055,materials.darkWood,table);rod([.63,0,z],[-.63,1.26,z],.055,materials.darkWood,table);}
    rod([0,.5,-.65],[0,.5,.65],.045,materials.darkWood,table);
    cylinder(.42,.42,.026,materials.trim,table,-.1,1.415,0,48);
    const pot=new THREE.Group();pot.position.set(-.17,1.44,-.08);table.add(pot);
    sphere(.22,materials.ceramic,pot,0,.2,0,1.2,.85,1);cylinder(.15,.2,.06,materials.ceramic,pot,0,.35,0);sphere(.04,materials.trim,pot,0,.41,0);
    tube([[.15,.18,0],[.3,.20,0],[.39,.38,0]],.045,materials.ceramic,pot,16);
    tube([[-.17,.27,0],[-.32,.34,0],[-.33,.13,0],[-.18,.12,0]],.025,materials.trim,pot,20);
    // Arched kettle handle.
    tube([[-.20,.21,0],[-.23,.57,0],[0,.70,0],[.23,.57,0],[.20,.21,0]],.018,materials.metal,pot,32);
    function cup(x,z){
      cylinder(.14,.14,.018,materials.cream,table,x,1.425,z,28);
      const profile=[[0,0],[.075,0],[.105,.12],[.12,.14],[.105,.145],[.089,.04],[0,.035]].map(p=>new THREE.Vector2(...p));
      mesh(new THREE.LatheGeometry(profile,24),materials.cream,table,x,1.44,z);
      cylinder(.089,.089,.006,makeMaterial('#6f3e18',.18),table,x,1.545,z,24);
      const handle=mesh(new THREE.TorusGeometry(.045,.012,6,16),materials.cream,table,x+.12,1.51,z);return handle;
    }
    cup(-.52,.4);cup(.35,-.4);lantern(table,.58,1.4,.27,.65,true,5.2,true);
    // Small vase and a few dry sprigs.
    const vaseProfile=[[0,0],[.09,0],[.12,.08],[.11,.22],[.05,.29],[.05,.38],[.043,.38],[.043,.29],[.10,.21],[.10,.08],[0,.02]].map(p=>new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(vaseProfile,32),new THREE.MeshPhysicalMaterial({color:'#b5cbb5',roughness:.08,metalness:.15,transparent:true,opacity:.38,side:THREE.DoubleSide,envMapIntensity:1}),table,.18,1.43,-.63);
    const driedFlowers=makeMaterial('#c9b178',.9);
    for(let i=0;i<9;i++){
      const x=.18+rr(-.26,.26),z=-.63+rr(-.16,.16),y=rr(2.05,2.35);rod([.18,1.5,-.63],[x,y,z],.0045,materials.leafLight,table);
      for(let j=0;j<3;j++){const xx=x+rr(-.08,.08),yy=y-rr(0,.12),zz=z+rr(-.07,.07);rod([x,y-.2,z],[xx,yy,zz],.0025,materials.leafLight,table);sphere(.022,driedFlowers,table,xx,yy,zz);}
    }
    // Steam uses soft procedural sprites; it never needs a PNG texture.
    const steam=[];const steamMat=new THREE.SpriteMaterial({map:glowTexture,color:'#dedbd2',transparent:true,opacity:.07,depthWrite:false,blending:THREE.NormalBlending});
    for(let i=0;i<12;i++){const sp=new THREE.Sprite(steamMat.clone());table.add(sp);steam.push({sprite:sp,phase:i/12});}

    // Terracotta planters use the same individually folded leaves as the shore.
    const planterBody = makeMaterial('#665443');
    const planterRim = makeMaterial('#73614c');
    function planter(x,z,s=1){
      cylinder(.38*s,.26*s,.62*s,planterBody,cabin,x,deckY+.32*s,z);
      cylinder(.4*s,.39*s,.10*s,planterRim,cabin,x,deckY+.61*s,z);
      terrain.addPlanterFoliage(x,deckY+.65*s,z,.70*s);
    }
    planter(-10.45,.45,1.05);planter(-5.75,-.7,.85);planter(-10.45,8.75,.7);
    return { steam };
  }

  window.CoastalTerrace = { createPlatform, decorate };
})();
