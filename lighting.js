(() => {
  'use strict';

  function create({ THREE, scene }) {
    const hemi = new THREE.HemisphereLight('#91aedb', '#966649', .85); scene.add(hemi);
    const sunset = new THREE.DirectionalLight('#ffb478', .20); sunset.position.set(60, 17, -75); scene.add(sunset);
    sunset.castShadow = true; sunset.shadow.mapSize.set(2048, 2048);
    Object.assign(sunset.shadow.camera, { left: -27, right: 27, top: 24, bottom: -24, near: 1, far: 130 });
    sunset.shadow.bias = -.0003; sunset.shadow.normalBias = .025;sunset.shadow.radius=3;
    const coolFill = new THREE.DirectionalLight('#9dafd2', .38); coolFill.position.set(-20, 28, 18); scene.add(coolFill);
    const warmLights = [];
    const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
    const gc = glowCanvas.getContext('2d'), grad = gc.createRadialGradient(64,64,0,64,64,64);
    // Dense core and a long, soft tail keep the glow independent of sprite size.
    for(const [r,a] of [[0,1],[.08,.70],[.19,.31],[.35,.11],[.60,.032],[.81,.009],[1,0]]){
      grad.addColorStop(r,'rgba(255,167,70,'+a+')');
    }
    gc.fillStyle=grad;gc.fillRect(0,0,128,128);
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    function halo(parent, x, y, z, size = 1.2, opacity = .5) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: '#ffe0ab', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity, toneMapped: false }));
      sp.position.set(x,y,z);sp.scale.setScalar(size);parent.add(sp);return sp;
    }
    function warmLight(parent,x,y,z,intensity=15,distance=8,shadow=false) {
      const l=new THREE.PointLight('#ffb65e',intensity,distance,2);l.position.set(x,y,z);parent.add(l);l.castShadow=shadow;
      if(shadow){l.shadow.mapSize.set(1024,1024);l.shadow.camera.near=.15;l.shadow.bias=-.00045;l.shadow.normalBias=.006;l.shadow.radius=3;}return trackWarmLight(l);
    }

    function trackWarmLight(light) {
      warmLights.push({ light, base: light.intensity });
      return light;
    }
    return { hemi, sunset, coolFill, warmLights, glowTexture, halo, warmLight, trackWarmLight };
  }

  // The position and reach of our lamps are static. A unit cell contains
  // every lamp that can touch any point in it, including the corners. Store
  // indices, not intensities, so colour changes still use the live lights.
  function lampCells(THREE,scene){
    scene.updateMatrixWorld(true);
    const sites=[];
    scene.traverseVisible(o=>{
      if(o.isPointLight&&!o.castShadow)sites.push({p:o.getWorldPosition(new THREE.Vector3()),r:o.distance,lamp:o});
    });
    if(!sites.length||sites.length>255||sites.some(s=>!s.r))return null;
    const x0=Math.floor(Math.min(...sites.map(({p,r})=>p.x-r)))-1;
    const z0=Math.floor(Math.min(...sites.map(({p,r})=>p.z-r)))-1;
    const w=Math.ceil(Math.max(...sites.map(({p,r})=>p.x+r)))-x0+1;
    const h=Math.ceil(Math.max(...sites.map(({p,r})=>p.z+r)))-z0+1;
    const cells=Array.from({length:w*h},()=>[]);
    sites.forEach(({p,r},i)=>{
      for(let row=0;row<h;row++)for(let col=0;col<w;col++){
        const dx=Math.max(0,Math.abs(p.x-(x0+col+.5))-.501);
        const dz=Math.max(0,Math.abs(p.z-(z0+row+.5))-.501);
        if(dx*dx+dz*dz<=r*r)cells[row*w+col].push(i+1);
      }
    });
    const tiles=Math.ceil(Math.max(...cells.map(c=>c.length))/4);
    const bytes=new Uint8Array(w*h*tiles*4);
    cells.forEach((indices,i)=>bytes.set(indices,i*tiles*4));
    const texture=new THREE.DataTexture(bytes,tiles*w,h);
    texture.name='Fixed lamp ranges';texture.needsUpdate=true;
    const pixels=new Float32Array(sites.length*8);
    const lights=new THREE.DataTexture(pixels,2,sites.length,THREE.RGBAFormat,THREE.FloatType);
    lights.name='Local lamp radiance';
    sites.forEach(({p,r,lamp},i)=>{
      p.toArray(pixels,i*8);pixels[i*8+3]=r;pixels[i*8+7]=lamp.decay;
    });
    function update(){
      for(let i=0;i<sites.length;i++){
        const {color,intensity}=sites[i].lamp;
        pixels[8*i+4]=color.r*intensity;
        pixels[8*i+5]=color.g*intensity;
        pixels[8*i+6]=color.b*intensity;
      }
      lights.needsUpdate=true;
    }
    update();
    return {texture,lights,update,tiles,x0,z0,w,h};
  }

  // Three r160 expands its entire point-light loop, once per material variant.
  // Only sampler indices must be constant. Leave shadowed lights in the stock
  // block. Constant bounds and postfix increment keep the remaining loop
  // legal in GLSL ES 1.00 as well as WebGL 2.
  function compactLampLoop(THREE,scene,renderer) {
    // Blend the inverse-square curve into a finite luminous core at the
    // shade. Point sources inside thin glass otherwise burn out their frames.
    const lightPars=THREE.ShaderChunk.lights_pars_begin.replace(
      'max( pow( lightDistance, decayExponent ), 0.01 )', '(pow(lightDistance,decayExponent)+.075)');
    // Use a stable, rotated disc on the planar maps. The centre and opposite
    // pairs avoid the horizontal stripes of a square PCF grid on the floor.
    const shadowChunk=THREE.ShaderChunk.shadowmap_pars_fragment;
    const pcf=shadowChunk.indexOf('#if defined( SHADOWMAP_TYPE_PCF )',shadowChunk.indexOf('float getShadow('));
    const softer=shadowChunk.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',pcf);
    const shadowPars=pcf<0||softer<0?shadowChunk:shadowChunk.slice(0,pcf)+`
      #if defined( SHADOWMAP_TYPE_PCF )
        vec2 r=shadowRadius/shadowMapSize;
        vec2 a=vec2(.68,.31)*r, b=vec2(-.43,.86)*r, c=vec2(.22,-.49)*r;
        vec2 p=shadowCoord.xy;
        float h=shadowCoord.z;
        shadow=(2.*texture2DCompare(shadowMap,p,h)
          +texture2DCompare(shadowMap,p+a,h)+texture2DCompare(shadowMap,p-a,h)
          +texture2DCompare(shadowMap,p+b,h)+texture2DCompare(shadowMap,p-b,h)
          +texture2DCompare(shadowMap,p+c,h)+texture2DCompare(shadowMap,p-c,h))*.125;
    `+shadowChunk.slice(softer);
    const chunk=THREE.ShaderChunk.lights_fragment_begin;
    const start=chunk.indexOf('#pragma unroll_loop_start',chunk.indexOf('#if ( NUM_POINT_LIGHTS'));
    const end=chunk.indexOf('#pragma unroll_loop_end',start);
    if(start<0||end<0)return;
    const after=end+'#pragma unroll_loop_end'.length;
    const unrolled=chunk.slice(start,after);
    if(!unrolled.includes('pointLight = pointLights[ i ]'))return;
    // Reading a floating-point data texture does not require an HDR render target.
    const grid=renderer.capabilities.isWebGL2?lampCells(THREE,scene):null;
    // Direct texel reads avoid dynamically indexing an array of light
    // structs. Only the shadowed sources use Three's uniform array on WebGL 2.
    const loop=grid?`
      vec2 mapPos=(geometryPosition*mat3(viewMatrix)+cameraPosition).xz;
      ivec2 cell=ivec2(floor(mapPos))-ivec2(${grid.x0},${grid.z0});
      if(cell.x>=0 && cell.y>=0 && cell.x<${grid.w} && cell.y<${grid.h}){
        ivec4 ids=ivec4(0);
        for(int slot=0;slot<${grid.tiles*4};slot++){
          if(slot%4==0)ids=ivec4(texelFetch(uLampGrid,ivec2(cell.x*${grid.tiles}+slot/4,cell.y),0)*255.+.5);
          int localId=ids[slot%4]-1;
          if(localId<0)break;
          vec4 lightPos=texelFetch(uLocalLamps,ivec2(0,localId),0);
          vec4 radiance=texelFetch(uLocalLamps,ivec2(1,localId),0);
          pointLight.position=(viewMatrix*vec4(lightPos.xyz,1.)).xyz;
          pointLight.distance=lightPos.w;
          pointLight.color=radiance.rgb;
          pointLight.decay=radiance.w;
    `:`
      {
        for (int j=NUM_POINT_LIGHT_SHADOWS; j<NUM_POINT_LIGHTS; j++) {
          pointLight=pointLights[j];
    `;
    const compact=chunk.slice(0,start)+unrolled.replace('i < NUM_POINT_LIGHTS','i < NUM_POINT_LIGHT_SHADOWS')+loop+`
          vec3 rayToLamp=pointLight.position-geometryPosition;
          if(dot(geometryNormal,rayToLamp)<=0.0)continue;
          if(pointLight.distance>0.0 && dot(rayToLamp,rayToLamp)>=pointLight.distance*pointLight.distance)continue;
          getPointLightInfo(pointLight,geometryPosition,directLight);
          RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        }
      }
    `+chunk.slice(after);
    const patched=new Set();
    scene.traverse(object=>{
      const mat=object.material;
      if(!(mat?.isMeshStandardMaterial||mat?.isMeshLambertMaterial)||patched.has(mat))return;
      patched.add(mat);
      const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      mat.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        if(grid){
          shader.uniforms.uLampGrid={value:grid.texture};
          shader.uniforms.uLocalLamps={value:grid.lights};
          shader.fragmentShader='uniform highp sampler2D uLampGrid,uLocalLamps;\n'+shader.fragmentShader;
        }
        shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowPars);
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_pars_begin>',lightPars);
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',compact);
      };
      mat.customProgramCacheKey=()=>key+'-compact-lamps';
    });
    return grid?.update;
  }
  // Project the lowest point of the actual furniture at each texel, once,
  // before batching. Wider kernels are used for the more distant occluders.
  // This also works when the underside of an object leaves the viewport.
  function contactShadows(THREE, root, receivers, bounds, reach, size, face='floor',lamp=null) {
    const [x,y,z,w,d]=bounds;
    root.updateWorldMatrix(true,true);
    const toUV=new THREE.Matrix4();
    // In projection space X and Z are texture axes, Y measures separation.
    if(face==='headboard')toUV.set(1/w,0,0,.5-x/w, 0,0,1,-z, 0,1/d,0,.5-y/d, 0,0,0,1);
    else if(face==='study')toUV.set(0,0,1/w,.5-z/w, -1,0,0,x, 0,1/d,0,.5-y/d, 0,0,0,1);
    else toUV.set(1/w,0,0,.5-x/w, 0,1,0,-y, 0,0,1/d,.5-z/d, 0,0,0,1);
    toUV.multiply(root.matrixWorld.clone().invert());
    const pixelSpace=new THREE.Matrix4().makeScale(size,1,size).multiply(toUV);
    const floor=new Float32Array(size*size).fill(Infinity);
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),model=new THREE.Matrix4();
    root.traverseVisible(o=>{
      if(!o.isMesh || o.isInstancedMesh || o.material.transparent || receivers.includes(o.material))return;
      const {index,attributes:{position}}=o.geometry;
      model.multiplyMatrices(pixelSpace,o.matrixWorld);
      const vertex=(p,i)=>p.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(model);
      for(let i=0,end=index?index.count:position.count;i<end;i+=3){
        vertex(a,i);vertex(b,i+1);vertex(c,i+2);
        if(Math.min(a.y,b.y,c.y)>reach || Math.max(a.y,b.y,c.y)<.001)continue;
        const x0=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)-.5)),x1=Math.min(size-1,Math.max(a.x,b.x,c.x)-.5);
        const z0=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)-.5)),z1=Math.min(size-1,Math.max(a.z,b.z,c.z)-.5);
        const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z,area=bx*cz-bz*cx;
        if(x1<x0 || z1<z0 || Math.abs(area)<1e-6)continue;
        for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){
          const dx=k+.5-a.x,dz=j+.5-a.z,u=(dx*cz-dz*cx)/area,v=(dz*bx-dx*bz)/area;
          if(u<0 || v<0 || u+v>1)continue;
          const h=a.y+(b.y-a.y)*u+(c.y-a.y)*v;
          if(h>=-.002 && h<floor[j*size+k])floor[j*size+k]=h;
        }
      }
    });
    // Separable running sums keep the cost independent of the blur radius.
    const mask=new Uint8ClampedArray(size*size*4).fill(255);
    const layer=new Float32Array(floor.length),temp=new Float32Array(floor.length);
    function blur(src,dst,step,r){
      const stride=step===1?size:1;
      for(let j=0;j<size;j++){
        let s=0;
        for(let k=-r;k<size;k++){
          const offset=j*stride+k*step;
          if(k+r<size)s+=src[offset+r*step];
          if(k>r)s-=src[offset-(r+1)*step];
          if(k>=0)dst[offset]=s/(2*r+1);
        }
      }
    }
    for(const [depth,radius,opacity] of [[.046,.009,.70],[.24,.049,.58],[1,.18,.52]]){
      for(let i=0;i<floor.length;i++)layer[i]=floor[i]<depth*reach?1:0;
      for(let i=0;i<2;i++){
        blur(layer,temp,1,Math.max(1,Math.round(size*radius*reach/w)));
        blur(temp,layer,size,Math.max(1,Math.round(size*radius*reach/d)));
      }
      for(let i=0;i<floor.length;i++)mask[i*4]*=1-layer[i]*opacity;
    }
    // Cast the measured silhouette away from the dominant practical light.
    // A larger penumbra at greater separation keeps chair feet firm and
    // lets the edge of the tabletop dissolve softly into the woven rug.
    if(lamp){
      const light=root.worldToLocal(lamp.getWorldPosition(new THREE.Vector3()));
      const rise=light.y-y;
      const u0=(.5+(light.x-x)/w)*size,v0=(.5+(light.z-z)/d)*size;
      for(const [near,far,radius] of [[.012,.23,.024],[.23,.86,.069],[.86,reach,.132]]){
        layer.fill(0);
        for(let i=0;i<floor.length;i++){
          const height=floor[i];
          if(height<near||height>=far||height>=rise*.77)continue;
          const scale=rise/(rise-height);
          const u=u0+((i%size)-u0)*scale,v=v0+(Math.floor(i/size)-v0)*scale;
          const x1=Math.max(0,Math.floor(u)),x2=Math.min(size,Math.ceil(u+scale));
          const y1=Math.max(0,Math.floor(v)),y2=Math.min(size,Math.ceil(v+scale));
          for(let row=y1;row<y2;row++)for(let col=x1;col<x2;col++)layer[row*size+col]=1;
        }
        for(let j=0;j<2;j++){
          blur(layer,temp,1,Math.max(1,Math.round(radius*size/w)));
          blur(temp,layer,size,Math.max(1,Math.round(radius*size/d)));
        }
        for(let i=0;i<floor.length;i++)mask[4*i+1]=Math.min(mask[4*i+1],255*(1-.57*layer[i]));
      }
    }
    const map=new THREE.DataTexture(new Uint8Array(mask.buffer),size,size);
    map.name='Contact / '+root.name+' / '+face;
    map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    // Bounce from the ceiling ledge, bed rail and shelf is confined to the
    // two plaster walls. Evaluate in the wall frame even after mesh batching.
    const bounce=face==='floor'?'':`
      float wallV=groundUV.y*4.3;
      float ceilingWash=exp(-abs(4.18-wallV)*4.4);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.405,.123)*(.068+.97*ceilingWash);
      ${face==='headboard'?`
        outgoingLight+=diffuseColor.rgb*vec3(1.,.43,.141)*.58*exp(-abs(wallV-1.988)*6.6);`:`
        float underShelf=1.-smoothstep(1.02,1.48,abs((groundUV.x-.24)*7.45));
        outgoingLight+=diffuseColor.rgb*vec3(1.,.415,.15)*.60*underShelf*exp(-abs(wallV-3.36)*6.);
        vec2 monitor=(groundUV-vec2(.225,.406))*vec2(5.85,4.25);
        outgoingLight+=vec3(.081,.048,.128)*exp(-dot(monitor,monitor)*1.35);`}`;
    for(const material of receivers){
      const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>key+'-contact-'+face;
      material.onBeforeCompile=function(shader,renderer){
        compile.call(this,shader,renderer);
        shader.uniforms.contactUV={value:toUV};
        shader.uniforms.contactMap={value:map};
        shader.vertexShader='varying vec2 groundUV;uniform mat4 contactUV;\n'+shader.vertexShader.replace(
          '#include <project_vertex>', '#include <project_vertex>\n groundUV=(contactUV*modelMatrix*vec4(transformed,1.)).xz;');
        shader.fragmentShader='varying vec2 groundUV;uniform sampler2D contactMap;\n'+shader.fragmentShader.replace(
          '#include <opaque_fragment>',bounce+`
          vec2 floorLight=texture2D(contactMap,groundUV).rg;
          outgoingLight*=floorLight.r*mix(vec3(.14,.235,.42),vec3(1.),floorLight.g);
          #include <opaque_fragment>`);
      };
    }
  }

  window.CoastalLighting = { create, compactLampLoop, contactShadows };
})();
