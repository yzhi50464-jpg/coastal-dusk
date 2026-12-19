/* Procedural coastal geology with a local generated stone surface texture. */
(() => {
  'use strict';
  window.CoastalTerrain = {
    create({ THREE, scene, rand, rr, noise2, materials,reef }) {
      const clamp = THREE.MathUtils.clamp;
      const stonePositions = Array.from({ length: 16 }, () => []);
      const leafItems = [], grassPositions = [], grassColors = [], stemPatches = new Map();
      const {smoothstep,lerp}=THREE.MathUtils;
      const walk=CoastalBackshore.approach(THREE);
      // z runs along the shore. Keep the existing shelf beneath the house,
      // then turn the strand around the two headlands instead of ending it
      // at a straight cut perpendicular to the water.
      const shoreEdge = z => {
        const base=-4.6-Math.max(0,-z)*.29+Math.sin(z*.18)*.85+Math.sin(z*.49)*.36;
        if(z < -4){
          const cut=smoothstep(-z,4,13);
          return base+cut*(2.35*Math.cos((z+16)*.281)+.78*Math.sin(z*.64)+1.5*Math.sin(z*.123));
        }
        const south=Math.max(0,z-35);
        return base+smoothstep(z,19,26)*(1.24*Math.cos((z-26)*.38)+.56*Math.sin(z*.82))
          -south*(.34+south*.0095);
      };
      const isBuilding = (x,z,m=0) =>
        (x>-11.8-m&&x<-4.7+m&&z>-2-m&&z<11.5+m)||
        (x>-19.4-m&&x<-10.6+m&&z>-.6-m&&z<9+m);
      const isApproach=(x,z,m=0)=>x>-11.7-m&&x<-8.2+m&&z>10.9-m&&z<18+m;
      // One shallow inlet between two spurs, at the foot of the north
      // path. xy is the centre in xz, zw the inverse horizontal radii.
      const inlet=new THREE.Vector4(-6.34,-5.14,1/1.15,1/.81);
      const inletSpan=(x,z)=>Math.hypot((x-inlet.x)*inlet.z,(z-inlet.y)*inlet.w);
      const landHeight = (x, z) => {
        const inland = Math.max(0, shoreEdge(z) - x);
        let y = -.04 + inland * .185 + noise2(x * .27, z * .27) * Math.min(1.15, inland * .13);
        y += Math.sin(z * .20 + x * .17) * Math.min(.35, inland * .05);
        // The broken inland ridges taper out before the cabin and the shore.
        if (x < -27 && z < 1) {
          const bank = THREE.MathUtils.smoothstep(-x, 27, 57) * THREE.MathUtils.smoothstep(-z, -1, 23);
          const spur = noise2(x * .049 + 1.8, z * .055) * 4.2 + noise2(x * .167, z * .135) * 1.1;
          y += bank * (1.9 + spur + 1.6 * Math.sin(z * .19 - x * .083)) * THREE.MathUtils.smoothstep(inland, 6, 26);
        }
        if(x < -33 && z > 0){
          const rise=smoothstep(-x,33,59)*smoothstep(z,0,16);
          y+=rise*(1.25+noise2(x*.067,z*.087)*4.5+Math.sin(.19*z-.079*x)*1.55);
        }
        const flank=Math.max(smoothstep(z,18.6,25),smoothstep(-z,3,10));
        if(flank>0){
          const shelf=smoothstep(inland,.3,4.7)*(1-smoothstep(inland,13,28));
          const fold=noise2(x*.09+z*.08,z*.126)+noise2(x*.33,z*.31)*.29;
          y+=flank*shelf*(fold*1.78-.48+.59*Math.cos(z*.32+x*.24));
          // Shelves narrow seaward. Low gaps between them collect shingle.
          y+=flank*smoothstep(inland,.16,2.54)*(1-smoothstep(inland,3,7))*
            (.38+.60*Math.sin(z*.54+x*.28)+.19*Math.cos(z*1.43+x*.37));
        }
        if(z>48)y=lerp(y,-.58,smoothstep(z,48,87));
        if(z<-121)y=lerp(y,-.58,smoothstep(-z,121,138));
        // On the western side, bring a rough shale face down to the water
        // before the distant ridge begins. The steep rock is the boundary.
        if(x< -60){
          const ridge=64.3+1.54*Math.cos(z*.13)+1.92*noise2(z*.17,-1);
          const face=smoothstep(-x,ridge,ridge+2.91)*(1-smoothstep(-x,ridge+4.6,74));
          y+=face*smoothstep(y,-.04,.37)*(5.67+.54*Math.sin(.273*z)+1.7*noise2(x*.4,z*.64));
        }
        // A recessed bank supports the foundation rather than protruding through timber.
        if (isBuilding(x, z, .25)) y = Math.min(y, 1.62);
        if(isApproach(x,z))y=Math.min(y,1.55-clamp((z-11)/5,0,1)*.30);
        const access=walk.closest(x,z,2.19);
        if(access){
          const radius=Math.hypot(access.x-x,access.z-z);
          // Ease only the shoulders. Branches meet on the same grade.
          const lane=access.name==='lane';
          const blend=(1-smoothstep(radius,lane?.62:.96,lane?1.43:2.19));
          y=lerp(y,access.y+(access.name==='approach'?.034:.115),blend);
          if(isBuilding(x,z,.03))y=Math.min(y,2.35);
        }
        if(z> -7&&z< -3.5&&x> -8.15)y=lerp(Math.min(y,-.39),y,smoothstep(inletSpan(x,z),.66,1.37));
        return lerp(y,walk.seat.y+.128,walk.clearing(x,z));
      };
      const hash3 = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); };
      const stoneNoise = `
        varying vec3 coastWorld;
        uniform sampler2D uRockSurface, uBankMap;
        uniform vec4 uBankRect;
        float coastHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
        float coastNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(coastHash(i),coastHash(i+vec3(1,0,0)),f.x),mix(coastHash(i+vec3(0,1,0)),coastHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(coastHash(i+vec3(0,0,1)),coastHash(i+vec3(1,0,1)),f.x),mix(coastHash(i+vec3(0,1,1)),coastHash(i+vec3(1,1,1)),f.x),f.y),f.z);
        }
        float coastFbm(vec3 p){return coastNoise(p)*.57+coastNoise(p*2.07+3.4)*.27+coastNoise(p*4.13+7.1)*.11+coastNoise(p*9.73)*.05;}
        float coastRelief(vec3 p){return coastNoise(p*3.7)*.055+coastNoise(p*20.)*.012+coastNoise(p*65.)*.003;}
      `;
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#c5bbb0', roughness: .89, metalness: .015,envMapIntensity:.67 });
      stoneMat.extensions={derivatives:true};
      stoneMat.onBeforeCompile = shader => {
        shader.uniforms.uRockSurface={value:materials.rockAsset};
        shader.uniforms.uBankMap={value:shoreField.texture};
        shader.uniforms.uBankRect={value:shoreField.bounds};
        shader.vertexShader = 'varying vec3 coastWorld;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vec4 coastP=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            coastP=instanceMatrix*coastP;
          #endif
          coastWorld=(modelMatrix*coastP).xyz;`);
        shader.fragmentShader = stoneNoise + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 cp=coastWorld;
          float broad=coastFbm(cp*.95),mineral=coastNoise(cp*19.);
          float strata=cp.y*1.32+cp.x*.28+cp.z*.15+.39*coastNoise(cp*1.2);
          float fractureSignal=abs(sin(strata*7.+coastNoise(cp*3.4)*.85));
          float fractureAA=clamp(fwidth(fractureSignal)*.62,.013,.49);
          float cracks=1.-smoothstep(.073-fractureAA,.073+fractureAA,fractureSignal);
          float quartz=pow(smoothstep(.60,.82,coastNoise(cp*4.6+16.)),3.)*.10;
          float wet=1.-smoothstep(.15,.95,cp.y+coastNoise(cp*5.)*.14);
          // Use the interpolated grade for the soil. A face normal here makes
          // every grid diagonal a sharp, artificial seam on the hillsides.
          #if defined(USE_COLOR) || defined(FLAT_SHADED)
            vec3 slope=normalize(cross(dFdx(cp),dFdy(cp)));
          #else
            vec3 slope=inverseTransformDirection(vNormal,viewMatrix);
          #endif
          vec3 weights=pow(abs(slope),vec3(4.));
          weights/=max(dot(weights,vec3(1.)),.0001);
          vec3 stoneTex=texture2D(uRockSurface,cp.yz*.42).rgb*weights.x+
            texture2D(uRockSurface,cp.xz*.42+vec2(.27,.51)).rgb*weights.y+
            texture2D(uRockSurface,cp.xy*.42+vec2(.63,.13)).rgb*weights.z;
          float stoneHeight=dot(stoneTex,vec3(.2126,.7152,.0722));
          float grain=dot(stoneTex,vec3(.26,.59,.15));
          vec3 dry=mix(stoneTex,vec3(grain),.27)*vec3(1.61,1.69,1.77)*(.68+broad*.73);
          dry*=1.-cracks*(.09+.45*weights.x+.33*weights.z);dry+=quartz*.31;
          float moss=smoothstep(.44,.76,broad*.61+coastNoise(cp*3.8+9.)*.39);
          float lichen=moss*smoothstep(.58,1.91,cp.y)*(.31+.69*weights.y);
          dry=mix(dry,vec3(.21,.24,.106)*(.48+stoneHeight*2.6),lichen*.82);
          float splash=smoothstep(.32,.69,cp.y)*(1.-smoothstep(.66,1.42,cp.y));
          float salt=smoothstep(.54,.78,mineral*.67+broad*.33)*splash;
          dry+=vec3(.13,.117,.091)*salt*(1.-cracks);
          #ifndef USE_COLOR
            // Moss and thrift occupy soil above the salt spray. Steep faces
            // keep the same exposed stone as the adjacent talus.
            float green=smoothstep(.26,.72,broad+.11*(mineral-.5));
            vec3 soil=mix(vec3(.22,.144,.085),vec3(.068,.159,.082),green);
            float cover=abs(slope.y)+.31*(broad-.5)+.086*(mineral-.5);
            float loam=smoothstep(.40,1.74,cp.y+broad*.78-.47)*smoothstep(.52,.89,cover);
            dry=mix(dry,soil*(.43+stoneHeight*3.2)*(.65+.59*mineral),loam);
            float ridge=smoothstep(31.,71.,-cp.x)*smoothstep(2.,11.,cp.y);
            dry=mix(dry,vec3(.16,.199,.265)*(.48+broad),ridge*.86*smoothstep(11.,33.,length(vViewPosition)));
          #endif
          vec2 bankUV=(cp.xz-uBankRect.xy)*uBankRect.zw;
          vec4 bank=texture2D(uBankMap,bankUV);
          vec2 rim=min(bankUV,1.-bankUV);
          float influence=smoothstep(.0,.025,min(rim.x,rim.y));
          float buried=smoothstep(.045,.42,bank.b*8.-.5-cp.y);
          float shade=mix(1.,(.34+.66*bank.a)*(1.-buried*.56),influence);
          vec2 overhang=abs(cp.xz-vec2(-8.2,4.85));
          float under=(1.-smoothstep(2.64,3.81,overhang.x))*(1.-smoothstep(5.8,6.91,overhang.y));
          vec3 tide=mix(vec3(.051,.063,.085),vec3(.211,.234,.264),clamp(stoneHeight*3.2,.0,1.));
          diffuseColor.rgb*=mix(dry,tide*(broad+.47),wet*.68)*shade*(1.-under*.56);`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=mix(.90,.32+.13*broad,wet);`);
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          float reliefWeight=1.-smoothstep(18.,32.,length(vViewPosition));
          if(reliefWeight>0.){
            float e=.012;
            vec3 cg=vec3(coastRelief(coastWorld+vec3(e,0,0))-coastRelief(coastWorld-vec3(e,0,0)),coastRelief(coastWorld+vec3(0,e,0))-coastRelief(coastWorld-vec3(0,e,0)),coastRelief(coastWorld+vec3(0,0,e))-coastRelief(coastWorld-vec3(0,0,e)))/(e*2.);
            vec3 vg=mat3(viewMatrix)*cg;
            normal=normalize(normal-(vg-normal*dot(normal,vg))*(.32*reliefWeight));
          }
          // Fine relief inferred from local stone luminance, not a scanned normal map.
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 r1=cross(sy,normal),r2=cross(normal,sx);float det=dot(sx,r1);
          vec3 grad=sign(det)*(dFdx(stoneHeight)*r1+dFdy(stoneHeight)*r2);
          normal=normalize(abs(det)*normal-grad*.038);`);
      };
      stoneMat.customProgramCacheKey = () => 'coast-tidal-bank';

      // Radial sampling of a softly intersected cleavage hull gives weathered
      // edges and irregular relief, while retaining a geological slab structure.
      function clippedRockGeometry(variant) {
        const planes=[];
        for(const d of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])
          planes.push({n:new THREE.Vector3(...d),c:rr(.70,1.04)});
        for(let i=0;i<12;i++){
          const a=i*2.399963+variant*.37,h=rr(-.82,.87),r=Math.sqrt(1-h*h);
          planes.push({n:new THREE.Vector3(Math.cos(a)*r,h,Math.sin(a)*r),c:rr(.86,1.10)});
        }
        const slab=variant%3!==0;
        if(slab){
          // Oblique bedding planes form broken wedges, not rounded cobbles.
          // Hashes keep the placement/vegetation random stream unchanged.
          planes.push({n:new THREE.Vector3(.18+hash3(variant,2,1)*.30,1,.24).normalize(),c:.64+hash3(variant,3,5)*.18});
          planes.push({n:new THREE.Vector3(-.42,.26,1).normalize(),c:.66+hash3(variant,7,2)*.18});
        }
        return detail => {
          const geometry=new THREE.IcosahedronGeometry(1,detail),position=geometry.attributes.position;
          const direction=new THREE.Vector3(),distances=[];
          for(let i=0;i<position.count;i++){
            direction.fromBufferAttribute(position,i).normalize();distances.length=0;
            let nearest=10;
            for(const plane of planes){const dot=plane.n.dot(direction);if(dot>.001){const d=plane.c/dot;distances.push(d);nearest=Math.min(nearest,d);}}
            const cleavage=slab?42+(variant%4)*9:22;
            let blend=0;for(const d of distances)blend+=Math.exp(-(d-nearest)*cleavage);
            const hull=nearest-Math.log(blend)/cleavage;
            const x=direction.x,y=direction.y,z=direction.z;
            const relief=(noise2(x*3.4+y*.8+variant*9,z*3.4+y*1.7)-.5)*(slab?.11:.18)+
              (noise2(x*10.2+y*3.1+variant*13,z*10.2-y*2.2)-.5)*.038;
            direction.multiplyScalar(hull+relief);
            position.setXYZ(i,direction.x,direction.y,direction.z);
          }
          // Weld normals across the triangular sampling lattice. This smooths
          // weathering without replacing the underlying cleavage geometry.
          geometry.computeVertexNormals();const normal=geometry.attributes.normal,sums=new Map(),keys=[];
          for(let i=0;i<position.count;i++){
            const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>v.toFixed(5)).join('/');keys.push(key);
            const n=sums.get(key)||new THREE.Vector3();n.x+=normal.getX(i);n.y+=normal.getY(i);n.z+=normal.getZ(i);sums.set(key,n);
          }
          for(const n of sums.values())n.normalize();
          for(let i=0;i<normal.count;i++){const n=sums.get(keys[i]);normal.setXYZ(i,n.x,n.y,n.z);}
          geometry.computeBoundingSphere();return geometry;
        };
      }
      const rockShapes = stonePositions.map((_,i) => clippedRockGeometry(i));
      const rockGeos = rockShapes.map(shape => shape(6));
      const rockRotation = new THREE.Matrix4(),rockEuler = new THREE.Euler();
      function rock(x, y, z, sx, sy, sz, rotation = rr(0,6.283),foundation=false) {
        const rx=rr(-.20,.20),rz=rr(-.23,.23);
        if(isApproach(x,z,Math.max(sx,sz)))y=Math.min(y,landHeight(x,z)-Math.max(sx,sy,sz)*1.3);
        // A hard geometric envelope protects the entire deck, including outer posts.
        // The tilted width/depth contribute to vertical height as well as sy.
        if (!foundation&&isBuilding(x,z,Math.max(sx,sz)*1.2)) {
          rockRotation.makeRotationFromEuler(rockEuler.set(rx,rotation,rz));const e=rockRotation.elements;
          y=Math.min(y,2.06-1.25*(Math.abs(e[1]*sx)+Math.abs(e[5]*sy)+Math.abs(e[9]*sz)));
        }
        const index = Math.floor(rand() * rockGeos.length);
        stonePositions[index].push({ x,y,z,sx,sy,sz,ry:rotation,rx,rz,foundation });
      }

      // Contiguous uneven ground reaches all the way down to the intertidal band.
      const columns=110,rows=240,rowStep=.95,firstZ=-139;
      const groundGeo = new THREE.PlaneGeometry(1,1,columns,rows);
      const gp=groundGeo.attributes.position;
      for(let j=0;j<=rows;j++){
        const z=firstZ+j*rowStep,lastX=shoreEdge(z)+.15;
        for(let i=0;i<=columns;i++){
          const x=lerp(-74,lastX,i/columns);
          gp.setXYZ(j*(columns+1)+i,x,landHeight(x,z)-.16,z);
        }
      }
      groundGeo.computeVertexNormals();
      const ground=new THREE.Mesh(groundGeo,stoneMat);
      ground.name='Coastal bank';ground.renderOrder=60;ground.receiveShadow=true;scene.add(ground);

      // Sample the same triangle diagonal as PlaneGeometry. Rock skirts,
      // trees, footpaths and the surf mask all use this surface.
      function groundY(x,z){
        const row=(z-firstZ)/rowStep,j=Math.floor(row);
        if(j<0||j>=rows||x< -74)return -.58;
        const t=row-j,a=j*(columns+1),b=a+columns+1;
        const right=lerp(gp.getX(a+columns),gp.getX(b+columns),t);
        if(x>right)return -.58;
        const i=Math.min(columns-1,Math.floor((x+74)*columns/(right+74)));
        const cutX=lerp(gp.getX(a+i+1),gp.getX(b+i),t);
        const cutY=lerp(gp.getY(a+i+1),gp.getY(b+i),t);
        const edge=x<cutX?i:i+1;
        const endX=lerp(gp.getX(a+edge),gp.getX(b+edge),t);
        const endY=lerp(gp.getY(a+edge),gp.getY(b+edge),t);
        return endX===cutX?cutY:lerp(cutY,endY,(x-cutX)/(endX-cutX));
      }

      // Inland shale beds use a coarse copy of the same weathered rock
      // surface. They are all above the water and outside the surf mask.
      const bluffs=[];
      for(let k=0;k<45;k++){
        const x=-28.3-hash3(k,2,3)*13,z=7+hash3(k,5,6)*31;
        if(z<10)continue;
        const scale=.63+hash3(k,3,7)*1.58;
        for(let i=0;i<4;i++){
          const px=x+hash3(i,4,k)*2.1,pz=z-i*.78;
          const size=scale*(.45+hash3(i,17,k)*.48);
          if(!walk.closest(px,pz,1+size*1.58)&&!walk.clearing(px,pz))bluffs.push([px,groundY(px,pz)-.15,pz,size,i*.11-.3]);
        }
      }
      const strata=new THREE.InstancedMesh(rockShapes[5](2),stoneMat,bluffs.length);
      const slabPose=new THREE.Object3D();
      bluffs.forEach(([x,y,z,s,a],i)=>{
        slabPose.position.set(x,y,z);slabPose.rotation.set(.23,a,-.28);
        slabPose.scale.set(s*.92,s*.61,s*1.33);slabPose.updateMatrix();strata.setMatrixAt(i,slabPose.matrix);
      });
      strata.name='Garden | shale outcrops';strata.renderOrder=50;strata.receiveShadow=true;
      strata.computeBoundingSphere();scene.add(strata);

      // Layered outcrops, broken ledges and smaller rubble share one bedrock trend.
      for (let i = 0; i < 280; i++) {
        const z=rr(-125,40),inland=rr(-.2,13.5),x=shoreEdge(z)-inland,s=rr(.50,1.45),y=landHeight(x,z);
        rock(x,y-.17,z,s*rr(.8,1.35),s*rr(.80,1.30),s*rr(.7,1.25),-.35+rr(-.7,.7));
      }
      // Denser foreground with geological seams between split, oblique slabs.
      for (let i = 0; i < 120; i++) {
        const z=rr(-9,27),x=shoreEdge(z)-rr(-2.6,10.5),s=rr(.32,1.05),y=landHeight(x,z);
        rock(x,y-.15,z,s*rr(1.0,1.55),s*rr(.85,1.5),s*rr(.75,1.4),-.55+rr(-.5,.5));
      }
      // Exposed reefs follow the noses of the headlands. Keep a sheltered
      // tidal channel in front of the deck, open towards the reflected light.
      const reefs=[
        [-58,3.6,1.3],[-46,6.8,1.12],[-35,3.7,1.36],[-23,2.5,.85],
        [-18.5,6.2,1.63],[-14.7,3.5,1.19],[-5,3.55,.86],[-2.8,1.7,1.12],
        [11.98,2.1,.83],[16.9,3.32,1.25],[23,4.05,1.32],[28,2.7,1.01],[39.6,5.7,1.74]
      ];
      for (const [center,offset,scale] of reefs) for(let i=0;i<5;i++){
        const span=i===0?0:scale, z=center+span*rr(-1.12,1.12);
        const x=shoreEdge(center)+offset+span*rr(-1.25,1.25);
        const s=scale*rr(.72,1.16)*(i===0?1:.63-i*.058);
        rock(x,rr(-.43,-.27),z,s*rr(.74,1.29),s*rr(.63,1.01),s*rr(.74,1.25),rr(-1.56,1.56));
      }
      for(let i=0;i<250;i++){
        const z=rr(-36,35),x=shoreEdge(z)-rr(-.2,16),s=rr(.08,.30);
        rock(x,landHeight(x,z)+s*.05,z,s*rr(1,1.7),s*.55,s*rr(.7,1.3));
      }
      // Stone foundation and low retaining wall, fitted below the house sill.
      for(let row=0;row<3;row++)for(let i=0;i<16;i++){
        const y=1.16+row*.43,z=.03+i*.53,x=-18.72+i*.50;
        for(const wallX of[-18.83,-11.35])rock(wallX,y,z,.32,.25,.32,rr(-.15,.15),true);
        for(const wallZ of[-.20,8.24])rock(x,y,wallZ,.32,.25,.32,rr(-.15,.15),true);
      }
      // Local joints and collapsed scree share a strike within each outcrop.
      // Strike changes along the headland, and is independent of the direction
      // of the waves. A single global tilt reads as rows of fins from the sea.
      let ledgeCount=0,fractureCount=0;
      const joint=(x,z)=>1.34*Math.sin(z*.207+x*.09)+.38*Math.cos(z*.52+x*.33);
      for(const blocks of stonePositions)for(const p of blocks){
        if(p.foundation)continue;
        const bank=shoreEdge(p.z)-p.x;
        const h=hash3(p.x,p.z,62);
        if(bank>-.45&&Math.max(p.sx,p.sz)>.38){
          p.ry=joint(p.x,p.z)+(h-.5)*1.16;
          p.sx*=1.07+h*.17;p.sy*=.64+.29*hash3(p.z,p.x,42);
          p.y=Math.min(p.y,groundY(p.x,p.z)-.12*p.sy);
          if(bank>2.4)p.y-=p.sy*.11;
        }else if(bank<=-.45){
          p.ry+=.41*joint(p.x,p.z);
          p.rx*=1.7;p.rz*=1.6;
          p.y=Math.min(p.y,-.24-.11*h);
        }
      }

      // Each crown is rooted in a continuous bed of rock. Broken fragments
      // sit lower on the exposed side and leave pockets of gravel in the lee.
      let seed=47023;
      const range=(lo,hi)=>lerp(lo,hi,(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      function outcrop(x,z,sx,sy,sz,yaw){
        const floor=groundY(x,z);
        const y=Math.max(-.35,floor)-sy*.19;
        const roll=range(-.37,.3),tilt=range(-.24,.21);
        for(let j=0;j<8;j++){
          const az=j*2.4+range(-.4,.4);
          const u=j?sx*Math.cos(az)*range(.57,1.17):0;
          const v=j?sz*Math.sin(az)*range(.66,1.13):0;
          const px=x+u*Math.cos(yaw)+v*Math.sin(yaw),pz=z-u*Math.sin(yaw)+v*Math.cos(yaw);
          const f=j===0?1:j<4?range(.38,.68):range(.11,.38);
          const w=sx*f*range(.86,1.17),l=sz*f*range(.82,1.21),h=sy*f*range(.81,1.26);
          if(isApproach(px,pz,Math.max(w,l)*1.28)||isBuilding(px,pz,Math.max(w,l)*1.24))continue;
          const base=j?Math.min(y+sy*.26,Math.max(-.27,groundY(px,pz))-.1*h):y;
          const angle=yaw+range(-.38,.38)*(j<4?1:3);
          stonePositions[Math.floor(range(0,16))].push({
            x:px,y:base,z:pz,sx:w,sy:h,sz:l,ry:angle,rx:roll+range(-.14,.14),rz:tilt+range(-.19,.19)
          });
          if(!j)ledgeCount++;else fractureCount++;
        }
      }
      // Sea stacks at the two flanks frame the lower, inhabited shelf.
      for(const [z,inland,sx,sy,sz,yaw] of [
        [-40,1.2,2.7,2.1,2.9,-.51],[-30,2.8,2.3,1.4,1.9,.42],
        [-25,.7,1.5,1.0,2.25,.32],[-18.8,2.2,2.6,2.2,3.25,1.32],
        [-15.35,1.1,2.23,1.8,2.84,.83],[-12,1.04,1.8,1.42,2.2,.41],
        [-8.2,4.55,2.14,1.85,2.64,-.37],[-6.65,1.5,2.54,2.10,1.85,-.69],
        [-4.58,.28,1.61,1.4,1.22,-.93],[-3.76,-.9,1.02,1.2,1.31,.14],
        [13.25,.21,1.09,.97,1.43,-.79],[14.8,1.32,1.23,1.46,2.11,.18],
        [18.6,1.09,1.9,1.44,2.1,.86],[22.4,2.49,2.65,1.92,1.85,.92],
        [25.9,.69,2.62,2.22,3.14,-.41],[29,3.37,3.31,1.84,2.11,-1.23],
        [33.48,.68,1.65,1.32,2.64,-.26],[40.36,1.45,3,2.46,3.74,.41],
        [44.6,.83,1.77,1.65,3.2,.95],[51.54,2.2,2.5,2.16,3.6,.64],
        [58.2,1.38,2.78,1.53,3.97,1.16],[66,.56,2.42,1.8,4.35,.86]
      ])outcrop(shoreEdge(z)-inland,z,sx,sy,sz,yaw);

      // The reference has a close, fractured reef mass in the lower-right
      // foreground, not an empty strip of water between isolated small stones.
      const foregroundReefs=[[-.8,21.3,1.5],[2.7,22.3,1.8],[3.3,17.8,1.2]];
      const scannedPlacements=reef?[[2.7,-.42,22.3,1.55,.62],[3.3,-.42,17.8,1.38,-.55]]:[];
      if(reef)for(const items of stonePositions)for(let i=items.length-1;i>=0;i--){const p=items[i];if(!p.foundation&&scannedPlacements.some(([x,y,z,s])=>Math.hypot((p.x-x)/(s*1.85),(p.z-z)/(s*1.65))<1))items.splice(i,1);}
      foregroundReefs.forEach(([cx,cz,size],group)=>{
        if(reef&&group>0)return;
        for(let i=0;i<5;i++){
          const angle=i*2.39996+group*.7,r=i===0?0:size*(.52+hash3(i,group,5)*.25);
          const s=size*(i===0?.86:.45+hash3(i,group,8)*.28),variant=(group*5+i*3)%16;
          stonePositions[variant].push({x:cx+Math.cos(angle)*r,y:-.12+hash3(i,group,11)*.15,z:cz+Math.sin(angle)*r,
            sx:s*(.88+hash3(i,3,group)*.35),sy:s*(.54+hash3(i,4,group)*.24),sz:s*(.64+hash3(i,6,group)*.28),
            rx:.11+hash3(i,5,group)*.24,ry:-.46+(hash3(i,8,group)-.5)*.7,rz:-.24+hash3(i,9,group)*.30,foundation:false});
        }
      });
      // Low fragments collect below abrupt rock faces. A few broad seams
      // run under the deck without obstructing the three near supports.
      for(let z=-54;z<77;z+=range(.24,.59)){
        const wash=noise2(z*.18,3.68);
        const s=range(.12,.73)*(.58+wash*.86);
        const x=shoreEdge(z)+range(-.38,.41)+.51*Math.sin(z*.79);
        const nearDeck=z> -1.8&&z<11.73;
        stonePositions[Math.floor(range(0,16))].push({
          x,y:-.19+range(-.064,.085),z,sx:s*range(.83,1.4),
          sy:s*range(.54,nearDeck?.9:1.22),sz:s*range(.93,1.68),
          rx:range(-.38,.3),ry:joint(x,z)+range(-.74,.74),rz:range(-.46,.36)
        });
      }
      // Fallen bedding at the foot of each large bluff. Keep the same
      // local strike, but vary how deeply each splinter sinks into the wash.
      for(const [z,reach,size] of [
        [-36,1.2,.96],[-24,.5,.8],[-18.6,5.58,.83],[-18,1.23,1.31],[-15.5,1.47,1.35],
        [-12.44,.86,.9],[-7.98,.62,1.14],[-5.47,1.29,.76],[-2.13,.85,.67],
        [12.35,.73,.56],[15.42,.61,.84],[18.36,1.18,.89],[22.15,.14,1.3],
        [25.6,1.82,1.22],[30.63,.72,.9],[40.37,2.87,1.21],[46.74,1.33,1.05]
      ]){
        const x=shoreEdge(z)+reach,angle=joint(x,z);
        for(let i=0;i<15;i++){
          const u=range(-1,1),px=x+size*range(-.94,.84),pz=z+size*u*2.36;
          const s=size*range(.37,1.31)*(i<3?1:.48)*(1-.35*Math.abs(u));
          const y=Math.max(groundY(px,pz),-.11);
          stonePositions[Math.floor(range(0,16))].push({
            x:px,y:y-.018-.12*s,z:pz,sx:s*range(.66,1.21),sy:s*range(.32,.74),
            sz:s*range(.82,1.63),rx:range(-.43,.38),rz:range(-.54,.18),ry:angle+range(-.41,.41)
          });
        }
      }
      // Cull fully buried pieces. They must not borrow a false
      // waterline or lift plants above a path because of their bounding radii.
      for(const items of stonePositions)for(let i=items.length-1;i>=0;i--){
        const p=items[i];if(p.foundation)continue;
        rockRotation.makeRotationFromEuler(rockEuler.set(p.rx,p.ry,p.rz));const e=rockRotation.elements;
        const top=1.26*(Math.abs(e[1]*p.sx)+Math.abs(e[5]*p.sy)+Math.abs(e[9]*p.sz));
        if(isBuilding(p.x,p.z,Math.max(p.sx,p.sz)*1.25))p.y=Math.min(p.y,1.82-top);
        // Sink loose blocks below the low-water line. Keep the side
        // faces of the spurs, with a narrow gap for the incoming swell.
        if(p.z> -6.8&&p.z< -3.4&&p.x> -8.1&&p.x< -4.7){
          const d=inletSpan(p.x,p.z);
          if(d<1.09)p.y=Math.min(p.y,-.27-top*.86);
          else if(d<1.62){
            p.z+=Math.sign(p.z-inlet.y)*.18;
            p.y-=.17*(1.62-d);
          }
        }
        const extent=Math.max(p.sx,p.sz);
        if(p.y+top<-.5||isApproach(p.x,p.z,extent*1.09)||walk.closest(p.x,p.z,.84+extent*1.48))items.splice(i,1);
      }
      scene.userData.coastalGeology={ledges:ledgeCount,splitFragments:fractureCount,foregroundReefs:foregroundReefs.length,scannedGroups:scannedPlacements.length};

      // All fracture blocks are instanced; their world-space surface shader remains
      // coherent across both large geology and the tightly fitted foundation.
      const dummy = new THREE.Object3D(),rockMeshes=[strata];
      // Small fragments and distant reefs share the exact cutting planes of
      // the foreground slabs, sampled on a coarser triangular lattice.
      stonePositions.forEach((items,j)=>{
        const close=[],distant=[];
        for(const block of items){
          const {x,z,sx,sy,sz}=block;
          const visibleDetail=Math.max(sx,sy,sz)>.91&&z>-20&&z<30&&x>-24;
          (visibleDetail?close:distant).push(block);
        }
        for(const batch of [close,distant]){
          if(!batch.length)continue;
          const rocks=new THREE.InstancedMesh(batch===close?rockGeos[j]:rockShapes[j](1),stoneMat,batch.length);
          const tint=new THREE.Color();
          batch.forEach((p,i)=>{
            dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);
            dummy.scale.set(p.sx,p.sy,p.sz);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
            const value=.67+.48*hash3(p.z,p.x,1),iron=hash3(p.z,p.x,9);
            tint.setRGB(.89+.19*iron,.95,.99-.13*iron).multiplyScalar(value);
            rocks.setColorAt(i,tint);
          });
          rocks.name='Tidal rock and split shale';
          rocks.renderOrder=50;rocks.castShadow=rocks.receiveShadow=true;rocks.computeBoundingSphere();scene.add(rocks);rockMeshes.push(rocks);
        }
      });
      const scannedBounds=[];
      for(const [x,y,z,scale,angle] of scannedPlacements){
        const rock=reef.createRock(scene,x,y,z,scale,angle);
        // Keep these two material instances separate so static batching retains
        // the scan's extra AO UV channel and inspectable placement geometry.
        rock.material=reef.material.clone();
        rock.material.aoMapIntensity=.45;
        rock.material.envMapIntensity=.70;
        rock.material.onBeforeCompile=shader=>{
          shader.vertexShader='varying vec3 reefWorld;\n'+shader.vertexShader;
          shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nreefWorld=(modelMatrix*vec4(transformed,1.)).xyz;');
          shader.fragmentShader='varying vec3 reefWorld;\n'+shader.fragmentShader;
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
            float reefDry=smoothstep(-.10,.70,reefWorld.y);
            float reefLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(reefLuma),.32)*mix(vec3(.68,.74,.79),vec3(1.03,1.05,1.08),reefDry);`);
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=mix(.48,max(.76,roughnessFactor),smoothstep(-.10,.70,reefWorld.y));`);
        };
        rock.material.customProgramCacheKey=()=> 'coast-scan-wet-v2';
        rock.updateWorldMatrix(true,false);rockMeshes.push(reef.createProxy(rock));
        const b=rock.geometry.boundingBox.clone().applyMatrix4(rock.matrixWorld);scannedBounds.push({min:b.min.toArray(),max:b.max.toArray(),center:[x,y,z]});
      }
      scene.userData.scannedReefs={count:scannedPlacements.length,triangles:reef?reef.stats.instanceTriangles:0,bounds:scannedBounds,source:reef?reef.stats.source:null};

      // Distance to the actual irregular rock/ground footprint at the waterline.
      // Baking this once avoids one synthetic circular foam ring per boulder.
      function bakeShoreField(){
        const width=512,height=1024,minX=-50,minZ=-87,spanX=72,spanZ=176;
        const sx=spanX/width,sz=spanZ/height,diagonal=Math.hypot(sx,sz);
        const occupied=new Uint8Array(width*height),distance=new Float32Array(width*height);
        const heights=new Float32Array(distance.length);
        for(let iz=0;iz<height;iz++)for(let ix=0;ix<width;ix++){
          heights[iz*width+ix]=groundY(minX+(ix+.5)*sx,minZ+(iz+.5)*sz);
        }
        // Rasterise the upper envelope of the actual triangles once. Concave
        // coast scans and cracks between slabs must leave openings for water.
        const matrix=new THREE.Matrix4(),point=new THREE.Vector3(),bounds=new THREE.Box3();
        for(const rocks of rockMeshes){
          const {geometry}=rocks;
          geometry.computeBoundingBox();
          const pos=geometry.attributes.position,idx=geometry.index?.array;
          const vertices=new Float32Array(pos.count*3);
          const count=idx?idx.length:pos.count;
          for(let instance=0;instance<rocks.count;instance++){
            rocks.getMatrixAt(instance,matrix);matrix.premultiply(rocks.matrixWorld);
            bounds.copy(geometry.boundingBox).applyMatrix4(matrix);
            if(bounds.max.y<-.50||bounds.max.x<minX||bounds.min.x>minX+spanX||
              bounds.max.z<minZ||bounds.min.z>minZ+spanZ)continue;
            for(let i=0;i<pos.count;i++){
              point.fromBufferAttribute(pos,i).applyMatrix4(matrix);
              vertices[3*i]=(point.x-minX)/sx-.5;
              vertices[3*i+1]=point.y;
              vertices[3*i+2]=(point.z-minZ)/sz-.5;
            }
            for(let k=0;k<count;k+=3){
              const a=3*(idx?idx[k]:k),b=3*(idx?idx[k+1]:k+1),c=3*(idx?idx[k+2]:k+2);
              const x=vertices[a],z=vertices[a+2],y=vertices[a+1];
              const u=vertices[b]-x,v=vertices[b+2]-z,p=vertices[c]-x,q=vertices[c+2]-z;
              const det=u*q-p*v;
              if(det>=-1e-7)continue;
              const loX=Math.max(0,Math.ceil(x+Math.min(0,u,p))),hiX=Math.min(width-1,Math.floor(x+Math.max(0,u,p)));
              const loZ=Math.max(0,Math.ceil(z+Math.min(0,v,q))),hiZ=Math.min(height-1,Math.floor(z+Math.max(0,v,q)));
              for(let iz=loZ;iz<=hiZ;iz++)for(let ix=loX;ix<=hiX;ix++){
                const s=((ix-x)*q-(iz-z)*p)/det,t=((iz-z)*u-(ix-x)*v)/det;
                if(s<0||t<0||s+t>1)continue;
                const i=iz*width+ix;
                heights[i]=Math.max(heights[i],y+(vertices[b+1]-y)*s+(vertices[c+1]-y)*t);
              }
            }
          }
        }
        for(let i=0;i<heights.length;i++)occupied[i]=heights[i]>-.14?1:0;
        for(let i=0;i<distance.length;i++)distance[i]=occupied[i]?0:8;
        for(let z=0;z<height;z++)for(let x=0;x<width;x++){
          const i=z*width+x;let d=distance[i];
          if(x)d=Math.min(d,distance[i-1]+sx);
          if(z){d=Math.min(d,distance[i-width]+sz);if(x)d=Math.min(d,distance[i-width-1]+diagonal);if(x<width-1)d=Math.min(d,distance[i-width+1]+diagonal);}
          distance[i]=d;
        }
        for(let z=height-1;z>=0;z--)for(let x=width-1;x>=0;x--){
          const i=z*width+x;let d=distance[i];
          if(x<width-1)d=Math.min(d,distance[i+1]+sx);
          if(z<height-1){d=Math.min(d,distance[i+width]+sz);if(x)d=Math.min(d,distance[i+width-1]+diagonal);if(x<width-1)d=Math.min(d,distance[i+width+1]+diagonal);}
          distance[i]=d;
        }
        const pixels=new Uint8Array(width*height*4);
        // R/G hold surf distance and solid coverage. B/A reuse the two spare
        // channels for crest elevation (-0.5..7.5 m) and local sky exposure.
        const neighbors=[-1,1,-width,width,width+1,width-1,1-width,-1-width];
        for(let i=0;i<distance.length;i++){
          const h=heights[i],x=i%width;
          let shelter=0;
          if(h>-.5&&x>=7&&x<width-7&&i>=7*width&&i<(height-7)*width){
            for(const step of neighbors){
              const near=(heights[i+2*step]-h-.035)*2.9;
              const far=(heights[i+7*step]-h-.09)*.89;
              shelter+=clamp(Math.max(near,far),0,1);
            }
          }
          pixels[i*4]=Math.min(255,Math.round(distance[i]/8*255));
          pixels[i*4+1]=occupied[i]*255;
          pixels[i*4+2]=Math.round(clamp((h+.5)/8,0,1)*255);
          pixels[i*4+3]=Math.round(255*(1-shelter/8));
        }
        function surfaceY(x,z){
          const fx=(x-minX)/sx-.5,fz=(z-minZ)/sz-.5;
          const ix=Math.floor(fx),iz=Math.floor(fz);
          if(ix<0||iz<0||ix>=width-1||iz>=height-1)return groundY(x,z);
          const i=iz*width+ix;
          return lerp(lerp(heights[i],heights[i+1],fx-ix),
            lerp(heights[i+width],heights[i+width+1],fx-ix),fz-iz);
        }
        const texture=new THREE.DataTexture(pixels,width,height,THREE.RGBAFormat);
        texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
        // Bake small-scale contact into the same field before its first upload.
        // Clamp the darkening when several stems share a single crevice.
        function shelter(x,z,r,amount){
          const u=(x-minX)/sx-.5,v=(z-minZ)/sz-.5;
          const x0=Math.max(0,Math.floor(u-r/sx)),x1=Math.min(width-1,Math.ceil(u+r/sx));
          const z0=Math.max(0,Math.floor(v-r/sz)),z1=Math.min(height-1,Math.ceil(v+r/sz));
          for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
            const d2=((i-u)*sx)**2+((j-v)*sz)**2;
            if(d2>=r*r)continue;
            const a=(j*width+i)*4+3;
            pixels[a]=Math.min(pixels[a],Math.round(255*(1-amount*(1-d2/(r*r))**2)));
          }
        }
        return {texture,surfaceY,shelter,bounds:new THREE.Vector4(minX,minZ,1/spanX,1/spanZ)};
      }
      const shoreField=bakeShoreField();

      // Coastal evergreen leaves: a folded pointed surface, not sphere clusters.
      const leafGeo = new THREE.BufferGeometry();
      leafGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.23,.30,0,-.18,.73,.01,0,1,.018,.18,.73,.01,.23,.30,0,0,.50,.055],3));
      leafGeo.setIndex([6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]);leafGeo.computeVertexNormals();
      const leafMat = new THREE.MeshStandardMaterial({color:'#e0dec6',roughness:.82,metalness:0,side:THREE.DoubleSide});
      // Subtle world-position tint removes the uniform repeated-clone appearance.
      leafMat.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 coastLeafWorld;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          vec4 leafP=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            leafP=instanceMatrix*leafP;
          #endif
          coastLeafWorld=(modelMatrix*leafP).xyz;`);
        shader.fragmentShader='varying vec3 coastLeafWorld;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float mottling=sin(coastLeafWorld.x*17.+sin(coastLeafWorld.z*22.))*sin(coastLeafWorld.y*33.);
          diffuseColor.rgb*=.91+mottling*.09;`);
      };
      leafMat.customProgramCacheKey=()=> 'coast-small-leaf-3';
      function stem(a,b,r) {
        // The same clumps that used to form one coast-wide mesh can be
        // rejected patch by patch when walking away from the cabin.
        const key=256*Math.floor(a[0]/18)+Math.floor(a[2]/18);
        if(!stemPatches.has(key))stemPatches.set(key,[]);
        const stemPositions=stemPatches.get(key);
        const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),dir=B.clone().sub(A).normalize();
        const t=new THREE.Vector3().crossVectors(dir,Math.abs(dir.y)>.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0)).normalize(),v=new THREE.Vector3().crossVectors(dir,t);
        for(let i=0;i<4;i++){
          const an=i*Math.PI/2,bn=(i+1)*Math.PI/2;
          const p=A.clone().addScaledVector(t,Math.cos(an)*r).addScaledVector(v,Math.sin(an)*r),q=A.clone().addScaledVector(t,Math.cos(bn)*r).addScaledVector(v,Math.sin(bn)*r);
          const u=B.clone().addScaledVector(t,Math.cos(an)*r*.4).addScaledVector(v,Math.sin(an)*r*.4),w=B.clone().addScaledVector(t,Math.cos(bn)*r*.4).addScaledVector(v,Math.sin(bn)*r*.4);
          for(const pt of [p,q,u,q,w,u])stemPositions.push(pt.x,pt.y,pt.z);
        }
      }
      function sprig(x,y,z,dx,dy,dz,length,scale=1,tint=0,leafWidth=1){
        const dir=new THREE.Vector3(dx,dy,dz).normalize(),base=new THREE.Vector3(x,y,z),end=base.clone().addScaledVector(dir,length);
        stem(base.toArray(),end.toArray(),.0045*scale);
        const pairs=8+Math.floor(rand()*7),phase=rr(0,6.28);
        for(let i=0;i<pairs;i++){
          const t=.16+i/(pairs+1)*.82,mid=base.clone().lerp(end,t),a=phase+t*2.7;
          for(const side of [-1,1]){
            const leafDir=new THREE.Vector3(Math.cos(a)*side*.78+dir.x*.35,.27+dir.y*.42,Math.sin(a)*side*.78+dir.z*.35).normalize();
            leafItems.push({x:mid.x,y:mid.y,z:mid.z,dir:leafDir,s:rr(.085,.15)*scale*(1-t*.22),twist:rr(-.7,.7),tint,leafWidth});
          }
        }
        leafItems.push({x:end.x,y:end.y,z:end.z,dir,s:rr(.085,.14)*scale,twist:phase,tint,leafWidth});
      }
      const gardenRoute=CoastalHillside.steps(THREE).getSpacedPoints(60);
      function clearPath(x,z,r){
        if(walk.closest(x,z,r))return false;
        if(x < -30 || x > -18 || z < 2 || z > 13) return true;
        return !gardenRoute.some(p=>(p.x-x)**2+(p.z-z)**2 < r*r);
      }
      function besidePath(x,z,radius){
        // A fixed translation can land on the far side of the next switchback.
        // Sample both shoulders, testing the whole crown at its new position.
        // Keep the view from the water open at the two lower bends.
        const landward=z<27&&x> -22;
        const azimuth=hash3(x,z,29)*Math.PI*2;
        for(let i=0;i<48;i++){
          const a=azimuth+2.399963*i,span=radius*(.52+i*.083);
          const px=x+Math.cos(a)*span,pz=z+Math.sin(a)*span;
          if(landward&&px>Math.min(-12,x))continue;
          if(!clearPath(px,pz,radius)||isBuilding(px,pz,radius)||isApproach(px,pz,radius))continue;
          if(groundY(px,pz)>.51)return [px,pz];
        }
        return null;
      }
      function shrub(x,y,z,size,shoots=24){
        const clearance=size+.96;
        if(!clearPath(x,z,clearance)){
          const site=besidePath(x,z,clearance);
          if(!site)return;
          [x,z]=site;y=plantingHeight(x,z)-.08;
        }
        if(!isBuilding(x,z))shoreField.shelter(x,z,.94*size,.81);
        const habit=hash3(x,y,z),heightScale=habit<.34?.62:habit<.72?.92:1.16;
        const leafWidth=habit<.34?1.15:habit<.72?.88:.58,spread=habit>.72?.72:1;
        // Each shoot carries paired leaves along its full length. Stems therefore
        // disappear into a naturally irregular canopy rather than exposed twig fans.
        for(let j=0;j<shoots;j++){
          const a=j*2.399963+rr(-.3,.3),r=Math.sqrt(rand())*size*.90*spread,h=size*(.34+Math.sqrt(Math.max(0,1-r*r/(size*size)))*.58)*rr(.72,1.2)*heightScale;
          const bx=x+Math.cos(a)*r*.40,bz=z+Math.sin(a)*r*.40,ex=x+Math.cos(a)*r+h*.10,ez=z+Math.sin(a)*r;
          const by=y+rr(.04,.18)*size,ey=y+h;
          stem([x,y,z],[bx,y+h*.34,bz],.011*size);
          sprig(bx,by,bz,ex-bx,ey-by,ez-bz,Math.hypot(ex-bx,ey-by,ez-bz),Math.min(1.25,.65+size*.35),rr(-.025,.025)+(habit-.5)*.025,leafWidth);
          // Shorter secondary foliage closes gaps at the crown and sides.
          sprig((bx+ex)*.5,y+h*.50,(bz+ez)*.5,Math.cos(a+.6),.55,Math.sin(a+.6),size*rr(.22,.45),Math.min(1.1,.6+size*.3),.015,leafWidth);
        }
      }
      const plantingHeight=shoreField.surfaceY;
      // Small sea-grass tussocks and spreading broom bridge bare rock and
      // the taller, fully modelled shrubs. Use fixed, splayed blades in groups
      // of three so the silhouette is independent of the viewing direction.
      function strandPlants(){
        let seed=89215;
        const sample=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
        const range=(lo,hi)=>lerp(lo,hi,sample());
        const atlas=CoastalCraft.print(THREE,1024,256,g=>{
          for(let species=0;species<4;species++){
            g.save();g.translate(256*species,0);
            g.beginPath();g.rect(4,4,248,252);g.clip();
            const brush=species>1;
            for(let j=0;j<(brush?36:104);j++){
              const f=range(-1,1),x=128+f*range(72,116),y=range(15,142)+Math.abs(f)*(brush?52:85);
              const bx=range(99,157),bend=lerp(bx,x,brush?.57:.27);
              const light=range(63,97)+f*3;
              g.fillStyle='hsl('+(brush?range(67,95):range(47,71))+',11%,'+light+'%)';
              g.beginPath();g.moveTo(bx,256);g.quadraticCurveTo(bend,152,x,y);
              g.quadraticCurveTo(bend+range(4,13),155,bx+range(3,8),256);g.fill();
              if(brush){
                for(let i=0;i<12;i++){
                  const t=i/14,px=lerp(x,bx,t),py=lerp(y,255,t);
                  g.beginPath();
                  g.ellipse(px+(i%2?4:-4),py,range(2.6,5.4),range(5,12),
                    (i%2?.76:-.76)+f*.46,0,Math.PI*2);g.fill();
                }
              }
              if((species===0||species===3)&&j%4===0){
                g.fillStyle=species===0?'#f9d596':'#ffd182';
                for(let k=0;k<4;k++){
                  g.beginPath();g.ellipse(x+2*f*k+(k%2?2:-2),y-3.3*k,2.8,4.1,f*.45,0,Math.PI*2);g.fill();
                }
              }
            }
            g.restore();
          }
        });
        const belts=new Map();
        const hues=['#ac9869','#888d62','#80946a','#ac9364'].map(v=>new THREE.Color(v));
        // The outer headlands can be approached on foot. Seed the firmer
        // pockets beyond the garden too, thinning the grass on the high crest.
        for(let i=0;i<29800;i++){
          let x,z,inland;
          if(i<9400){
            z=range(-46,53);inland=range(.32,19.8);x=shoreEdge(z)-inland;
          }else if(i>=10000){
            z=range(-133,78);x=range(-69,shoreEdge(z)-.41);inland=shoreEdge(z)-x;
            if((z> -45&&z<52&&inland<20)||(z> -9&&z<28&&x> -33))continue;
          }else{
            const {p}=walk.station(range(19,walk.length),range(.85,4.85)*(i%2?1:-1));
            x=p.x;z=p.z;inland=shoreEdge(z)-x;
          }
          if((z> -2.9&&z<13.7&&i<10000) || isBuilding(x,z,1.08)||isApproach(x,z,.64)||walk.clearing(x,z))continue;
          const patch = noise2(x*.43-z*.13,z*.24)+noise2(x*.83,z*.73)*.36;
          if(patch<.38+sample()*.38)continue;
          const y=plantingHeight(x,z);
          if(y<.74||y<1.16&&inland<1.9||y>groundY(x,z)+.27)continue;
          const salt=smoothstep(y,.66,2.63),growth=.46*patch+.54*salt;
          const h=range(.37,1.16)*growth*(i>=10000?.48+.35*patch:1);
          if(!clearPath(x,z,.52+1.42*h))continue;
          const r=.29*h;
          if(Math.abs(plantingHeight(x-r,z)-plantingHeight(x+r,z))>h*.73||
            Math.abs(plantingHeight(x,z-r)-plantingHeight(x,z+r))>h*.73)continue;
          const kind=noise2(x*.22,z*.41)+range(-.21,.21);
          const species=kind<.44?0:kind<.68?1:kind<.85?2:3;
          const tone=hues[species].clone().multiplyScalar(range(.94,1.32));
          const yaw=sample()*Math.PI*2,span=h*(species>1?.95:.70);
          shoreField.shelter(x,z,span*.9,.62);
          const key=Math.floor(z/30)*8+Math.floor(x/32);
          let belt=belts.get(key);
          if(!belt||belt.pos.length/3+12>65535){
            belt={pos:[],uv:[],rgb:[],index:[],previous:belt};belts.set(key,belt);
          }
          const {pos,uv,rgb,index}=belt;
          for(let k=0;k<3;k++){
            const a=yaw+k*2.0944,dx=Math.cos(a)*span,dz=Math.sin(a)*span;
            const start=pos.length/3,height=h*range(.71,1.16);
            for(const top of [0,1])for(const sign of [-1,1]){
              const width=sign*(top?1:.65),advance=top*.38-.07;
              pos.push(x+width*dx+advance*dz-.19*height*top,y+top*height-.089,z+width*dz-advance*dx);
              const l=top?1.52:.33;
              rgb.push(tone.r*l,tone.g*l,tone.b*l);
              uv.push((species+(sign<0?.016:.984))*.25,top?.993:.002);
            }
            index.push(start,start+1,start+2,start+1,start+3,start+2);
          }
        }
        const mat=new THREE.MeshStandardMaterial({map:atlas,alphaTest:.33,vertexColors:true,
          side:THREE.DoubleSide,roughness:.92,envMapIntensity:.69});
        mat.onBeforeCompile=shader=>{
          // Blades curve up into the sky, even on the back of a spray.
          shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
             normal=normalize(normal*.37+mat3(viewMatrix)*vec3(0.,.8,0.));`);
        };
        mat.customProgramCacheKey=()=> 'bent-grass-tips';
        for(const latest of belts.values())for(let belt=latest;belt;belt=belt.previous){
          const {pos,uv,rgb,index}=belt;
          const geo=new THREE.BufferGeometry();
          geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
          geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
          geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
          geo.setIndex(index);geo.computeVertexNormals();
          const stand=new THREE.Mesh(geo,mat);
          stand.name='Cove | bent grass and broom';stand.receiveShadow=true;scene.add(stand);
        }
      }
      strandPlants();

      function grassClump(x,y,z,size){
        if(!clearPath(x,z,1.21)){
          const site=besidePath(x,z,1.21);
          if(!site)return;
          [x,z]=site;y=plantingHeight(x,z)-.035;
        }
        const blades=12+Math.floor(rand()*13);
        for(let j=0;j<blades;j++){
          const a=rr(0,Math.PI*2),r=rr(0,.13)*size,bx=x+Math.cos(a)*r,bz=z+Math.sin(a)*r,h=rr(.22,.70)*size,w=rr(.009,.020)*size,bend=rr(.15,.45)*size;
          const side=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),lean=new THREE.Vector3(Math.sin(a)*bend,0,Math.cos(a)*bend);
          const levels=[0,.35,.72,1];
          for(let s=0;s<3;s++){
            const points=[];
            for(const [t,sign] of [[levels[s],-1],[levels[s],1],[levels[s+1],1],[levels[s],-1],[levels[s+1],1],[levels[s+1],-1]]){
              points.push(bx+lean.x*t*t+side.x*w*(1-t)*sign,y+h*t,bz+lean.z*t*t+side.z*w*(1-t)*sign);
              const c=new THREE.Color().setHSL(rr(.18,.25),rr(.16,.36),.15+t*.12);grassColors.push(c.r,c.g,c.b);
            }
            grassPositions.push(...points);
          }
        }
      }
      // Plants occupy soil pockets inland of the rocks. Density falls away in the
      // wave-washed strip, while the left foreground is full and richly layered.
      for(let i=0;i<210;i++){
        const z=i<130?rr(-35,39):rr(-112,-35),inland=rr(1.5,i<130?22:28),x=shoreEdge(z)-inland;
        if(isBuilding(x,z,1.65)||isApproach(x,z,.8))continue;
        const size=rr(.85,1.65)*(inland>14?1.12:1);
        shrub(x,plantingHeight(x,z)-.04,z,size,z>-35?28:18);
      }
      for(let i=0;i<70;i++){
        const z=rr(-25,31),x=shoreEdge(z)-rr(1.2,17);
        if(isBuilding(x,z,1.15)||isApproach(x,z,.7))continue;
        shrub(x,plantingHeight(x,z),z,rr(.50,.95),20);
      }
      // Dense, overlapping foreground thickets like the reference's green bank.
      // Individual irregular sprigs retain leaf detail at close inspection.
      for(let i=0;i<95;i++){
        const z=rr(12.4,35),x=shoreEdge(z)-rr(2.0,19);
        if(isBuilding(x,z,1.1)||isApproach(x,z,.9))continue;
        shrub(x,plantingHeight(x,z)-.08,z,rr(.85,1.65),28);
      }
      // Background greenery frames the cabin without growing into the camera.
      shrub(-21.5,landHeight(-21.5,0),0,1.8,40);
      shrub(-21.3,landHeight(-21.3,-5),-5,2.0,42);
      shrub(-18.5,landHeight(-18.5,-12),-12,2.2,46);
      for(let i=0;i<520;i++){
        const z=rr(-87,39),x=shoreEdge(z)-rr(.6,24);
        if(isBuilding(x,z,.6)||isApproach(x,z,.3))continue;
        grassClump(x,plantingHeight(x,z)-.035,z,rr(.5,1.1));
      }
      const landscapeLeafCount=leafItems.length;
      const leafCells=[];
      let canopyLeaves=null,foliageColors=null,qualityScale=1;
      const stemMaterial=new THREE.MeshStandardMaterial({color:'#635e3b',roughness:1});
      function sampleFoliageColors(){
        // Preserve the shared seeded draws at terrain creation and after each
        // planter. Only the final samples need conversion to rendered colors.
        const length=leafItems.length*3;
        if(!foliageColors||foliageColors.length<length)foliageColors=new Float64Array(Math.ceil(length*1.05));
        for(let i=0;i<leafItems.length;i++){
          foliageColors[i*3]=rr(.19,.27)+leafItems[i].tint;
          foliageColors[i*3+1]=rr(.20,.39);
          foliageColors[i*3+2]=rr(.17,.32);
        }
      }
      function foliageOrder(count){
        // Creation order follows adjacent shoots. Interleave each shoot and
        // crown across density buckets before counting instances from the front.
        const buckets=Array.from({length:100},()=>[]);
        for(let i=0;i<count;i++)buckets[Math.floor((i*.618033988749895%1)*buckets.length)].push(i);
        return buckets.flat();
      }
      // Below a few screen pixels, preserve a leaf's projected area and
      // midrib with just two faces. Hysteresis keeps the stand stable while
      // the viewer turns or stops near a change of detail.
      const simpleLeaf=new THREE.BufferGeometry();
      simpleLeaf.setAttribute('position',new THREE.Float32BufferAttribute([
        0,0,0,-.328,.487,-.045,0,1,.018,.328,.487,-.045],3));
      simpleLeaf.setIndex([0,1,2,0,2,3]);simpleLeaf.computeVertexNormals();
      function updateFoliage(eye){
        const limit=qualityScale===1?Infinity:qualityScale>.5?17:9;
        for(const cell of leafCells){
          if(cell.userData.planter)continue;
          const sphere=cell.boundingSphere;
          const distance=eye.distanceTo(sphere.center)-sphere.radius;
          const far=distance>limit+(cell.geometry===simpleLeaf?0:3);
          cell.geometry=far?simpleLeaf:leafGeo;
        }
      }
      function setQualityScale(scale){
        qualityScale=clamp(scale,0,1);
        for(const cell of leafCells)cell.count=Math.round(cell.instanceMatrix.count*(cell.userData.planter?1:qualityScale));
        if(canopyLeaves){
          const data=canopyLeaves.parent.userData;
          canopyLeaves.count=Math.round(data.leaves*qualityScale);
          data.activeLeaves=canopyLeaves.count;
          data.activeTriangles=data.triangles-(data.leaves-canopyLeaves.count)*canopyLeaves.geometry.index.count/3;
        }
      }
      function flushFoliage(){
        if(!foliageColors)return;
        // Spatial tiles let the camera and shadow frusta reject entire shrubs.
        // Always keep planter leaves, even in the lowest quality profile.
        const groups=new Map(),up=new THREE.Vector3(0,1,0),color=new THREE.Color();
        function assign(i,key){
          if(!groups.has(key))groups.set(key,[]);
          groups.get(key).push(i);
        }
        for(let i=landscapeLeafCount;i<leafItems.length;i++)assign(i,'pots');
        for(const i of foliageOrder(landscapeLeafCount)){
          const {x,z}=leafItems[i];
          const distant=z< -14||z>27||x< -31;
          if(distant&&i%3!==0)continue;
          assign(i,Math.floor(x/13)+','+Math.floor(z/13));
        }
        for(const [key,indices] of groups){
          const cell=new THREE.InstancedMesh(leafGeo,leafMat,indices.length);
          cell.name='coastal-shrub-leaves';
          cell.userData.planter=key==='pots';
          indices.forEach((source,i)=>{
            const p=leafItems[source],s=p.s*((p.z< -14||p.z>27||p.x< -31)?1.4:1);
            dummy.position.set(p.x,p.y,p.z);
            dummy.quaternion.setFromUnitVectors(up,p.dir);dummy.rotateY(p.twist);
            dummy.scale.set(s*(p.leafWidth||1),s,s);dummy.updateMatrix();cell.setMatrixAt(i,dummy.matrix);
            color.setHSL(foliageColors[source*3],foliageColors[source*3+1],foliageColors[source*3+2]);cell.setColorAt(i,color);
          });
          cell.castShadow=cell.receiveShadow=true;
          cell.computeBoundingSphere();scene.add(cell);leafCells.push(cell);
        }
        foliageColors=null;
        leafItems.length=0;
        for(const positions of stemPatches.values()){
          const geo=new THREE.BufferGeometry();
          geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
          geo.computeVertexNormals();
          const twigs=new THREE.Mesh(geo,stemMaterial);
          twigs.name='coastal-shrub-stems';twigs.userData.skipStaticBatch=true;
          twigs.castShadow=twigs.receiveShadow=true;scene.add(twigs);
        }
        stemPatches.clear();
        setQualityScale(qualityScale);
      }
      const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute(grassPositions,3));grassGeo.setAttribute('color',new THREE.Float32BufferAttribute(grassColors,3));grassGeo.computeVertexNormals();
      const grass=new THREE.Mesh(grassGeo,new THREE.MeshStandardMaterial({color:'#c5c79d',roughness:.97,side:THREE.DoubleSide,vertexColors:true}));grass.name='coastal-grass';grass.receiveShadow=true;scene.add(grass);
      sampleFoliageColors();
      // A second vegetation scale frames the house like the reference: crooked,
      // wind-shaped evergreen crowns over a broadleaf understory. Its private
      // seed and separate batches leave every existing rock, grass and planter
      // (including the shared random stream used by the cabin) unchanged.
      function addCoastalCanopy(){
        let canopySeed=650920;
        const random=()=>{canopySeed=(canopySeed*1664525+1013904223)>>>0;return canopySeed/4294967296;};
        const range=(a,b)=>a+(b-a)*random(),up=new THREE.Vector3(0,1,0);
        const canopy=new THREE.Group();canopy.name='coastal-layered-canopy';scene.add(canopy);
        const branches=[],leaves=[],counts={trees:0,understory:0,ferns:0},plantLayers=[];
        const safe=(x,z,padding=.48)=>!isBuilding(x,z,padding)&&!isApproach(x,z,padding);
        // All leaves are real cupped surfaces, not camera-facing sprites or
        // opaque canopy balls. The raised midrib catches small dusk highlights.
        const broadLeaf=new THREE.BufferGeometry();
        broadLeaf.setAttribute('position',new THREE.Float32BufferAttribute([
          0,0,0,-.37,.38,.026,-.32,.68,.038,0,1,.051,.32,.68,.038,.37,.38,.026,0,.54,.102
        ],3));
        broadLeaf.setIndex([6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]);
        broadLeaf.computeVertexNormals();
        broadLeaf.setAttribute('uv',new THREE.Float32BufferAttribute([
          .5,0, 0,.38, .068,.68, .5,1, .932,.68, 1,.38, .5,.54
        ],2));
        // A shared cutout and vein pattern soften the silhouette without
        // subdividing every leaf in the canopy.
        const blade=CoastalCraft.print(THREE,128,128,(g,w,h)=>{
          const gradient=g.createLinearGradient(0,0,0,h);
          gradient.addColorStop(0,'#fffdf4');gradient.addColorStop(.56,'#eeeedd');
          gradient.addColorStop(1,'#929582');
          g.fillStyle=gradient;g.beginPath();g.moveTo(64,1);
          for(const side of [-1,1])for(let i=0;i<=64;i++){
            const t=(side<0?i:64-i)/64;
            const edge=(.75+.39*t)*Math.pow(Math.sin(Math.PI*t),.77);
            g.lineTo(64+side*edge*(60.5+Math.sin(t*88)*1.6),127*t);
          }
          g.closePath();g.fill();g.clip();
          for(const side of [-1,1])for(let i=0;i<8;i++){
            const y=30+i*12;
            g.strokeStyle='#dce3ac2c';g.lineWidth=.77;g.beginPath();g.moveTo(64,y);
            g.quadraticCurveTo(64+side*27,y-6,64+side*66,y-49);g.stroke();
          }
          g.fillStyle='#fff6c773';g.fillRect(63.4,17,1.2,111);
        });
        const leafSurface=new THREE.MeshStandardMaterial({color:'#d5dbac',map:blade,alphaTest:.39,
          roughness:.72,metalness:0,side:THREE.DoubleSide});
        const bark=new THREE.MeshStandardMaterial({color:'#a59782',map:materials.wood.map,
          bumpMap:materials.wood.bumpMap,bumpScale:.009,roughness:.92});
        const bgeo=new THREE.CylinderGeometry(.58,1,1,7,1,false);
        function branch(a,b,radius){
          const length=a.distanceTo(b);if(length<.015)return;
          for(let i=0;i<6;i++){const p=a.clone().lerp(b,i/5);if(!safe(p.x,p.z,radius+.48))return;}
          branches.push({mid:a.clone().lerp(b,.5),direction:b.clone().sub(a).normalize(),length: length+radius*.55,radius});
        }
        function leaf(position,direction,length,width,tint=0){
          // A full leaf-length guard protects the glazing and circulation, not
          // merely a test of plant-root positions.
          if(!safe(position.x,position.z,length+.48))return;
          leaves.push({position,direction,length,width,roll:range(-Math.PI,Math.PI),hue:range(.225,.270)+tint,saturation:range(.28,.42),lightness:range(.20,.29)});
        }
        function leafyTwig(a,b,scale,phase,tint){
          branch(a,b,.008*scale);const axis=b.clone().sub(a).normalize();
          const side=new THREE.Vector3().crossVectors(axis,up).normalize();
          if(side.lengthSq()<.01)side.set(1,0,0);
          const across=new THREE.Vector3().crossVectors(axis,side).normalize();
          // Short arched, overlapping shoots fill each crown lobe in depth.
          // The old long, almost coplanar fans left bare branch spokes visible.
          for(let i=0;i<10;i++){
            const t=.08+i*.098,anchor=a.clone().lerp(b,t).addScaledVector(across,Math.sin(t*Math.PI)*.075*scale),angle=phase+i*2.39996;
            const outward=side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across,Math.sin(angle));
            for(let j=0;j<3;j++){
              const dir=outward.clone().multiplyScalar(j===0?1:-.75).addScaledVector(axis,.37+j*.18).add(new THREE.Vector3(range(-.22,.22),range(-.12,.25),range(-.22,.22))).normalize();
              const pos=anchor.clone().addScaledVector(outward,j===0?.03:-.025).addScaledVector(axis,j*.018);
              leaf(pos,dir,range(.18,.29)*scale,range(.88,1.15),tint);
            }
          }
          for(let i=0;i<12;i++){
            const a=phase+i*2.39996,dir=new THREE.Vector3(Math.cos(a),range(-.15,.55),Math.sin(a)).normalize();
            leaf(b.clone().add(new THREE.Vector3(range(-.13,.13),range(-.09,.15),range(-.13,.13)).multiplyScalar(scale)),dir,range(.18,.28)*scale,range(.88,1.15),tint-.012);
          }
        }
        function woodyPlant(x,z,height,spread,small=false,copper=false){
          const base=new THREE.Vector3(x,(small?plantingHeight(x,z):groundY(x,z))-.085,z),phase=range(0,6.283);
          const stems=small?2:3,scale=small?.70:1,firstLeaf=leaves.length,firstBranch=branches.length;
          const plantTint=range(-.016,.018),wind=new THREE.Vector3(.24,0,.12);
          for(let trunk=0;trunk<stems;trunk++){
            const angle=phase+trunk*2.39996+range(-.25,.25),leaderHeight=height*range(.80,1.0);
            const lean=new THREE.Vector3(Math.cos(angle)*spread*.29,0,Math.sin(angle)*spread*.29).add(wind),points=[base.clone()];
            for(let i=1;i<=4;i++){
              const t=i/4,p=base.clone().addScaledVector(lean,t*t).add(new THREE.Vector3(Math.sin(t*3.8+angle)*height*.035,leaderHeight*t*.77,Math.sin(t*4.4+angle)*height*.026));
              branch(points[i-1],p,(small?.034:.13)*(1-t*.58));points.push(p);
            }
            for(let limb=0;limb<(small?3:4);limb++){
              const a=angle+limb*1.71+range(-.46,.46),level=.40+limb*.13+range(-.025,.035);
              const root=base.clone().lerp(points[4],level/.77),reach=spread*range(.48,.84)*(1-limb*.065);
              const end=root.clone().add(new THREE.Vector3(Math.cos(a)*reach+.16,leaderHeight*range(.12,.23),Math.sin(a)*reach));
              branch(root,end,(small?.019:.055)*(1-limb*.08));
              for(let fork=0;fork<(small?2:3);fork++){
                const fa=a+range(-1.15,1.15),start=root.clone().lerp(end,.58+fork*.18);
                // Staggered lobes have distinct upper/lower surfaces, rather
                // than forming either one flat spray or a regular crown ball.
                const lift=(fork-1)*height*.047+range(.025,.09)*height;
                const tip=start.clone().add(new THREE.Vector3(Math.cos(fa)*spread*range(.18,.34),lift,Math.sin(fa)*spread*range(.18,.34)));
                branch(start,tip,small?.012:.024);
                for(let twig=0;twig<(small?2:3);twig++){
                  const ta=fa+(twig-1)*1.65+range(-.28,.28),rise=twig===1?range(.22,.43):range(-.19,.16);
                  const startTwig=tip.clone().add(new THREE.Vector3(Math.cos(ta)*.08,rise*.32,Math.sin(ta)*.08).multiplyScalar(scale));
                  const tipEnd=startTwig.clone().add(new THREE.Vector3(Math.cos(ta)*range(.30,.52)*scale,rise*scale,Math.sin(ta)*range(.30,.52)*scale));
                  leafyTwig(startTwig,tipEnd,scale*range(.92,1.07),phase+fork+twig,plantTint+(small?-.012:0));
                }
              }
            }
          }
          // A single tree keeps its copper leaves above the lower landing.
          if(copper){
            for(let i=firstLeaf;i<leaves.length;i++){
              const l=leaves[i];l.hue=.066+(l.hue-.25)*1.45;
              l.saturation=.81;l.lightness=.39+.073*Math.sin(i*13.5);
            }
          }
          if(!small)walk.pole(base.x,base.z,.22);
          counts[small?'understory':'trees']++;
          plantLayers.push({kind:small?'understory':'tree',root:base.toArray(),height,spread,firstSourceLeaf:firstLeaf,leaves:leaves.length-firstLeaf,branches:branches.length-firstBranch});
        }
        // The tall crowns remain landward of the house and do not occupy the
        // deck, the glass-side entry, or the open horizon beyond the tea table.
        for(const [x,z,h,s,copper]of[
          [-23.2,-2.8,7.9,2.30],[-22.0,-8.3,8.0,2.15],[-25.0,-13.6,6.7,2.55],
          [-28.4,-5.4,6.0,2.50],[-24.8,3.6,5.45,2.05],[-27.1,12.2,4.0,2.08,true],
          [-30.5,-14.5,5.8,2.65],[-25.5,-21.0,5.6,2.25]
        ])woodyPlant(x,z,h,s,false,copper);
        for(const [x,z,h,s]of[
          [-15.1,16.9,1.05,.95],[-19.0,18.1,1.08,1.10],[-17.2,22.9,1.12,1.08],[-16.07,24.92,.95,.82],
          [-21.5,11.7,1.55,1.15],[-23.0,4.2,1.80,1.25],[-20.1,-3.8,2.25,1.35],
          [-18.0,-7.0,1.75,1.20],[-22.9,-11.1,2.45,1.30]
        ])woodyPlant(x,z,h,s,true);
        // A few low arching fern fans bridge the soil/stone scale below the
        // shrubs. Paired pinnae follow curved rachises rather than radial stars.
        for(const [x,z]of[[-14.5,14.0],[-16.1,19.4],[-20.8,17.5],[-18.6,25.2],[-12.14,28.03],[-21.2,10.8],[-19.9,-4.1],[-16.0,-5.1],[-22.8,-5.6],[-23.4,1.7]]){
          const base=new THREE.Vector3(x,plantingHeight(x,z)+.02,z),phase=range(0,6.283);
          for(let f=0;f<8;f++){
            const a=phase+f*2.39996,length=range(.66,1.08),direction=new THREE.Vector3(Math.cos(a),0,Math.sin(a)),side=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));let prev=base;
            for(let j=1;j<=10;j++){
              const t=j/10,p=base.clone().addScaledVector(direction,t*length).add(new THREE.Vector3(0,Math.sin(t*Math.PI*.78)*length*.68,0));
              branch(prev,p,.004);prev=p;
              for(const sign of[-1,1])leaf(p.clone(),side.clone().multiplyScalar(sign).addScaledVector(direction,.42).add(new THREE.Vector3(0,.07,0)).normalize(),(.19*(1-t)+.045)*length,.43,-.016);
            }
          }
          counts.ferns++;
        }
        const transform=new THREE.Object3D(),color=new THREE.Color(),bounds=new THREE.Box3(),point=new THREE.Vector3();let exclusionIntrusions=0;
        function finishBatch(geometry,material,items,name,place,order){
          const batch=new THREE.InstancedMesh(geometry,material,items.length);batch.name=name;
          for(let i=0;i<items.length;i++){
            const p=items[order?order[i]:i];
            place(p);transform.updateMatrix();batch.setMatrixAt(i,transform.matrix);
            if(p.hue!==undefined){color.setHSL(p.hue,p.saturation,p.lightness);batch.setColorAt(i,color);}
            const vertices=geometry.attributes.position;
            for(let v=0;v<vertices.count;v++){
              point.fromBufferAttribute(vertices,v).applyMatrix4(transform.matrix);bounds.expandByPoint(point);
              if(!safe(point.x,point.z,.35))exclusionIntrusions++;
            }
          }
          batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();canopy.add(batch);
          return batch;
        }
        finishBatch(bgeo,bark,branches,'wind-shaped-evergreen-branches',p=>{
          transform.position.copy(p.mid);transform.quaternion.setFromUnitVectors(up,p.direction);transform.scale.set(p.radius,p.length,p.radius);
        });
        canopyLeaves=finishBatch(broadLeaf,leafSurface,leaves,'layered-evergreen-leaves',p=>{
          transform.position.copy(p.position);transform.quaternion.setFromUnitVectors(up,p.direction);transform.rotateY(p.roll);transform.scale.set(p.length*p.width,p.length,p.length);
        },foliageOrder(leaves.length));
        canopyLeaves.castShadow=false;
        canopy.userData={...counts,branches:branches.length,leaves:leaves.length,drawCalls:2,triangles:branches.length*bgeo.index.count/3+leaves.length*broadLeaf.index.count/3,
          bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},exclusionPadding:.35,exclusionIntrusions,plantLayers};
        scene.userData.coastalVegetation=canopy.userData;
      }
      addCoastalCanopy();
      // Near-coast details deliberately use their own seed. Adding a shell or log
      // never reshuffles the existing shrubs, furniture or scene construction.
      function addShoreDetails(){
        let detailSeed=802731;
        const random=()=>{detailSeed=(detailSeed*1664525+1013904223)>>>0;return detailSeed/4294967296;};
        const range=(a,b)=>a+(b-a)*random(),up=new THREE.Vector3(0,1,0);
        const details=new THREE.Group();details.name='coastal-shore-details';scene.add(details);
        const counts={driftwood:0,gravel:0,barnacles:0,shells:0,seaweedTufts:0,wetPatches:0};
        const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),instanceMatrix=new THREE.Matrix4(),normalMatrix=new THREE.Matrix3();
        // The downward rays need only intersect nearby fragments. A per-instance
        // bounding box avoids testing every rock for each grain of gravel.
        const surfaces=[];
        for(const batch of rockMeshes){
          batch.updateMatrixWorld(true);
          const {geometry,material}=batch;
          if(!geometry.boundingBox)geometry.computeBoundingBox();
          for(let i=0;i<batch.count;i++){
            batch.getMatrixAt(i,instanceMatrix);instanceMatrix.premultiply(batch.matrixWorld);
            const bounds=geometry.boundingBox.clone().applyMatrix4(instanceMatrix);
            const fragment=new THREE.Mesh(geometry,material);
            fragment.matrixWorld.copy(instanceMatrix);
            surfaces.push({bounds,fragment});
          }
        }
        const excluded=(x,z,padding=.3)=>isBuilding(x,z,padding)||isApproach(x,z,padding);
        function surface(x,z){
          if(excluded(x,z))return null;
          ray.set(new THREE.Vector3(x,16,z),down);
          const nearby=[];
          for(const {bounds:{min,max},fragment} of surfaces)
            if(x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z)nearby.push(fragment);
          const hits=ray.intersectObjects(nearby,false);
          if(!hits.length)return null;const hit=hits[0];
          normalMatrix.getNormalMatrix(hit.object.matrixWorld);
          const normal=hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
          return {point:hit.point.clone(),normal};
        }
        function instanceBatch(geometry,material,items,name){
          if(!items.length){geometry.dispose();return;}
          const batch=new THREE.InstancedMesh(geometry,material,items.length);batch.name=name;
          const transform=new THREE.Object3D(),color=new THREE.Color();
          items.forEach((p,i)=>{
            transform.position.copy(p.position);transform.quaternion.setFromUnitVectors(up,p.normal||up);transform.rotateY(p.angle||0);transform.scale.copy(p.scale);transform.updateMatrix();batch.setMatrixAt(i,transform.matrix);
            if(p.color){color.set(p.color);batch.setColorAt(i,color);}
          });
          batch.receiveShadow=true;batch.castShadow=false;batch.computeBoundingSphere();details.add(batch);
        }
        // Gravel collects in uneven pockets rather than an evenly scattered layer.
        const pebbles=[];
        for(let pocket=0;pocket<10;pocket++){
          const z=range(10.7,24),x=shoreEdge(z)+range(-1.4,.9),center=surface(x,z);if(!center)continue;
          const a=range(0,6.283),length=range(.30,.80),width=range(.12,.27);
          for(let i=0;i<38;i++){
            const u=range(-1,1)*length,v=range(-1,1)*width,px=x+Math.cos(a)*u-Math.sin(a)*v,pz=z+Math.sin(a)*u+Math.cos(a)*v,hit=surface(px,pz);
            if(!hit||Math.abs(hit.point.y-center.point.y)>.22||hit.normal.y<.50)continue;
            const sizeSample=random(),s=sizeSample<.90?.006+sizeSample/.90*.010:.020+(sizeSample-.90)/.10*.007;
            const shade=range(.13,.24),color=new THREE.Color(shade*1.04,shade,shade*.89);
            pebbles.push({position:hit.point.clone().addScaledVector(hit.normal,s*.32),normal:hit.normal,angle:range(0,6.283),scale:new THREE.Vector3(s*range(.8,1.5),s*.45,s*range(.8,1.2)),color});
          }
        }
        counts.gravel=pebbles.length;
        instanceBatch(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#b8b1a4',roughness:.86}),pebbles,'gravel-pockets');

        // Pale salt-weathered driftwood, with bent limbs, tapered broken ends and
        // longitudinal grain. Three isolated pieces leave the coastline readable.
        const pixels=new Uint8Array(128*512*4);
        for(let y=0;y<512;y++)for(let x=0;x<128;x++){
          const grain=Math.sin(x*.72+Math.sin(y*.013)*1.3)+Math.sin(x*2.16+Math.sin(y*.021)*.7)*.38;
          const fine=(hash3(x,y,18)-.5)*10,value=154+grain*19+fine,index=(y*128+x)*4;
          pixels[index]=value;pixels[index+1]=value*.97;pixels[index+2]=value*.86;pixels[index+3]=255;
        }
        const woodTexture=new THREE.DataTexture(pixels,128,512,THREE.RGBAFormat);woodTexture.needsUpdate=true;woodTexture.colorSpace=THREE.SRGBColorSpace;woodTexture.wrapS=woodTexture.wrapT=THREE.RepeatWrapping;woodTexture.magFilter=THREE.LinearFilter;woodTexture.minFilter=THREE.LinearMipmapLinearFilter;woodTexture.generateMipmaps=true;
        const wood=new THREE.MeshStandardMaterial({color:'#e0d7be',map:woodTexture,bumpMap:woodTexture,bumpScale:.015,roughness:.94});
        const brokenWood=new THREE.MeshStandardMaterial({color:'#a7a08b',roughness:1});
        function washedBranch(a,b,radius){
          const direction=b.clone().sub(a),length=direction.length(),g=new THREE.CylinderGeometry(radius*.47,radius,length,9,7,true),p=g.attributes.position;
          for(let i=0;i<p.count;i++){
            const t=p.getY(i)/length+.5,offset=Math.sin(t*Math.PI)*radius*.70,ragged=1+.09*Math.sin(t*23+p.getX(i)*37);
            p.setXYZ(i,p.getX(i)*ragged+offset,p.getY(i),p.getZ(i)*ragged+Math.sin(t*4)*radius*.23);
          }
          g.computeVertexNormals();const m=new THREE.Mesh(g,wood);m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(up,direction.normalize());m.castShadow=true;m.receiveShadow=true;details.add(m);
          for(const [position,r]of[[a,radius],[b,radius*.47]]){
            const end=new THREE.Mesh(new THREE.CircleGeometry(r,9),brokenWood);end.position.copy(position).addScaledVector(direction,position===a?-.001:.001);end.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),position===a?direction.clone().negate():direction);details.add(end);
          }
        }
        // A branch rests on two high points bracketing its centre of mass.
        // Among feasible pitches take the one with the lowest supported centre.
        for(const [z,offset,angle,length,radius,limbs] of [
          [13.62,-.4,1.14,1.16,.057,1],[18.66,.46,-.39,1.72,.087,3],[-17.5,-.68,1.72,1.51,.074,2]
        ]){
          let best=null,score=Infinity;
          const dx=Math.cos(angle),dz=Math.sin(angle);
          for(let k=0;k<46;k++){
            const pz=z+range(-1.8,1.8),px=shoreEdge(pz)+offset+range(-1.4,1.4);
            if(excluded(px,pz,length*.64))continue;
            const samples=[];
            for(let j=0;j<=10;j++){
              const d=(j*.1-.5)*length,hit=surface(px+d*dx,pz+d*dz);
              if(hit)samples.push({d,h:hit.point.y+radius*(.94-.049*j)});
            }
            if(samples.length<7||samples[0].d>-.24||samples[samples.length-1].d<.24)continue;
            let lowest=Infinity,pitch=0;
            for(let step=-26;step<=26;step++){
              const m=step*.022;
              let y=-Infinity;
              for(const s of samples)y=Math.max(y,s.h-m*s.d);
              if(y<lowest){lowest=y;pitch=m;}
            }
            if(lowest<.17||lowest>1.23||Math.abs(pitch)>.55)continue;
            const gap=samples.reduce((acc,s)=>acc+Math.abs(lowest+pitch*s.d-s.h),0)/samples.length;
            const fit=gap+.03*Math.abs(pz-z)+.017*Math.abs(px-shoreEdge(pz)-offset);
            if(fit<score){score=fit;best={px,pz,lowest,pitch};}
          }
          if(!best)continue;
          const {px,pz,lowest,pitch}=best;
          const middle=new THREE.Vector3(px,lowest,pz),direction=new THREE.Vector3(dx,pitch,dz);
          const a=middle.clone().addScaledVector(direction,-length*.5),b=middle.clone().addScaledVector(direction,length*.5);
          washedBranch(a,b,radius);
          for(let j=0;j<=10;j++){
            const p=a.clone().lerp(b,j*.1);
            shoreField.shelter(p.x,p.z,.22,.81);
          }
          for(let limb=0;limb<limbs;limb++){
            const root=a.clone().lerp(b,.15+limb*.25+range(0,.11)),side=limb%2?1:-1;
            const reach=range(.09,.31)*side,run=range(.10,.32);
            const end=root.clone().add(new THREE.Vector3(-dz*reach+dx*run,range(.08,.18)+pitch*run,dx*reach+dz*run));
            washedBranch(root,end,radius*range(.25,.48));
          }
          counts.driftwood++;
        }

        // Barnacles and a few ridged clam halves follow low rock surfaces. Colonies
        // have gaps and mixed shell colors, avoiding bright uniform polka dots.
        const barnacles=[],shells=[],colonyCenters=[];
        for(let attempt=0;attempt<100&&colonyCenters.length<18;attempt++){
          const z=range(-20,25),x=shoreEdge(z)+range(.55,6),hit=surface(x,z);
          if(!hit||hit.point.y<-.02||hit.point.y>.78||hit.normal.y<.40)continue;
          if(colonyCenters.some(p=>p.distanceTo(hit.point)<.8))continue;colonyCenters.push(hit.point);
          const colonyCount=Math.floor(range(12,25));
          for(let i=0;i<colonyCount;i++){
            const a=range(0,6.283),r=Math.sqrt(random())*range(.12,.24),near=surface(x+Math.cos(a)*r,z+Math.sin(a)*r);
            if(!near||Math.abs(near.point.y-hit.point.y)>.16)continue;
            const size=range(.014,.031),shade=range(.32,.51),color=new THREE.Color(shade*1.05,shade,shade*.87);
            barnacles.push({position:near.point.clone().addScaledVector(near.normal,.003),normal:near.normal,angle:range(0,6.283),scale:new THREE.Vector3(size,size*range(.65,1.2),size),color});
          }
          if(random()>.35){
            const s=range(.045,.072);shells.push({position:hit.point.clone().addScaledVector(hit.normal,.008),normal:hit.normal,angle:range(0,6.283),scale:new THREE.Vector3(s,s,s*.85),color:new THREE.Color('#9c9685')});
          }
        }
        const barnacleProfile=[[1,0],[.91,.24],[.64,.54],[.43,.59],[.34,.53],[.43,.36],[.54,.28]].map(p=>new THREE.Vector2(...p));
        instanceBatch(new THREE.LatheGeometry(barnacleProfile,7),new THREE.MeshStandardMaterial({color:'#dbd7cb',roughness:.92,side:THREE.DoubleSide}),barnacles,'waterline-barnacles');
        counts.barnacles=barnacles.length;
        const shellGeo=new THREE.SphereGeometry(1,12,5,0,Math.PI*2,0,Math.PI/2),sp=shellGeo.attributes.position;
        for(let i=0;i<sp.count;i++){const x=sp.getX(i),z=sp.getZ(i),a=Math.atan2(z,x),rib=1+Math.cos(a*12)*.055;sp.setXYZ(i,x*rib,sp.getY(i)*.24,z*rib);}
        shellGeo.computeVertexNormals();instanceBatch(shellGeo,new THREE.MeshStandardMaterial({color:'#cfc7b4',roughness:.80,side:THREE.DoubleSide}),shells,'scattered-clam-shells');counts.shells=shells.length;

        // Short wet ribbons cling to intertidal faces; broad curled strips differ
        // visibly from the upright inland grasses without changing the silhouette.
        const weedVertices=[],weedColors=[];
        for(let attempt=0;attempt<140&&counts.seaweedTufts<32;attempt++){
          const z=range(-22,26),x=shoreEdge(z)+range(.1,4.5),hit=surface(x,z);if(!hit||hit.point.y<-.02||hit.point.y>.63||hit.normal.y<.35)continue;
          const tangent=new THREE.Vector3().crossVectors(hit.normal,Math.abs(hit.normal.z)>.8?new THREE.Vector3(1,0,0):new THREE.Vector3(0,0,1)).normalize(),bitangent=new THREE.Vector3().crossVectors(hit.normal,tangent);
          for(let blade=0;blade<6;blade++){
            const angle=range(0,6.283),length=range(.18,.38),width=range(.012,.026),dir=tangent.clone().multiplyScalar(Math.cos(angle)).addScaledVector(bitangent,Math.sin(angle)),side=new THREE.Vector3().crossVectors(hit.normal,dir);
            const point=(t,sign)=>hit.point.clone().addScaledVector(hit.normal,.009+Math.sin(t*Math.PI)*.075+t*.014).addScaledVector(dir,t*length).addScaledVector(side,Math.sin(t*5.2)*.035+sign*width*Math.sin(t*Math.PI*.92));
            for(let segment=0;segment<4;segment++){
              const a=segment/4,b=(segment+1)/4;
              for(const p of[point(a,-1),point(a,1),point(b,1),point(a,-1),point(b,1),point(b,-1)]){weedVertices.push(p.x,p.y,p.z);const shade=range(.12,.20);weedColors.push(shade*.80,shade,shade*.53);}
            }
          }
          counts.seaweedTufts++;
        }
        const weedsGeo=new THREE.BufferGeometry();weedsGeo.setAttribute('position',new THREE.Float32BufferAttribute(weedVertices,3));weedsGeo.setAttribute('color',new THREE.Float32BufferAttribute(weedColors,3));weedsGeo.computeVertexNormals();
        const weeds=new THREE.Mesh(weedsGeo,new THREE.MeshStandardMaterial({color:'#98996c',roughness:.39,side:THREE.DoubleSide,vertexColors:true}));weeds.name='wet-seaweed-ribbons';weeds.receiveShadow=true;details.add(weeds);

        // A few thin, irregular films sit on genuinely flat depressions only.
        // Rejecting sloping/uneven candidates prevents floating blue puddles.
        const wetMaterial=new THREE.MeshPhysicalMaterial({color:'#2a3431',roughness:.12,metalness:.08,clearcoat:1,clearcoatRoughness:.07});
        for(let attempt=0;attempt<140&&counts.wetPatches<3;attempt++){
          const z=range(10.5,23),x=shoreEdge(z)+range(-.4,2),hit=surface(x,z);if(!hit||hit.point.y<.08||hit.point.y>1.1||hit.normal.y<.96)continue;
          const radius=range(.16,.30),vertices=[hit.point.x,hit.point.y+.007,hit.point.z],indices=[];let safe=true;
          for(let i=0;i<16;i++){
            const a=i/16*Math.PI*2,r=radius*range(.79,1.15),near=surface(x+Math.cos(a)*r,z+Math.sin(a)*r);
            if(!near||Math.abs(near.point.y-hit.point.y)>.018){safe=false;break;}vertices.push(near.point.x,near.point.y+.008,near.point.z);indices.push(0,(i+1)%16+1,i+1);
          }
          if(!safe)continue;const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
          const wet=new THREE.Mesh(geometry,wetMaterial);wet.name='small-tide-film';wet.receiveShadow=true;details.add(wet);counts.wetPatches++;
        }
        // The short spur ends over an intertidal inlet. Fit each arm to
        // its own patch of wet stone so that it follows the local slope.
        const stars=[],starColors=[],starIndices=[];
        function seaStar(x,z,size,yaw,hue){
          const center=surface(x,z);
          if(!center||center.normal.y<.73||center.point.y<-.095)return;
          const tone=new THREE.Color(hue);
          const arms=[];
          for(let i=0;i<5;i++){
            const a=yaw+i*Math.PI*.4;
            const run=size*range(.82,1.04),bend=range(-.18,.18);
            const rows=[];
            for(let j=0;j<=9;j++){
              const t=j/9,reach=run*(.216+.784*t);
              const phi=a+bend*t*t;
              const cx=x+Math.cos(phi)*reach,cz=z+Math.sin(phi)*reach;
              const foot=surface(cx,cz);
              if(!foot||Math.abs(foot.point.y-center.point.y)>size*.92)return;
              const width=size*(.157-.098*t)*Math.sqrt(1-t**6);
              const cross=new THREE.Vector3(-Math.sin(phi),0,Math.cos(phi));
              const axis=cross.addScaledVector(foot.normal,-cross.dot(foot.normal)).normalize();
              rows.push({foot,axis,width});
            }
            arms.push(rows);
          }
          const vertex=(p,k)=>{
            stars.push(...p.toArray());
            starColors.push(tone.r*k,tone.g*k,tone.b*k);
            return stars.length/3-1;
          };
          const mid=vertex(center.point.clone().addScaledVector(center.normal,size*.203),1.08);
          const bases=[];
          let first,previous;
          for(const rows of arms){
            bases.push(stars.length/3);
            for(const [j,{foot,axis,width}] of rows.entries()){
              for(let k=-3;k<=3;k++){
                const q=foot.point.clone().addScaledVector(axis,width*k/3);
                const arch=Math.sqrt(1-k*k/9);
                q.addScaledVector(foot.normal,Math.max(.004,width*.89*arch)-size*.013);
                const id=vertex(q,(k===0?1.28:.66+.4*arch)*range(.83,1.23));
                if(j===0){
                  if(previous!==undefined)starIndices.push(mid,previous,id);
                  else first=id;
                  previous=id;
                }else if(k!==-3)starIndices.push(id-8,id-7,id-1,id-7,id,id-1);
              }
            }
          }
          // Round the gaps between adjacent arms with one more row.
          for(const [i,base] of bases.entries()){
            const next=bases[(i+1)%bases.length];
            starIndices.push(base+6,base+13,next,next,base+13,next+7);
          }
          starIndices.push(mid,previous,first);
          counts.seaStars++;
        }
        counts.seaStars=0;
        seaStar(-5.57,-5.82,.215,.47,'#ec8947');
        seaStar(-6.51,-6.09,.149,1.01,'#ce6540');
        if(stars.length){
          const geo=new THREE.BufferGeometry();
          geo.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));
          geo.setAttribute('color',new THREE.Float32BufferAttribute(starColors,3));
          geo.setIndex(starIndices);geo.computeVertexNormals();
          const starMesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({
            vertexColors:true,side:THREE.DoubleSide,roughness:.57
          }));
          starMesh.name='Ochre sea stars';starMesh.receiveShadow=true;details.add(starMesh);
        }
        // Small paired blue shells gather in crevices above low water.
        const mussels=[],shellProfile=new THREE.SphereGeometry(1,8,5);
        const shellPos=shellProfile.attributes.position;
        for(let i=0;i<shellPos.count;i++){
          const z=shellPos.getZ(i);
          shellPos.setX(i,shellPos.getX(i)*(.84+.31*z));
          shellPos.setY(i,shellPos.getY(i)+.23*z);
        }
        shellProfile.computeVertexNormals();
        for(const [cx,cz,a] of [[-6.85,-6.17,1.17],[-5.11,-5.66,.24],[-6.37,-4.03,2.3],[-4.89,-4.59,1.46],[-6.01,-6.33,-.76]]){
          for(let j=0;j<36;j++){
            const angle=j*2.4,rad=.043*Math.sqrt(j);
            const hit=surface(cx+rad*Math.cos(angle),cz+.64*rad*Math.sin(angle));
            if(!hit||hit.normal.y<.58||hit.point.y<-.10||hit.point.y>.43)continue;
            const size=range(.034,.082);
            const color=new THREE.Color('#202331').lerp(new THREE.Color('#555461'),range(.08,.88));
            mussels.push({position:hit.point.clone().addScaledVector(hit.normal,size*.139),
              normal:hit.normal,scale:new THREE.Vector3(size*.48,size*.41,size),angle:a+range(-.86,.86),color});
          }
        }
        instanceBatch(shellProfile,new THREE.MeshStandardMaterial({roughness:.28}),mussels,'Tidal mussel beds');
        counts.mussels=mussels.length;
        let triangles=0;details.traverse(m=>{if(m.isMesh)triangles+=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)*(m.isInstancedMesh?m.count:1)/3;});
        details.userData={...counts,triangles};
      }
      addShoreDetails();
      function addPlanterFoliage(x,y,z,size=1){
        shrub(x,y,z,size*1.12,36);sampleFoliageColors();
      }
      return {inlet,shoreField,shoreEdge,landHeight,groundY,walk,plantingHeight,addPlanterFoliage,flushFoliage,setQualityScale,updateFoliage};
    }
  };
})();
