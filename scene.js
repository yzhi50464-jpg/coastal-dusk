/* 暮岸 — procedural geometry with locally embedded generated sky/stone assets. */
(async () => {
  'use strict';
  const $ = id => document.getElementById(id);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (error) { $('loading').hidden = true; $('error').hidden = false; return; }
  const quality=CoastalQuality.create(THREE,renderer);
  if(!quality.capabilities.instancing){$('loading').hidden=true;$('error').hidden=false;$('error-detail').textContent='当前浏览器缺少实例化绘图功能。请更新浏览器，或在其他设备上打开。';return;}
  if(!quality.capabilities.derivatives){$('loading').hidden=true;$('error').hidden=false;$('error-detail').textContent='当前浏览器缺少场景材质所需的图形扩展。请更新浏览器，或在其他设备上打开。';return;}
  renderer.setPixelRatio(quality.pixelRatio());
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  // PCF respects the light's filtering radius, unlike the fixed soft kernel.
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset=false;
  $('world').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, .10, 2800);
  const clock = new THREE.Clock();
  // First layout seed after the two original hand-painted timber canvases.
  let seed = 1986534613;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const rr = (a, b) => a + rand() * (b - a);
  const clamp = THREE.MathUtils.clamp;
  const state = { time: 31, dusk: .16, wind: .85, paused: matchMedia('(prefers-reduced-motion: reduce)').matches, view: 'deck' };
  const makeMaterial = (color, roughness = .8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity:.38, ...extra });
  const materials = {};
  const hash2=(x,y)=>{let n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
  function noise2(x,y){const ix=Math.floor(x),iy=Math.floor(y);let u=x-ix,v=y-iy;u=u*u*(3-2*u);v=v*v*(3-2*v);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash2(ix,iy),hash2(ix+1,iy),u),THREE.MathUtils.lerp(hash2(ix,iy+1),hash2(ix+1,iy+1),u),v);}
  function surfaceTexture(kind) {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d'), pixels = ctx.createImageData(size, size);
    for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
      const x = col * 2, y = row * 2;
      const coarse = noise2(x / 57, y / 57);
      const n = coarse * .5 + noise2(x / 8, y / 8) * .24 + hash2(x, y) * .26;
      const i = (row * size + col) * 4;
      if (kind === 'stone') {
        const vein = Math.pow(1 - Math.abs(Math.sin(x * .019 + y * .013 + coarse * 7)), 15) * 16;
        const moss = Math.max(0, noise2(x / 80 + 60, y / 80) - .56) * 65;
        pixels.data[i] = 55 + n * 64 + vein + moss * .3;
        pixels.data[i + 1] = 57 + n * 63 + vein + moss * .55;
        pixels.data[i + 2] = 57 + n * 59 + vein - moss * .1;
      } else {
        const weave = (col % 2 === 0 ? -6.5 : 0) + (row % 2 === 0 ? -5 : 0) + n * 20;
        pixels.data[i] = 192 + weave;
        pixels.data[i + 1] = 177 + weave;
        pixels.data[i + 2] = 150 + weave;
      }
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }

  const textureLoader = new THREE.TextureLoader();
  const [nature, reef, skyAsset, rockAsset, woodMap] = await Promise.all([
    CoastalNature.prepare(THREE, renderer), CoastalReef.prepare(THREE, renderer),
    ...['sky', 'rock', 'wood'].map(name => textureLoader.loadAsync(CoastalAssets[name]))
  ]);
  for (const texture of [skyAsset, rockAsset, woodMap]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.wrapS = THREE.RepeatWrapping;
  }
  woodMap.wrapT = rockAsset.wrapT = THREE.RepeatWrapping;
  const deckMap = woodMap.clone();
  deckMap.center.set(.5, .5);
  materials.rockAsset = rockAsset;
  const stoneMap=surfaceTexture('stone'),fabricMap=surfaceTexture('linen');fabricMap.repeat.set(3,3);
  materials.wood = makeMaterial('#dfc4a2', .74, { map: woodMap, bumpMap: woodMap, bumpScale: .008 });
  materials.darkWood = makeMaterial('#a48b6b', .77, { map: woodMap, bumpMap: woodMap, bumpScale: .009 });
  materials.deck = makeMaterial('#d5b18b', .76, { map: deckMap, bumpMap: deckMap, bumpScale: .006 });
  materials.trim = makeMaterial('#876a4e', .74, { map: woodMap });
  materials.metal = makeMaterial('#302d25', .38, { metalness: .75 });
  materials.cushion = makeMaterial('#fff4df', .96,{map:fabricMap,bumpMap:fabricMap,bumpScale:.016});
  materials.wicker = makeMaterial('#977d55', .88,{map:woodMap,bumpMap:woodMap,bumpScale:.006});
  materials.roof = makeMaterial('#27343c', .78, { metalness: .12 });
  materials.ceramic = makeMaterial('#292e28', .43,{metalness:.45,bumpMap:fabricMap,bumpScale:.006});
  materials.cream = makeMaterial('#ece0c4', .32);
  materials.leaf = makeMaterial('#344638', .95);
  materials.leafLight = makeMaterial('#617050', .96);
  materials.rock = makeMaterial('#c1bab1', .92, {map:stoneMap,bumpMap:stoneMap,bumpScale:.21});
  materials.rockDark = makeMaterial('#8d9496', .57, {map:stoneMap,bumpMap:stoneMap,bumpScale:.17});
  materials.glow = new THREE.MeshBasicMaterial({ color: '#ffd395', toneMapped: false });
  materials.glow.color.multiplyScalar(3.2);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitSphere = new THREE.SphereGeometry(1, 28, 20);
  const shadows = [];
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || scene).add(m); return m;
  }
  function box(w, h, d, mat, parent, x = 0, y = 0, z = 0, cast = true) {
    if(mat.map===woodMap||mat.map===deckMap){
      const m=rounded(w,h,d,Math.min(.008,Math.min(w,h,d)*.12),mat,parent,x,y,z);m.castShadow=cast;return m;
    }
    const m = mesh(unitBox, mat, parent, x, y, z); m.scale.set(w, h, d); m.castShadow = cast; m.receiveShadow = true; return m;
  }
  function sphere(r, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) {
    const m = mesh(unitSphere, mat, parent, x, y, z); m.scale.set(r * sx, r * sy, r * sz); m.castShadow = true; return m;
  }
  function cylinder(rt, rb, h, mat, parent, x = 0, y = 0, z = 0, segments = 16) {
    const m = mesh(new THREE.CylinderGeometry(rt, rb, h, segments), mat, parent, x, y, z); m.castShadow = true; m.receiveShadow = true; return m;
  }
  function rod(a, b, radius, mat, parent, segments = 10) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), direction = B.clone().sub(A);
    const m = cylinder(radius, radius, direction.length(), mat, parent, ...A.clone().add(B).multiplyScalar(.5).toArray(), segments);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); return m;
  }
  function tube(points, radius, mat, parent, segments = 40) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), segments, radius, radius>.035?10:5, false), mat, parent);
  }
  function rounded(w,h,d,r,mat,parent,x=0,y=0,z=0){
    const g=new THREE.BoxGeometry(w,h,d,5,5,5),p=g.attributes.position,n=g.attributes.normal;
    const timberMap=mat.map===woodMap||mat.map===deckMap,uv=g.attributes.uv;
    const sizes=[w,h,d],grainAxis=sizes.indexOf(Math.max(...sizes));
    const offsetU=hash2(x*4.3+z*.7,y+3.1),offsetV=hash2(z*5.1+x*.9,y+7.6);
    for(let i=0;i<p.count;i++){
      const v=new THREE.Vector3().fromBufferAttribute(p,i);
      if(timberMap){
        // Meter-based UVs follow each member's length, including horizontal
        // beams. Stable offsets avoid repeating the same knots on every plank.
        const face=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))];
        const faceAxis=face.indexOf(Math.max(...face));
        const across=faceAxis===grainAxis?(grainAxis+1)%3:[0,1,2].find(axis=>axis!==grainAxis&&axis!==faceAxis);
        const along=faceAxis===grainAxis?(grainAxis+2)%3:grainAxis;
        uv.setXY(i,v.getComponent(across)/1.3+offsetU,v.getComponent(along)/2.5+offsetV);
      }
      for(let axis=0;axis<3;axis++){
        const half=[w,h,d][axis]/2,rr=Math.min(r,half*.95),q=Math.round((v.getComponent(axis)/[w,h,d][axis]+.5)*5);
        v.setComponent(axis,[-half,-half+rr*.3,-half+rr,half-rr,half-rr*.3,half][q]);
      }
      const core=new THREE.Vector3(clamp(v.x,-w/2+r,w/2-r),clamp(v.y,-h/2+r,h/2-r),clamp(v.z,-d/2+r,d/2-r)),normal=v.clone().sub(core).normalize();
      v.copy(core).addScaledVector(normal,r);p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
    }const m=mesh(g,mat,parent,x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
  }
  function puffy(w,h,d,mat,parent,x,y,z){
    const g=new THREE.SphereGeometry(1,36,24),p=g.attributes.position;
    for(let i=0;i<p.count;i++)for(let axis=0;axis<3;axis++){const v=p.getComponent(i,axis);p.setComponent(i,axis,Math.sign(v)*Math.pow(Math.abs(v),.42)*[w,h,d][axis]/2);}
    g.computeVertexNormals();const m=mesh(g,mat,parent,x,y,z);m.castShadow=m.receiveShadow=true;return m;
  }
  // Small real edge radii catch broad highlights without adding an outline.
  function timber(w,h,d,mat,parent,x=0,y=0,z=0){
    return rounded(w,h,d,Math.min(.035,Math.min(w,h,d)*.18),mat,parent,x,y,z);
  }
  function timberBrace(a,b,w,d,mat,parent){
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),direction=B.clone().sub(A);
    const m=timber(w,direction.length(),d,mat,parent,...A.clone().add(B).multiplyScalar(.5).toArray());
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());return m;
  }

  materials.wood.bumpScale=.012;materials.darkWood.bumpScale=.014;materials.deck.bumpScale=.009;
  const geometry = { mesh, box, sphere, cylinder, rod, tube, rounded, puffy, timber, timberBrace };
  const hdr = quality.capabilities.hdr;
  const sky = CoastalSky.create({ THREE, scene, renderer, hdr, dusk: state.dusk, skyAsset, rr });
  const { atmosphereUniforms, starsMat, skyGLSL } = sky;
  const lighting = CoastalLighting.create({ THREE, scene });
  const { hemi, sunset, coolFill, warmLights, halo } = lighting;

  // The sea, geology and fine coastal vegetation are independent procedural systems.
  const ocean=CoastalOcean.create({THREE,scene,timeUniform:atmosphereUniforms.uTime,nightUniform:atmosphereUniforms.uNight,wind:state.wind,skyGLSL,skyTexture:skyAsset});
  const water=ocean.mesh,waterUniforms=ocean.uniforms;
  const terrain=CoastalTerrain.create({THREE,scene,rand,rr,noise2,materials,reef});
  const {shoreEdge,landHeight}=terrain;

  waterUniforms.uShoreMap.value=terrain.shoreField.texture;
  waterUniforms.uShoreBounds.value.copy(terrain.shoreField.bounds);
  // Layered, forested headlands rise continuously from a winding coast.
  function headland(cx,cz,width,depth,height){
    const front=x=>cz+depth*.5+Math.sin(x*.018)*depth*.10+
      Math.sin(x*.069+1.8)*depth*.045+Math.sin(x*.153)*depth*.018;
    const elevation=(x,z)=>{
      const t=clamp((front(x)-z)/depth,0,1),nx=clamp((x-cx)/width+.5,0,1);
      const ridge=Math.pow(Math.sin(Math.PI*t),.62),envelope=Math.pow(Math.sin(nx*Math.PI),cz>-250&&width>100?.72:.92);
      const spurs=.49+.36*noise2(x*.036,z*.043)+.15*noise2(x*.11,z*.13);
      const shoulders=.78+.14*Math.sin(nx*12+.8)+.08*Math.sin(nx*29+1.6)+.035*Math.sin(nx*73);
      return envelope*height*ridge*spurs*shoulders;
    };
    const geo=new THREE.PlaneGeometry(1,1,360,64);geo.rotateX(-Math.PI/2);const p=geo.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){const x=cx+p.getX(i)*width,t=.5-p.getZ(i),z=front(x)-t*depth,y=elevation(x,z)-.18;p.setXYZ(i,x,y,z);const n=noise2(x*.13,z*.15)*.65+noise2(x*.61,z*.61)*.35,c=new THREE.Color().setHSL(.28+n*.06,.20,.12+n*.11);colors.push(c.r,c.g,c.b);}
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
    const hillMaterial=makeMaterial(cz<-250?'#a9b8c8':'#8b969b',.96,{vertexColors:true,emissive:cz<-250?'#435767':'#40535a',emissiveIntensity:cz<-250?.24:.025});
    hillMaterial.onBeforeCompile=shader=>{
      shader.uniforms.uCoastNight=atmosphereUniforms.uNight;
      shader.vertexShader='varying vec3 hillNormal;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nhillNormal=normal;');
      shader.fragmentShader='varying vec3 hillNormal;uniform float uCoastNight;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        // Diffuse sky fill retains forest colors and shaded spurs at dusk.
        float skyFill=.09+.18*max(0.,dot(normalize(hillNormal),normalize(vec3(-.5,.6,.4))));
        totalEmissiveRadiance+=diffuseColor.rgb*skyFill*(1.-uCoastNight*.85);`);
    };
    hillMaterial.customProgramCacheKey=()=> 'coastal-forest-spurs-5';
    const land=mesh(geo,hillMaterial,scene);land.name='Forested headland';land.userData.coast={center:[cx,cz],width,depth,height};
    if(cz>-250&&width>100){
      // Only a distant canopy contour: one small batch, no individual leaf cards
      // or extra shadows. Its own hash preserves every existing scene position.
      const crowns=[],dummy=new THREE.Object3D(),color=new THREE.Color();
      for(let x=cx-width*.34;x<cx+width*.485;x+=1.8){
        const q=(x-cx)/width+.5,seed=hash2(x,13.1);
        if(q>.95&&seed>.22)continue;
        const px=x+(hash2(x,17)-.5)*.9;
        // A single crest line, not scattered balls on the visible front slope.
        let pz=front(px)-depth*.5,ground=-Infinity;
        for(let j=0;j<=14;j++){const z=front(px)-depth*(.28+j*.03),y=elevation(px,z)-.18;if(y>ground){ground=y;pz=z;}}
        const h=.42+seed*.64;
        if(ground<1.5)continue;
        crowns.push({x:px,y:ground-.12,z:pz,h,r:.65+hash2(x,31)*.65,shade:hash2(x,43)});
      }
      // Share the hillside's diffuse sky fill: separate dark materials made
      // these tiny distant crowns read as black beads rather than forest.
      const forest=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),hillMaterial,crowns.length);
      forest.name='Headland canopy silhouette';
      crowns.forEach((c,i)=>{dummy.position.set(c.x,c.y,c.z);dummy.rotation.set(.1*c.shade,c.shade*6.283,.13*c.shade);dummy.scale.set(c.r,c.h*.52,c.r*.78);dummy.updateMatrix();forest.setMatrixAt(i,dummy.matrix);const n=noise2(c.x*.13,c.z*.15)*.65+noise2(c.x*.61,c.z*.61)*.35;color.setHSL(.28+n*.06,.20,.12+n*.11);forest.setColorAt(i,color);});
      forest.castShadow=false;forest.receiveShadow=false;forest.computeBoundingSphere();scene.add(forest);
      scene.userData.headlandForest={crowns:crowns.length,triangles:crowns.length*20,drawCalls:1};
    }
    return elevation;
  }
  const coastHeight=headland(-150,-180,360,120,65);headland(-310,-340,740,120,54);headland(600,-330,65,35,5);headland(950,-420,80,45,6);
  const villageGlow=new THREE.MeshBasicMaterial({color:'#eab369',toneMapped:false});villageGlow.color.multiplyScalar(1.3);
  const villageWalls=['#b0aba0','#8f9da0'].map(c=>makeMaterial(c,.95,{emissive:'#3c4650',emissiveIntensity:.17}));
  const villageRoof=makeMaterial('#48535e',.9,{emissive:'#3c4650',emissiveIntensity:.08});
  const villageShape=new THREE.Shape();villageShape.moveTo(-.5,0);villageShape.lineTo(.5,0);villageShape.lineTo(0,.35);villageShape.closePath();
  const villageRoofGeo=new THREE.ExtrudeGeometry(villageShape,{depth:1,bevelEnabled:false});villageRoofGeo.translate(0,0,-.5);
  for(let i=0;i<60;i++){
    const x=rr(-110,20),z=-151+rr(-14,9),ground=coastHeight(x,z)-.18;
    if(i%3===0){
      const w=rr(1.4,2.6),h=rr(.9,1.7),d=rr(1.2,1.8);
      box(w,h,d,villageWalls[i%2],scene,x,ground+h/2,z,false);
      mesh(villageRoofGeo,villageRoof,scene,x,ground+h,z).scale.set(w+.18,1,d+.18);
      for(const side of[-1,1]){
        const xx=x+side*w*.24,y=ground+h*.58,zz=z+d/2+.012;
        box(.19,.22,.025,villageGlow,scene,xx,y,zz,false);halo(scene,xx,y,zz,.42,.16);
      }
    }else{
      box(.09,.10,.08,villageGlow,scene,x,ground+.16,z,false);halo(scene,x,ground+.16,z,.32,.16);
    }
  }
  for(const x of [560,612,930,980]){halo(scene,x,1,-380,1.8,.6);box(.32,.2,.2,materials.glow,scene,x,1,-380,false);}
  CoastalHeadland.detail({ THREE, scene, coastHeight, nightUniform: atmosphereUniforms.uNight });

  const { cabin, deckY } = CoastalTerrace.createPlatform({ THREE, scene, materials, geometry, rr });
  const { house, roofPivot, ceiling, pendant, interior, glazing } = CoastalCabin.create({
    THREE, scene, cabin, deckY, renderer, hdr, reflectionSize: quality.current().reflection,
    state, nightUniform: atmosphereUniforms.uNight, materials, makeMaterial, geometry, lighting,
    nature, fabricMap, stoneMap, hash2, clamp, rr, rand
  });
  const { steam } = CoastalTerrace.decorate({
    THREE, scene, cabin, deckY, materials, makeMaterial, geometry, lighting, terrain, landHeight, rr
  });
  terrain.flushFoliage();
  CoastalBackshore.create({ THREE, scene, landHeight, shoreEdge });

  function rebuildEnvironment() {
    sky.rebuildEnvironment();
    glazing.invalidate();
  }

  // Two distant birds, a quiet moving detail on the horizon.
  const birds=[];
  for(let i=0;i<4;i++){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,-.45,.15,0,0,0,0,.45,.15,0,1,0,0],3));
    const b=new THREE.Line(g,new THREE.LineBasicMaterial({color:'#354256'}));b.position.set(15+i*8,17+i*1.5,-90-i*17);b.scale.setScalar(.65);scene.add(b);birds.push(b);
  }

  // Separate roof batches preserve real cutaway visibility after world-space merging.
  const cutawayGeometry=new THREE.Group();cutawayGeometry.name='Cutaway roof batches';scene.add(cutawayGeometry);
  // A batch uses world coordinates. Keep furniture, architecture and the roof
  // independent so Three can cull them and the plan view can lift the roof.
  function batchStaticMeshes() {
    scene.updateMatrixWorld(true);
    const buckets = new Map(), position = new THREE.Vector3(), normal = new THREE.Vector3();
    const normalMatrix = new THREE.Matrix3(), limit = 65535;
    scene.traverse(obj => {
      if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh || Array.isArray(obj.material)
        || obj.material.transparent || obj.material.isShaderMaterial || obj.morphTargetInfluences) return;
      const geometry = obj.geometry, count = geometry.attributes.position.count;
      if (count > limit || geometry.drawRange.start !== 0 || Number.isFinite(geometry.drawRange.count)
        || Object.keys(geometry.attributes).some(key => !['position', 'normal', 'uv'].includes(key))) return;
      let zone, cutaway = false;
      for (let parent = obj; parent; parent = parent.parent) {
        if (!parent.visible || parent.userData.skipStaticBatch) return;
        zone ??= parent.userData.batchZone;
        cutaway ||= !!parent.userData.cutaway;
      }
      if (!zone) {
        position.setFromMatrixPosition(obj.matrixWorld);
        zone = 'world-' + Math.floor(position.x / 32) + ',' + Math.floor(position.z / 32);
      }
      const key = [zone, obj.material.uuid, obj.castShadow, obj.receiveShadow, cutaway].join('/');
      if (!buckets.has(key)) buckets.set(key, []);
      const chunks = buckets.get(key);
      let batch = chunks[chunks.length - 1];
      if (!batch || batch.vertices + count > limit) {
        batch = {objects: [], vertices: 0, elements: 0, zone, cutaway};
        chunks.push(batch);
      }
      batch.objects.push(obj);
      batch.vertices += count;
      batch.elements += geometry.index?.count ?? count;
    });
    for (const chunks of buckets.values()) for (const batch of chunks) {
      if (batch.objects.length < 2) continue;
      const positions = new Float32Array(batch.vertices * 3), normals = new Float32Array(positions.length);
      const uvs = new Float32Array(batch.vertices * 2), indices = new Uint16Array(batch.elements);
      let offset = 0, element = 0;
      for (const obj of batch.objects) {
        const g = obj.geometry, a = g.attributes, count = a.position.count;
        normalMatrix.getNormalMatrix(obj.matrixWorld);
        for (let i = 0; i < count; i++) {
          position.fromBufferAttribute(a.position, i).applyMatrix4(obj.matrixWorld).toArray(positions, (offset + i) * 3);
          if (a.normal) normal.fromBufferAttribute(a.normal, i).applyNormalMatrix(normalMatrix);
          else normal.set(0, 1, 0);
          normal.toArray(normals, (offset + i) * 3);
          if (a.uv) {
            uvs[(offset + i) * 2] = a.uv.getX(i);
            uvs[(offset + i) * 2 + 1] = a.uv.getY(i);
          }
        }
        const indexCount = g.index?.count ?? count, mirrored = obj.matrixWorld.determinant() < 0;
        for (let i = 0; i < indexCount; i += 3) {
          const b = mirrored ? i + 2 : i + 1, c = mirrored ? i + 1 : i + 2;
          indices[element++] = offset + (g.index ? g.index.getX(i) : i);
          indices[element++] = offset + (g.index ? g.index.getX(b) : b);
          indices[element++] = offset + (g.index ? g.index.getX(c) : c);
        }
        offset += count;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      geometry.computeBoundingSphere();
      const first = batch.objects[0], merged = mesh(geometry, first.material, batch.cutaway ? cutawayGeometry : scene);
      merged.name = 'Static batch / ' + batch.zone;
      merged.userData.batchZone = batch.zone;
      merged.castShadow = first.castShadow;
      merged.receiveShadow = first.receiveShadow;
      for (const obj of batch.objects) obj.removeFromParent();
    }
  }
  batchStaticMeshes();
  // WebGL 1 implementations without 32-bit element indices can still draw the
  // original geometry by expanding only those indexed buffers that need it.
  if(!quality.capabilities.uintIndices){const expanded=new Map();scene.traverse(o=>{if(!o.isMesh||!(o.geometry.index?.array instanceof Uint32Array))return;const original=o.geometry;if(!expanded.has(original))expanded.set(original,original.toNonIndexed());o.geometry=expanded.get(original);});for(const original of expanded.keys())original.dispose();}
  // The building and lights stay in place; their shadows only need one render.
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;

  const post = CoastalPost.create({THREE, renderer, scene, camera, quality});
  const canvas = renderer.domElement;
  const controls = CoastalControls.create({
    THREE, renderer, camera, state, house, landHeight, layout: interior.group.userData.layout,
    audio: CoastalAudio.create(),
    onViewChange(name) {
      const visible = name !== 'plan';
      roofPivot.visible = ceiling.visible = pendant.visible = cutawayGeometry.visible = visible;
      renderer.shadowMap.needsUpdate = true;
      glazing.invalidate();
    },
    onDuskInput: () => glazing.inputDusk(),
    onDuskCommit: () => glazing.commitDusk(),
    onResize() {
      renderer.setPixelRatio(quality.pixelRatio());
      renderer.setSize(innerWidth, innerHeight);
      post.resize();
    }
  });
  const {setView} = controls;
  const shadowLights=[];scene.traverse(o=>{if(o.isLight&&o.castShadow){o.userData.requestedShadow=true;o.userData.originalShadowSize=o.shadow.mapSize.x;shadowLights.push(o);}});
  function applyQuality(profile){
    renderer.setPixelRatio(quality.pixelRatio());renderer.setSize(innerWidth,innerHeight);post.setQuality(profile);
    for(const light of shadowLights){
      light.castShadow=!(profile.level==='low'&&light.isPointLight);
      const size=Math.min(light.userData.originalShadowSize,profile.shadow);
      if(light.shadow.mapSize.x!==size){light.shadow.map?.dispose();light.shadow.map=null;light.shadow.mapPass?.dispose();light.shadow.mapPass=null;light.shadow.mapSize.set(size,size);}
    }
    terrain.setQualityScale(profile.level === 'high' ? 1 : profile.level === 'balanced' ? .7 : .45);
    glazing.resize(profile.reflection);
    glazing.invalidate();
    renderer.shadowMap.needsUpdate=true;updateQualityLabel();
  }
  function updateQualityLabel(){const q=quality.stats();$('quality-value').textContent=(q.mode==='auto'?'自动 · ':'')+q.name;$('quality').value=q.mode;}
  quality.onChange(applyQuality);$('quality').onchange=e=>quality.setMode(e.target.value);applyQuality(quality.current());
  let contextLost=false;
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();contextLost=true;quality.suspend(true);$('graphics-status').hidden=false;$('graphics-message').textContent='画面暂时中断，正在恢复…';});
  canvas.addEventListener('webglcontextrestored',()=>{
    try{rebuildEnvironment();renderer.shadowMap.needsUpdate=true;applyQuality(quality.current());post.resize();contextLost=false;quality.suspend(false);clock.getDelta();$('graphics-status').hidden=true;}
    catch(error){$('graphics-message').textContent='画面恢复失败，请重新载入。';}
  });
  document.addEventListener('visibilitychange',()=>{quality.suspend(document.hidden||contextLost);clock.getDelta();});
  let frames=0;
  function animate(){
    requestAnimationFrame(animate);const elapsed=Math.min(clock.getDelta(),1);if(contextLost||document.hidden)return;const dt=Math.min(elapsed,.06);if(!state.paused)state.time+=dt;
    const t=state.time;atmosphereUniforms.uTime.value=t;atmosphereUniforms.uNight.value=state.dusk;waterUniforms.uWind.value=state.wind;
    hemi.intensity=.82-state.dusk*.50;sunset.intensity=.20*(1-state.dusk)+.035;coolFill.intensity=.36-state.dusk*.21;
    starsMat.opacity=Math.max(0,(state.dusk-.25)*.9);renderer.toneMappingExposure=1.04+state.dusk*.1;
    for(const {light,base} of warmLights)light.intensity=base*(1+state.dusk*.3)*(1+Math.sin(t*1.7+base)*.014);
    steam.forEach(({sprite,phase})=>{const p=(t*.15+phase)%1;sprite.position.set(-.17+Math.sin(p*8+t*.2)*.08,1.92+p*.8,-.08+Math.cos(p*5)*.06);sprite.scale.set(.14+p*.25,.26+p*.35,1);sprite.material.opacity=Math.sin(p*Math.PI)*.075;});
    birds.forEach((b,i)=>{b.position.x=15+i*8+Math.sin(t*.035+i)*13;b.position.y=17+i*1.5+Math.sin(t*.4+i)*.4;const pos=b.geometry.attributes.position;pos.setY(0,Math.sin(t*2.1+i)*.25);pos.setY(4,Math.sin(t*2.1+i)*.25);pos.needsUpdate=true;});
    controls.update(elapsed);
    glazing.refresh();
    renderer.info.reset();
    post.render();
    quality.sample(elapsed*1000);
    if(++frames===3){$('loading').classList.add('done');setTimeout(()=>$('loading').remove(),1100);}
  }
  // A small read-only diagnostic handle used for visual verification.
  window.coastalScene={renderer,scene,camera,state,setView,post,stats:()=>({drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,glassCaptures:glazing.captures,contextLost,quality:quality.stats(),nature:nature.stats,reef:reef.stats,cutaway:!cutawayGeometry.visible,interior:interior.group.userData.layout,assets:{sky:[skyAsset.image.width,skyAsset.image.height],rock:[rockAsset.image.width,rockAsset.image.height],wood:[woodMap.image.width,woodMap.image.height]}})};
  setView('deck',true);
  animate();
})().catch(error=>{
  console.error('Scene initialization failed',error);
  const loading=document.getElementById('loading');if(loading)loading.hidden=true;
  document.getElementById('error').hidden=false;
});
