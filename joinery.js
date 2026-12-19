/* Small-scale interior joinery, textiles and practical lighting. */
(() => {
  'use strict';
  function create({THREE,materials:m,makeMaterial,mesh,box,rounded,cylinder,sphere,rod,tube,warmLight,halo,fabricMap},
    {room,bed,desk,wardrobe,pc,shelf,books,plant,canvasMap,cream,black,floor}){
    const brass=makeMaterial('#c1945d',.37,{metalness:.53}),oak=m.interiorWood;
    const blueGlaze=makeMaterial('#427475',.28),creamGlaze=makeMaterial('#dac8a5',.29);
    const accent=new THREE.MeshBasicMaterial({color:new THREE.Color(1.64,.62,.16)});
    const tau=Math.PI*2;
    const lathe=(profile,mat,parent,x,y,z)=>{
      const obj=mesh(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),36),mat,parent,x,y,z);
      obj.castShadow=obj.receiveShadow=true;
      return obj;
    };
    const jute=canvasMap((g,w,h)=>{
      g.fillStyle='#bc9e76';g.fillRect(0,0,w,h);
      for(const [i,k,tone] of [[5,9,'#584639'],[23,3,'#fff0bd'],[31,5,'#7b5342'],[49,6,'#695245'],[63,2,'#f2d6a1']]){
        g.strokeStyle=tone;g.lineWidth=k;g.strokeRect(i,i,w-2*i,h-2*i);
      }
      for(let i=0;i<w;i+=5){
        g.fillStyle='#3a22192e';g.fillRect(i,0,2,h);g.fillStyle='#ffe8c529';g.fillRect(0,i,w,2);
      }
      g.strokeStyle='#e1bb87';g.lineWidth=5;
      for(let i=0;i<38;i++){
        g.beginPath();g.moveTo(i*27,989);g.lineTo(i*27+13,981);g.lineTo(i*27+26,989);g.stroke();
      }
    },1024,1024);
    const rugGroup=new THREE.Group();rugGroup.position.copy(bed.position);room.add(rugGroup);
    const carpet=mesh(new THREE.PlaneGeometry(3.87,4.88),makeMaterial('#fcf0db',.98,{map:jute,bumpMap:jute,bumpScale:.008}),rugGroup,0,.011,.354);
    carpet.rotation.x=-Math.PI/2;carpet.receiveShadow=true;
    rounded(2.72,.26,3.56,.048,m.darkWood,bed,0,.147,0);
    // A hint of woven binding along the standing edge of the rug.
    for(let i=0;i<116;i++){
      const x=-1.9+i*.033;
      rod([x,.012,2.784],[x+Math.sin(i)*.009,.006,2.846+.015*Math.cos(i*4.47)],.004,oak,rugGroup,4);
    }
    // Lacquer, turned ceramic lamp bases, and folded linen diffusers.
    const shadeMap=canvasMap((g,w,h)=>{
      const gradient=g.createLinearGradient(0,0,0,h);
      gradient.addColorStop(0,'#c48044');gradient.addColorStop(.61,'#ffdfa3');gradient.addColorStop(1,'#f3b568');
      g.fillStyle=gradient;g.fillRect(0,0,w,h);
      for(let x=0;x<w;x+=8){
        g.fillStyle='#7b421a40';g.fillRect(x,0,3,h);
        g.fillStyle='#fffae32d';g.fillRect(x+5,0,1,h);
      }
    },256,128);
    const shadeMat=new THREE.MeshBasicMaterial({map:shadeMap,color:new THREE.Color(2.01,1.36,.88),side:THREE.DoubleSide});
    function lamp(parent,x,y,z,s,finish){
      const stand=new THREE.Group();stand.name='Pleated bedside light';stand.position.set(x,y,z);stand.scale.setScalar(s);parent.add(stand);
      cylinder(.143,.148,.034,brass,stand,0,.022,0,32);
      lathe([[.09,.03],[.119,.04],[.15,.091],[.16,.14],[.148,.206],[.123,.254],[.054,.318],[.049,.393]],finish,stand,0,0,0);
      cylinder(.044,.056,.082,brass,stand,0,.421,0,24);
      const shade=new THREE.CylinderGeometry(.177,.279,.337,64,1,true),p=shade.attributes.position;
      for(let i=0;i<p.count;i++){
        const k=(i%65)%2===1?1:.946;
        p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k);
      }
      mesh(shade,shadeMat,stand,0,.577,0);
      for(const [r,h] of [[.172,.745],[.273,.411]]){
        mesh(new THREE.TorusGeometry(r,.008,5,44),brass,stand,0,h,0).rotation.x=Math.PI/2;
      }
      sphere(.068,m.glow,stand,0,.481,0).castShadow=false;
      warmLight(stand,0,.54,0,s*3.3,4.3).color.set('#ffba70');
      halo(stand,0,.49,.166,1.23,.28);
    }
    for(const x of [-10.48,-6.82]){
      const sign=x<-8?-1:1;
      rounded(.727,.043,.766,.019,oak,room,x,3.251,-7.23);
      for(const y of [2.83,3.082]){
        rounded(.586,.227,.047,.016,oak,room,x,y,-6.842);
        rod([x-.115,y,-6.786],[x+.115,y,-6.786],.013,brass,room);
        for(const dx of [-.096,.096])rod([x+dx,y,-6.83],[x+dx,y,-6.775],.013,brass,room);
      }
      lamp(room,x+sign*.092,3.273,-7.306,.84,blueGlaze);
    }
    lamp(shelf,.06,2.594,.003,.64,creamGlaze);
    // A small brass clock on the left nightstand.
    const clock=new THREE.Group();clock.position.set(-10.322,3.398,-7.036);clock.rotation.y=.52;room.add(clock);
    cylinder(.118,.118,.079,brass,clock,0,0,0,40).rotation.x=Math.PI/2;
    cylinder(.102,.102,.012,cream,clock,0,0,.044,40).rotation.x=Math.PI/2;
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      box(.004,.015,.004,black,clock,.087*Math.sin(a),.087*Math.cos(a),.052,false).rotation.z=-a;
    }
    for(const [x,y] of [[-.06,-.021],[-.014,-.044]])
      rod([0,0,.057],[x,y,.057],.0048,black,clock,6);
    for(const s of [-1,1])rod([s*.054,-.095,0],[s*.073,-.125,.012],.009,brass,clock);
    // Recessed woven-cane door panels with individual rails and brass pulls.
    const cane=canvasMap((g,w,h)=>{
      g.fillStyle='#715741';g.fillRect(0,0,w,h);
      for(let y=0;y<h;y+=12){
        g.fillStyle='#9b693f';g.fillRect(0,y,w,9);
        for(let i=0;i<w;i+=12){
          const x=i+(y%24?6:0);
          g.fillStyle='#a58969';g.fillRect(x,y,5,13);g.fillStyle='#b4926b';g.fillRect(x,y+1,2,10);
        }
      }
    },256,512);
    const panel=makeMaterial('#bba99c',.88,{map:cane,bumpMap:cane,bumpScale:.008});
    const shortWeave=cane.clone();shortWeave.repeat.y=.637/2.07;shortWeave.needsUpdate=true;
    const drawer=panel.clone();drawer.map=drawer.bumpMap=shortWeave;
    for(const x of [-.576,.576]){
      rounded(1.126,3.094,.077,.013,oak,wardrobe,x,1.667,.414);
      for(const [h,y] of [[2.07,2.076],[.637,.56]]){
        box(.886,h,.026,h>1?panel:drawer,wardrobe,x,y,.457);
        for(const side of [-1,1]){
          rounded(.048,h+.08,.044,.009,m.darkWood,wardrobe,x+side*.46,y,.464);
          rounded(.935,.049,.044,.009,m.darkWood,wardrobe,x,y+side*(h/2+.014),.464);
        }
      }
      const u=x-Math.sign(x)*.492;
      tube([[u,1.255,.46],[u,1.285,.534],[u,1.706,.535],[u,1.736,.46]],.018,brass,wardrobe,16);
    }
    for(const y of [.077,3.28])rounded(2.427,.11,.911,.025,m.wood,wardrobe,0,y,.041);
    // A little shelf of beach finds. A film camera, books, a potted plant and ivy.
    box(1.57,.065,.394,oak,room,-5.804,4.96,-7.86);
    box(1.39,.016,.051,accent,room,-5.804,4.921,-7.794,false);
    for(const x of [-6.3,-5.31])
      rod([x,4.68,-8.085],[x,4.934,-7.734],.015,brass,room);
    books(room,-6.44,4.994,-7.846,5);
    const camera=new THREE.Group();camera.position.set(-5.72,4.999,-7.83);camera.rotation.y=.33;room.add(camera);
    rounded(.344,.182,.116,.02,black,camera,0,.095,0);
    rounded(.346,.055,.119,.009,brass,camera,0,.175,0);
    rounded(.128,.051,.091,.009,black,camera,0,.216,0);
    cylinder(.025,.031,.019,brass,camera,-.12,.21,0);
    for(const [r,h,z,mat] of [[.095,.027,.068,brass],[.084,.117,.126,black],[.067,.011,.186,brass],[.057,.01,.193,blueGlaze]]){
      cylinder(r,r,h,mat,camera,0,.095,z,24).rotation.x=Math.PI/2;
    }
    plant(room,-5.258,4.998,-7.83,.532);
    const leaves=[makeMaterial('#43673c'),makeMaterial('#63814d')];
    const leafGeo=new THREE.SphereGeometry(1,10,6);
    function hanging(parent,x,y,z,n,s){
      for(let k=0;k<n;k++){
        const path=[];const l=(7+k*7%9)*s;
        for(let j=0;j<=12;j++){
          const t=j/12,dx=.075*Math.sin(7*t+k*3.9);
          const q=[x+dx+.076*k,y-l*t,z+.052*Math.sin(5*t+k)+.08];
          path.push(q);
          if(j<2)continue;
          const sign=j%2?1:-1;
          const leaf=mesh(leafGeo,leaves[(j+k)%2],parent,q[0]+sign*.044,q[1]-.039,q[2]+.014);
          leaf.scale.set(.035,.059,.014);
          leaf.rotation.set(-.49+Math.sin(j)*.3,.67*Math.cos(k+j),sign*.81);
        }
        path.unshift([x+.07,y+.053,z-.14]);
        tube(path,.005,leaves[k%2],parent,18);
      }
    }
    hanging(room,-5.387,5.14,-7.688,3,.051);
    hanging(desk,.983,3.613,-.241,3,.044);
    // Shadow line and indirect light at the ceiling, clear of the curtains.
    box(7.93,.105,.133,m.wood,room,-7.03,6.628,-8.018);
    box(.105,.105,7.14,m.wood,room,-3.207,6.628,-4.386);
    box(7.82,.016,.051,accent,room,-7.04,6.7,-8.03,false);
    box(.044,.016,7.08,accent,room,-3.201,6.7,-4.386,false);
    // The baseboards anchor the workstation wall where it meets the floor.
    box(.054,.11,7.28,m.trim,room,-3.176,2.692,-4.424);
    return carpet.material;
  }
  window.CoastalJoinery={create};
})();
