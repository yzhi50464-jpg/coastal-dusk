/* Dusk-painted rock faces and salt-wind conifers. Tree positions are fixed
   in world space so views through the glass and over the roof agree. */
(() => {
  'use strict';
  function tintRidge({THREE,geo,noise2,distant}) {
    const {position,normal,color}=geo.attributes;
    const {smoothstep,clamp}=THREE.MathUtils;
    const shade=new THREE.Color(),temp=new THREE.Color();
    const lower=new THREE.Color(distant?'#9d788e':'#49455d');
    const high=new THREE.Color(distant?'#64557c':'#374156');
    const rock=new THREE.Color(distant?'#e4a295':'#946f7c');
    const wood=new THREE.Color('#354c4d');
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),z=position.getZ(i),y=position.getY(i);
      const weight=smoothstep(-x,distant?20:1,distant?114:45);
      if(!weight)continue;
      const fold=noise2(x*.084+z*.023,z*.117-y*.026);
      const stone=noise2(x*.28,z*.15),rise=normal.getY(i);
      const light=clamp(.18+.5*normal.getX(i)+.19*rise-.16*normal.getZ(i)+.24*(fold-.5),0,1);
      const ledge=smoothstep(1-rise+stone*.32,.22,.84);
      const height=smoothstep(y,distant?28:5,distant?93:36);
      shade.copy(lower).lerp(high,height);
      if(!distant)shade.lerp(wood,smoothstep(fold,.15,.87)*.71*(1-ledge));
      const facing=smoothstep(light,.43,.89);
      shade.lerp(rock,facing*(.045+.46*ledge)*height);
      shade.multiplyScalar((distant?.78:.54)+light*.23+.28*fold+.19*stone);
      temp.fromBufferAttribute(color,i).lerp(shade,weight);
      color.setXYZ(i,temp.r,temp.g,temp.b);
    }
  }

  // Reuse the weathered cliff texture at two scales. The striations follow
  // the direction of the fold. Twilight catches the east-facing upper lips,
  // while the saddle between the two ridges holds a thin bank of haze.
  function shadeRock(shader,texture){
    shader.uniforms.uRidgeStone={value:texture};
    shader.fragmentShader='uniform sampler2D uRidgeStone;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float villageSlope=(1.-smoothstep(146.,210.,-ridgePoint.z))*(1.-smoothstep(5.,19.,ridgePoint.y));
      float ridgeWeight=max(smoothstep(16.,72.,-ridgePoint.x),villageSlope*.59);
      if(ridgeWeight>0.){
        float farBank=smoothstep(243.,282.,-ridgePoint.z);
        float height=ridgePoint.y/mix(41.,94.,farBank);
        vec2 q=vec2(ridgePoint.x+.42*ridgePoint.y,ridgePoint.z*.63+ridgePoint.y*(.55-1.31*villageSlope));
        float cut=texture2D(uRidgeStone,q*.036).r;
        float scree=texture2D(uRidgeStone,q*.13+vec2(cut*.21,0.)).g;
        float rock=clamp((cut*.73+scree*.45)*3.4,0.,1.);
        float rim=smoothstep(.31,.92,normalize(hillNormal).x+rock*.57)*smoothstep(.39,.92,height);
        vec3 dry=vColor.rgb*(.81+rock*.32);
        float bank=(1.-smoothstep(1.1,5.8,ridgePoint.y+rock))*villageSlope;
        dry=mix(dry,vec3(.047,.043,.040)*(.41+1.21*rock),bank);
        dry*=mix(1.,.34+.31*rock,villageSlope);
        dry+=vec3(.114,.050,.027)*rim*(.29+rock*.88);
        float veil=1.-smoothstep(.17,.78,height+.10*(rock-.5));
        float drift=.72+.18*sin(q.x*.11+ridgePoint.z*.023)+.1*cos(q.x*.19);
        vec3 haze=mix(vec3(.13,.106,.174),vec3(.335,.19,.226),farBank);
        dry=mix(dry,haze,veil*drift*mix(.21,.44,farBank)*(1.-.77*villageSlope));
        vec3 light=mix(vec3(.84,.84,.89),vec3(.075,.117,.21),uCoastNight);
        outgoingLight=mix(outgoingLight,dry*light,.83*ridgeWeight);
      }
      #include <opaque_fragment>`);
  }

  // Each of the four silhouettes is grown from separate drooping boughs.
  // Keeping the twigs in one mipmapped atlas preserves the fine skyline
  // without thousands of little meshes or a new image dependency.
  function pineAtlas(THREE,rand){
    const canvas=document.createElement('canvas');
    canvas.width=2048;canvas.height=1024;
    const ctx=canvas.getContext('2d');
    for(let k=0;k<4;k++){
      ctx.save();ctx.translate(k*512,0);ctx.beginPath();ctx.rect(4,4,504,1016);ctx.clip();
      const lean=rand(-11,11);
      const axis=t=>258+lean*(1-t)**2+6*Math.sin(t*8+k);
      function sprig(a,b,c,d,w,tint){
        ctx.beginPath();ctx.moveTo(a,b-w);ctx.lineTo(c,d);ctx.lineTo(a,b+w);
        ctx.fillStyle=tint;ctx.fill();
      }
      const bark='#77685f';
      ctx.beginPath();ctx.moveTo(axis(1)-10,1024);ctx.lineTo(axis(.38)-4,390);
      ctx.lineTo(axis(.0),6);ctx.lineTo(axis(.38)+4,390);ctx.lineTo(axis(1)+12,1024);
      ctx.fillStyle=bark;ctx.fill();
      const tail=[.91,.82,.94,.76][k];
      for(let j=28;j>=0;j--){
        const t=(j+rand(.3,.87))/29*tail;
        const slope=rand(-.03,.32)+t*.44+.22*Math.sin(t*18+k);
        for(const side of [-1,1]){
          if(rand(0,1)<.09+Math.max(t-.58,0)*.91)continue;
          const root=axis(t),y=35+t*947;
          const length=(3+232*Math.pow(t,.89))*(1+.16*Math.sin(t*28+k))*rand(.55,1.16);
          const luma=rand(79,167)+29*(1-t);
          const point=u=>[root+side*length*u,y+length*u*(slope+.19*(1-u))+Math.sin(u*8+j)*3];
          let last=[root,y];
          const count=Math.ceil(length*.19)+5;
          for(let i=1;i<=count;i++){
            const u=i/count,p=point(u);
            const l=Math.min(249,Math.round(luma+rand(-23,18)+u*27));
            const tint='rgb('+l+','+l+','+l+')';
            sprig(...last,...p,4.5*(1-u)+2,tint);
            for(const sign of [-1,1]){
              const s=rand(5,33)*(.24+1.33*t)*(1.4-.81*u);
              const endX=p[0]+side*rand(.12,.97)*s,endY=p[1]+s*(sign+.18);
              sprig(...p,endX,endY,s*.21+2,tint);
              for(let h=0;h<4;h++){
                const f=h*.19;
                sprig(p[0]+(endX-p[0])*f,p[1]+(endY-p[1])*f,
                  endX+rand(-6,12)*side,endY+rand(-7,8),rand(1.4,3.7),tint);
              }
            }
            last=p;
          }
        }
      }
      // A slender leader prevents the mipmapped tips from ending in a cap.
      const crown=axis(0);
      sprig(crown,57,crown-3,3,5,bark);
      for(const dir of [-1,1])for(let i=0;i<4;i++){
        sprig(crown,14+9*i,crown+dir*(4+4*i),15+i*11,3.9,'#838e88');
      }
      ctx.restore();
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.minFilter=THREE.LinearMipmapLinearFilter;
    return texture;
  }

  // Shared by the stair builder and the foliage exclusion tests.
  const site={x:-30.65,y:6.71,z:3.30,yaw:1.28,halfDepth:2.19};
  function steps(THREE){
    const door=new THREE.Vector3(site.x+(site.halfDepth+.06)*Math.sin(site.yaw),
      site.y,site.z+(site.halfDepth+.06)*Math.cos(site.yaw));
    return new THREE.CatmullRomCurve3([door,...[
      [-27.1,5.98,4.43],[-26.15,5.43,5.32],[-26.10,5.05,6.79],
      [-26.45,4.94,8.08],[-25.83,4.70,9.32],[-24.24,4.01,10.22],
      [-22.42,3.11,10.56],[-21.12,3.04,10.24],[-20.09,3.06,9.29]
    ].map(a=>new THREE.Vector3(...a))]);
  }
  // The reverse view looks up a shallow valley. Extend the inland edge of
  // the terrain into two distinct watersheds, with the higher crest further
  // away. Both are real surfaces so the saddle shifts when orbiting.
  function inlandRanges(THREE,scene,groundY,noise2,night,rock){
    const {smoothstep,lerp}=THREE.MathUtils;
    const positions=[],colors=[],indices=[];
    for(const far of [false,true]){
      const steps=far?34:30,sections=far?450:360;
      const offset=positions.length/3;
      const shadow=new THREE.Color(far?'#725e79':'#39415a');
      const sun=new THREE.Color(far?'#b58689':'#8b6d75');
      const haze=new THREE.Color(far?'#ad8398':'#8e7689'),foot=new THREE.Color(.035,.052,.085);
      const c=new THREE.Color();
      for(let j=0;j<=sections;j++){
        const v=j/sections,z=far?lerp(-315,404,v):lerp(-177,165,v);
        const head=v+.013*(noise2(z*.08,1)-.5);
        const taper=smoothstep(v,0,.22)*(1-smoothstep(head,far?.46:.66,far?.61:.79));
        const crest=far?37.3+10.1*Math.cos(z*.022+1.33)+7.4*Math.cos(z*.061-1.7):
          17.6+4.1*Math.sin(z*.058+.31)+3.4*Math.cos(z*.103-1.61);
        const toe=groundY(-74,z);
        for(let i=0;i<=steps;i++){
          const u=i/steps;
          const x=far?-167-297*u:-74-134*u;
          const ridge=Math.sin(Math.PI*(u+.074*Math.sin(z*.057+u*5)*Math.sin(Math.PI*u)));
          const q=z+x*.32+8*noise2(x*.046,z*.044);
          const broad=noise2(q*.053,x*.032);
          const chips=noise2(q*.31,x*.17);
          const folds=.64+.36*broad+.22*noise2(q*.111,x*.132)+.10*chips+
            .048*noise2(z*.95,x*.52);
          // Sink the foothills into the sea before the contour goes flat.
          // Small coves break up the edge seen from above the headland.
          let y=-.55+crest*Math.pow(Math.max(0,ridge),.85)*taper*folds;
          y-=(1-taper)*(far?6.8:3.6)*(.57+broad+chips*.38);
          if(!far)y=lerp(toe,y,smoothstep(u,0,.32));
          positions.push(x,y,z);
          const face=smoothstep(.17,.83,noise2(q*.057-.27,x*.034)+.16*chips);
          c.copy(shadow).lerp(sun,(.11+.48*face)*smoothstep(y,far?20:10,far?50:24));
          c.multiplyScalar(.71+.16*broad+.12*chips+.07*face);
          c.lerp(haze,(far?.29:.21)*(1-smoothstep(y,1,far?52:22))*(.58+.42*broad));
          c.lerp(foot,(1-smoothstep(y,0,far?16:7))*.82);
          c.multiplyScalar(.63+.37*smoothstep(y,-1,far?11:5));
          colors.push(c.r,c.g,c.b);
          if(i&&j){
            const k=offset+j*(steps+1)+i;
            indices.push(k-steps-2,k-steps-1,k-1,k-1,k-steps-1,k);
          }
        }
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const mat=new THREE.MeshBasicMaterial({vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uInlandNight=night;
      shader.uniforms.uRock={value:rock};
      shader.vertexShader='varying vec4 vSlope;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vSlope=vec4(position,dot(normal,normalize(vec3(.63,.16,-.76))));`);
      shader.fragmentShader='uniform sampler2D uRock;uniform float uInlandNight;varying vec4 vSlope;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 q=vSlope.zy+vec2(.26,.27)*vSlope.x;
        float shale=texture2D(uRock,q*.036).r+texture2D(uRock,q*.131).g*.39;
        float falloff=smoothstep(6.,27.,vSlope.y)*(1.-smoothstep(145.,315.,-vSlope.x)*.55);
        float lit=smoothstep(-.25,.69,vSlope.w+shale*.25);
        diffuseColor.rgb*=mix(vec3(.78,.83,.92),vec3(1.23,1.13,1.06),lit);
        diffuseColor.rgb*=1.+falloff*clamp(shale*1.21-.34,-.31,.37);
        diffuseColor.rgb*=mix(vec3(.88,.88,.96),vec3(.07,.12,.24),uInlandNight);`);
    };
    mat.customProgramCacheKey=()=> 'inland-haze';
    const range=new THREE.Mesh(geo,mat);
    range.name='Cove | folded inland ranges';scene.add(range);
  }

  // Near the walker the flat silhouette gives way to a tapered trunk and
  // individual whorls. One small texture supplies bark and a spray of needles.
  function closePines(THREE,scene,trees,night){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
    const ctx=canvas.getContext('2d');
    let seed=28571;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const grey=g=>'rgb('+g+','+g+','+g+')';
    ctx.lineCap='round';
    function twig(x,y,tx,ty,w,c){
      ctx.strokeStyle=grey(c);ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
    }
    ctx.fillStyle='#b0b0b0';ctx.fillRect(452,0,60,256);
    for(let i=0;i<190;i++){
      const x=452+random()*59,y=random()*280;
      twig(x,y,x+random()*3-1.5,y-11-random()*56,1+random()*2,75+154*random());
    }
    twig(5,128,425,128,3.5,131);
    for(let j=0;j<17;j++)for(const s of [-1,1]){
      const t=(j+random()*.84)/17,x=5+t*408;
      const run=(.52+.48*Math.sin(.82+t*2.31))*(.62+.47*random())*(1-.45*t);
      const dx=run*(52+random()*34),dy=s*run*(61+random()*51);
      twig(x,128,x+dx,128+dy,2.6,137+random()*48);
      for(let k=0;k<16;k++){
        const u=(k+random())/16,side=k%2?1:-1;
        const a=x+u*dx,b=128+u*dy,span=run*(.51+.68*random())*(1.33-.79*u);
        const tx=span*(14+random()*24-s*side*14),ty=span*(side*24+s*17);
        const light=102+random()*86+22*u;
        twig(a,b,a+tx,b+ty,2.9,light);
        for(let n=0;n<10;n++){
          const q=random(),fx=a+tx*q,fy=b+ty*q;
          twig(fx,fy,fx+tx*.36+10*random()-3,fy+ty*.37+18*random()-9,1.4+2.2*random(),light+random()*37);
        }
      }
    }
    const atlas=new THREE.CanvasTexture(canvas);
    const mat=new THREE.MeshBasicMaterial({map:atlas,alphaTest:.37,side:THREE.DoubleSide,vertexColors:true});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.uPineNight=night;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float rangeToTree=distance(cameraPosition.xz,instanceMatrix[3].xz);
        transformed.xz*=1.-smoothstep(8.,16.,rangeToTree);`);
      shader.fragmentShader='uniform float uPineNight;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
          diffuseColor.rgb*=mix(vec3(1.,1.,1.),vec3(.14,.19,.28),uPineNight);
          #ifdef USE_FOG
            diffuseColor.a*=smoothstep(.10,.42,vFogDepth);
          #endif`);
    };
    mat.customProgramCacheKey=()=> 'coast-pine-whorls';
    const xyz=[],colors=[],uv=[],index=[];
    const put=(x,y,z,u,w,c,light)=>{
      xyz.push(x,y,z);uv.push(u,w);colors.push(c.r*light,c.g*light,c.b*light);
    };
    const bark=new THREE.Color('#5a4034');
    for(let k=0;k<3;k++)for(let i=0;i<=7;i++){
      const a=i*2*Math.PI/7,rad=[.044,.022,.003][k],t=[-.18,.21,.94][k];
      put(Math.cos(a)*rad,t,Math.sin(a)*rad,.90+i*.012,.17+t*.84,bark,.28+.59*Math.max(0,Math.cos(a)));
      const n=xyz.length/3-1;
      if(k&&i)index.push(n-9,n-8,n,n-9,n,n-1);
    }
    const shades=['#243f38','#293d33','#37453c','#304243'].map(c=>new THREE.Color(c));
    for(let j=0;j<39;j++){
      const t=.185+j*.0196+.029*random(),a=j*2.4+.78*random(),dx=Math.cos(a),dz=Math.sin(a);
      const spread=(1-t)*(.34+.27*random())+.047;
      const droop=(.13+.31*random()-.26*t)*spread,turn=.31*(random()-.5);
      const tone=shades[j%4];
      for(let i=0;i<4;i++)for(let k=-1;k<=1;k++){
        const u=i/3,sweep=k*.46+u*turn;
        const x=(dx*u-dz*sweep)*spread,z=(dz*u+dx*sweep)*spread;
        const y=t+(.17*u*u-.14*u)*spread-u*droop-(.18*Math.abs(k)+k*turn)*spread;
        const lit=(.42+.51*u+.25*t)*(.74+.36*Math.max(dx,0))*(k===0?1.08:.87);
        put(x,y,z,.01+u*.84,.50+k*.48,tone,lit);
        const n=xyz.length/3-1;
        if(i&&k>-1)index.push(n-4,n-3,n,n-4,n,n-1);
      }
    }
    const geo=new THREE.BufferGeometry();
    for(const [name,data,width] of [['position',xyz,3],['color',colors,3],['uv',uv,2]]){
      geo.setAttribute(name,new THREE.Float32BufferAttribute(data,width));
    }
    geo.setIndex(index);
    const mesh=new THREE.InstancedMesh(geo,mat,trees.length);
    mesh.name='Cove | close pine branches';mesh.frustumCulled=false;mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
    const last=new THREE.Vector3(Infinity,0,Infinity);
    // The live ring has two units of slack beyond the last visible bough.
    // No matrix arrays or geometry are allocated during a walk.
    return eye=>{
      if((eye.x-last.x)**2+(eye.z-last.z)**2<2.25)return;
      last.copy(eye);mesh.count=0;
      for(const matrix of trees){
        const m=matrix.elements;
        if((eye.x-m[12])**2+(eye.z-m[14])**2<18*18)mesh.setMatrixAt(mesh.count++,matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    };
  }

  function plant({THREE,scene,groundY,shoreEdge,walk,cedars,night,noise2,coastHeight,coastFront,village,rock}){
    inlandRanges(THREE,scene,groundY,noise2,night,rock);
    const {smoothstep,lerp}=THREE.MathUtils;
    let seed=199204;
    const rand=(a,b)=>lerp(a,b,(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const atlas=pineAtlas(THREE,rand);
    const material=new THREE.MeshBasicMaterial({map:atlas,side:THREE.DoubleSide,vertexColors:true,alphaTest:.39});
    material.onBeforeCompile=shader=>{
      shader.uniforms.uForestNight=night;
      shader.vertexShader='attribute vec3 treeBase;varying vec3 vMist;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        float rangeToTree=distance(cameraPosition.xz,treeBase.xy);
        float veil=smoothstep(6.,42.,rangeToTree);
        float detail=treeBase.z*(1.-smoothstep(5.,13.,rangeToTree));
        float localTree=smoothstep(-114.,-89.,position.z);
        vMist=vec3(smoothstep(23.,91.,-position.x)*localTree*veil,uv.y,detail);
        transformed.xz=mix(transformed.xz,treeBase.xy,detail*(.78-.47*uv.y));`);
      // Keep the atlas luminance but shed the distant blue tint as the
      // viewer gets close enough for the individual branch geometry.
      shader.fragmentShader='uniform float uForestNight;varying vec3 vMist;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        vec3 needles=diffuseColor.rgb*vec3(.032,.055,.046)*(.48+vMist.y);
        #include <color_fragment>
        #ifdef USE_FOG
          diffuseColor.a*=smoothstep(.18,.61,vFogDepth);
        #endif
        diffuseColor.rgb=mix(diffuseColor.rgb,needles,vMist.z*.91);
        vec3 air=mix(vec3(.087,.079,.129),vec3(.10,.106,.154),vMist.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,air,vMist.x*(.53-.16*vMist.y));
        diffuseColor.rgb*=mix(vec3(1.08,1.04,1.03),vec3(.13,.17,.26),uForestNight);`);
    };
    material.customProgramCacheKey=()=> 'inland-tree-twilight';
    const pine=new THREE.Color('#1b342f'), spruce=new THREE.Color('#29454a');
    const valley=new THREE.Color('#55546e'),mist=new THREE.Color('#77708a');
    const gilded=new THREE.Color('#9f7852');
    const stats={},trees=[];
    function grove(name,local,fill) {
      const vertices=[],uv=[],indices=[],colors=[],anchors=[];
      let count=0;
      function tree(x,y,z,h,width,planes,depth){
        // Only woodland on the main shore needs a trunk at walking height.
        // Tall cedars already have a modelled trunk below their canopy.
        if(local){
          const vista=walk.seaView(x,z);
          if(vista||walk.clearing(x,z)||walk.closest(x,z,.85+width*.36)||
            Math.abs(x-site.x)<3.05&&Math.abs(z-site.z)<2.98||
            cedars.some(c=>Math.hypot(x-c.x,z-c.z)<1.49))return;
          walk.pole(x,z,.13+width*.112);
        }
        const variant=Math.floor(rand(0,4)),yaw=rand(0,Math.PI);
        const angle=rand(-.105,.086),wind=h*angle;
        if(local){
          const matrix=new THREE.Matrix4().makeRotationY(yaw);
          matrix.scale(new THREE.Vector3(width,h,width)).setPosition(x,y,z);
          matrix.elements[4]=wind;trees.push(matrix);
        }
        const tone=pine.clone().lerp(spruce,rand(0,1)).lerp(valley,depth*.87).multiplyScalar(rand(.49,1.14));
        const foot=tone.clone().multiplyScalar(.36).lerp(mist,depth**2*.25);
        const opening=smoothstep(noise2(z*.16,x*.16),.32,.8);
        const tip=tone.clone().lerp(gilded,rand(0,.21)*opening*(1-depth)).multiplyScalar(1.03+opening*.48);
        if(z < -105){
          const haze=smoothstep(-x,15,80);
          tip.copy(spruce).lerp(valley,.23+.72*haze).multiplyScalar(.64+.61*haze);
          foot.copy(tip).multiplyScalar(.83);
        }
        for(let j=0;j<planes;j++){
          const a=yaw+Math.PI*j/planes;
          const dx=Math.cos(a)*width*.5,dz=Math.sin(a)*width*.5;
          const first=vertices.length/3;
          const i=(variant+j)%4, u=(i*512+5)/2048,v=((i+1)*512-5)/2048;
          for(const [side,high] of [[-1,0],[1,0],[-1,1],[1,1]]){
            anchors.push(x,z,local?1:0);
            const c=high?tip:foot;
            const rim=(side*dx>0 && high)?1.12:.90;
            colors.push(c.r*rim,c.g*rim,c.b*rim);
            vertices.push(x+side*dx+wind*high,y+h*high,z+side*dz);
            uv.push(side<0?u:v,high?.998:.002);
          }
          indices.push(first,first+1,first+2,first+1,first+3,first+2);
        }
        count++;
      }
      fill(tree);
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
      geo.setAttribute('treeBase',new THREE.Float32BufferAttribute(anchors,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);
      const thicket=new THREE.Mesh(geo,material);thicket.name=name;scene.add(thicket);
      stats[name]={trees:count,triangles:indices.length/3};
    }

    grove('Cove | distant treeline',false,tree=>{
      for(let j=0;j<5000;j++){
        const x=rand(-194,18);
        const front=coastFront(x);
        const z=front-rand(2,82);
        if(x>-35&&z>front-17 || x>9)continue;
        const y=coastHeight(x,z);
        const belt=noise2(x*.055,z*.073);
        if(y<2.9||belt<.25||y>22+12*belt)continue;
        const height=rand(1.15,2.84)*(.5+belt);
        tree(x,y-.67,z,height,height*rand(.56,.93),2, .42);
      }
    });
    grove('Cove | cedar ridges',true,tree=>{
      for(let i=0;i<1280;i++){
        const x=rand(-73,-18),z=rand(-99,11);
        const inland=shoreEdge(z)-x;
        if(inland<6||x>-35&&z>-9||x>-26&&z>-15)continue;
        const belt=noise2(x*.103,z*.099);
        if(belt<.21)continue;
        const depth=smoothstep(-x-z*.5,25,115);
        const h=rand(1.8,6.4)*(.64+.52*belt)*(1-.23*depth);
        tree(x,groundY(x,z)-.22,z,h,h*rand(.47,.93),3,depth);
      }
    });
    grove('Cove | returning slope',true,tree=>{
      for(let i=0;i<994;i++){
        const x=rand(-73,-16),z=rand(6.8,73);
        const belt=noise2(x*.106,z*.119),rise=groundY(x,z);
        const fringe=smoothstep(z,9.5,28);
        const edge=-36+fringe*14+10*(belt-.48)+Math.sin(z*.39)*1.57;
        if(x>edge||rise<1.5||z<11&&x< -35||belt<.19||walk.closest(x,z,2.17))continue;
        const h=rand(2.1,6.8)*(.54+.57*belt)*(.55+.45*smoothstep(edge-x,0,10));
        tree(x,rise-.19,z,h,h*rand(.45,.86),3,smoothstep(-x,23,83));
      }
    });
    grove('Cove | windbreak',true,tree=>{
      for(const [x,z,h,w] of [
        [-34.6,2.4,9.6,5.6],[-35.7,2,7.9,4.25],[-35.2,-1.55,5.72,3.7],
        [-32.8,-2.5,7.38,3.93],[-31.2,-3.05,10.22,5.85],[-30,-3.92,8.95,3.91],
        [-32.45,-5.94,6.7,3.65],[-30.47,-10.6,8.9,4.9],[-33,-9.8,7.81,3.64],
        [-25.3,-8,6.6,3.2],[-28,-14,8.23,3.5],[-33,-24,9.01,4.68],
        [-38.58,-19.36,7.63,4.15],[-29,-26,7.32,3.5],[-27,-32,7.58,3.27]
      ])tree(x,groundY(x,z)-.11,z,h,w,3,.09);
      // The upper trail slips into a stand of younger trees.
      for(const [d,side,h] of [[23,-3.4,3.1],[26,3.58,2.47],[28,-2.91,3.81],
        [31,3.34,3.7],[33,4.5,5.36],[37,-2.97,4.53],[38,2.36,3.13],[39,3.1,4.38]]){
        const {p}=walk.station(d,side);
        if(!walk.closest(p.x,p.z,1.7))tree(p.x,groundY(p.x,p.z)-.19,p.z,h,h*.73,3,.14);
      }
    });
    // Scrub and small pines fill the gaps between the retaining walls.
    // Feet use the visible mesh, not the ideal height between its vertices.
    grove('Cove | village gardens',false,tree=>{
      const gardens=village.settlements.map(([x,inset,w,d])=>[x,village.coastalZ(x,inset),w*.52,d*.54]);
      for(let i=0;i<1710;i++){
        const x=rand(-60,24),z=village.coastalZ(x,rand(2.08,27));
        const belt=noise2(x*.15,z*.21);
        if(z>=village.wharf(x)-.51||belt<.17||gardens.some(([cx,cz,w,d])=>
          Math.abs(x-cx)<w+.62&&Math.abs(z-cz)<d+.44))continue;
        const front=gardens.some(([cx,cz,w,d])=>Math.abs(x-cx)<w+.41&&z>cz+d);
        const height=rand(.65,2.32)*(.48+belt)*(front?.79:1.35);
        tree(x,village.groundAt(x,z)-.13,z,height,height*rand(.54,1.14),2,.21);
      }
    });
    grove('Cove | high cedar crowns',false,tree=>{
      for(const c of cedars)tree(c.x,c.low,c.z,c.h,c.w,4,.058);
    });
    // The north headland was once only a silhouette. Wind keeps its trees
    // low. Plant isolated groups where the gravel rises above the spray.
    grove('Cove | north bluff',true,tree=>{
      for(let k=0;k<338;k++){
        const z=rand(-131,-96),x=rand(-72,shoreEdge(z)-2.2);
        const y=groundY(x,z);
        if(y<1.13||noise2(x*.117,z*.14)<.32)continue;
        const h=rand(1.83,5.83)*smoothstep(y,-2,6);
        tree(x,y-.146,z,h,h*rand(.53,.87),3,.38);
      }
    });
    scene.userData.hillside=stats;
    return closePines(THREE,scene,trees,night);
  }
  window.CoastalHillside={plant,tintRidge,shadeRock,steps,site};
})();
