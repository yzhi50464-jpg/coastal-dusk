/* Reference-led bedroom and workstation. All furniture is editable geometry. */
window.CoastalInterior={create(api){
  const {THREE,house,materials,makeMaterial,mesh,box,rounded,puffy,cylinder,sphere,rod,tube,warmLight,halo,fabricMap,nature}=api;
  const room=new THREE.Group();room.name='Sea-view bedroom';house.add(room);
  const floor=2.62,cream=makeMaterial('#e0d9cb',.92);
  // Low-contrast cotton fibers are stochastic, not a high-frequency line grid.
  // All three maps are power-of-two and mipmapped, including on WebGL 1.
  let quiltHeightPixels=null;
  function cottonTexture(quilted=false,height=false){
    const size=quilted?512:256;
    const hash=(x,y,s)=>{let n=Math.imul(x+s,374761393)^Math.imul(y+s*3,668265263);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;};
    const soft=(x,y,s)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,a=fx*fx*(3-2*fx),b=fy*fy*(3-2*fy);return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix,iy,s),hash(ix+1,iy,s),a),THREE.MathUtils.lerp(hash(ix,iy+1,s),hash(ix+1,iy+1,s),a),b)-.5;};
    const t=canvasMap((c,w,h)=>{
      const pixels=c.createImageData(w,h),vertical=[.12,.28,.44,.60,.76,.91],horizontal=[.095,.68,.955],edges=[0,...vertical,1];
      if(height&&quiltHeightPixels){pixels.data.set(quiltHeightPixels);quiltHeightPixels=null;c.putImageData(pixels,0,0);return;}
      if(quilted&&!height)quiltHeightPixels=new Uint8ClampedArray(w*h*4);
      const seamX=Array.from({length:h},(_,y)=>vertical.map((v,i)=>v*w+soft(i*3.7,y/91,41)*1.5));
      const seamY=Array.from({length:w},(_,x)=>horizontal.map((v,i)=>v*h+soft(x/105,i*2.3,61)*1.5));
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const fibers=(hash(x>>1,y,7)*.55+hash(x,y>>1,17)*.45-.5)*2,flock=soft(x/19,y/23,29)*2;
        let pressed=0,stitch=0,panel=0;
        if(quilted){
          let distance=Infinity;for(const seam of seamX[y])distance=Math.min(distance,Math.abs(x-seam));for(const seam of seamY[x])distance=Math.min(distance,Math.abs(y-seam));
          pressed=Math.exp(-((distance/4.2)**2));stitch=Math.exp(-((distance/1.25)**2));
          // Broad, nearly imperceptible fill variation, bounded by the sewn bays.
          const u=x/w;let bay=0;while(bay<edges.length-2&&u>edges[bay+1])bay++;
          const across=(u-edges[bay])/(edges[bay+1]-edges[bay]);panel=Math.sin(across*Math.PI)*Math.sin(across*Math.PI);
        }
        const slub=soft(x/3.2,y/16,47)+soft(x/26,y/3.5,37);
        const bump=175+fibers*4+flock*2+slub*8-pressed*27-stitch*30,
          v=height?bump:226+fibers*13+flock*5.2+slub*9+panel*6-pressed*31-stitch*23,k=(y*w+x)*4;
        pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=v;pixels.data[k+3]=255;
        if(quilted&&!height){quiltHeightPixels[k]=quiltHeightPixels[k+1]=quiltHeightPixels[k+2]=bump;quiltHeightPixels[k+3]=255;}
      }
      c.putImageData(pixels,0,0);
    },size,size);
    t.name=quilted?(height?'Quilt seam height':'Cotton quilt panel color'):'Soft cotton fiber color';
    t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=4;
    if(height)t.colorSpace=THREE.NoColorSpace;
    if(!quilted){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);}
    return t;
  }
  const cloth=cottonTexture(),quiltColor=cottonTexture(true),quiltHeight=cottonTexture(true,true);
  const linen=makeMaterial('#e1d5bf',.98,{map:cloth,bumpMap:cloth,bumpScale:.007});
  const duvet=new THREE.MeshPhysicalMaterial({color:'#5c696f',roughness:.97,envMapIntensity:.32,
    map:quiltColor,bumpMap:quiltHeight,bumpScale:.016,side:THREE.DoubleSide,
    sheen:.32,sheenRoughness:.74,sheenColor:'#a0acae'});
  const darkCloth=makeMaterial('#495959',.98,{map:cloth,bumpMap:cloth,bumpScale:.0035}),black=makeMaterial('#14191d',.48),white=makeMaterial('#d4d4cd',.62);
  const named=(g,name)=>{g.name=name;return g;};
  function group(name,x,y,z,angle=0){const g=named(new THREE.Group(),name);g.position.set(x,y,z);g.rotation.y=angle;room.add(g);return g;}
  function canvasMap(draw,w=512,h=512){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
  function fromBlender(name){const a=CoastalSoftgoods[name],g=new THREE.BufferGeometry();const decode=(v,T)=>{const str=atob(v),bytes=new Uint8Array(str.length);for(let i=0;i<str.length;i++)bytes[i]=str.charCodeAt(i);return new T(bytes.buffer);};for(const [key,n] of [['position',3],['normal',3],['uv',2]])g.setAttribute(key,new THREE.BufferAttribute(decode(a[key],Float32Array),n));g.setIndex(new THREE.BufferAttribute(decode(a.index,Uint16Array),1));g.computeBoundingBox();return g;}
  const pillowGeometry=fromBlender('pillow');
  const potMat=makeMaterial('#62533e',.94);
  const soilMat=makeMaterial('#25251d');
  const leafMat=makeMaterial('#405133',.89,{side:THREE.DoubleSide});
  function plant(parent,x,y,z,s=1){
    cylinder(.23*s,.17*s,.40*s,potMat,parent,x,y+.2*s,z);
    cylinder(.20*s,.20*s,.015,soilMat,parent,x,y+.41*s,z);
    if(nature&&s>=.9){const fern=nature.createFern(parent,x,y+.41*s,z,.42*s,x<-7?'b':'c');fern.rotation.y=x<-7?.7:-.3;return;}
    for(let i=0;i<17;i++){
      const a=i*2.39996,l=(.42+(i%5)*.09)*s,verts=[],inds=[];
      for(let j=0;j<=10;j++){const t=j/10,r=l*t*.7,yy=l*Math.sin(t*2.0),w=Math.sin(t*Math.PI)*.075*s;
        for(const side of[-1,1])verts.push(x+Math.cos(a)*r+Math.sin(a)*w*side,y+.38*s+yy,z+Math.sin(a)*r-Math.cos(a)*w*side);
        if(j<10){const k=j*2;inds.push(k,k+1,k+2,k+1,k+3,k+2);}
      }
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(inds);geo.computeVertexNormals();const leaf=mesh(geo,leafMat,parent);leaf.castShadow=true;
    }
  }
  // Clear glass frontage and a solid equipment wall correspond to the plan.
  const studyWall=makeMaterial('#a99a86',.95,{bumpMap:fabricMap,bumpScale:.004});
  box(.12,4.15,7.45,studyWall,room,-3.09,4.68,-4.43);
  const floorMat=materials.interiorWood.clone();floorMat.onBeforeCompile=materials.interiorWood.onBeforeCompile;floorMat.customProgramCacheKey=materials.interiorWood.customProgramCacheKey;floorMat.color.set('#c0b39e');floorMat.roughness=.675;
  for(let i=0;i<22;i++)rounded(.35,.035,7.34,.003,floorMat,room,-10.85+i*.355,floor-.035,-4.42);
  const bed=group('Double bed',-8.65,floor,-5.58);
  for(const x of[-1.18,1.18])for(const z of[-1.45,1.45])cylinder(.07,.08,.23,materials.darkWood,bed,x,.13,z);
  rounded(2.85,.29,3.73,.09,materials.darkWood,bed,0,.35,0);
  puffy(2.76,.39,3.62,linen,bed,0,.64,0);
  const quilt=fromBlender('quilt');
  CoastalBedding.dress({THREE,bed,materials,makeMaterial,mesh,rounded,tube,rod,quilt,pillowGeometry,linen,cloth,duvet,darkCloth});
  const turnback=mesh(fromBlender('turnback'),linen,bed);turnback.name='Folded linen header';turnback.castShadow=turnback.receiveShadow=true;
  for(const x of[-10.48,-6.82]){
    rounded(.68,.59,.72,.035,materials.wood,room,x,floor+.32,-7.23);
  }
  // Slatted wainscot, a recessed picture rail and three panels of one woodcut.
  box(7.75,1.87,.07,materials.trim,room,-7.07,3.52,-8.069);
  for(let i=0;i<60;i++)
    box(.103,1.78,.074,materials.interiorWood,room,-10.88+i*.129,3.51,-8.003);
  box(7.78,.083,.22,materials.darkWood,room,-7.04,4.43,-7.985);
  const accent=new THREE.MeshBasicMaterial({color:new THREE.Color(1.62,.60,.185)});
  box(7.63,.013,.06,accent,room,-7.04,4.48,-7.98,false);
  const art=canvasMap((g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#788988');sky.addColorStop(.46,'#eccd9e');sky.addColorStop(1,'#e1b380');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    g.fillStyle='#e47e48';g.beginPath();g.arc(474,155,81,0,6.2832);g.fill();
    for(const [k,c] of ['#b89f78','#88887a','#436462','#254845'].entries()){
      g.beginPath();g.moveTo(0,h);
      for(let i=0;i<=w;i++){
        const y=226+k*53+47*Math.sin(i*.0057+k*.82)+30*Math.cos(i*.011+2*k)+6*Math.cos(i*.040+k)+2*Math.sin(i*.123);
        g.lineTo(i,y);
      }
      g.lineTo(w,h);g.closePath();g.fillStyle=c;g.fill();
    }
    g.fillStyle='#587b77';g.fillRect(0,388,w,124);
    for(let i=0;i<126;i++){
      g.fillStyle=i%4?'#e9d09699':'#253f4299';
      g.fillRect(474+Math.sin(i*35)*(i%3?133:486),388+i*.94,12+22*Math.sin(i*6.18),1.8);
    }
    g.strokeStyle='#203b3b';g.lineWidth=4;
    for(let i=0;i<6;i++){
      const x=728+37*i,y=102+Math.cos(i*4)*21;
      g.beginPath();g.moveTo(x-16,y-5);g.quadraticCurveTo(x-4,y-4,x,y+4);g.quadraticCurveTo(x+4,y-3,x+17,y-7);g.stroke();
    }
    for(let j=0;j<29000;j++){
      g.fillStyle=j%2?'#fff2d91c':'#38281812';
      g.fillRect((j*12.98)%w,(Math.sin(j*714)+1)*h/2,1+(j%3),2);
    }
  },1024,512);
  for(let i=0;i<3;i++){
    const x=-9.71+i*1.072;
    const panel=art.clone();panel.repeat.x=1/3;panel.offset.x=i/3;panel.needsUpdate=true;
    box(1,1.52,.082,materials.darkWood,room,x,5.46,-8.038);
    box(.945,1.458,.045,cream,room,x,5.46,-7.98);
    mesh(new THREE.PlaneGeometry(.84,1.337),makeMaterial('#fff9e9',.88,{map:panel}),room,x,5.46,-7.953);
  }
  rounded(1.63,.52,.30,.08,white,room,-4.39,6.144,-7.926);
  box(1.34,.065,.025,black,room,-4.39,5.99,-7.767);
  box(.058,.012,.012,accent,room,-3.76,6.16,-7.77,false);
  for(const y of [5.977,6.004])box(1.32,.008,.047,cream,room,-4.39,y,-7.748,false);
  box(1.486,.009,.008,materials.trim,room,-4.39,6.072,-7.773,false);
  // Desk runs along the far wall; chair leaves a central passage to the terrace.
  const desk=group('Computer workstation',-3.82,floor,-6.48,-Math.PI/2);
  const desktop=white.clone();
  rounded(2.74,.10,1.00,.045,desktop,desk,0,1.12,0);
  rounded(.57,.99,.84,.025,white,desk,-1.04,.57,-.03);
  for(const y of[.35,.66,.93]){box(.49,.013,.018,materials.trim,desk,-1.04,y,.40);box(.17,.018,.025,materials.metal,desk,-1.04,y+.09,.42);}
  for(const z of[-.37,.37])rod([1.15,.05,z],[1.15,1.08,z],.035,white,desk);
  const pc=group('RGB computer tower',-3.78,floor,-4.65,-Math.PI/2);
  const update=CoastalWorkstation.build({THREE,desk,pc,materials,makeMaterial,mesh,box,rounded,cylinder,rod,tube,black,white,canvasMap});
  const chair=new THREE.Group();chair.name='White desk chair';chair.position.set(0,0,1.28);chair.rotation.y=Math.PI-.29;desk.add(chair);
  function chairShell(){
    const profile=new THREE.CatmullRomCurve3([[0,.78,.36],[0,.765,.23],[0,.75,-.05],[0,.78,-.22],[0,.87,-.31],[0,1.10,-.345],[0,1.36,-.38],[0,1.49,-.385]].map(p=>new THREE.Vector3(...p)));
    const nu=32,nv=32,row=nu+1,layer=row*(nv+1),positions=[],uvs=[],indices=[];
    function surface(u,v){
      const p=profile.getPoint(THREE.MathUtils.clamp(v,0,1)),q=2*u-1;
      const width=.405-.073*Math.exp(-(((v-.49)/.17)**2))-.035*Math.exp(-((v/.085)**2))-.028*Math.exp(-(((v-1)/.065)**2));
      const back=THREE.MathUtils.smoothstep(v,.38,.68);
      p.x=q*width;p.y+=(1-back)*.045*q**4-.055*Math.pow(Math.abs(q),8)*THREE.MathUtils.smoothstep(v,.88,1);
      p.z+=back*.102*q*q;return p;
    }
    for(const side of[1,-1])for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv,p=surface(u,v),du=surface(Math.min(1,u+.001),v).sub(surface(Math.max(0,u-.001),v));
      const dv=surface(u,Math.min(1,v+.001)).sub(surface(u,Math.max(0,v-.001))),n=du.cross(dv).normalize();
      p.addScaledVector(n,side*.018);positions.push(p.x,p.y,p.z);uvs.push(u,v);
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
      const k=j*row+i,b=k+layer;indices.push(k,k+1,k+row,k+1,k+row+1,k+row,b,b+row,b+1,b+1,b+row,b+row+1);
    }
    const rim=[];for(let i=0;i<=nu;i++)rim.push(i);for(let j=1;j<=nv;j++)rim.push(j*row+nu);for(let i=nu-1;i>=0;i--)rim.push(nv*row+i);for(let j=nv-1;j>0;j--)rim.push(j*row);
    for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];indices.push(a,a+layer,b,b,a+layer,b+layer);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  // Elliptical section keeps the armrests broad and soft, without tubular rails.
  function chairRibbon(points,width,thickness,segments=24,across=12,axis=new THREE.Vector3(1,0,0)){
    const path=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),positions=[],uvs=[],indices=[];
    for(let i=0;i<=segments;i++){
      const t=i/segments,p=path.getPointAt(t),tangent=path.getTangentAt(t),w=axis.clone().addScaledVector(tangent,-axis.dot(tangent)).normalize(),b=new THREE.Vector3().crossVectors(tangent,w).normalize();
      const taper=.72+.28*Math.sin(Math.PI*t);
      for(let j=0;j<across;j++){const a=j/across*Math.PI*2,q=p.clone().addScaledVector(w,Math.cos(a)*width*.5*taper).addScaledVector(b,Math.sin(a)*thickness*.5);positions.push(q.x,q.y,q.z);uvs.push(t,j/across);}
      if(i<segments)for(let j=0;j<across;j++){const a=i*across+j,n=i*across+(j+1)%across;indices.push(a,n,a+across,n,n+across,a+across);}
    }
    for(const end of[0,1]){const p=path.getPointAt(end),center=positions.length/3;positions.push(p.x,p.y,p.z);uvs.push(end,.5);const start=end*segments*across;for(let j=0;j<across;j++){const a=start+j,b=start+(j+1)%across;indices.push(center,end?a:b,end?b:a);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();return g;
  }
  mesh(chairShell(),white,chair).name='Continuous curved chair shell';
  const upholstery=makeMaterial('#b99775',.94,{map:cloth,bumpMap:cloth,bumpScale:.006});
  puffy(.754,.126,.59,upholstery,chair,0,.835,.048);
  puffy(.627,.37,.152,upholstery,chair,0,1.136,-.248).rotation.x=-.12;
  const saddle=makeMaterial('#905d37',.58,{metalness:.34});
  for(const side of [-1,1]){
    rounded(.082,.041,.29,.018,materials.interiorWood,chair,side*.44,1.172,.042).rotation.x=.028;
  }
  tube([[-.172,1.294,-.346],[-.158,1.311,-.419],[0,1.312,-.437],[.158,1.311,-.419],[.172,1.294,-.346]],.015,saddle,chair,24);
  for(const side of[-1,1])mesh(chairRibbon([[side*.355,.81,.25],[side*.426,.94,.28],[side*.444,1.09,.21],[side*.44,1.145,-.055],[side*.368,1.14,-.287]],.09,.055),white,chair).name='Swept shell armrest';
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5,x=Math.cos(a)*.43,z=Math.sin(a)*.43,axle=new THREE.Vector3(-Math.sin(a),0,Math.cos(a));
    mesh(chairRibbon([[0,.20,0],[x*.46,.18,z*.46],[x,.105,z]],.075,.035,10,8,axle),white,chair);
    cylinder(.025,.025,.07,materials.metal,chair,x,.115,z,12);
    for(const side of[-1,1]){const wheel=cylinder(.052,.052,.027,black,chair,x+axle.x*.019*side,.055,z+axle.z*.019*side,12);wheel.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axle);}
  }
  cylinder(.045,.055,.57,materials.metal,chair,0,.44,0);rounded(.25,.06,.22,.025,black,chair,0,.72,0);
  chair.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
  const rugMap=canvasMap((g,w,h)=>{
    g.fillStyle='#d5b992';g.fillRect(0,0,w,h);g.translate(w/2,h/2);
    const charcoal='#342c2c',ivory='#ebdab9';
    for(const [r,width] of [[242,8],[217,3],[174,8],[149,4],[98,5],[75,4],[22,12]]){
      g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.strokeStyle=charcoal;g.lineWidth=width;g.stroke();
    }
    function motif(r,n,length,width,tint,lean){
      g.save();g.fillStyle=tint;
      for(let i=0;i<n;i++){
        g.rotate(Math.PI*2/n);g.beginPath();g.ellipse(r,0,length,width,lean*(i%2?1:-1),0,Math.PI*2);g.fill();
      }
      g.restore();
    }
    motif(227,88,9,3,charcoal,.5);motif(195,32,19,10,charcoal,0);
    motif(195,32,11,4,ivory,0);motif(161,52,8,3,charcoal,.35);
    motif(123,18,24,12,charcoal,.37);motif(124,18,15,5,ivory,.37);
    motif(87,32,5,4,charcoal,0);motif(51,12,20,10,charcoal,0);
    for(let j=0;j<512;j+=3){g.fillStyle='#ffe7c724';g.fillRect(-256,j-256,512,1);}
  });
  const rug=mesh(new THREE.CircleGeometry(1.05,64),makeMaterial('#ffffff',1,{map:rugMap}),desk,0,.025,1.22);rug.rotation.x=-Math.PI/2;
  const wardrobe=group('Timber wardrobe',-3.61,floor,-3.19,-Math.PI/2);
  rounded(2.34,3.32,.79,.025,materials.wood,wardrobe,0,1.66,0);
  const shelf=group('Open storage shelf',-3.60,floor,-1.35,-Math.PI/2);
  for(const x of[-.39,.39])box(.065,2.75,.52,materials.darkWood,shelf,x,1.375,0);
  for(let i=0;i<4;i++){box(.85,.06,.55,materials.wood,shelf,0,.18+i*.78,0);cylinder(.10,.08,.18,materials.cream,shelf,-.18,.30+i*.78,0);}
  plant(room,-4.40,floor,-1.42,1.05);plant(room,-10.45,floor,-1.25,1.15);
  // Low shelves and a few journals give the desk a human scale.
  const spines=['#405358','#a05239','#ceb283','#39423c','#b98958'].map(color=>makeMaterial(color,.8));
  function books(parent,x,y,z,n){
    for(let i=0;i<n;i++){
      const h=.285+.033*((i*13)%5),dx=x+i*.079;
      box(.073,h,.225,spines[i%5],parent,dx,y+h/2,z);
      for(const band of [.043,.065])box(.067,.007,.005,cream,parent,dx,y+band,z+.113,false);
    }
  }
  for(const y of [.21,.99,1.77])books(shelf,.02,y,.027,4);
  box(2.49,.061,.37,materials.interiorWood,desk,.112,3.46,-.42);
  box(2.37,.017,.027,accent,desk,.112,3.425,-.309,false);
  books(desk,-.94,3.49,-.41,7);
  plant(desk,.98,3.49,-.4,.37);
  for(let i=0;i<2;i++){
    const profile=[[.092,0],[.115,.076],[.096,.144],[.046,.187],[.042,.258]].map(([x,y])=>new THREE.Vector2(x,y));
    const vase=mesh(new THREE.LatheGeometry(profile,18),i?cream:spines[0],desk,.2+i*.26,3.49,-.46);
    vase.scale.y=i?1:1.47;
  }
  for(const i of [0,1,2]){
    const journal=rounded(.22,.039,.29,.009,spines[i],room,-6.967,floor+.674+i*.04,-7.075);
    journal.rotation.y=.09+i*.14;
  }
  plant(room,-5.82,floor,-7.23,1.4);
  const bedRug=CoastalJoinery.create(api,{room,bed,desk,wardrobe,pc,shelf,books,plant,canvasMap,cream,black,floor});
  // Additional pleated curtains along the bed-side glazing.
  const curtainMat=makeMaterial('#c8af8b',.98,{map:fabricMap,side:THREE.DoubleSide});
  for(const z of[-7.53,-1.26]){const geo=new THREE.PlaneGeometry(1.12,3.858,56,34),p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),pull=Math.exp(-(((y+.22)/.64)**2));
      p.setXYZ(i,x*(1-.49*pull),y,.087*Math.sin(x*43+y*.21)+.016*Math.cos(5*y+x*7));
    }
    tube([[-11.01,4.50,z-.31],[-10.795,4.448,z-.22],[-10.783,4.387,z],[-10.795,4.43,z+.215],[-11.01,4.49,z+.31]],.022,materials.trim,room,24);
    geo.computeVertexNormals();const curtain=mesh(geo,curtainMat,room,-10.91,4.638,z);curtain.rotation.y=Math.PI/2;curtain.castShadow=curtain.receiveShadow=true;
  }
  CoastalLighting.contactShadows(THREE,room,[studyWall],[-3.15,4.68,-4.43,7.45,4.3],.68,512,'study');
  CoastalLighting.contactShadows(THREE,desk,[desktop],[0,1.19,0,2.86,1.13],.47,256);
  CoastalLighting.contactShadows(THREE,room,[floorMat,bedRug,rug.material],[-7,floor,-4.42,8.4,7.85],1.4,512);
  // Record furniture bounds before the renderer merges static meshes.
  house.updateMatrixWorld(true);const inv=house.matrixWorld.clone().invert(),bounds={};
  for(const g of [bed,desk,wardrobe,shelf,pc]){const b=new THREE.Box3();g.traverse(o=>{if(!o.isMesh)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld)));});bounds[g.name]={min:b.min.toArray(),max:b.max.toArray()};}
  room.userData.layout={bed:true,workstation:true,wardrobe:true,chair:true,airConditioner:true,openTerraceDoor:true,bounds,doorClearWidth:2.40,softgoods:{tool:CoastalSoftgoods.provenance.tool,frames:CoastalSoftgoods.provenance.clothFrames,quiltVertices:quilt.attributes.position.count,quiltTriangles:quilt.index.count/3,quiltBounds:{min:quilt.boundingBox.min.toArray(),max:quilt.boundingBox.max.toArray()},pillowVertices:pillowGeometry.attributes.position.count}};
  return {group:room,update,pillowGeometry};
}};
