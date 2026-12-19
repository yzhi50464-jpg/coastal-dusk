/* Soft furniture, in bed-local coordinates. The simulation provides both
   skins of the duvet. The throw takes its support from the upper skin. */
(() => {
  'use strict';
  function pillow(THREE,mesh,pillowGeometry,parent,x,y,z,w,height,depth,lean,angle,roll,mat,edge,seed) {
    const bell=x=>Math.exp(-x*x),smoothstep=THREE.MathUtils.smoothstep;
    const geo=pillowGeometry.clone();
    const {position:p,uv}=geo.attributes;
    const ring=Array.from({length:136},()=>new THREE.Vector3());
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i)*2-1,v=uv.getY(i)*2-1;
      const du=1-Math.abs(u),dv=1-Math.abs(v),e=Math.min(du,dv);
      const side=Math.sign(p.getY(i));
      const hem=.012*Math.sin(u*12+seed)*Math.cos(v*5)+.008*Math.cos(v*8+u*7);
      const gathers=Math.sin(23*u+seed+.9*Math.sin(v*6))*bell(dv*4.3)
                 +Math.sin(18*v+seed+2*Math.sin(u*4))*bell(du*4.9);
      const fold=bell((u+.29*v-.47*Math.cos(seed))/.09)*bell((dv-.07)*4);
      const px=(p.getX(i)*(1+.1*v**6)+.012*Math.sin(v*4+seed))*w;
      const py=p.getY(i)*depth*(1-.14*bell(u*3)*bell(v*3))+hem+
        side*(gathers*.015-.038*fold)*smoothstep(e,0,.13);
      const pz=(p.getZ(i)*(1+.10*u**6)+.013*Math.sin(u*5+seed)+gathers*.007)*height;
      p.setXYZ(i,px,py,pz);
      const a=Math.round((u+1)*20),b=Math.round((v+1)*14);
      if(a===0||a===40||b===0||b===28){
        const j=b===0?a:a===40?40+b:b===28?108-a:136-b;
        ring[j].set(px,hem,pz);
      }
    }
    geo.computeVertexNormals();geo.computeBoundingBox();
    const cushion=mesh(geo,mat,parent,x,y,z);
    cushion.name='Gathered linen pillow';
    cushion.rotation.set(lean,angle,roll,'YXZ');
    cushion.castShadow=cushion.receiveShadow=true;
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring,true),132,.008,5,true),edge,cushion);
  }
  function dress({THREE,bed,materials:m,makeMaterial,mesh,rounded,tube,rod,quilt,pillowGeometry,linen,cloth,duvet,darkCloth}) {
    const V=THREE.Vector3;
    const {smoothstep,clamp}=THREE.MathUtils;
    const bell=x=>Math.exp(-x*x), tau=Math.PI*2;
    const rope=makeMaterial('#d2b58c',.93);
    const ticking=makeMaterial('#626f6b',.97,{map:cloth,bumpMap:cloth,bumpScale:.007});
    const stripe=CoastalCraft.print(THREE,512,256,(g,w,h)=>{
      g.fillStyle='#ac5940';g.fillRect(0,0,w,h);
      for(let j=0;j<2;j++){
        g.save();if(j){g.translate(w,0);g.scale(-1,1);}
        for(const [x,width,c] of [[14,7,'#d79565'],[27,3,'#f1d099'],[38,25,'#6c392b'],[44,13,'#e8b574'],[48,5,'#8c462f'],[70,3,'#ffdeac']]){
          g.fillStyle=c;g.fillRect(x,0,width,h);
        }
        g.restore();
      }
      for(let i=0;i<w;i+=3){g.fillStyle='#73332944';g.fillRect(i,0,1,h);}
      for(let j=0;j<h;j+=4){g.fillStyle='#fffad424';g.fillRect(0,j,w,1);}
    });
    const cushionFabric=makeMaterial('#fffaf1',.91,{map:stripe,bumpMap:stripe,bumpScale:.008});
    // A gently sprung, scalloped headboard with continuous oak rails.
    rounded(3.08,1.71,.14,.058,m.interiorWood,bed,0,1.014,-2.018);
    for(let j=0;j<9;j++)rounded(.322,1.35,.117,.051,darkCloth,bed,(j-4)*.332,1.14,-1.911);
    rounded(3.12,.075,.232,.028,m.wood,bed,0,1.874,-1.977);
    pillow(THREE,mesh,pillowGeometry,bed,-.71,1.315,-1.40,1.33,.976,.47,.99,.07,.02,linen,rope,1);
    pillow(THREE,mesh,pillowGeometry,bed,.67,1.325,-1.42,1.31,.97,.48,1.06,-.04,-.07,linen,rope,3.2);
    pillow(THREE,mesh,pillowGeometry,bed,-.56,1.286,-1.01,.91,.751,.44,1.04,.16,.11,darkCloth,ticking,5.3);
    pillow(THREE,mesh,pillowGeometry,bed,.51,1.26,-1.02,1.01,.74,.44,.98,-.13,-.08,ticking,rope,2.15);
    pillow(THREE,mesh,pillowGeometry,bed,.05,1.204,-.68,1.00,.416,.32,1.22,.035,-.055,cushionFabric,rope,1.17);

    // Both skins get the same shift, so the filled edge stays closed.
    const {position:p,uv}=quilt.attributes,cols=128,rows=120;
    const support=new Array((cols+1)*(rows+1));
    const seams=[.12,.28,.44,.60,.76,.91];
    for(let i=0;i<p.count;i++){
      const u=uv.getX(i),v=uv.getY(i),x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const foldX=u+.0033*Math.sin(17*v+8*u);
      let crease=0;
      for(const a of seams)crease+=bell((foldX-a)*132);
      const lap=bell((v-.308)*98)+bell((v-.905)*90)+bell((v-.045)*85);
      const loft=(.042-.037*crease-.021*lap)*smoothstep(v,.095,.177);
      const gather=(.014*Math.sin(u*59+z*6)+.012*Math.sin(v*54+u*23))*bell((v-.814)*10)+
                   (.017*Math.sin(v*55+x*4)+.008*Math.cos(v*31+x*11))*bell((Math.abs(x)-1.26)*5);
      const rumple=.037*bell((z+.22*x-.18)/.073)*bell((x+.51)*1.36)
                  -.019*bell((z+.24*x-.075)/.058)*bell((x+.49)*1.6)
                  +.019*bell((z-.45*x-.315)/.076)*bell((x-.64)*1.41);
      // Narrow folds emerge unevenly at the seams and trail down the sides.
      const channel=bell((Math.abs(x)-1.34)*4.6);
      const tuck=.012*Math.sin(v*93+x*8+2*Math.sin(21*u))*channel
        +.023*bell((z-.41*x-.61)/.048)*bell((x-.29)*1.58)
        -.015*bell((z-.41*x-.55)/.042)*bell((x-.29)*1.58)
        +.009*Math.sin(141*u+11*v)*bell((v-.88)*13);
      const top=smoothstep(y,.55,.87),sides=smoothstep(Math.abs(x),1.32,1.48);
      const drop=(1-top)*(.016*Math.sin(v*33+x*5.7)+.028*Math.sin(19*u+z));
      const xx=x+Math.sign(x)*sides*(loft*.55+drop+tuck);
      const yy=y+top*(loft+gather+rumple+tuck);
      const zz=z+smoothstep(v,.72,.94)*(loft+drop+tuck+.022*Math.cos(u*56+z));
      p.setXYZ(i,xx,yy,zz);
      const k=Math.round(v*rows)*(cols+1)+Math.round(u*cols);
      const point=new V(xx,yy,zz),prior=support[k];
      if(!prior||yy+Math.abs(xx)*sides>prior.y+Math.abs(prior.x)*sides)support[k]=point;
    }
    quilt.computeVertexNormals();quilt.computeBoundingBox();
    const bedding=mesh(quilt,duvet,bed);
    bedding.name='Blender-simulated cotton duvet';bedding.castShadow=bedding.receiveShadow=true;
    // Bilinear support on the simulated mesh keeps the blanket in contact
    // through the drop on either side of the mattress.
    function above(u,v){
      const x=clamp(u,0,1)*cols,y=clamp(v,0,1)*rows;
      const a=Math.min(cols-1,Math.floor(x)),b=Math.min(rows-1,Math.floor(y)),k=b*(cols+1)+a;
      return support[k].clone().lerp(support[k+1],x-a)
        .lerp(support[k+cols+1].clone().lerp(support[k+cols+2],x-a),y-b);
    }
    const weave=CoastalCraft.print(THREE,1024,256,(g,w,h)=>{
      g.fillStyle='#bf8454';g.fillRect(0,0,w,h);
      for(let j=0;j<h;j+=2){g.fillStyle=j%6?'#ffefd52d':'#40231827';g.fillRect(0,j,w,1);}
      for(let i=0;i<w;i+=3){g.fillStyle='#3d1f2325';g.fillRect(i,0,1,h);}
      for(const y of [23,183]){
        for(const [dy,thickness,tint] of [[0,2,'#f0d6aa'],[6,3,'#885336'],[14,2,'#eed6ac'],[20,12,'#99603a'],[36,2,'#e8c696'],[42,3,'#74462f'],[48,2,'#f1dcb1']]){
          g.fillStyle=tint;g.fillRect(0,y+dy,w,thickness);
        }
        for(let i=0;i<w;i+=16){
          g.save();g.translate(i,y+26);g.rotate(Math.PI/4);g.fillStyle='#f6d49e';g.fillRect(-4,-4,8,8);g.restore();
        }
      }
      g.strokeStyle='#eed3a540';
      for(let i=0;i<w;i+=7){
        for(let j=83;j<174;j+=6){
          g.beginPath();g.moveTo(i,j);g.lineTo(i+3,j+4);g.lineTo(i+6,j);g.stroke();
        }
      }
    });
    const wool=makeMaterial('#fff7ed',.98,{map:weave,bumpMap:weave,bumpScale:.018,side:THREE.DoubleSide});
    function wrapPoint(u,t){
      const v=.493+t*.234+.055*(u-.55)+.009*Math.sin(u*10+2.1)+.001*Math.cos(31*u+t*7);
      const q=above(.004+u*.992,v);
      const offset=.018+.010*Math.sin(3*t*tau+3*u)+.004*Math.sin(68*u+11*t)
        +.041*bell((t-.24-.11*Math.cos(u*11))*12)+.033*bell((t-.82-.06*Math.sin(u*17))*14)
        +.046*bell((u-.24+.095*t)*28)+.032*bell((u-.91-.048*t)*32);
      const angle=smoothstep(Math.abs(q.x),1.29,1.465)*Math.PI*.5;
      q.x+=Math.sign(q.x)*Math.sin(angle)*offset;
      q.y+=Math.cos(angle)*offset;
      return q;
    }
    const wrap=new THREE.PlaneGeometry(1,1,144,40);
    for(let i=0;i<wrap.attributes.position.count;i++){
      const u=i%145/144,t=Math.floor(i/145)/40;
      wrap.attributes.position.setXYZ(i,...wrapPoint(u,t).toArray());
    }
    wrap.computeVertexNormals();
    const blanket=mesh(wrap,wool,bed);
    blanket.name='Handwoven wool throw';blanket.castShadow=blanket.receiveShadow=true;
    for(const t of [0,1])tube(Array.from({length:97},(_,i)=>wrapPoint(i/96,t).toArray()),.007,rope,bed,144);
    for(const u of [0,1]){
      tube(Array.from({length:29},(_,i)=>wrapPoint(u,i/28).toArray()),.012,rope,bed,36);
      for(let i=0;i<42;i++){
        const q=wrapPoint(u,i/41);
        rod(q.toArray(),[q.x+.017*Math.sin(i),q.y-.083-.021*Math.cos(i*5),q.z+.023*Math.cos(i*3)],.0065,rope,bed,4);
      }
    }
  }
  window.CoastalBedding={dress,pillow};
})();
