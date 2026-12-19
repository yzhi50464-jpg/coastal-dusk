(() => {
  'use strict';

  function createGlazing({ THREE, scene, house, renderer, hdr, reflectionSize, state, nightUniform, mesh }) {
    // Local environment reflections preserve the sea, sky and nearby timber in
    // the glazing. Reflection increases naturally at grazing viewing angles.
    const panes=[],glassTarget=new THREE.WebGLCubeRenderTarget(reflectionSize,{
      type:hdr?THREE.HalfFloatType:THREE.UnsignedByteType,
      generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter
    });
    glassTarget.texture.colorSpace=THREE.LinearSRGBColorSpace;
    const glassCamera=new THREE.CubeCamera(.15,2000,glassTarget);
    glassCamera.position.set(-9.8,4.86,4.1);scene.add(glassCamera);
    const glassMat=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,
      uniforms:{environment:{value:glassTarget.texture}},
      vertexShader:`varying vec3 glassWorld,glassNormal;
        void main(){vec4 world=modelMatrix*vec4(position,1.);glassWorld=world.xyz;
          glassNormal=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader:`uniform samplerCube environment;varying vec3 glassWorld,glassNormal;
        void main(){vec3 view=normalize(cameraPosition-glassWorld),n=normalize(glassNormal);
          if(dot(n,view)<0.)n=-n;
          float facing=max(0.,dot(n,view));
          float fresnel=.069+.76*pow(1.-facing,5.);
          vec3 reflected=textureCube(environment,reflect(-view,n),.45).rgb;
          gl_FragColor=vec4(reflected*vec3(.982,.993,1.),min(.78,fresnel));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    function windowPane(x,y,z,w,h,angle=0){
      const pane=mesh(new THREE.PlaneGeometry(w,h),glassMat,house,x,y,z);
      pane.rotation.y=angle;pane.name='Sea-reflecting glazing';panes.push(pane);return pane;
    }
    let capturedDusk;
    let captures = 0;
    let invalidated = true;
    let duskCaptureAt = Infinity;

    function invalidate() {
      invalidated = true;
    }

    function resize(size) {
      if (size === glassTarget.width) return;
      glassTarget.setSize(size, size);
      invalidate();
    }

    function inputDusk() {
      nightUniform.value = state.dusk;
      duskCaptureAt = Infinity;
    }

    function commitDusk() {
      duskCaptureAt = state.dusk === capturedDusk ? Infinity : performance.now() + 150;
    }

    function refresh() {
      if (!invalidated && (performance.now() < duskCaptureAt || state.dusk === capturedDusk)) return;
      const dusk = nightUniform.value;
      const previousTarget = renderer.getRenderTarget();
      const previousFace = renderer.getActiveCubeFace();
      const previousMip = renderer.getActiveMipmapLevel();
      const toneMapping = renderer.toneMapping;
      const outputColorSpace = renderer.outputColorSpace;
      const visibility = panes.map(pane => pane.visible);
      for (const pane of panes) pane.visible = false;
      try {
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
        glassCamera.update(renderer, scene);
        capturedDusk = dusk;
        captures++;
        invalidated = false;
        duskCaptureAt = Infinity;
      } finally {
        panes.forEach((pane, index) => { pane.visible = visibility[index]; });
        renderer.toneMapping = toneMapping;
        renderer.outputColorSpace = outputColorSpace;
        renderer.setRenderTarget(previousTarget, previousFace, previousMip);
      }
    }
    return { windowPane, invalidate, resize, inputDusk, commitDusk, refresh,
      releaseTarget(){glassTarget.dispose();invalidate();},
      get captures() { return captures; } };
  }

  function create({ THREE, scene, cabin, deckY, walk, renderer, hdr, reflectionSize, state, nightUniform,
    materials, makeMaterial, geometry, lighting, nature, fabricMap, stoneMap, hash2, clamp, rr, rand }) {
    const { mesh, box, rounded, puffy, cylinder, sphere, rod, tube, timber, timberBrace } = geometry;
    const { warmLight, halo, trackWarmLight } = lighting;
    const house=new THREE.Group();house.name="Glazed shore cabin";house.userData.batchZone='house';house.rotation.y=Math.PI/2;house.position.set(-10.6,0,-2.9);cabin.add(house);
    // Interior timber retains its grain at a lower contrast than the weathered deck.
    materials.interiorWood=materials.wood.clone();materials.interiorWood.roughness=.84;materials.interiorWood.bumpScale=.0024;
    materials.interiorWood.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * vec3(0.29,0.17,0.085),0.30);');};
    materials.interiorWood.customProgramCacheKey=()=> 'interior-muted-cedar-v1';
    // Sheltered beams and sills are worn smooth, unlike exposed deck boards.
    // Keep their grain/color and real edge radii without centimeter-high relief.
    const shelteredWood=materials.wood.clone(),shelteredDarkWood=materials.darkWood.clone();
    shelteredWood.name='Smooth sheltered cedar';shelteredWood.roughness=.84;shelteredWood.bumpScale=.0045;
    shelteredDarkWood.name='Smooth sheltered dark cedar';shelteredDarkWood.roughness=.86;shelteredDarkWood.bumpScale=.005;
    // Cabin interior: reference-led sea-view bedroom and workstation.
    box(8.2,.24,7.6,materials.wood,house,-7,deckY,-4.45);
    // Project the cabin's local wall runs into the same coordinates as the
    // terrace. The gap between the two mullions is physically open.
    const at=(x,z)=>house.localToWorld(new THREE.Vector3(x,0,z));
    const wall=(x,z,u,v)=>walk.barrier(at(x,z),at(u,v),.121);
    for(const x of [-11.12,-2.92])wall(x,-8.34,x,-.5);
    wall(-11.12,-8.29,-2.92,-8.29);
    wall(-11.12,-.5,-8.30,-.5);wall(-5.62,-.5,-2.92,-.5);
    const centre=at(-7.02,-4.41);
    walk.floor(centre.x,centre.z,8.20,7.86,2.62,house.rotation.y);
    timber(2.55,.092,.41,shelteredWood,house,-6.96,2.571,-.55);
    for(const z of [-.62,-.52])box(2.51,.009,.018,materials.metal,house,-6.96,2.618,z);
    const plaster=makeMaterial('#b5a28b',.95,{bumpMap:stoneMap,bumpScale:.003});
    box(8.1,4.3,.18,plaster,house,-7,4.63,-8.2);
    // The mountain-facing wall has a real exterior skin; the existing plaster
    // remains the room's interior backing, with furniture/clearances untouched.
    const rearSidingMats=[.96,1,1.035].map((t,i)=>{const m=shelteredWood.clone();m.name='Rear cedar siding '+i;m.color.multiplyScalar(t);return m;});
    const rearSkin=new THREE.Group();rearSkin.name='Mountain-facing timber envelope';rearSkin.userData.batchZone='rear-wall';house.add(rearSkin);
    for(let i=0;i<31;i++){
      const x=-10.90+i*.26;
      timber(.252,4.14,.13,rearSidingMats[i%3],rearSkin,x,4.71,-8.345);
    }
    for(const x of [-11.06,-2.94])timber(.19,4.36,.21,shelteredDarkWood,rearSkin,x,4.68,-8.36);
    timber(8.31,.19,.23,shelteredDarkWood,rearSkin,-7,2.73,-8.38);
    timber(8.31,.20,.23,shelteredDarkWood,rearSkin,-7,6.77,-8.38);
    for(const [x,side]of[[-10.95,1],[-3.05,-1]])timberBrace([x,6.18,-8.40],[x+side*.46,6.68,-8.40],.09,.10,shelteredDarkWood,rearSkin);
    box(.17,.76,7.8,materials.wood,house,-11.12,2.95,-4.4);
    const ceiling=box(8.2,.2,7.6,materials.interiorWood,house,-7,6.85,-4.45);ceiling.userData.cutaway=true;ceiling.userData.batchZone='roof';
    // Vertical timber siding flanks the glazing.
    for(let i=0;i<30;i++){const x=-10.94+i*.27;if(x+.131> -8.20&&x-.131< -5.72)continue;box(.262,.74,.16,materials.wood,house,x,2.95,-.57);}
    for(let i=0;i<28;i++)box(.16,.75,.265,materials.wood,house,-2.88,2.95,-8.08+i*.27);
    const glazing = createGlazing({ THREE, scene, house, renderer, hdr, reflectionSize, state, nightUniform, mesh });
    const { windowPane } = glazing;
    for(const z of [-8.15,-5.62,-3.08,-.5])timber(.22,4.5,.16,materials.trim,house,-11.12,4.7,z);
    for(const z of [-6.86,-4.33,-1.80])windowPane(-11.13,4.86,z,2.36,3.25,Math.PI/2);
    timber(.25,.23,7.9,shelteredDarkWood,house,-11.12,6.85,-4.4);
    timber(.21,.12,7.8,shelteredDarkWood,house,-11.12,3.34,-4.4);
    for(const x of [-10.98,-8.30,-5.62,-2.94])timber(.16,4.5,.22,materials.trim,house,x,4.7,-.5);
    for(const z of [-8.15,-5.62,-3.08,-.5])timber(.22,4.5,.16,materials.trim,house,-2.92,4.7,z);
    timber(8.3,.23,.25,shelteredDarkWood,house,-7,6.85,-.5);
    timber(.25,.23,7.9,shelteredDarkWood,house,-2.92,6.85,-4.4);
    for(const x of [-9.64,-4.28])windowPane(x,4.86,-.52,2.5,3.25);
    // A solid study wall runs behind the desk. Cover its exterior with
    // weatherboards instead of showing the room's light map through glazing.
    // Local Y points out of the wall, so the same contact pass as the deck
    // works for the battens, pegs, rope and paddle.
    function northWall(){
      const skin=new THREE.Group();skin.name='North wall | lapped cedar';
      skin.position.set(-2.921,5.07,-4.37);skin.rotation.z=-Math.PI/2;
      skin.userData.batchZone='north-wall';house.add(skin);
      const siding=shelteredWood.clone();siding.color.set('#d7b393');
      const board=(x,y,z,w,h,d,mat)=>timber(w,h,d,mat,skin,x,y,z);
      board(0,-.081,0,3.44,.061,7.63,shelteredDarkWood);
      for(let i=0;i<14;i++){
        const lap=board((i-6.5)*.241,.004*Math.cos(i*4.7),0,.249,.103,7.64,siding);
        lap.rotation.z=.065;
      }
      for(const z of [-3.78,-1.25,1.29,3.87])board(0,.071,z,3.43,.083,.159,materials.trim);
      for(const x of [-1.66,1.68])board(x,.08,0,.136,.122,7.86,shelteredDarkWood);
      // The hanging pegs sit in the uprights. Leave the seaward end of
      // the paddle clear of the corner post.
      const rack=new THREE.Group();rack.position.set(-.22,.206,0);rack.rotation.z=Math.PI/2;skin.add(rack);
      const bronze=materials.metal;
      const pine=materials.wood.clone();pine.color.set('#ffe3ad');
      const paint=makeMaterial('#34605e',.53,{bumpMap:materials.wood.bumpMap,bumpScale:.002});
      const line=makeMaterial('#b6976c',.86,{bumpMap:fabricMap,bumpScale:.014});
      for(const z of [-1.25,1.29]){
        timber(.12,.42,.15,shelteredWood,rack,-.072,-.116,z);
        tube([[-.04,-.051,z],[.012,-.071,z],[.062,-.02,z],[.06,.069,z]],.021,bronze,rack,12);
        rod([-.037,-.227,z],[-.003,-.227,z],.023,bronze,rack,8);
      }
      function lathe(profile,squeeze,mat){
        const geo=new THREE.LatheGeometry(profile.map(v=>new THREE.Vector2(...v)),18);
        const blade=mesh(geo,mat,rack);blade.rotation.x=Math.PI/2;blade.scale.x=squeeze;
        blade.receiveShadow=true;blade.castShadow=true;
      }
      lathe([[0,-2.59],[.053,-2.574],[.061,-2.515],[.044,-2.23],[.05,.88],[.044,1.54],[0,1.61]],1,pine);
      lathe([[.054,1.36],[.123,1.46],[.206,1.67],[.244,1.84],[.257,2.32],
        [.242,2.54],[.204,2.64],[.134,2.69],[.012,2.73],[0,2.73]],.174,pine);
      for(const [start,w] of [[2.04,.038],[2.14,.132]])lathe([[.259,start],[.262,start+w]],.181,paint);
      for(const z of [-2.32,-2.24,.94,1.01])lathe([[.052,z],[.053,z+.031]],1,paint);
      // The continuous coil sags around a wooden peg below the paddle.
      rod([-.15,-.544,.50],[.068,-.544,.50],.046,shelteredDarkWood,rack);
      const loops=[];
      for(let i=0;i<=192;i++){
        const a=12*Math.PI*i/192,b=.036*Math.sin(a*1.18);
        loops.push([-.087+.128*i/192+.012*Math.sin(2*a),-.958+(.474+b)*Math.cos(a),
          .50+(.304+b)*Math.sin(a)*(1-.30*Math.cos(a))]);
      }
      loops.push([.047,-.661,.607],[.042,-.991,.692],[.026,-1.54,.585]);
      tube(loops,.022,line,rack,242);
      CoastalLighting.contactShadows(THREE,skin,[siding],[0,.063,0,3.55,7.92],.46,256);
    }
    northWall();
    for(const x of [-9.64,-4.28])timber(2.5,.12,.21,shelteredDarkWood,house,x,3.34,-.5);
    timber(.21,.12,7.8,shelteredDarkWood,house,-2.9,3.34,-4.4);
    // Fine inner glazing stops create recessed, softly lit frame edges.
    const revealWood=materials.trim.clone();revealWood.color.multiplyScalar(.86);
    for(const x of [-9.64,-6.96,-4.28]){
      for(const edge of [-1,1])timber(.035,3.12,.075,revealWood,house,x+edge*1.22,4.87,-.60);
      for(const y of [3.35,6.43]){if(x===-6.96&&y===3.35)continue;timber(2.46,.045,.075,materials.wood,house,x,y,-.60);}
    }
    for(const z of [-6.86,-4.33,-1.80]){
      for(const edge of [-1,1])timber(.075,3.12,.035,revealWood,house,-11.05,4.87,z+edge*1.14);
      for(const y of [3.35,6.43])timber(.075,.045,2.30,materials.wood,house,-11.05,y,z);
    }
    const curtainMat=makeMaterial('#c1c5ca',.98,{map:fabricMap,bumpMap:fabricMap,bumpScale:.009,side:THREE.DoubleSide});
    rod([-10.97,6.63,-.80],[-3.04,6.63,-.80],.025,materials.metal,house);
    for(const x of [-10.57,-3.44]){
      const g=new THREE.PlaneGeometry(.70,3.80,40,24),p=g.attributes.position;
      for(let i=0;i<p.count;i++){const xx=p.getX(i),yy=p.getY(i);p.setZ(i,Math.sin(xx*47+Math.sin(yy)*.15)*.060+.009*Math.cos(yy*5+xx*7));}g.computeVertexNormals();
      const curtain=mesh(g,curtainMat,house,x,4.63,-.81);curtain.castShadow=true;curtain.receiveShadow=true;
    }
    // Ridge follows the glazed terrace wall; the gable faces the approach.
    const roofPivot=new THREE.Group(),roofParts=new THREE.Group();
    roofPivot.userData.cutaway=true;roofPivot.userData.batchZone='roof';
    roofPivot.position.set(-7,0,-4.35);roofPivot.rotation.y=-Math.PI/2;
    roofParts.position.set(7,0,4.35);roofPivot.add(roofParts);house.add(roofPivot);
    // Front triangular gable, planked infill and rafters.
    const triangle=new THREE.Shape();triangle.moveTo(-4.25,0);triangle.lineTo(4.25,0);triangle.lineTo(0,2.2);triangle.closePath();
    mesh(new THREE.ShapeGeometry(triangle),materials.wood,roofParts,-7,6.9,-.48);
    for(let i=-14;i<=14;i++){const x=i*.28,h=2.16-Math.abs(x)*.515;if(h>0)box(.268,h,.08,materials.wood,roofParts,-7+x,6.9+h*.5,-.40);}
    timberBrace([-11.4,6.82,-.28],[-7,9.13,-.28],.23,.22,shelteredDarkWood,roofParts);
    timberBrace([-7,9.13,-.28],[-2.6,6.82,-.28],.23,.22,shelteredDarkWood,roofParts);
    timber(.18,2.2,.18,shelteredDarkWood,roofParts,-7,8,-.3);
    timber(8.40,.10,.15,shelteredWood,roofParts,-7,6.68,-.32);
    // Pairs of tiny cedar-framed clerestories catch the last indoor light.
    const paneGlow=CoastalCraft.print(THREE,128,128,(g,w,h)=>{
      const tint=g.createRadialGradient(68,39,2,64,58,91);
      tint.addColorStop(0,'#fff5ca');tint.addColorStop(.55,'#ffc57d');tint.addColorStop(1,'#b57644');
      g.fillStyle=tint;g.fillRect(0,0,w,h);
    });
    const amberPane=new THREE.MeshBasicMaterial({map:paneGlow,color:new THREE.Color(2.1,1.18,.61)});
    for (const x of [-7.62,-6.38]) {
      box(.98,.74,.13,shelteredDarkWood,roofParts,x,7.55,-.285);
      box(.81,.58,.08,amberPane,roofParts,x,7.55,-.186,false);
      for(const k of [-1,0,1])timber(.032,.61,.065,shelteredWood,roofParts,x+k*.212,7.55,-.137);
      timber(.89,.034,.067,shelteredWood,roofParts,x,7.59,-.14);
      timber(1.05,.053,.18,shelteredWood,roofParts,x,7.18,-.17);
    }
    // Close the far gable as well as the approach gable. All of these parts are
    // under roofPivot, so the existing roof-cutaway still removes them together.
    const rearGable=new THREE.Group();rearGable.name='Closed rear timber gable';roofParts.add(rearGable);
    const rearGableBacking=mesh(new THREE.ShapeGeometry(triangle),rearSidingMats[1],rearGable,-7,6.9,-8.22);rearGableBacking.rotation.y=Math.PI;
    for(let i=-14;i<=14;i++){
      const x=i*.28,h=2.16-Math.abs(x)*.515;
      if(h>0)box(.268,h,.08,rearSidingMats[(i+15)%3],rearGable,-7+x,6.9+h*.5,-8.28);
    }
    timberBrace([-11.4,6.82,-8.40],[-7,9.13,-8.40],.23,.22,shelteredDarkWood,rearGable);
    timberBrace([-7,9.13,-8.40],[-2.6,6.82,-8.40],.23,.22,shelteredDarkWood,rearGable);
    timber(.18,2.2,.18,shelteredDarkWood,rearGable,-7,8,-8.41);
    timber(8.40,.10,.15,shelteredWood,rearGable,-7,6.68,-8.39);
    // A small shaded louver is geometry, not a black decal or a new light.
    const rearVentWood=shelteredDarkWood.clone();rearVentWood.name='Rear gable louver dark recess';rearVentWood.color.multiplyScalar(.34);
    box(.94,.54,.055,rearVentWood,rearGable,-7,7.86,-8.45);
    for(const x of[-7.52,-6.48])timber(.07,.68,.11,shelteredWood,rearGable,x,7.86,-8.49);
    for(const y of[7.55,8.17])timber(1.10,.07,.11,shelteredWood,rearGable,-7,y,-8.49);
    for(let i=0;i<5;i++){const blade=timber(.94,.045,.14,shelteredWood,rearGable,-7,7.62+i*.12,-8.51);blade.rotation.x=-.28;}
    for(const [x,sign] of [[-10.98,1],[-2.94,-1]]){
      timberBrace([x,6.23,-.32],[x+sign*.40,6.70,-.32],.095,.12,shelteredDarkWood,roofParts);
      timber(.23,.20,.045,shelteredWood,roofParts,x,6.72,-.24);
    }
    // Two continuous batches of overlapping pantiles. Each return lip
    // is geometry so that the wet edge catches the horizon at grazing angles.
    const clay=makeMaterial('#706967',.63,{
      bumpMap:materials.rockAsset,bumpScale:.007,
      vertexColors:true,envMapIntensity:.46
    });
    const caps=makeMaterial('#4d4947',.60,{bumpMap:stoneMap,bumpScale:.004,envMapIntensity:.62});
    function tileSlope(roof,side){
      const pos=[],uv=[],rgb=[],index=[];
      const profile=[[-.340,.074],[-.305,.082],[-.252,.09],[-.175,.095],
        [.22,.129],[.306,.135],[.34,.125],[.339,.10],[.318,.092]];
      const segments=11, stride=segments+1;
      for(let row=0;row<8;row++)for(let col=0;col<25;col++){
        const offset=pos.length/3, lift=rr(-.002,.002);
        const grain=hash2(row+side*15.5,col+.25);
        const ox=-2.135+row*.612+(grain-.5)*.017, oz=(col-12)*.38;
        const exposure=.64+.33*hash2(col+5.7,row*12.3+side);
        for(let a=0;a<profile.length;a++){
          const [x,rise]=profile[a];
          for(let b=0;b<=segments;b++){
            const t=b/segments;
            const arc=Math.pow(Math.sin(Math.PI*t),.85);
            const weather=hash2(ox*17+a,oz*9+b);
            const roll=.069*arc+.004*(weather-.5)+.006*grain;
            pos.push(side*(ox+x),rise+roll+lift,oz+side*.386*(t-.5));
            uv.push(ox*.57+grain+x*.48,oz*.56+t*.37);
            // Trapped dirt at side seams, shade under the course above.
            const shade=[.30,.37,.51,.85,1,1.1,.86,.39,.27][a];
            const m=exposure*(.63+.37*arc)*shade*(.93+.14*weather);
            rgb.push(m*(.91+grain*.13),m*.96,m*(1.05-.09*grain));
            if(!a||!b)continue;
            const i=offset+a*stride+b;
            index.push(i-stride-1,i-stride,i,i-stride-1,i,i-1);
          }
        }
      }
      const tileGeo=new THREE.BufferGeometry();
      tileGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      tileGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      tileGeo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      tileGeo.setIndex(index);tileGeo.computeVertexNormals();
      const tile=mesh(tileGeo,clay,roof);
      tile.name='Overlapping salt-worn roof tiles';
      tile.castShadow=tile.receiveShadow=true;
    }
    for(const side of [-1,1]){
      const roof=new THREE.Group();roof.position.set(-7+side*2.22,8.02,-4.35);roof.rotation.z=-side*.472; roofParts.add(roof);
      box(5,.14,9.6,materials.roof,roof);
      tileSlope(roof,side);
      timber(5.1,.27,.15,shelteredDarkWood,roof,0,-.08,4.78);
      timber(5.1,.27,.15,shelteredDarkWood,roof,0,-.08,-4.78);
      timber(.18,.22,9.6,shelteredDarkWood,roof,side*2.46,-.1,0);
      // A narrow lower fascia and a sheltered soffit soften the roof silhouette.
      timber(5.12,.065,.08,shelteredWood,roof,0,-.235,4.80);
      timber(5.12,.065,.08,shelteredWood,roof,0,-.235,-4.80);
      timber(.08,.065,9.6,shelteredWood,roof,side*2.48,-.235,0);
      timber(.44,.05,9.30,shelteredWood,roof,side*2.15,-.18,0);
      for(let i=0;i<9;i++)timber(5.1,.16,.12,shelteredDarkWood,roof,0,-.25,-4.3+i*1.08);
    }
    for(let i=0;i<25;i++){
      const cap=mesh(new THREE.CylinderGeometry(.203,.219,.414,16,1,false,Math.PI/2,Math.PI),caps,roofParts,-7,9.185,-8.92+i*.38);
      cap.rotation.x=Math.PI/2;cap.castShadow=cap.receiveShadow=true;
    }
    house.updateWorldMatrix(true,true);
    const rearWallBounds=new THREE.Box3().setFromObject(rearSkin),rearGableBounds=new THREE.Box3().setFromObject(rearGable);
    scene.userData.rearArchitecture={sidingBoards:31,rearGableBoards:29,louverBlades:5,negativeEndFascias:4,
      wallBounds:{min:rearWallBounds.min.toArray(),max:rearWallBounds.max.toArray()},gableBounds:{min:rearGableBounds.min.toArray(),max:rearGableBounds.max.toArray()}};
    // Preserve the exterior random sequence when replacing the former lounge.
    for(let i=0;i<75;i++)rand();
    const interior=CoastalInterior.create({THREE,house,materials,makeMaterial,mesh,box,rounded,puffy,cylinder,sphere,rod,tube,warmLight,halo,fabricMap,nature});
    interior.group.userData.batchZone = 'interior';
    CoastalLighting.contactShadows(THREE,house,[plaster],[-7,4.63,-8.11,8.1,4.3],.59,512,'headboard');
    const pendant=new THREE.Group();pendant.userData.cutaway=true;pendant.userData.batchZone='roof';house.add(pendant);
    // A ribbed paper lantern, open at the bottom. Its rice-paper diffuser
    // carries the warm light into the folds, leaving the binding in silhouette.
    rod([-6.5,6.77,-6.1],[-6.5,6.40,-6.1],.015,materials.metal,pendant);
    const shadePosition=at(-6.5,-6.10);
    walk.ceiling(shadePosition.x,shadePosition.z,1.02,1.02,5.75);
    const shadeRibs=[];
    const shadeColor=CoastalCraft.print(THREE,256,256,(c,w,h)=>{
      const warm=c.createLinearGradient(0,0,0,h);
      warm.addColorStop(0,'#b8672a');warm.addColorStop(.53,'#fff1bf');warm.addColorStop(1,'#db8a47');
      c.fillStyle=warm;c.fillRect(0,0,w,h);
      for(let i=0;i<256;i+=2){
        c.fillStyle='rgba(121,67,21,'+hash2(i,5)*.07+')';c.fillRect(i,0,1,h);
      }
    });
    const ricePaper=new THREE.MeshBasicMaterial({map:shadeColor,color:new THREE.Color(2.36,1.45,.82),side:THREE.DoubleSide});
    for(let j=0;j<=60;j++){
      const f=j/60,r=.179+.326*Math.pow(Math.sin(f*Math.PI),.63);
      shadeRibs.push(new THREE.Vector2(r+.008*Math.sin(j%5*.63),f*.68-.34));
      if(j%5===0){
        const ring=mesh(new THREE.TorusGeometry(r+.004,j===0||j===60?.018:.0055,5,52),materials.trim,pendant,-6.5,5.77+f*.68,-6.1);
        ring.rotation.x=Math.PI/2;
      }
    }
    mesh(new THREE.LatheGeometry(shadeRibs,52),ricePaper,pendant,-6.5,6.11,-6.1);
    sphere(.135,materials.glow,pendant,-6.5,5.93,-6.1).castShadow=false;
    halo(pendant,-6.5,5.87,-6.1,1.62,.30);
    // Keep curved cloth receiving contact shadows without grazing-angle self-shadow bands.
    const bedroomKey=new THREE.SpotLight('#ffc38b',34,12,1.24,.79,2);bedroomKey.position.set(-6.5,5.715,-6.1);bedroomKey.target.position.set(-6.8,2.6,-4.9);house.add(bedroomKey,bedroomKey.target);bedroomKey.castShadow=true;bedroomKey.shadow.mapSize.set(2048,2048);bedroomKey.shadow.bias=-.001;bedroomKey.shadow.normalBias=.035;bedroomKey.shadow.radius=7;trackWarmLight(bedroomKey);
    warmLight(house,-8.5,5.89,-6.92,5.42,4.75).color.set('#ffc183');
    // Weak wall bounce distributes the room's warmth beyond the pendant hotspot.
    warmLight(house,-5.28,5.15,-3.53,7.9,6.5).color.set('#ffb46b');
    // Light spilling from the room and wall sconces gives the deck its amber pools.
    warmLight(house,-8.5,3.4,-.05,5.5,4.5);
    warmLight(house,-10.44,5.51,-3.35,9.1,6).color.set('#ffaf66');
    warmLight(cabin,-8.2,6.48,7.24,10.8,7.9).color.set('#ffcc87');
    // A small ceiling bounce lifts sheltered timber without washing the terrace.
    warmLight(house,-8.2,6.20,.18,4.3,5.3);
    // Wall lanterns: modest diffuse spill plus one broad downward shadow pool.
    // A separate, softly rounded wall fixture leaves the square table lanterns intact.
    const wallLanternMetal=materials.metal.clone();
    wallLanternMetal.name='Wall lantern satin bronze';wallLanternMetal.roughness=.48;
    const wallLanternGlass=new THREE.MeshStandardMaterial({
      name:'Wall lantern frosted amber glass',color:'#ffd6a0',roughness:.48,metalness:0,
      transparent:true,opacity:.24,depthWrite:false,side:THREE.FrontSide,envMapIntensity:.38
    });
    // Frosted diffusion is brightest opposite the burner and darker at the collars.
    const wallDiffusionCanvas=document.createElement('canvas');wallDiffusionCanvas.width=64;wallDiffusionCanvas.height=128;
    const wallDiffusionContext=wallDiffusionCanvas.getContext('2d'),wallDiffusionPixels=wallDiffusionContext.createImageData(64,128);
    for(let y=0;y<128;y++)for(let x=0;x<64;x++){
      const v=.079+.99*Math.exp(-Math.pow((y/127-.47)/.234,2))*(.89+.1*Math.cos(4*Math.PI*x/64))+(hash2(x,y)-.5)*.103,k=(y*64+x)*4,c=Math.round(clamp(v,0,1)*255);
      wallDiffusionPixels.data[k]=wallDiffusionPixels.data[k+1]=wallDiffusionPixels.data[k+2]=c;wallDiffusionPixels.data[k+3]=255;
    }
    wallDiffusionContext.putImageData(wallDiffusionPixels,0,0);
    const wallDiffusionMap=new THREE.CanvasTexture(wallDiffusionCanvas);wallDiffusionMap.name='Frosted lamp diffusion falloff';
    wallDiffusionMap.colorSpace=THREE.NoColorSpace;wallDiffusionMap.minFilter=THREE.LinearMipmapLinearFilter;
    const wallLanternDiffuser=new THREE.MeshStandardMaterial({
      name:'Wall lantern warm diffuse core',color:'#e7b779',roughness:.9,metalness:0,
      emissive:'#ffb458',emissiveIntensity:3.65,emissiveMap:wallDiffusionMap,toneMapped:true
    });
    function wallLantern(parent,x,y,z,scale,power){
      const g=new THREE.Group();g.name='Frosted cylindrical wall lantern';
      g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
      const lathe=(name,profile,mat,cast=true)=>{
        const part=mesh(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),24),mat,g);
        part.name=name;part.castShadow=cast;part.receiveShadow=cast;return part;
      };
      lathe('Wall lantern rounded foot',[[0,0],[.13,0],[.18,.012],[.199,.028],[.205,.046],[.199,.062],[.18,.077],[.175,.09],[0,.09]],wallLanternMetal);
      lathe('Wall lantern curved rain hood',[[0,.65],[.16,.65],[.21,.655],[.225,.667],[.225,.677],[.211,.69],[.186,.714],[.16,.748],[.136,.786],[.11,.815],[.072,.833],[.04,.842],[0,.842]],wallLanternMetal);
      const glass=mesh(new THREE.CylinderGeometry(.177,.177,.53,24,1,true),wallLanternGlass,g,0,.36,0);
      glass.name='Wall lantern single-surface frosted sleeve';
      lathe('Wall lantern softly glowing diffuser',[[0,.115],[.09,.115],[.12,.135],[.132,.20],[.135,.36],[.13,.51],[.115,.565],[.08,.583],[0,.583]],wallLanternDiffuser,false);
      const collar=cylinder(.178,.178,.025,wallLanternMetal,g,0,.64,0,24);collar.name='Wall lantern top collar';
      for(let i=0;i<4;i++){
        const angle=Math.PI/4+i*Math.PI/2;
        const rib=cylinder(.009,.0105,.565,wallLanternMetal,g,Math.sin(angle)*.185,.355,Math.cos(angle)*.185,8);
        rib.name='Wall lantern slender frame';
      }
      const handle=mesh(new THREE.TorusGeometry(.08,.014,6,16,Math.PI),wallLanternMetal,g,0,.802,0);
      handle.name='Wall lantern curved hanging loop';handle.castShadow=true;
      // These transforms and light parameters intentionally match the former fixture.
      halo(g,0,.4,.20,2.08,.69);
      const light=warmLight(g,0,.46,0,power,7,false);light.name='Wall lantern existing warm light';
      g.updateWorldMatrix(true,true);
      const inverse=g.matrixWorld.clone().invert(),bounds=new THREE.Box3(),point=new THREE.Vector3();
      let finite=true,vertexCount=0,triangleCount=0,meshCount=0;
      g.traverse(part=>{
        if(!part.isMesh||!part.geometry)return;
        const positions=part.geometry.getAttribute('position'),relative=new THREE.Matrix4().multiplyMatrices(inverse,part.matrixWorld);
        meshCount++;vertexCount+=positions.count;triangleCount+=(part.geometry.index?part.geometry.index.count:positions.count)/3;
        for(let i=0;i<positions.count;i++){
          point.fromBufferAttribute(positions,i).applyMatrix4(relative);
          finite=finite&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&Number.isFinite(point.z);bounds.expandByPoint(point);
        }
      });
      g.userData.geometry={finite,meshCount,vertexCount,triangleCount,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray(),size:bounds.getSize(new THREE.Vector3()).toArray()}};
      return g;
    }
    for(const x of [-8.8,-3.15]){
      tube([[x,6.5,-.3],[x,6.53,-.05],[x,6.33,.08]],.035,materials.metal,house,12);
      timber(.15,.46,.045,materials.darkWood,house,x,6.08,-.34);
      for(let i=0;i<3;i++){
        const y=6.304-i*.048,link=mesh(new THREE.TorusGeometry(.025,.006,5,12),wallLanternMetal,house,x,y,.08+(6.33-y)*.15);
        link.name='Connected wall lantern hanging link';link.rotation.y=i%2*Math.PI/2;link.castShadow=true;
      }
      wallLantern(house,x,5.45,.1,.85,x< -7?9:12);
      const bracket=at(x,.10);
      walk.ceiling(bracket.x,bracket.z,.45,.45,5.45);
    }
    const porchPool=new THREE.SpotLight('#ffb665',40,10,.98,.82,2);
    porchPool.position.set(-8.8,5.84,.4);porchPool.target.position.set(-7.36,deckY+.08,2.98);
    porchPool.castShadow=true;porchPool.shadow.mapSize.set(1024,1024);
    porchPool.shadow.camera.near=.20;porchPool.shadow.camera.far=8;
    porchPool.shadow.bias=-.00015;porchPool.shadow.normalBias=.012;porchPool.shadow.radius=5;
    house.add(porchPool,porchPool.target);trackWarmLight(porchPool);
    return { house, roofPivot, ceiling, pendant, interior, glazing };
  }

  window.CoastalCabin = { create };
})();
