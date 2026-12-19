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
    // The sill bears on dressed blocks above the wash. The stepped pier
    // continues into the rock, even where the shore shelves away at the corner.
    const granite=new THREE.MeshStandardMaterial({
      color:new THREE.Color(1.34,1.23,1.06),map:materials.rockAsset,bumpMap:materials.rockAsset,
      bumpScale:.022,roughness:.75,envMapIntensity:.39
    });
    for(const x of [-11.2,-8.2,-5.15])for(const z of [-.9,3.9,11]){
      const sea=x===-5.15;
      const seat=sea?.79:1.24,base=sea?-.65:-.21;
      for(let j=0;j<4;j++){
        const h=(seat-base)/4,s=.99-j*.067;
        const pier=rounded(s,h+.018,s*.97,.04,j<2?materials.rockDark:granite,
          cabin,x,base+h*(j+.5),z);
        pier.rotation.y=.064*Math.sin(x+z+j*4.2);
      }
      rounded(.83,.12,.81,.028,granite,cabin,x,seat+.045,z);
      box(.43,.056,.46,materials.metal,cabin,x,seat+.13,z);
      const foot=seat+.15;
      timber(.315,2.3-foot,.327,materials.darkWood,cabin,x,(2.3+foot)*.5,z);
      if(!sea)continue;
      for(const y of [foot+.092,1.78]){
        box(.343,.104,.353,materials.metal,cabin,x,y,z);
        cylinder(.033,.033,.041,materials.metal,cabin,x+.182,y,z,6).rotation.z=Math.PI/2;
      }
      for(const dir of [-1,1]){
        if(z+dir< -1||z+dir>11.1)continue;
        timberBrace([x,1.12,z],[x,1.98,z+dir*1.13],.172,.17,materials.darkWood,cabin);
      }
    }
    timber(6.6,.3,.22,materials.darkWood,cabin,-8.2,2.05,11.19);
    timber(.22,.3,12.7,materials.darkWood,cabin,-4.95,2.05,4.85);
    // A few supporting knees and recessed joists give the platform real depth.
    for(const z of [1.2,4.0,6.8])timber(6.5,.22,.15,materials.darkWood,cabin,-8.2,1.91,z);
    for(const x of [-11.2,-8.2,-5.15]){
      const direction=x< -6?1:-1;
      timberBrace([x,x< -6?1.45:1.1,11],[x+direction*.88,1.92,11],.13,.15,materials.darkWood,cabin);
      timber(.46,.10,.43,materials.trim,cabin,x,1.78,11);
    }
    return { cabin, deckY, plankMats };
  }

  function decorate({ THREE, scene, cabin, deckY, plankMats, materials, makeMaterial, geometry, lighting, terrain, landHeight, rr, pillowGeometry }) {
    const { mesh, box, rounded, cylinder, sphere, rod, tube } = geometry;
    const { warmLight, halo, glowTexture } = lighting;
    const {walk}=terrain;
    walk.floor(-8.2,4.85,6.6,12.70,deckY+.075);
    const lanternGlass = new THREE.MeshBasicMaterial({name:'Square lantern amber glass',color:'#ffbf65',transparent:true,opacity:.16,depthWrite:false,toneMapped:false});
    const iron=makeMaterial('#382c25',.53,{metalness:.67,envMapIntensity:.51});
    function lantern(parent,x,y,z,scale=1,light=true,power=16,shadow=false){
      const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
      box(.444,.046,.444,iron,g,0,.023,0);box(.433,.034,.433,iron,g,0,.659,0);
      for(const a of [-.19,.19])for(const b of [-.19,.19])box(.024,.621,.024,iron,g,a,.345,b);
      box(.359,.584,.359,lanternGlass,g,0,.348,0,false);
      cylinder(.129,.132,.032,materials.metal,g,0,.062,0,22);
      cylinder(.087,.094,.273,materials.cream,g,0,.208,0,24);
      cylinder(.006,.007,.048,iron,g,0,.362,0,6);
      sphere(.05,materials.glow,g,0,.42,0,.56,1.43,.58);
      cylinder(.104,.329,.118,iron,g,0,.733,0,4).rotation.y=Math.PI/4;
      box(.468,.016,.468,materials.metal,g,0,.677,0);
      for(let j=0;j<6;j++){
        const angle=j*Math.PI/3;
        cylinder(.008,.008,.07,iron,g,.067*Math.cos(angle),.821,.067*Math.sin(angle),6);
      }
      cylinder(.085,.098,.028,iron,g,0,.854,0,16);
      mesh(new THREE.TorusGeometry(.109,.012,6,18,Math.PI),materials.metal,g,0,.818,0);
      halo(g,0,.406,.13,1.13,.56);if(light)warmLight(g,0,.46,0,power,7,shadow);return g;
    }
    // One post per joint, with a recessed light facing the terrace, not a bright
    // block passing all the way through the timber. Rail heights stay unchanged.
    const railPosts=new Map(),railDiffuser=new THREE.MeshBasicMaterial({name:'Warm recessed rail diffuser',color:'#ffce82',toneMapped:true});
    railDiffuser.color.multiplyScalar(3.25);
    const railBezel=makeMaterial('#58412a',.68,{metalness:.35});railBezel.name='Recessed rail lamp bronze bezel';
    function railLine(a,b,n){
      walk.barrier({x:a[0],z:a[1]},{x:b[0],z:b[1]},.114);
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
    // Short return against the north jamb, above the cut rock.
    railLine([-11.15,-1.3],[-11.15,-.05],1);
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
      halo(g,0,0,faceDepth+.04,.83,.53);
      // The unshadowed point is a broad spill proxy, kept away from the wood to
      // avoid an inverse-square hot pixel directly above the inset diffuser.
      if(p.lit)warmLight(g,0,.04,faceDepth+.30,2.55,4.3);
      g.userData.railFixture={site:[p.x,p.z],inward:inward.toArray(),faceDepth,joints:p.joints,light:p.lit};
      railFixtureRecords.push(g.userData.railFixture);
    }
    scene.userData.railFixtures={uniquePosts:railPosts.size,joinedCorners:railFixtureRecords.filter(p=>p.joints>1).length,records:railFixtureRecords};
    // Open approach at the landward corner, with grounded stone steps.
    const stepGlow=new THREE.MeshBasicMaterial({color:'#e5a55f'});
    for(let i=0;i<5;i++){
      const z=11.55+i*.68,top=2.32-i*.22,base=landHeight(-10,z)-.2;
      const rise=Math.max(.18,top-base);
      walk.floor(-10,z,2.36,.754,top+.05);
      rounded(2.30,rise,.75,.035,materials.rock,cabin,-10,top-rise/2,z);
      rounded(2.37,.066,.754,.016,materials.interiorWood,cabin,-10,top+.017,z);
      rounded(1.85,.014,.026,.006,stepGlow,cabin,-10,top-.05,z+.38).castShadow=false;
    }
    // A continuous landing between the last riser and the gravel path.
    const landing=landHeight(-10,16.8)+.075;
    for(let i=0;i<4;i++){
      const z=14.96+i*.63,top=landing+.043*(1-i/3),h=.49;
      walk.floor(-10,z,1.75,.65,top);
      rounded(1.68,h,.649,.023,materials.rockDark,cabin,-10,top-h*.5-.038,z);
      rounded(1.75,.12,.623,.018,materials.rock,cabin,-10,top-.06,z);
    }
    for(const [x,z,s]of[[-11.35,11.7,.70],[-8.6,13.1,.65],[-10.99,15.8,.65]]){
      const y=Math.max(terrain.groundY(x,z),terrain.plantingHeight(x,z))+.127;
      rounded(.59,.46,.54,.046,materials.rock,cabin,x,y-.23,z).rotation.y=.17*Math.sin(z);
      walk.pole(x,z,.295);
      lantern(cabin,x,y,z,s,true,5.8);
    }

    // Woven rattan chairs: curved timber frame plus individual warp/weft strands.
    const wickerMats=Array.from({length:5},(_,i)=>{const m=materials.wicker.clone();m.color.multiplyScalar(.94+i*.025);return m;});
    const canvas=materials.cushion.clone();
    canvas.color.set('#fbe1c7');
    function chair(x,z,angle,zone){
      walk.solid(x-.1*Math.sin(angle),z-.1*Math.cos(angle),1.45,1.65,angle,.05);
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
        taperedMember([side*.64,.011,.65],[side*.56,1.18,.42],.085,.065);
        taperedMember([side*.62,.011,-.65],[side*.57,1.14,-.48],.085,.065);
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
      CoastalBedding.pillow(THREE,mesh,pillowGeometry,g,-.03,1.526,-.417,.83,.814,.332,
        1.22,.025,.095,canvas,seam,x);
      return g;
    }
    // Leave a usable landing outside the newly opened bedroom doorway.
    chair(-9.20,3.04,.75,'chair-left').scale.set(1.05,1,1.05);
    const nearChair=chair(-7.16,6.46,-2.77,'chair-right');
    nearChair.scale.set(1.04,1,1.04);
    // Round slatted tea table, crossed trestle legs and tea service.
    const table=new THREE.Group();table.name='Terrace tea table';table.userData.batchZone='tea-table';table.position.set(-8.55,deckY+.088,4.8);cabin.add(table);
    walk.pole(table.position.x,table.position.z,1.075);
    cylinder(1.06,1.045,.10,materials.darkWood,table,0,1.29,0,96);
    const tableEdge=[[1.005,1.31],[1.052,1.31],[1.071,1.325],[1.075,1.36],[1.060,1.383],[1.005,1.383],[1.005,1.31]].map(p=>new THREE.Vector2(...p));
    const easedRim=mesh(new THREE.LatheGeometry(tableEdge,96),materials.darkWood,table);easedRim.castShadow=easedRim.receiveShadow=true;
    const tabletop=materials.wood.clone();tabletop.roughness=.52;tabletop.color.multiplyScalar(.87);
    for(let i=-7;i<=7;i++){
      const x=i*.133,halfLength=Math.sqrt(1.04**2-x*x),len=halfLength*2;
      const slat=rounded(.127,.075,len,.012,tabletop,table,x,1.35,0);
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
    rod([0,.63,-.49],[0,.63,.49],.047,materials.darkWood,table);
    for(const end of [-1,1])cylinder(.03,.03,.019,materials.metal,table,0,.63,end*.494,12).rotation.x=Math.PI/2;
    const tray=materials.trim.clone();
    cylinder(.42,.42,.026,tray,table,-.1,1.401,0,48);
    mesh(new THREE.TorusGeometry(.409,.009,6,60),materials.trim,table,-.1,1.415,0).rotation.x=Math.PI/2;
    const pot=new THREE.Group();pot.position.set(-.17,1.401,-.08);table.add(pot);
    // Thrown stoneware with a foot ring, a recessed lid and a flared lip.
    function thrown(profile){
      const shape=profile.map(([r,y])=>new THREE.Vector2(r,y));
      const piece=mesh(new THREE.LatheGeometry(shape,52),materials.ceramic,pot);
      piece.castShadow=piece.receiveShadow=true;
    }
    thrown([[0,.013],[.118,.013],[.124,.018],[.124,.033],[.177,.047],[.211,.069],
      [.233,.101],[.243,.152],[.238,.199],[.229,.236],[.211,.268],[.18,.302],[.15,.321],
      [.145,.335],[.15,.347],[.143,.35],[.129,.349]]);
    thrown([[.126,.346],[.143,.351],[.14,.36],[.109,.379],[.034,.394],[0,.394]]);
    for(const [radius,height,width] of [[.128,.033,.005],[.148,.348,.004],[.069,.388,.004]]){
      const ring=mesh(new THREE.TorusGeometry(radius,width,6,48),materials.metal,pot,0,height,0);
      ring.rotation.x=Math.PI/2;
    }
    sphere(.031,materials.trim,pot,0,.415,0,1.13,.9,1.13);
    const pour=new THREE.CatmullRomCurve3([[.165,.13,0],[.298,.177,0],[.351,.304,0],[.417,.368,0]].map(p=>new THREE.Vector3(...p)));
    const spout=mesh(new THREE.TubeGeometry(pour,24,.059,14,false),materials.ceramic,pot);
    const sp=spout.geometry.attributes.position;
    for(let i=0;i<sp.count;i++){
      const u=spout.geometry.attributes.uv.getX(i),q=pour.getPointAt(u);
      const radius=1.45-1.04*u+.17*Math.pow(u,18);
      sp.setXYZ(i,q.x+(sp.getX(i)-q.x)*radius,q.y+(sp.getY(i)-q.y)*radius,sp.getZ(i)*radius);
    }
    spout.geometry.computeVertexNormals();spout.castShadow=spout.receiveShadow=true;
    const axis=pour.getTangentAt(1),tip=pour.getPointAt(1);
    const opening=mesh(new THREE.CircleGeometry(.030,18),makeMaterial('#100d08',.88),pot,...tip.toArray());
    const spoutRim=mesh(new THREE.TorusGeometry(.031,.004,6,20),materials.ceramic,pot,...tip.toArray());
    for(const item of [opening,spoutRim])item.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis);
    opening.position.addScaledVector(axis,-.009);
    const bail=new THREE.CatmullRomCurve3([[-.20,.21,0],[-.23,.57,0],[0,.70,0],[.23,.57,0],[.20,.21,0]].map(p=>new THREE.Vector3(...p)));
    mesh(new THREE.TubeGeometry(bail,40,.0145,8,false),materials.metal,pot);
    for(const side of [-1,1])sphere(.027,materials.metal,pot,side*.217,.25,0);
    // Bound cane grip, with the winding perpendicular to the bow.
    const grip=new THREE.TorusGeometry(.021,.0057,6,14);
    for(let i=0;i<=30;i++){
      const u=.38+.008*i;
      const turn=mesh(grip,i%13===2?iron:materials.wicker,pot,...bail.getPointAt(u).toArray());
      turn.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),bail.getTangentAt(u));
    }
    // Wheel-thrown porcelain, a warm biscuit foot and a narrow cobalt band.
    const porcelain=materials.cream.clone();porcelain.color.set('#dcc7ab');
    porcelain.roughness=.27;
    const cobalt=makeMaterial('#2b5153',.36),tea=makeMaterial('#431f08',.17,{envMapIntensity:.59});
    const rimInk=makeMaterial('#916641',.52);
    function cup(x,z,turn){
      const setting=new THREE.Group();
      setting.position.set(x,1.388,z);setting.rotation.y=turn;table.add(setting);
      const form=(profile,material)=>{
        const shape=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),40);
        const piece=mesh(shape,material,setting);piece.castShadow=piece.receiveShadow=true;
      };
      const line=(radius,y,width,material)=>{
        const ring=mesh(new THREE.TorusGeometry(radius,width,5,40),material,setting,0,y,0);
        ring.rotation.x=Math.PI/2;
      };
      form([[0,.002],[.091,.002],[.102,.009],[.14,.017],[.164,.034],[.167,.039],
        [.164,.044],[.145,.037],[.108,.024],[.089,.017],[0,.016]],porcelain);
      line(.149,.039,.0028,cobalt);
      form([[0,.017],[.065,.017],[.070,.021],[.070,.030],[.084,.043],[.101,.094],
        [.112,.16],[.116,.171],[.114,.174],[.108,.174],[.103,.16],[.095,.103],
        [.079,.061],[.063,.05],[0,.049]],porcelain);
      line(.109,.138,.0026,cobalt);line(.110,.148,.0014,cobalt);
      line(.070,.025,.0027,rimInk);
      // Upturned meniscus meets the inner wall.
      form([[.101,.14],[.096,.135],[.089,.134],[0,.134]],tea);
      const ear=tube([[.106,.141,0],[.155,.154,0],[.181,.13,0],[.165,.089,0],[.097,.065,0]],.0125,porcelain,setting,20);
      ear.castShadow=ear.receiveShadow=true;
    }
    cup(-.55,.404,2.52);cup(.386,-.378,-.42);lantern(table,.58,1.388,.27,.65,true,4.0,true);
    // Small vase and a few dry sprigs.
    const vaseProfile=[[0,0],[.09,0],[.12,.08],[.11,.22],[.05,.29],[.05,.38],[.043,.38],[.043,.29],[.10,.21],[.10,.08],[0,.02]].map(p=>new THREE.Vector2(...p));
    mesh(new THREE.LatheGeometry(vaseProfile,32),new THREE.MeshPhysicalMaterial({color:'#b5cbb5',roughness:.08,metalness:.15,transparent:true,opacity:.38,side:THREE.DoubleSide,envMapIntensity:1}),table,.18,1.388,-.63);
    const driedFlowers=makeMaterial('#957348',.9),bud=new THREE.SphereGeometry(1,6,4);
    for(let i=0;i<9;i++){
      const x=.18+rr(-.26,.26),z=-.63+rr(-.16,.16),y=rr(2.05,2.35);
      const fork=[x*.55+.18*.45,y-.184,z*.55-.63*.45];
      tube([[.18,1.46,-.63],[.18,1.74,-.63],fork,[x,y,z]],.0035,materials.leaf,table,8);
      for(let j=0;j<3;j++){
        const xx=x+rr(-.08,.08),yy=y-rr(0,.12),zz=z+rr(-.07,.07);
        rod(fork,[xx,yy,zz],.0018,materials.leaf,table,5);
        for(let k=0;k<3;k++){
          const a=k*2.094+i*1.32+j;
          const floret=mesh(bud,driedFlowers,table,xx+.007*Math.cos(a),yy+.007*k,zz+.007*Math.sin(a));
          floret.scale.set(.006,.013,.006);floret.rotation.z=.56*Math.cos(a);
        }
      }
    }
    // Steam uses soft procedural sprites; it never needs a PNG texture.
    const steam=[];const steamMat=new THREE.SpriteMaterial({map:glowTexture,color:'#dedbd2',transparent:true,opacity:.07,depthWrite:false,blending:THREE.NormalBlending});
    for(let i=0;i<12;i++){const sp=new THREE.Sprite(steamMat.clone());table.add(sp);steam.push({sprite:sp,phase:i/12});}

    // Terracotta planters use the same individually folded leaves as the shore.
    const planterBody = makeMaterial('#665443');
    const planterRim = makeMaterial('#73614c');
    function planter(x,z,s=1){
      walk.pole(x,z,.40*s);
      cylinder(.38*s,.26*s,.62*s,planterBody,cabin,x,deckY+.32*s,z);
      cylinder(.4*s,.39*s,.10*s,planterRim,cabin,x,deckY+.61*s,z);
      terrain.addPlanterFoliage(x,deckY+.65*s,z,.70*s);
    }
    planter(-10.45,.45,1.05);planter(-5.75,-.7,.85);planter(-10.45,8.75,.7);
    const rug=CoastalCraft.terrace({THREE,geometry,lighting,materials,makeMaterial,cabin,deckY,table,nearChair});
    CoastalLighting.contactShadows(THREE,table,[tray],[-.10,1.414,0,.90,.90],.39,128);
    CoastalLighting.contactShadows(THREE,table,[tabletop],[0,1.388,0,2.2,2.2],.4,256);
    CoastalLighting.contactShadows(THREE,cabin,[rug,...plankMats],[-8.2,deckY+.075,4.85,6.95,13.2],1.60,512,'floor',
      cabin.getObjectByName('Wall lantern existing warm light'));
    return { steam };
  }

  window.CoastalTerrace = { createPlatform, decorate };
})();
