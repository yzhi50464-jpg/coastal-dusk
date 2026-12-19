/* Desk, peripherals and compact glass-sided workstation. Coordinates are
   relative to the desk or the tower, positive Z faces the sitter. */
(() => {
  'use strict';

  function wallpaper(g,w,h) {
    let seed=917;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const sky=g.createLinearGradient(0,0,0,h);
    for(const [t,c] of [[0,'#0e153e'],[.2,'#373690'],[.44,'#a558ae'],[.6,'#ffad82'],[.69,'#8361bf'],[1,'#171d4c']])
      sky.addColorStop(t,c);
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    const glow=g.createRadialGradient(590,220,20,590,220,300);
    glow.addColorStop(0,'#ffc7a5');glow.addColorStop(.38,'#f479aa5c');glow.addColorStop(1,'#5131ad00');
    g.fillStyle=glow;g.fillRect(0,0,w,h);
    for(let j=0;j<540;j++){
      g.fillStyle='rgba(235,244,255,'+(.11+random()*.89)+')';
      g.fillRect(random()*w,random()*195,random()*2.8,random()*2.8);
    }
    const disk=g.createLinearGradient(0,85,0,265);
    disk.addColorStop(0,'#fff5ca');disk.addColorStop(1,'#ff9186');
    g.beginPath();g.arc(590,195,99,0,Math.PI*2);g.fillStyle=disk;g.fill();
    for(let i=0;i<5;i++){
      g.fillStyle=['#995aa3','#6f4da6','#413e8f','#252865','#121935'][i];
      g.beginPath();g.moveTo(0,345);
      for(let x=0;x<=w;x++){
        const edge=Math.pow(Math.abs(x/w-.56)*2,1.33);
        const y=247+i*19-edge*(107+38*Math.sin(x*.019+i*2.7)+18*Math.sin(x*.055-i*8)+8*Math.sin(x*.132))-
          random()*(i===4?20:4);
        g.lineTo(x,Math.min(337,y));
      }
      g.lineTo(w,345);g.closePath();g.fill();
    }
    for(let i=0;i<2450;i++){
      const t=random(),y=345+t*167;
      g.fillStyle=i%4?'#91a1fe44':'#25175644';
      g.fillRect(w*random(),y,2+random()*49,1+random()*2);
      if(i%4===0){
        g.fillStyle=i%7?'#ffb49599':'#f9e6ba';
        g.fillRect(590+(random()-.5)*(103+t*224)-14,y,random()*31,random()*2);
      }
    }
    for(let j=0;j<6;j++){
      const x=359+28*j,y=123-10*Math.cos(4*j)-j*6;
      g.beginPath();g.moveTo(x-13,y-5);g.quadraticCurveTo(x-7,y-6,x,y+2);g.quadraticCurveTo(x+7,y-5,x+13,y-4);g.strokeStyle='#191636';g.lineWidth=2.6;g.stroke();
    }
  }

  function build({THREE,desk,pc,materials:m,makeMaterial,mesh,box,rounded,cylinder,rod,tube,black,white,canvasMap}) {
    const metal=makeMaterial('#545462',.28,{metalness:.72});
    const gold=makeMaterial('#d9a660',.32,{metalness:.62});
    const rubber=makeMaterial('#272331',.58);
    const chalk=makeMaterial('#ebe4d5',.63),sage=makeMaterial('#709999',.63),sand=makeMaterial('#d0794d',.67);
    const ink=makeMaterial('#1a2630',.76),wood=m.interiorWood;
    const led=new THREE.MeshBasicMaterial({color:new THREE.Color(.92,1.95,2.4)});
    const tau=Math.PI*2;
    const circle=(r,d,mat,parent,x,y,z,n=32)=>{
      const disc=cylinder(r,r,d,mat,parent,x,y,z,n);
      disc.rotation.x=Math.PI/2;return disc;
    };
    function rim(r,d,mat,parent,x,y,z){
      return mesh(new THREE.TorusGeometry(r,d,6,40),mat,parent,x,y,z);
    }
    // A slim curved panel, with a matching bent chassis and lower bezel.
    function arc(w,h,d,mat,x,y,z){
      const geo=d?new THREE.BoxGeometry(w,h,d,48,1,1):new THREE.PlaneGeometry(w,h,48,1);
      const p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const a=p.getX(i)/4;
        p.setXYZ(i,4*Math.sin(a),p.getY(i),p.getZ(i)+4*(1-Math.cos(a)));
      }
      geo.computeVertexNormals();
      return mesh(geo,mat,desk,x,y,z);
    }
    const screenMap=canvasMap(wallpaper,1024,512);
    arc(1.94,.88,.081,rubber,0,1.971,-.301).castShadow=true;
    arc(1.948,.862,.05,metal,0,1.975,-.339);
    const screen=arc(1.902,.809,0,new THREE.MeshBasicMaterial({map:screenMap}),0,1.983,-.259);
    screen.name='Computer display';
    arc(1.93,.033,.019,black,0,1.553,-.252);
    circle(.005,.012,led,desk,.021,1.554,-.236,8);
    rounded(.38,.026,.175,.013,metal,desk,0,1.311,-.255);
    rounded(.091,.51,.078,.018,metal,desk,0,1.567,-.357);
    rounded(1.34,.046,.287,.012,wood,desk,0,1.271,-.245);
    for(const x of [-.586,.586])box(.044,.08,.236,metal,desk,x,1.211,-.245);
    // Veneered front lip and cable tray beneath the work surface.
    rounded(2.696,.047,.982,.019,wood,desk,0,1.054,0);
    box(1.87,.118,.182,white,desk,.25,.881,-.419);
    for(const x of [-.35,.34]){
      tube([[x,1.84,-.349],[x*.41,1.611,-.406],[.03,1.37,-.4],[.05,1.22,-.548],[.03,.901,-.55],[.69,.896,-.441]],.009,black,desk,24);
    }
    tube([[.51,.92,-.497],[1.18,.87,-.545],[1.44,.28,-.555],[1.73,.22,-.37]],.015,rubber,desk,19);
    const felt=canvasMap((g,w,h)=>{
      g.fillStyle='#26363b';g.fillRect(0,0,w,h);
      g.strokeStyle='#938975';g.setLineDash([4,4]);g.lineWidth=1.5;g.strokeRect(6,6,w-12,h-12);
      g.strokeStyle='#e5dcbc24';g.setLineDash([]);
      for(let i=0;i<h;i+=3){g.beginPath();g.moveTo(0,i);g.lineTo(w,i);g.stroke();}
    },1024,256);
    rounded(1.623,.013,.503,.006,ink,desk,.082,1.181,.177);
    mesh(new THREE.PlaneGeometry(1.60,.486),makeMaterial('#fff',.9,{map:felt}),desk,.082,1.189,.177).rotation.x=-Math.PI/2;

    // Sculpted keycaps follow a compact keyboard's stagger and variable key widths.
    const keys=new THREE.Group();keys.position.set(-.128,1.191,.189);keys.rotation.x=.051;desk.add(keys);
    rounded(.925,.041,.312,.013,black,keys,0,.019,0);
    rounded(.908,.014,.295,.006,metal,keys,0,.044,0);
    const rows=[
      [1,1,1,1,1,1,1,1,1,1,1,1,1,2,1],
      [1.5,1,1,1,1,1,1,1,1,1,1,1,1,1.5,1],
      [1.75,1,1,1,1,1,1,1,1,1,1,1,2.25,1],
      [2.25,1,1,1,1,1,1,1,1,1,1,1.75,1,1],
      [1.25,1.25,1.25,6.25,1,1,1,1,1,1]
    ];
    const legend=canvasMap((g,w,h)=>{
      g.clearRect(0,0,w,h);g.textAlign='center';g.textBaseline='middle';g.fillStyle='#18232c';
      const glyphs=['~1234567890-=⌫⌂','⇆QWERTYUIOP[]|↟','⇪ASDFGHJKL;’↵↡','⇧ZXCVBNM,./⇧↑·','⌃◇⌥ ⌥◇←↓→ '];
      g.font='bold 24px Arial';
      rows.forEach((row,j)=>{
        let k=0;row.forEach((units,i)=>{
          g.fillText(glyphs[j][i]||'',(k+units/2)*w/16,(j+.5)*h/5);
          k+=units;
        });
      });
    },1024,256);
    rows.forEach((row,j)=>{
      let offset=-8;
      row.forEach((units,i)=>{
        const material=(i===0&&j===0)||(j===2&&units>2)?sand:(units>1||j===4||i===row.length-1)?sage:chalk;
        rounded(.055*units-.005,.031,.05,.006,material,keys,(offset+units/2)*.055,.062,(j-2)*.056);
        offset+=units;
      });
    });
    const inkLayer=mesh(new THREE.PlaneGeometry(.88,.28),new THREE.MeshBasicMaterial({map:legend,transparent:true,depthWrite:false}),keys,0,.0783,0);
    inkLayer.rotation.x=-Math.PI/2;
    const mouse=new THREE.Group();mouse.position.set(.606,1.195,.153);mouse.rotation.y=-.163;desk.add(mouse);
    rounded(.137,.023,.206,.01,black,mouse,0,.009,0);
    mesh(new THREE.SphereGeometry(1,32,14,0,tau,0,Math.PI/2),white,mouse,0,.014,0).scale.set(.073,.064,.108);
    tube([[0,.02,-.106],[0,.054,-.083],[0,.077,-.02],[0,.078,.012]],.0023,black,mouse,12);
    cylinder(.02,.02,.013,rubber,mouse,0,.063,-.056).rotation.z=Math.PI/2;

    for(const x of [-1.094,1.094]){
      rounded(.256,.405,.19,.023,ink,desk,x,1.38,-.269);
      rounded(.221,.376,.021,.008,rubber,desk,x,1.38,-.168);
      for(const [y,r] of [[1.32,.081],[1.506,.035]]){
        circle(r,.022,black,desk,x,y,-.145);
        rim(r*.965,.004,gold,desk,x,y,-.13);
        rim(r*.69,.009,metal,desk,x,y,-.13);
        circle(r*.33,.026,rubber,desk,x,y,-.128);
      }
    }
    // Headphones hang by their padded inner band. Twin yokes hold the cups.
    const phones=new THREE.Group();phones.position.set(-1.064,1.17,.184);phones.rotation.y=.58;desk.add(phones);
    cylinder(.138,.153,.029,metal,phones,0,.015,0,32);
    rod([0,.025,-.035],[0,.592,-.035],.013,gold,phones);
    rounded(.15,.041,.091,.018,wood,phones,0,.59,-.014);
    tube([[-.191,.31,0],[-.188,.502,0],[-.132,.629,0],[0,.675,0],[.132,.629,0],[.188,.502,0],[.191,.31,0]],.022,black,phones,36);
    tube([[-.147,.539,0],[0,.633,0],[.147,.539,0]],.024,rubber,phones,22);
    for(const s of [-1,1]){
      const cup=new THREE.Group();cup.position.set(s*.154,.313,0);cup.rotation.set(-.21,s*Math.PI/2,-.044);phones.add(cup);
      rim(.086,.036,rubber,cup,0,0,-.049).scale.y=1.23;
      circle(.094,.069,black,cup,0,0,0).scale.y=1.21;
      circle(.083,.024,metal,cup,0,0,.037).scale.y=1.18;
      rim(.062,.004,gold,cup,0,0,.054);
      circle(.017,.009,gold,cup,0,0,.059,12);
      tube([[-.078,.04,.046],[-.075,.137,.04],[0,.183,.039],[.075,.137,.04],[.078,.04,.046]],.009,gold,cup,18);
    }
    // A glazed mug and an oak coaster sit outside the mouse pad.
    const mug=makeMaterial('#678682',.28),coffee=makeMaterial('#371c15',.18);
    cylinder(.142,.142,.017,wood,desk,1.109,1.18,.216,36);
    mesh(new THREE.LatheGeometry([[0,0],[.081,0],[.093,.021],[.104,.166],[.093,.166],[.081,.03],[0,.02]].map(p=>new THREE.Vector2(...p)),36),mug,desk,1.109,1.189,.216);
    cylinder(.091,.091,.005,coffee,desk,1.109,1.327,.216,32);
    tube([[1.20,1.328,.216],[1.277,1.317,.216],[1.277,1.247,.216],[1.197,1.225,.216]],.013,mug,desk,18);

    // A continuous graded light across individually bevelled, offset tiles.
    const tileColors=['#db63b8','#c15bab','#b563ce','#8559c8','#7866cb','#538bca','#527bc5','#65bbd6'];
    const diffuser=new THREE.MeshBasicMaterial({vertexColors:true});
    for(let i=0;i<8;i++){
      const x=-1.092+i*.306,y=2.791+[0,.177,.353,.177,0,.177,0,.177][i];
      const g=new THREE.CylinderGeometry(.197,.202,.046,6);g.rotateX(Math.PI/2);
      const tile=mesh(g,rubber,desk,x,y,-.594);tile.castShadow=true;
      const face=new THREE.CircleGeometry(.19,6);face.rotateZ(Math.PI/6);
      const colors=[],tone=new THREE.Color(tileColors[i]);
      for(let j=0;j<8;j++){
        const col=tone.clone().multiplyScalar(j===0?2.65:1.09+.18*Math.sin(j*1.05));
        colors.push(col.r,col.g,col.b);
      }
      face.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      mesh(face,diffuser,desk,x,y,-.57);
    }
    for(const [x,c] of [[-.78,'#c460f7'],[.78,'#58caff']]){
      const spill=new THREE.PointLight(c,1.21,2.38,2);spill.position.set(x,2.79,-.176);desk.add(spill);
    }
    // Vented enclosure with tinted side glass, motherboard, pipes and graphics card.
    const glass=new THREE.MeshPhysicalMaterial({color:'#8b91ac',roughness:.17,transparent:true,opacity:.105,depthWrite:false,side:THREE.DoubleSide});
    rounded(.546,.077,.961,.031,black,pc,0,.096,0);
    rounded(.546,.077,.961,.031,black,pc,0,1.186,0);
    for(const s of [-1,1]){
      box(.031,1.04,.895,glass,pc,s*.248,.642,.003,false);
      for(const z of [-.439,.439])rounded(.046,1.07,.055,.011,rubber,pc,s*.241,.642,z);
      for(const z of [-.319,.319])cylinder(.051,.044,.066,metal,pc,s*.191,.033,z);
    }
    box(.475,1.067,.048,black,pc,0,.641,-.446);
    box(.039,.91,.62,ink,pc,-.143,.66,-.078);
    rounded(.47,.179,.73,.014,rubber,pc,0,.219,-.064);
    rounded(.394,.128,.656,.011,metal,pc,.011,.487,-.036);
    const violet=new THREE.MeshBasicMaterial({color:'#ac76ec'});
    box(.017,.022,.572,violet,pc,.207,.49,-.045,false);
    for(let i=0;i<2;i++)box(.052,.39,.029,violet,pc,-.072,.884,.087+i*.069,false);
    for(let i=0;i<2;i++)tube([[0,.82+i*.051,-.16],[.14,.89+i*.046,-.135],[.163,1.067,.09],[.065,1.154,.21+i*.061]],.024,black,pc,20);
    const pump=rim(.103,.012,violet,pc,-.038,.881,-.149);pump.rotation.y=Math.PI/2;
    for(let i=0;i<15;i++)box(.363,.005,.018,rubber,pc,0,1.227,-.29+i*.039,false);
    circle(.02,.011,led,pc,.187,1.183,.479,12);
    const fans=[];
    const bladeAlloy=makeMaterial('#9893bc',.47,{metalness:.33,emissive:'#5f518d',emissiveIntensity:.14});
    const frame=new THREE.MeshBasicMaterial({vertexColors:true});
    for(let j=0;j<3;j++){
      const y=.303+j*.338;
      circle(.163,.053,black,pc,0,y,.405,40);
      const fanRing=new THREE.TorusGeometry(.147,.012,6,48),p=fanRing.attributes.position,tints=[];
      for(let k=0;k<p.count;k++){
        const c=new THREE.Color().setHSL(.60+j*.075+.071*p.getY(k)/.16,.92,.51).multiplyScalar(1.34);
        tints.push(...c.toArray());
      }
      fanRing.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
      mesh(fanRing,frame,pc,0,y,.462);
      const blades=[];
      for(let k=0;k<9;k++){
        const a=k*tau/9;
        for(const [r,t] of [[.029,0],[.134,.19],[.119,.71],[.029,0],[.119,.71],[.041,.54]])
          blades.push(Math.cos(a+t)*r,Math.sin(a+t)*r,0);
      }
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));geo.computeVertexNormals();
      const rotor=mesh(geo,bladeAlloy,pc,0,y,.443);
      rotor.userData.skipStaticBatch=true;fans.push(rotor);
      circle(.043,.026,black,pc,0,y,.453);
      rim(.033,.003,metal,pc,0,y,.467);
    }
    for(const x of [-.209,.209])for(const y of [.165,1.116])
      circle(.012,.012,metal,pc,x,y,.493,6);
    const spill=new THREE.PointLight('#885af1',.34,1.44,2);spill.position.set(.06,.87,.77);pc.add(spill);
    box(.458,1.012,.012,glass,pc,0,.643,.483,false);
    return t=>fans.forEach((fan,i)=>{fan.rotation.z=t*2.38+i;});
  }
  window.CoastalWorkstation={build};
})();
