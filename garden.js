/* The garden turns the corner from the veranda to the cedar woodshed. */
(() => {
  'use strict';
  function create({THREE,scene,groundY,walk,cedars,plantingHeight,geometry,materials:m,lighting,makeMaterial}) {
    const {mesh,box,timber,cylinder,rod,rounded}=geometry;
    const garden=new THREE.Group();
    garden.name='Kitchen garden and woodshed';garden.userData.batchZone='garden';
    scene.add(garden);
    let seed=1783;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const range=(a,b)=>a+next()*(b-a);
    const v=(x,y,z)=>new THREE.Vector3(x,y,z);
    // Sort by patch before creating buffers. Paths behind the walker then
    // drop out of the frustum, and each batch fits a 16-bit element index.
    const cells=new Map();
    let pos,colors,indices;
    function selectPatch({x,z}){
      const key=128*Math.floor(x/11)+Math.floor(z/11);
      let cell=cells.get(key);
      if(!cell||cell.pos.length/3+21>65535){
        cell={pos:[],colors:[],indices:[],previous:cell};
        cells.set(key,cell);
      }
      ({pos,colors,indices}=cell);
    }
    const foliage=['#456746','#71833f','#526437','#2b5339','#688245'].map(c=>new THREE.Color(c));
    const blossom=['#fff2bf','#ffc45f','#fff3d3','#ffac65'].map(c=>new THREE.Color(c));
    // Close to the lens, arc both halves along a midrib instead of making
    // a single crease. Use position, not the layout seed, for the twist.
    function closeLeaf(start,dir,width,tint){
      const offset=pos.length/3, length=dir.length();
      const side=v(-dir.z,0,dir.x).normalize(),axis=dir.clone().normalize();
      const phase=start.x*57+start.y*11+start.z*32+dir.x*22;
      const shape=tint.r>.7?.54:.80,arc=Math.min(length*.46,width*2.1);
      const up=side.clone().cross(axis).normalize();
      for(let j=0;j<=6;j++){
        const t=j/6,bend=Math.sin(t*Math.PI),r=width*Math.pow(bend,shape)*(1.18-.45*t);
        const mid=start.clone().addScaledVector(dir,t);
        mid.y+=arc*bend;
        mid.addScaledVector(side,width*.32*bend*Math.sin(phase));
        for(const k of [-1,0,1]){
          const p=mid.clone().addScaledVector(side,r*k);
          p.addScaledVector(up,r*(k===0?.21:k*.38*Math.sin(phase+t*2.07)));
          const shade=(.41+.53*t+.17*bend)*(k===0?1.23:k===1?.96:.81);
          pos.push(p.x,p.y,p.z);colors.push(tint.r*shade,tint.g*shade,tint.b*shade*.93);
        }
        if(j>0)for(let k=0;k<2;k++){
          const a=offset+(j-1)*3+k;
          indices.push(a,a+1,a+3,a+3,a+1,a+4);
        }
      }
    }
    // Keep whole leaves together even where two patches meet.
    function blade(start,end,width,tint){
      selectPatch(start);
      const dir=end.clone().sub(start),cross=v(-dir.z,0,dir.x).normalize().multiplyScalar(width);
      const veranda=start.x>-11.6 && start.z>0 && start.z<11.4;
      const byPath=start.x>-23.3 && start.x<-19.05 && start.z>1 && start.z<9.65;
      const underGlass=start.y>7.33&&Math.abs(start.x+30.65)<3&&Math.abs(start.z-3.3)<2.4;
      if((veranda||byPath||underGlass) && start.y>2.6 && width>(veranda?.009:.024) && dir.lengthSq()>.00001){
        closeLeaf(start,dir,width,tint);return;
      }
      const heart=start.clone().lerp(end,.49);heart.y+=width*.76;
      const offset=pos.length/3;
      for(const [p,k] of [[start,.46],[heart.clone().add(cross),.93],[end,1.12],[heart.clone().sub(cross),.84],[heart,1]]){
        pos.push(p.x,p.y,p.z);colors.push(tint.r*k,tint.g*k,tint.b*k);
      }
      pos[pos.length-2]+=width*.35;
      for(let j=0;j<4;j++)indices.push(offset+j,offset+(j+1)%4,offset+4);
    }
    function rosette(p,size,petals){
      for(let i=0;i<petals;i++){
        const angle=i*6.283/petals;
        blade(p,p.clone().add(v(Math.cos(angle)*size,range(.05,.55)*size,Math.sin(angle)*size)),size*.27,blossom[petals%4]);
      }
    }
    function tuft(x,y,z,s,count,bloom){
      for(let j=0;j<count;j++){
        const a=j*2.4, dx=Math.cos(a),dz=Math.sin(a), r=s*range(.25,.72);
        const foot=v(x+dx*r*.28,y,z+dz*r*.28);
        const tip=v(x+dx*r,y+s*range(.18,.78),z+dz*r);
        blade(foot,tip,s*range(.045,.115),foliage[j%5]);
        if(bloom&&j%12===0){
          tip.y+=s*.21;
          blade(foot,tip,s*.008,foliage[1]);rosette(tip,s*range(.085,.152),j%5===0?5:7);
        }
      }
    }
    function ivy(x,y,z,s,axis){
      const f=range(0,6);
      let p=v(x,y,z);
      for(let j=0;j<16;j++){
        const amp=s*.064*Math.sin(j*.51+f),w=s*range(.063,.15)*(1-j*.022);
        const q=v(x+amp*axis,y-j*s/16,z+amp*(1-axis));
        blade(p,q,.008,foliage[2]);
        for(const sign of [-1,1]){
          const dx=sign*w*range(.3,1.25),dz=w*range(.5,1);
          blade(q,q.clone().add(v(axis?dx:-dz,-w*.92,axis?dz:dx)),w*.52,foliage[(j+2+sign)%5]);
        }
        p=q;
      }
    }
    const clay=makeMaterial('#995d44',.88,{bumpMap:m.rock.map,bumpScale:.004}),
      glaze=makeMaterial('#39575a',.33,{envMapIntensity:.74});
    function crock(x,y,z,r,finish){
      walk.pole(x,z,r);
      const profile=[[.03,0],[.64,0],[.93,.64],[.96,1.13],[.86,1.38],[1,1.42],[1,1.55],[.81,1.55],[.80,1.35]];
      const g=new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a*r,b*r)),20);
      const pot=mesh(g,finish,garden,x,y,z);pot.castShadow=pot.receiveShadow=true;
      cylinder(.83*r,.80*r,.05,m.trim,garden,x,y+1.42*r,z);
      tuft(x,y+1.43*r,z,r*2.6,52,true);
    }
    // Narrow troughs are hung outside the rail. Keep the sliding door unobstructed.
    for(const z of [1.28,9.94]){
      rounded(.42,.33,1.36,.035,m.darkWood,garden,-4.99,3.21,z);
      for(const offset of [-.52,.52])box(.46,.36,.045,m.metal,garden,-4.99,3.21,z+offset);
      for(let i=-2;i<=2;i++){
        tuft(-4.99,3.36,z+i*.26,.53,28,true);
        ivy(-4.77,3.43,z+i*.26,range(.42,.81),0);
      }
    }
    crock(-10.63,2.53,7.98,.33,glaze);
    crock(-10.03,2.53,8.36,.23,clay);
    crock(-5.69,2.53,10.38,.36,glaze);
    // A trailing basket beside the porch lamp, suspended from the eaves.
    for(const z of [1.41,8.12]){
      const x=-10.83,bottom=5.67;
      walk.ceiling(x,z,.49,.49,bottom);
      const pottery=[[.132,0],[.154,.017],[.185,.071],[.206,.121],[.229,.199],[.239,.212],[.244,.236],[.233,.254],[.224,.244]];
      const pot=mesh(new THREE.LatheGeometry(pottery.map(p=>new THREE.Vector2(...p)),32),glaze,garden,x,bottom,z);
      pot.castShadow=pot.receiveShadow=true;
      for(const [r,y] of [[.189,.081],[.197,.098],[.235,.231]])
        mesh(new THREE.TorusGeometry(r,.007,5,32),m.wicker,garden,x,bottom+y,z).rotation.x=Math.PI/2;
      for(let j=0;j<3;j++){
        const a=j*2.094;
        rod([x+Math.cos(a)*.22,bottom+.14,z+Math.sin(a)*.22],[x,6.86,z],.009,m.trim,garden,5);
      }
      tuft(x,bottom+.236,z,.44,44,true);
      for(let i=0;i<7;i++)ivy(x+.20*Math.cos(i),bottom+.243,z+.197*Math.sin(i),range(.28,.75),1);
    }

    // Split rounds rest on a raised rack. The bank rises steeply along this wall.
    const shed=new THREE.Group();shed.name='Cedar log store';shed.position.set(-19.06,0,5.73);
    shed.rotation.y=-Math.PI/2;garden.add(shed);
    walk.solid(-19.57,5.73,1.17,2.61);
    walk.solid(-19.52,2.46,.89,2.67);
    // Uneven growth rings and radial checks on the sawn faces. Rotation and
    // scale vary per log, while the bark follows the axis of the cylinder.
    const endGrain=CoastalCraft.print(THREE,256,256,(c,w,h)=>{
      c.fillStyle='#d6a671';c.fillRect(0,0,w,h);
      c.translate(122,131);
      for(let i=1;i<26;i++){
        c.beginPath();
        for(let j=0;j<=120;j++){
          const a=6.283185*j/120;
          const r=i*(5.74+.095*Math.sin(7*a)+.15*Math.cos(3*a))+.75*Math.sin(4*a+.82*i);
          c.lineTo(Math.cos(a)*r,Math.sin(a)*r);
        }
        c.lineWidth=1.78+.89*Math.sin(i*4);
        c.strokeStyle=i%4?'#81492589':'#fff2c571';c.stroke();
      }
      for(const a of [.19,2.03,3.52,5.41]){
        c.save();c.rotate(a);c.beginPath();
        c.moveTo(145,-3);c.lineTo(110,1);c.lineTo(62+33*Math.sin(3*a),-3);
        c.lineTo(107,-1);c.lineTo(147,-9);c.fillStyle='#442313ca';c.fill();c.restore();
      }
    });
    const bark=makeMaterial('#997460',.94,{map:m.wood.map,bumpMap:m.wood.bumpMap,bumpScale:.012});
    const sap=makeMaterial('#ead9bc',.94,{map:endGrain,bumpMap:endGrain,bumpScale:.0017});
    const heart=sap.clone();heart.color.set('#c7a186');
    for(const x of [-1.16,1.16]){
      for(const z of [.12,.85])timber(.108,3.65,.12,m.wood,shed,x,3.6,z);
      timber(.15,.18,1.05,m.darkWood,shed,x,3.17,.48);
      rod([x,4.82,.85],[x,5.21,.35],.047,m.wood,shed,7);
    }
    for(let j=0;j<6;j++)timber(2.39,.095,.148,m.wood,shed,0,3.29,.12+j*.152);
    timber(2.64,.141,1.27,m.darkWood,shed,0,5.45,.53).rotation.x=.18;
    for(let i=-7;i<=7;i++)timber(.17,.072,1.34,m.wood,shed,i*.175,5.55,.53).rotation.x=.18;
    timber(2.72,.13,.14,m.trim,shed,0,5.40,1.16);
    const logShape=new THREE.CylinderGeometry(1,.94,1,17);
    const endShape=new THREE.CircleGeometry(1,17);
    for(let row=0;row<7;row++)for(let j=0;j<9-(row%2);j++){
      if(row>4&&j>11-row)continue;
      const r=range(.098,.125),x=-.96+j*.24+row%2*.12,y=3.46+row*.205+range(-.01,.01);
      const length=range(.62,.84);
      const log=mesh(logShape,bark,shed,x,y,.08+length/2);
      log.scale.set(r,length,r);log.rotation.x=Math.PI/2;log.castShadow=log.receiveShadow=true;
      const ring=mesh(endShape,j%3?sap:heart,shed,x,y,.083+length);
      ring.scale.set(r*.89,r*.81,1);ring.rotation.z=range(0,3);ring.receiveShadow=true;
      ring.scale.y*=range(.94,1.06);
    }
    // A trellis, evergreen climbers and a slatted garden bench on the lee side.
    for(let i=0;i<10;i++)timber(.09,2.35,.068,m.wood,garden,-19.12,4.68,1.15+i*.288);
    for(let i=0;i<6;i++)timber(.085,.075,2.82,m.wood,garden,-19.15,3.68+i*.405,2.45);
    for(let i=0;i<18;i++)ivy(-19.23,5.81,1.13+i*.151,range(.48,2.08),0);
    for(let i=0;i<11;i++)ivy(-20.19,5.49,4.52+i*.24,range(.23,.69),0);
    for(let i=0;i<5;i++)timber(.122,.079,2.63,m.wood,garden,-19.34-i*.129,3.75,2.46);
    for(const z of [1.4,3.5])for(const x of [-19.34,-19.85])timber(.128,2.14,.107,m.trim,garden,x,2.65,z);
    crock(-19.62,3.8,1.63,.225,glaze);
    crock(-19.6,3.8,2.08,.155,clay);
    const amber=new THREE.MeshBasicMaterial({color:new THREE.Color(4.2,1.54,.26)});
    function pathLight(x,z,s){
      walk.pole(x,z,.117);
      const y=groundY(x,z),height=.82*s;
      timber(.134,height+.1,.134,m.darkWood,garden,x,y+height*.5-.05,z);
      timber(.255,.065,.255,m.trim,garden,x,y+height,z);
      cylinder(.091,.092,.239,amber,garden,x,y+height+.14,z,8).castShadow=false;
      cylinder(.064,.178,.104,m.metal,garden,x,y+height+.31,z,8);
      for(const k of [-1,1])for(const l of [-1,1])
        box(.019,.25,.019,m.metal,garden,x+k*.078,y+height+.14,z+l*.078,false);
      lighting.halo(garden,x,y+height+.14,z,1.31,.67);
      tuft(x,y-.08,z,.51,22,false);
    }
    for(const [x,z,s] of [[-11.28,13.46,.87],[-13.67,9.84,.68],[-18,9.99,.86],[-20.69,7.9,.81],[-22.06,5.62,.64],[-20.46,2.35,.74],[-23.58,1.01,.71]])pathLight(x,z,s);
    for(const z of [4.07,7.46]){
      timber(.12,.63,.24,m.darkWood,garden,-19.1,5,z);
      rod([-19.09,5.27,z],[-19.56,5.27,z],.031,m.metal,garden);
      cylinder(.126,.132,.403,amber,garden,-19.48,4.96,z,12);
      cylinder(.055,.233,.147,m.metal,garden,-19.48,5.21,z,12);
      cylinder(.159,.14,.06,m.metal,garden,-19.48,4.74,z,12);
      for(let i=0;i<5;i++){
        const x=-19.48+.133*Math.cos(i*1.257),zz=z+.133*Math.sin(i*1.257);
        rod([x,4.76,zz],[x,5.15,zz],.009,m.metal,garden,4);
      }
      lighting.halo(garden,-19.58,4.96,z,1.65,.65);
      lighting.warmLight(garden,-19.93,4.95,z,6.8,5.4);
    }
    lighting.warmLight(garden,-21.94,4.46,5.62,3.4,4.7);
    // Ferns and wildflowers run along the outside of the bend and up the steps.
    for(let i=0;i<108;i++){
      const z=range(2.9,10),x=range(-23.49,-22.19)-Math.max(0,5-z)*.44;
      tuft(x,groundY(x,z)-.092,z,range(.24,.82),18,true);
    }
    for(let i=0;i<78;i++){
      const x=range(-19.9,-12.54),z=range(10.26,12.24);
      tuft(x,groundY(x,z)-.09,z,range(.29,.87),22,true);
    }
    for(let i=0;i<36;i++){
      const x=range(-20.42,-19.97),z=range(1.2,8.45);
      tuft(x,groundY(x,z)-.09,z,range(.37,.78),20,true);
    }
    for(let i=0;i<68;i++){
      const x=i%2?range(-13.07,-12.45):range(-8.37,-7.18),z=range(11.52,16.22);
      tuft(x,groundY(x,z)-.07,z,range(.29,.62),21,true);
    }
    // The glasshouse is set across the slope, with the gable looking down the
    // steps. Keep the frame thin enough to read the pots through the glazing.
    function glasshouse(){
      const frame=makeMaterial('#463e32',.56,{metalness:.28});
      const brick=makeMaterial('#796052',.95,{bumpMap:m.rockAsset,bumpScale:.007});
      const cap=makeMaterial('#9a8a73',.99);
      const oak=m.wood.clone();oak.color.set('#baa07d');
      const brass=makeMaterial('#c89153',.42,{metalness:.42});
      const sage=makeMaterial('#537470',.36,{metalness:.32,envMapIntensity:.80});
      const porcelain=makeMaterial('#e5dbb5',.27,{envMapIntensity:.72});
      // Separate receivers keep the shadows on the shelves and the timber
      // deck below them on the correct side of the glass.
      const benchTop=oak.clone(),boards=oak.clone();
      boards.color.set('#b79f83');benchTop.color.set('#d5b584');
      const g=new THREE.Group();g.name='Hillside conservatory';garden.add(g);
      const site=CoastalHillside.site;
      g.position.set(site.x,site.y,site.z);g.rotation.y=site.yaw;
      g.updateMatrixWorld();
      const world=(x,y,z)=>v(x,y,z).applyMatrix4(g.matrixWorld);
      const X=1.62,Z=site.halfDepth,eave=2.90,peak=4.06,door=.69;
      walk.floor(site.x,site.z,3.55,4.69,site.y+.052,site.yaw);
      walk.ceiling(site.x,site.z,3.66,2*Z,site.y+3.38,site.yaw);
      for(const s of [-1,1]){
        // The benches run underneath both glazed side walls. Both short ends
        // have the same sliding opening onto the forest and the stone steps.
        const lintel=world(0,0,s*(Z+.09));
        walk.ceiling(lintel.x,lintel.z,2*X+.25,.30,site.y+2.788,site.yaw);
        const side=world(s*1.30,0,0);
        walk.solid(side.x,side.z,.783,2*Z+.11,site.yaw);
        for(const end of [-Z,Z])walk.barrier(world(s*door,0,end),world(s*X,0,end),.055);
      }
      const beam=(x,y,z,w,h,d,mat=frame)=>box(w,h,d,mat,g,x,y,z,false);
      const bar=(p,q,width=.025,mat=frame)=>{
        const b=rod(p,q,width,mat,g,6);b.castShadow=false;return b;
      };
      // Masonry footing, apron and low timber kickboards.
      beam(0,-.88,0,3.42,1.65,4.56,brick);
      beam(0,-.055,0,3.56,.12,4.69,cap);
      for(let j=-6;j<=6;j++)timber(.226,.054,4.60,boards,g,j*.232,.026,0).castShadow=false;
      for(const side of [-1,1]){
        beam(0,.046,side*(Z+.048),1.42,.037,.134,brass);
        for(const offset of [-.034,.034])beam(0,.066,side*(Z+.048)+offset,1.4,.009,.014,frame);
      }
      for(let k=0;k<4;k++)for(let i=0;i<7;i++){
        const x=-1.46+i*.484+(k%2?.055:0);
        beam(x,-.22-k*.27,Z+.112,.46,.247,.072,(i+3*k)%4===1?cap:brick);
      }
      for(const s of [-1,1]){
        beam(s*X,.215,0,.135,.43,2*Z,oak);
        beam(s*X,.45,0,.18,.07,2*Z+.08);
        beam(s*X,1.54,0,.05,.036,2*Z);
        beam(s*X,eave,0,.115,.094,2*Z+.22);
        beam(s*1.79,eave-.12,0,.092,.09,2*Z+.35);
        for(let j=-3;j<=3;j++){
          const z=j*Z/3;
          beam(s*X,eave/2+.18,z,.066,eave-.36,.062);
          bar([s*1.79,eave-.12,z],[0,peak,z],j%3?.03:.052);
        }
        bar([s*.88,peak-.626,-Z-.12],[s*.88,peak-.626,Z+.12],.028);
        beam(0,eave,s*Z,2*X,.11,.12);
        for(let j=-3;j<=3;j++){
          const x=[-X,-1.148,-door,0,door,1.148,X][j+3];
          if(j!==0)beam(x,eave*.5,s*Z,.068,eave,.074);
          bar([x,eave,s*Z],[x,peak-Math.abs(x)*.71,s*Z],.022);
        }
        for(const side of [-1,1]){
          const cx=side*(X+door)*.5;
          beam(cx,.196,s*Z,X-door,.39,.105,oak);
          beam(cx,1.54,s*Z,X-door,.04,.06);
          const rail=s*(Z+.09),hx=side*(door+.13);
          for(const px of [door+.067,door+.68])beam(side*px,eave*.5,rail,.046,eave-.08,.055);
          for(const y of [.53,1.46,2.78])beam(side*(door+.37),y,rail,.64,.048,.06);
          bar([hx,1.20,rail],[hx,1.20,rail+.074*s],.019,brass);
          bar([hx,1.46,rail],[hx,1.46,rail+.074*s],.019,brass);
          bar([hx,1.20,rail+.074*s],[hx,1.46,rail+.074*s],.023,brass);
          beam(side*(door+.37),.278,rail,.621,.446,.056,oak);
          bar([0,eave,s*Z],[side*1.08,eave+.38,s*Z],.023,brass);
        }
        bar([0,peak-.04,s*(Z+.135)],[0,peak+.23,s*(Z+.135)],.032,brass);
        cylinder(.003,.067,.20,brass,g,0,peak+.23,s*(Z+.135),8);
      }
      beam(0,peak,0,.143,.09,2*Z+.45);
      for(const side of [-1,1])beam(0,2.82,side*(Z+.09),2.9,.064,.083,brass);
      const glassPos=[],glassColors=[];
      function pane(points,low,top){
        for(const i of points.length===4?[0,1,2,0,2,3]:[0,1,2]){
          glassPos.push(...points[i]);
          glassColors.push(...new THREE.Color(i<2?low:top).toArray());
        }
      }
      for(const s of [-1,1]){
        pane([[s*X,.40,-Z],[s*X,.40,Z],[s*X,eave,Z],[s*X,eave,-Z]],'#b26931','#b89681');
        for(const t of [-1,1]){
          pane([[t*X,.42,s*Z],[t*door,.42,s*Z],[t*door,eave,s*Z],[t*X,eave,s*Z]],'#bc6734','#c89262');
        }
        pane([[-X,eave,s*Z],[X,eave,s*Z],[0,peak,s*Z]],'#c98649','#907976');
        pane([[s*1.78,eave-.10,-Z-.1],[s*1.78,eave-.10,Z+.1],[0,peak,Z+.1],[0,peak,-Z-.1]],'#735b67','#9f96ad');
      }
      const shell=new THREE.BufferGeometry();
      shell.setAttribute('position',new THREE.Float32BufferAttribute(glassPos,3));
      shell.setAttribute('color',new THREE.Float32BufferAttribute(glassColors,3));
      const glazing=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.19});
      mesh(shell,glazing,g).name='Greenhouse panes';
      // Thrown pots have a recessed soil surface. The hanging ones hang
      // from three separate wires so the supports clear the leaves.
      const soil=makeMaterial('#403329',.96,{bumpMap:m.rock.map,bumpScale:.014});
      const potShape=new THREE.LatheGeometry([[.06,.014],[.67,.014],[.73,.08],[.78,.36],[.94,1.11],
        [1.02,1.14],[1.04,1.26],[1.015,1.31],[.91,1.31],[.87,1.25],[.81,.92]]
        .map(t=>new THREE.Vector2(...t)),24);
      const lilac=['#ab87ae','#c29acf','#82729c','#dcc7e3'].map(t=>new THREE.Color(t));
      // Narrow stems terminate in whorls of small flowers. The plants in
      // the hanging baskets have different proportions from the seed pots.
      function spikes(p,r){
        for(let k=0;k<9;k++){
          const a=k*2.4+Math.sin(p.x*3),h=r*(2.25+.88*Math.sin(k*4+p.z));
          const tip=p.clone().add(v(Math.cos(a)*r*1.19,h,Math.sin(a)*r*1.19));
          const base=p.clone().lerp(tip,.31);base.y=p.y;
          blade(base,tip,r*.027,foliage[k%5]);
          for(let j=0;j<6;j++){
            const q=base.clone().lerp(tip,.37+j*.122);
            const size=r*(j<3?.55:.187);
            for(let s=0;s<3;s++){
              const angle=a+j*1.53+s*2.094;
              blade(q,q.clone().add(v(Math.cos(angle),j<3?.58:1.13,Math.sin(angle)).multiplyScalar(size)),
                size*(j<3?.14:.51),j<3?foliage[k%5]:lilac[(k+s+j)%4]);
            }
          }
        }
      }
      function grow(x,y,z,r,finish,hanging,herb=false){
        const pot=mesh(potShape,finish,g,x,y,z);pot.scale.setScalar(r);pot.receiveShadow=true;
        cylinder(.89*r,.83*r,.038,soil,g,x,y+r*1.095,z,22).castShadow=false;
        const p=world(x,y+r*1.14,z);
        if(hanging){
          for(let j=0;j<3;j++){
            const a=j*Math.PI*2/3;
            bar([x+r*Math.cos(a),y+1.21*r,z+r*Math.sin(a)],[x,y+.87,z],.006,brass);
            ivy(p.x+Math.cos(a)*r,p.y+.02,p.z+Math.sin(a)*r,.36+.17*j,j%2);
          }
          bar([x,y+.87,z],[x,peak-.721*Math.abs(x),z],.01,brass);
        }
        tuft(p.x,p.y,p.z,r*range(2.29,3.65)*(herb?.5:hanging?.70:1),hanging?28:22,true);
        if(herb)spikes(p,r);
        if(!hanging&&z<1.22){
          const tx=x-Math.sign(x)*r*.59;
          bar([tx,y+r,z],[tx,y+r+.13,z],.006,oak);
          beam(tx,y+r+.15,z,.016,.061,.115,cap);
        }
      }
      for(const s of [-1,1]){
        beam(s*1.27,.792,0,.63,.078,4.03,benchTop);
        for(const x of [.99,1.55])beam(s*x,.729,0,.045,.11,3.96);
        for(const z of [-1.82,0,1.82]){
          for(const x of [1.027,1.50])beam(s*x,.401,z,.061,.746,.062);
          beam(s*1.26,.32,z,.59,.053,.085);
        }
        // Offset young cuttings to the front and group mature plants
        // near the glass. Leave a working surface for the watering can.
        const pots=s<0?[
          [1.27,-1.73,.18,glaze],[1.18,-1.23,.16,clay,true],[1.31,-.76,.195,porcelain],
          [1.22,-.28,.142,clay,true],[1.34,.067,.13,glaze],[1.14,.39,.136,clay],
          [1.39,1.58,.126,clay,true],[1.16,1.81,.117,porcelain]
        ]:[
          [1.35,-1.81,.124,clay],[1.14,-1.56,.119,glaze],[1.27,-1.11,.198,clay],
          [1.21,-.57,.191,glaze,true],[1.32,-.03,.162,porcelain],[1.18,.39,.122,clay,true],
          [1.31,.88,.185,clay],[1.26,1.62,.229,glaze,true]
        ];
        for(const [x,z,r,finish,herb] of pots)grow(s*x,.831,z,r,finish,false,herb);
        for(const z of s<0?[-1.46,.16]:[-.77,1.38]){
          grow(s*1.11,s<0?1.89:1.68,z,s<0?.181:.203,z<0?clay:glaze,true);
        }
        // A pair of nursery crates and a stack of spare terracotta pots.
        for(let i=0;i<3;i++){
          const y=.144+i*.093;
          for(const dir of [-1,1]){
            beam(s*1.25+dir*.277,y,-.86,.048,.077,1.20,oak);
            beam(s*1.25,y,-.86+dir*.577,.53,.077,.048,oak);
          }
          const pot=mesh(potShape,i===2?glaze:clay,g,s*1.26,.056+i*.058,1.10);pot.scale.setScalar(.21);
        }
        for(const z of [-1.39,-.335])for(const x of [1.02,1.48])beam(s*x,.24,z,.069,.364,.068,oak);
        for(const z of [-1.19,.96]){
          const hook=bar([s*.015,peak,z],[s*.015,3.27,z],.011);
          hook.receiveShadow=false;
        }
      }
      // A tapered spout, open neck, rolled rims and a cane grip on the
      // watering can leave the aisle clear at the front end of the bench.
      function wateringCan(){
        const can=new THREE.Group();g.add(can);can.position.set(-1.26,.832,.93);can.rotation.y=.23;
        const form=[[0,0],[.155,0],[.168,.014],[.169,.024],[.16,.033],[.16,.266],[.157,.284],
          [.128,.301],[.124,.309],[.114,.306],[.114,.295],[.139,.276],[.145,.25],[.145,.02],[0,.02]];
        mesh(new THREE.LatheGeometry(form.map(p=>new THREE.Vector2(...p)),30),sage,can);
        for(const [r,y] of [[.165,.021],[.16,.262],[.121,.308]]){
          mesh(new THREE.TorusGeometry(r,.006,6,28),brass,can,0,y,0).rotation.x=Math.PI/2;
        }
        const spout=v(0,.31,.40),base=v(0,.059,.08),axis=spout.clone().sub(base);
        function nozzle(a,b,length,at,mat){
          const piece=cylinder(a,b,length,mat,can,...at.toArray(),16);
          piece.castShadow=false;piece.quaternion.setFromUnitVectors(v(0,1,0),axis.clone().normalize());
        }
        nozzle(.019,.049,axis.length(),base.clone().lerp(spout,.5),sage);
        axis.normalize();
        nozzle(.062,.023,.071,spout,brass);
        const face=spout.clone().addScaledVector(axis,.037);
        nozzle(.055,.055,.004,face,brass);
        const across=v(0,axis.z,-axis.y),hole=new THREE.CircleGeometry(.0041,6);
        const normal=new THREE.Quaternion().setFromUnitVectors(v(0,0,1),axis);
        for(const [n,r] of [[1,0],[6,.020],[13,.041]])for(let i=0;i<n;i++){
          const a=2*Math.PI*i/n,q=face.clone().addScaledVector(axis,.0028).addScaledVector(across,Math.sin(a)*r);
          q.x+=Math.cos(a)*r;
          mesh(hole,m.metal,can,...q.toArray()).quaternion.copy(normal);
        }
        geometry.tube([[0,.078,-.135],[0,.088,-.259],[0,.20,-.293],[0,.266,-.251],[0,.256,-.15]],.013,sage,can,20);
        geometry.tube([[0,.236,-.16],[0,.433,-.142],[0,.51,0],[0,.423,.144],[0,.242,.158]],.012,brass,can,22);
        geometry.tube([[0,.492,-.076],[0,.51,0],[0,.492,.076]],.019,oak,can,10);
      }
      wateringCan();
      for(const z of [-1.19,.96]){
        const lamp=world(0,0,z);
        walk.ceiling(lamp.x,lamp.z,.51,.51,site.y+3.006,site.yaw);
        cylinder(.074,.248,.137,brass,g,0,3.22,z,22);
        cylinder(.068,.066,.137,amber,g,0,3.098,z,16).castShadow=false;
        cylinder(.098,.086,.029,frame,g,0,3.021,z,16);
        for(let j=0;j<4;j++){
          const x=Math.cos(j*1.57)*.078,t=z+Math.sin(j*1.57)*.078;
          bar([x,3.024,t],[x,3.17,t],.007,frame);
        }
        lighting.halo(g,0,3.09,z,1.14,.50);
        lighting.warmLight(g,0,2.97,z,5.36,5.35);
      }
      CoastalLighting.contactShadows(THREE,g,[boards],[0,.053,0,3.24,4.64],1.10,256);
      CoastalLighting.contactShadows(THREE,g,[benchTop],[0,.831,0,3.24,4.12],.59,256);
      // Hanging vines and planters wrap the stone base, below the sightline.
      for(let i=0;i<13;i++){
        const p=world(-1.77,.43,-1.98+i*.32);
        ivy(p.x,p.y,p.z,range(.58,1.04),1);
        const base=world(-1.95,0,-2.03+i*.34);
        tuft(base.x,groundY(base.x,base.z)-.1,base.z,range(.78,1.39),22,true);
      }
      for(const s of [-1,1]){
        const p=world(s*1.24,0,Z+.55);
        crock(p.x,groundY(p.x,p.z),p.z,.32,clay);
      }

    }

    function gardenSteps(){
      const path=CoastalHillside.steps(THREE),door=path.getPoint(0);
      const shale=['#756965','#857368','#665d56','#777064'].map(t=>makeMaterial(
        new THREE.Color(t).multiplyScalar(4.2),.86,{map:m.rockAsset,bumpMap:m.rockAsset,bumpScale:.011}));
      const wood=m.wood.clone();wood.color.set('#bc9f81');
      const n=Math.ceil(path.getLength()/.42);
      const station=(d,r=0)=>{
        const t=THREE.MathUtils.clamp(d/n,0,1);
        const p=path.getPointAt(t),f=path.getTangentAt(t);f.y=0;f.normalize();
        p.x+=f.z*r;p.z-=f.x*r;
        return {p,angle:Math.atan2(f.x,f.z)};
      };
      // Two flights and a level turn. Share the radial edges of adjoining
      // treads so even the outside of the tight bend has continuous support.
      function course(j,y,bottom,width,material,gap){
        const geom=new THREE.BoxGeometry(1,1,1),pos=geom.attributes.position;
        const ends=[station(j+gap),station(j+1-gap)];
        for(let k=0;k<pos.count;k++){
          const {p,angle}=ends[pos.getZ(k)>0?1:0];
          const d=pos.getX(k)*width;
          pos.setXYZ(k,p.x+Math.cos(angle)*d,pos.getY(k)>0?y:bottom,p.z-Math.sin(angle)*d);
        }
        geom.computeVertexNormals();
        mesh(geom,material,garden).receiveShadow=true;
      }
      const upper=Math.round(.30*n),turn=Math.round(.42*n),lower=Math.round(.82*n);
      const landing=path.getPoint(1);
      const finalY=groundY(landing.x,landing.z)+.16;
      let last=null;
      for(let j=0;j<n;j++){
        const {p,angle}=station(j+.5);
        const y=THREE.MathUtils.lerp(door.y-.10,5.15,Math.min(j/upper,1))
          -(5.15-finalY)*THREE.MathUtils.clamp((j-turn)/(lower-turn),0,1)
          -.009*Math.max(0,j-lower);
        const bottom=Math.min(y-.52,groundY(p.x,p.z)-.56);
        const a=station(j).p,b=station(j+1).p;
        walk.floor(p.x,p.z,1.28,Math.hypot(a.x-b.x,a.z-b.z)+.086,y,angle);
        course(j,y-.118,bottom,1.19,shale[2],0);
        course(j,y,y-.126,range(1.26,1.32),shale[j%4],.012);
        const stagger=range(-.02,.02);
        if(j%3===0&&j< n-5){
          const {p:q}=station(j+.5,-.75+stagger);
          const foot=groundY(q.x,q.z)-.16,top=y+.77;
          box(.105,top-foot,.105,wood,garden,q.x,(top+foot)/2,q.z,false).rotation.y=angle;
          if(last)walk.barrier(last,q,.052);
          if(last)for(const drop of [.08,.46]){
            rod([last.x,last.y-drop,last.z],[q.x,top-drop,q.z],.047,wood,garden,6).castShadow=false;
          }
          last=v(q.x,top,q.z);
        }
        for(const side of [-1,1]){
          const {p:q}=station(j+.5,side*range(1.06,1.31));
          const floor=groundY(q.x,q.z);
          if(q.x>-22.7&&q.z<10.1)continue;
          if(j%2===0){
            const slab=box(range(.5,.9),range(.27,.52),range(.63,.97),shale[j%3],garden,q.x,floor+.03,q.z,false);
            slab.rotation.set(range(-.21,.19),angle+range(-.21,.32),range(-.22,.23));
          }
          for(let i=0;i<3;i++){
            const {p:sprout}=station(j+range(.14,.84),side*range(1.12,1.57));
            tuft(sprout.x,groundY(sprout.x,sprout.z)-.06,sprout.z,range(.34,.79),18,i===0);
          }
        }
      }
      for(const [step,offset] of [[1.6,-.84],[7.5,.85],[13.8,-.93],[18.45,.87],[24.6,-.86]]){
        const {p}=station(step,offset);
        const height=Math.max(.66,Math.min(1.28,(p.y-groundY(p.x,p.z))+.60));
        pathLight(p.x,p.z,height);
      }
      lighting.warmLight(garden,-26.21,6.79,5.29,5.4,5.28);
      lighting.warmLight(garden,-24.3,5.26,10.68,5.5,5.9);
      garden.userData.conservatory={door:door.toArray(),treads:n};
    }
    glasshouse();
    gardenSteps();

    // A low, irregular skirt of thrift, heather and straw catches the lantern
    // light. Follow the rock tops as well as the underlying terrain triangles.
    const herb=['#485633','#757333','#68764a','#8b804c','#59705a'].map(c=>new THREE.Color(c));
    const flowers=['#dfab42','#eed2a0','#b894bb','#c9943d','#d9bf77'].map(c=>new THREE.Color(c));
    function meadow(x,z,spread,tall,clusters,dense){
      for(let j=0;j<clusters;j++){
        const angle=j*2.4,r=spread*Math.sqrt(next());
        const px=x+Math.sin(angle)*r,pz=z+.77*Math.cos(angle)*r;
        if((px>-11.92&&pz<18.25&&pz> -3.1)||walk.closest(px,pz,.98))continue;
        if(Math.hypot(px-walk.seat.x,pz-walk.seat.z)<1.93)continue;
        const y=Math.max(groundY(px,pz),plantingHeight(px,pz)-.12);
        const grass=herb[j%herb.length],bloom=flowers[(j+Math.floor(x*x))%flowers.length];
        const h=tall*range(.41,1.08);
        for(let i=0;i<(dense?11:6);i++){
          const a=i*2.4+angle,dx=Math.cos(a),dz=Math.sin(a);
          const foot=v(px+dx*.063,y-.11,pz+dz*.063);
          const tip=v(px+h*(dx*.31-.16),y+h*range(.34,.86),pz+h*dz*.33);
          blade(foot,tip,h*range(.018,.059),grass);
        }
        if(!dense||next()<.34)continue;
        for(let i=0;i<3;i++){
          const top=v(px+range(-.31,.074),y+h*range(.81,1.35),pz+range(-.19,.19));
          const foot=v(px,y-.11,pz);
          blade(foot,top,.012,grass);
          if(j%3===0){
            for(let k=0;k<5;k++){
              const p=top.clone().lerp(foot,.04*k);
              blade(p,p.clone().add(v(-.058,.12,range(-.05,.05))),.022,bloom);
            }
          }else{
            const length=range(.034,.069);
            for(let k=0;k<5;k++){
              const a=k*1.257+i*.17;
              blade(top,top.clone().add(v(Math.cos(a)*length,range(.013,.048),Math.sin(a)*length)),.027,bloom);
            }
          }
        }
      }
    }
    for(const a of [
      [-29.5,8.4,2.1,1,37],[-24.3,13.5,1.9,.74,34],[-23.6,3.12,1.05,.85,19],
      [-24.8,.6,1.82,.75,41],[-20.53,14.81,1.90,.82,39],[-18.2,14.1,1.34,.76,23],
      [-16.54,17.6,1.37,.83,23],[-14.28,19.82,1.83,.71,35],[-12.24,20.48,1.16,.78,21],
      [-11.34,22.64,1.63,.68,26],[-16.51,11.62,1.91,.65,26]
    ])meadow(...a,true);
    for(const a of [[-29.48,11.92,4.54,1.21,92],[-26.68,16.24,5.28,.91,85],[-28.95,-.58,3.97,1.19,50]]){
      meadow(...a,false);
    }
    // Hooded lamps mark the bends in the path. Buried stone plinths
    // keep their bases seated even where one side of the bank drops away.
    const slate=makeMaterial('#c2b8a5',.86,{map:m.rockAsset,bumpMap:m.rockAsset,bumpScale:.017});
    function bankLamp(x,z,s){
      walk.pole(x,z,.35*s);
      const y=Math.max(groundY(x,z),plantingHeight(x,z)-.06);
      const base=y+s*.61;
      const tilt=Math.cos(z*.8+x)*.28;
      cylinder(.33*s,.39*s,.72*s,slate,garden,x,y-.24*s,z,7).rotation.y=tilt;
      cylinder(.26*s,.31*s,.47*s,slate,garden,x,y+.329*s,z,7).rotation.y=tilt+.22;
      cylinder(.275*s,.24*s,.074*s,slate,garden,x,base-.074*s,z,8);
      cylinder(.31*s,.32*s,.081*s,m.trim,garden,x,base,z,8);
      cylinder(.23*s,.28*s,.03*s,m.metal,garden,x,base+.051*s,z,10);
      cylinder(.138*s,.132*s,.35*s,amber,garden,x,base+.228*s,z,10).castShadow=false;
      for(let j=0;j<4;j++){
        const a=j*Math.PI*.5+.18;
        cylinder(.021*s,.021*s,.39*s,m.metal,garden,x+.18*s*Math.cos(a),base+.21*s,z+.18*s*Math.sin(a),5);
      }
      cylinder(.31*s,.32*s,.028*s,m.metal,garden,x,base+.409*s,z,8);
      cylinder(.072*s,.31*s,.164*s,m.metal,garden,x,base+.491*s,z,8);
      cylinder(.052*s,.078*s,.1*s,m.metal,garden,x,base+.6*s,z,8);
      lighting.halo(garden,x,base+.202*s,z,2.42*s,.79);
      lighting.warmLight(garden,x+.09,base+.258*s,z+.15,5.3*s,4.74*s);
    }
    bankLamp(-20.42,14.75,1.08);
    // Where the path rises above the rock face, two short runs of weathered
    // posts and sagging rope mark the drop without fencing in the whole cove.
    const flax=makeMaterial('#b29974',.93,{map:m.cushion.map});
    for(const [start,n,spacing] of [[1.86,4,1.44],[11.22,3,1.37]]){
      let last;
      for(let i=0;i<=n;i++){
        const {p,a}=walk.station(start+i*spacing,.916);
        const base=groundY(p.x,p.z)-.17,top=p.y+range(.83,.93);
        const post=timber(.132,top-base,.137,m.darkWood,garden,p.x,(base+top)*.5,p.z);
        post.rotation.y=-a;
        box(.157,.066,.157,m.trim,garden,p.x,top-.109,p.z).rotation.y=-a;
        const end=v(p.x,top-.10,p.z);
        if(last){
          walk.barrier(last,end,.07);
          let prev=last;
          for(let k=1;k<=7;k++){
            const q=last.clone().lerp(end,k/7);q.y-=.117*Math.sin(k/7*Math.PI);
            rod(prev.toArray(),q.toArray(),.028,flax,garden,6);
            prev=q;
          }
        }
        last=end;
      }
    }
    for(const [d,side,s] of [[2.84,-1.10,.85],[9.23,1.08,.94],[17.22,-1.19,.76]]){
      const {p}=walk.station(d,side);
      bankLamp(p.x,p.z,s);
    }
    bankLamp(-12.34,-4.51,1.06);
    for(const patch of [
      [-13.07,-3.63,1.14,.79,32],[-15.32,-2.94,2.21,.61,37],[-10.23,-4.8,1.38,.65,30],
      [-14.06,22.65,1.52,.79,33],[-11.22,26.22,1.78,.68,27],[-16.38,26.55,1.3,.66,26],
      [-12.35,-6.5,1.69,.94,22],[-15.3,-8.2,1.64,.78,23],[-10.14,-14,1.17,.84,17]
    ])meadow(...patch,true);
    lighting.warmLight(garden,-26.79,5.82,11.84,4.4,5.3);
    // Ground-level wayfinding. The lettering is painted on both faces of
    // each fingerboard, and its long axis points along the corresponding path.
    const trailGroup=new THREE.Group();trailGroup.name='Cedar trail rest and markers';
    trailGroup.userData.batchZone='woodland';scene.add(trailGroup);
    function guideposts(){
      const names=['木屋','花房','礁台','松林','潮池','观海'];
      const canvas=document.createElement('canvas');
      canvas.width=512;canvas.height=1024;
      const ctx=canvas.getContext('2d');
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='bold 94px "Songti SC","SimSun","Noto Serif CJK SC",serif';
      ctx.fillStyle='#ffe9ba';
      for(const [i,text] of names.entries()){
        const y=i*128+64;
        ctx.fillText(text[0],198,y+3);ctx.fillText(text[1],314,y+3);
        ctx.fillRect(57,y-2,58,4);ctx.fillRect(397,y-2,58,4);
      }
      const letters=new THREE.CanvasTexture(canvas);letters.colorSpace=THREE.SRGBColorSpace;
      const paint=makeMaterial('#ffe8c0',.82,{map:letters,alphaTest:.38,emissive:'#de9b45',emissiveIntensity:.14});
      const oak=m.wood.clone();oak.color.set('#a38769');
      const edge=makeMaterial('#56453a',.81);
      const shape=new THREE.Shape();
      shape.moveTo(-.33,-.192);shape.lineTo(1.02,-.192);shape.lineTo(1.228,0);
      shape.lineTo(1.02,.192);shape.lineTo(-.33,.192);shape.closePath();
      const panel=new THREE.ExtrudeGeometry(shape,{depth:.087,bevelThickness:.008,bevelSize:.008,bevelSegments:1});
      function post(x,z,directions){
        const p=new THREE.Group(),y=Math.max(groundY(x,z),plantingHeight(x,z)-.10);
        p.position.set(x,y,z);trailGroup.add(p);
        walk.pole(x,z,.124);
        timber(.158,2.69,.158,m.darkWood,p,0,1.165,0);
        cylinder(.138,.14,.118,edge,p,0,2.51,0,8);
        cylinder(.093,.12,.22,amber,p,0,2.673,0,12);
        cylinder(.077,.199,.106,m.metal,p,0,2.83,0,10);
        for(const side of [-1,1])for(const k of [-1,1])
          box(.017,.228,.017,edge,p,side*.082,2.675,k*.082,false);
        lighting.halo(p,0,2.68,0,1.4,.6);
        lighting.warmLight(p,0,2.75,0,3.05,4.7);
        for(const [i,[name,dx,dz]] of directions.entries()){
          const flag=new THREE.Group();
          flag.rotation.y=-Math.atan2(dz,dx);flag.position.y=2.198-i*.467;p.add(flag);
          const board=mesh(panel,oak,flag,0,0,.106);
          board.castShadow=board.receiveShadow=true;
          const type=new THREE.PlaneGeometry(1.16,.29);
          const attr=type.attributes.uv;
          for(let k=0;k<attr.count;k++)attr.setY(k,1-(names.indexOf(name)+1-attr.getY(k))*.125);
          for(const s of [-1,1]){
            const label=mesh(type,paint,flag,.541,0,s>0?.204:.095);
            if(s<0)label.rotation.y=Math.PI;
            for(const y of [-.079,.079])
              cylinder(.024,.024,.009,m.metal,flag,-.20,y,s>0?.206:.093,8).rotation.x=Math.PI/2;
          }
        }
      }
      post(-12.41,17.98,[['花房',.32,-1],['松林',-.23,1]]);
      post(-14.09,24.26,[['礁台',1,.33],['木屋',.92,-.43]]);
      post(-19.58,10.43,[['花房',-.39,.95],['潮池',-.55,-1]]);
      post(-35.24,1.05,[['观海',-.49,1],['花房',.99,.26]]);
      post(-36.29,44.56,[['木屋',.68,-.71],['观海',-1,-.25]]);
    }
    guideposts();

    const {seat}=walk;
    const rest=new THREE.Group();
    rest.position.set(seat.x,seat.y,seat.z);rest.rotation.y=1.93;trailGroup.add(rest);
    walk.solid(seat.x,seat.z,3.05,.96,rest.rotation.y);
    const oak=m.wood.clone();oak.color.set('#b09b82');
    for(const x of [-1.19,1.19]){
      for(const z of [-.32,.31]){
        timber(.145,.95,.17,m.darkWood,rest,x,.261,z);
        rounded(.28,.20,.33,.022,m.rockDark,rest,x,-.035,z);
      }
      timber(.162,.122,1.08,m.darkWood,rest,x,.678,0);
      timber(.122,1.57,.152,m.darkWood,rest,x,1.01,-.475).rotation.x=-.16;
    }
    for(let j=0;j<5;j++)timber(3.04,.094,.166,oak,rest,0,.78,j*.191-.381);
    for(let j=0;j<3;j++){
      const y=1.06+j*.243,z=-.38-j*.039;
      timber(3.02,.209,.085,oak,rest,0,y,z).rotation.x=-.16;
      for(const x of [-1.19,1.19])cylinder(.021,.021,.017,m.metal,rest,x,y,z+.05,8).rotation.x=Math.PI/2;
    }

    // A few pools of warmth are visible at a time. These short-range lamps
    // share the same light grid as the veranda and cast no new shadow maps.
    const ridge=walk.paths.find(path=>path.name==='ridge').curve;
    const sample=(curve,d,side)=>{
      const t=Math.min(d/curve.getLength(),1),p=curve.getPointAt(t),f=curve.getTangentAt(t);
      f.y=0;f.normalize();p.x+=f.z*side;p.z-=f.x*side;
      return p;
    };
    function bollard(p,s){
      const y=groundY(p.x,p.z),base=y+1.02*s;
      walk.pole(p.x,p.z,.14*s);
      timber(.166*s,1.24*s,.166*s,m.darkWood,trailGroup,p.x,y+.40*s,p.z);
      for(const offset of [-.16,-.034,.193]){
        const w=(offset===-.16?.188:.238)*s;
        box(w,.043*s,w,m.metal,trailGroup,p.x,base+offset*s,p.z,false);
      }
      cylinder(.084*s,.094*s,.19*s,amber,trailGroup,p.x,base+.08*s,p.z,12).castShadow=false;
      cylinder(.045*s,.18*s,.099*s,m.metal,trailGroup,p.x,base+.251*s,p.z,8);
      lighting.halo(trailGroup,p.x,base+.078*s,p.z,1.54*s,.62);
      lighting.warmLight(trailGroup,p.x,base+.12*s,p.z,3.67*s,5.44*s);
    }
    for(const [d,side] of [[5.9,1.02],[11.37,-1.03],[17.54,1.12],[23.4,-1.02],
      [30.65,1.06],[36.31,.95],[42.36,-1.06],[47.2,.99]]){
      bollard(sample(ridge,d,side),.95+.098*Math.cos(d));
    }
    for(const [d,side] of [[22.87,.99],[28.75,-.99],[34.8,-.94]]){
      bollard(walk.station(d,side).p,.92);
    }
    bollard(sample(walk.paths.find(p=>p.name==='north').curve,7.15,.93),.79);
    bollard(v(-8.58,0,-3.71),.82);
    bollard(sample(walk.paths.find(p=>p.name==='south').curve,5.2,-1.03),.82);

    // Hummocks of sedge and yarrow along the trail, with openings where the
    // sea or the roof of the glasshouse appears between the cedar trunks.
    for(const path of walk.paths){
      for(let d=.51;d<path.curve.getLength();d+=range(.35,.74)){
        const side=next()>.5?1:-1;
        const a=sample(path.curve,d,side*range(.93,1.89));
        if(walk.clearing(a.x,a.z))continue;
        meadow(a.x,a.z,range(.57,1.29),range(.26,.68),8,d%4<1.45);
      }
    }
    for(let d=16.1;d<walk.length;d+=.83){
      const {p}=walk.station(d,range(.88,1.92)*(next()>.52?1:-1));
      meadow(p.x,p.z,.87,range(.19,.57),8,d%5<.93);
    }
    for(const s of [-1,1])meadow(seat.x,seat.z+2.18*s,.74,.63,18,true);
    bollard(v(seat.x+.76,0,seat.z+1.89),.85);
    // Shade-loving ferns in the damp pockets beside the roots. Each
    // leaflet follows the bend and taper of its own frond.
    const bracken=['#657746','#415f36','#7d8141','#396344','#709263'].map(c=>new THREE.Color(c));
    function fern(x,z,size){
      if(walk.closest(x,z,1.21)||walk.clearing(x,z))return;
      const p=v(x,groundY(x,z)-.064,z),turn=range(0,6.28);
      for(let j=0;j<6;j++){
        const a=turn+j*2.4,tone=bracken[j%5];
        const dir=v(Math.cos(a),0,Math.sin(a)),side=v(-dir.z,0,dir.x);
        const h=size*range(.54,1.18),run=size*range(.39,1.12);
        const stem=t=>{
          const q=p.clone().addScaledVector(dir,run*t*t);
          q.y+=h*t*(1.64-1.12*t);return q;
        };
        for(let i=0;i<4;i++)blade(stem(i/4),stem((i+1)/4),size*.012,tone);
        for(let i=0;i<=6;i++){
          const t=.252+i*.113,span=size*(.055+.145*Math.sin(t*Math.PI));
          for(const s of [-1,1]){
            const q=stem(t+.015*s);
            const tip=q.clone().addScaledVector(side,s*span).addScaledVector(dir,span*.79);
            tip.y+=span*range(-.41,.47);
            blade(q,tip,span*.193,tone);
          }
        }
      }
    }
    const litter=['#986741','#714f38','#8b733e','#aa844b'].map(c=>new THREE.Color(c));
    for(const {x,z} of cedars){
      for(let i=0;i<3;i++)fern(x+range(-.95,.88),z+range(-.87,.92),range(.54,1.13));
      for(let j=0;j<51;j++){
        const dx=x+range(-1.79,1.86),dz=z+range(-1.92,1.76);
        if(walk.closest(dx,dz,.59))continue;
        const a=j*2.4,run=range(.072,.284);
        const tx=dx+run*Math.cos(a),tz=dz+run*Math.sin(a);
        blade(v(dx,groundY(dx,dz)+.018,dz),v(tx,groundY(tx,tz)+.009,tz),run*.141,litter[j%4]);
      }
    }
    for(let j=0;j<12;j++)fern(seat.x-range(.98,1.63),seat.z+range(-2.39,2.42),range(.55,.86));
    const leaves=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.84});
    for(const newest of cells.values())for(let cell=newest;cell;cell=cell.previous){
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(cell.pos,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(cell.colors,3));
      geo.setIndex(cell.indices);geo.computeVertexNormals();
      const plants=mesh(geo,leaves,garden);
      plants.name='Garden foliage and meadow flowers';plants.receiveShadow=true;
    }
  }
  window.CoastalGarden={create};
})();
