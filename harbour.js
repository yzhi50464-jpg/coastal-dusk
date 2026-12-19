/* A small gaff cutter at anchor, and terns over the channel. */
(() => {
  'use strict';
  function create({ THREE, scene, geometry, lighting, water }) {
    const { mesh, rod, tube, sphere } = geometry;
    const boat = new THREE.Group();
    boat.name = 'Gaff cutter';
    boat.userData.skipStaticBatch = true;
    boat.scale.setScalar(.90);
    scene.add(boat);
    const berth = water.uBoat.value;
    const rig = new THREE.MeshBasicMaterial({color:'#362633', side:THREE.DoubleSide});
    const trim = new THREE.MeshBasicMaterial({color:'#cb956a', side:THREE.DoubleSide});
    const hull = new THREE.MeshBasicMaterial({color:'#182733', side:THREE.DoubleSide});
    const canvas = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide});
    const port = new THREE.MeshBasicMaterial({color:new THREE.Color(6,2.6,.46)});
    // Each horizontal strip follows the boat's sheer, flaring out above the waterline.
    function surface(cols, rows, sample, mat) {
      const geo = new THREE.PlaneGeometry(1,1,cols,rows);
      const pos = geo.attributes.position, colors = [];
      for (let i=0; i<pos.count; i++) {
        const u = (i%(cols+1))/cols, v = Math.floor(i/(cols+1))/rows;
        const [x,y,z,tint] = sample(u,v);
        pos.setXYZ(i,x,y,z);
        if(tint) colors.push(tint.r,tint.g,tint.b);
      }
      if(colors.length) geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      return mesh(geo,mat,boat);
    }
    const sheer = (u,v,sign) => {
      const x = -2.85 + 6.15*u;
      const width = (.60*(1-u)+.64*Math.sin(Math.PI*u))*Math.sqrt(v);
      return [x*(.74+.26*v),-.66+v*(1.05+.36*Math.pow(u,5)+.23*Math.pow(1-u,6)),sign*width];
    };
    for(const sign of [-1,1]) {
      surface(26,7,(u,v)=>sheer(u,v,sign),hull);
      surface(26,1,(u,v)=>sheer(u,.86+v*.12,sign),trim);
    }
    surface(26,2,(u,v)=>sheer(u,1,2*v-1),rig);
    surface(8,7,(u,v)=>sheer(0,v,2*u-1),hull);
    mesh(new THREE.BoxGeometry(1.6,.46,1.28),trim,boat,-.56,.61,0);
    mesh(new THREE.BoxGeometry(1.8,.15,1.4),rig,boat,-.56,.88,0);
    mesh(new THREE.BoxGeometry(1.21,.109,1.31),port,boat,-.56,.71,0);
    rod([.32,.28,0],[.32,7.48,0],.052,rig,boat,7);
    rod([.34,1.29,0],[-2.97,1.06,0],.044,rig,boat,6);
    rod([.31,5.88,0],[-.97,6.98,0],.034,trim,boat,6);
    rod([.32,7.22,0],[3.47,.68,0],.014,rig,boat,4);
    rod([.32,7.22,0],[-2.78,.62,0],.012,rig,boat,4);
    const canvasLight = new THREE.Color('#f6d6b3'), canvasShade = new THREE.Color('#503b44');
    for (const jib of [false,true]) {
      const sample = (u,v) => {
        const hem = jib ? 1.1+.21*u : 1.34-.21*u;
        const x = jib ? .46+u*2.75*(1-v) : .23-u*(2.97-1.83*v);
        const y = hem+(jib ? 6.82-hem : 5.86+1.02*u-hem)*v;
        const bow = Math.sin(Math.PI*u)*Math.sin(Math.PI*(.18+v*.79));
        const panel=v*4.15, stitch=Math.pow(Math.abs(Math.cos(panel*Math.PI)),10);
        const tint = canvasShade.clone().lerp(canvasLight,.14+bow*.36+u*.16+(jib?.12:0)-stitch*.064);
        tint.multiplyScalar(.72+.22*v+.10*Math.sin(3.7*u));
        return [x,y,bow*(jib?-.36:.54),tint];
      };
      surface(13,26,sample,canvas);
      for (const v of [0,.24,.48,.72,.96]) {
        tube(Array.from({length:9},(_,i)=>sample(i/8,v).slice(0,3)),.011,trim,boat,8);
      }
    }
    surface(8,1,(u,v)=>[.32-u*.94,7.48-v*.33*(1-u)+.04*Math.sin(6*u),.14*Math.sin(4*u)],
      new THREE.MeshBasicMaterial({color:'#a33c26',side:THREE.DoubleSide}));
    sphere(.068,port,boat,.32,7.48,0);
    lighting.halo(boat,-.6,.72,.75,2.2,.7);
    lighting.halo(boat,.32,7.48,.02,.83,.55);

    const birds = new THREE.Group();
    birds.name='Terns'; birds.userData.skipStaticBatch=true; scene.add(birds);
    const flock = [[-8.4,1,1],[-5,2.1,0],[-3.1,.78,1.8],[0,2.9,-2],[2,2.2,1],[6,3.25,-1]];
    const wings = new THREE.BufferGeometry(), vertices = new THREE.BufferAttribute(new Float32Array(flock.length*12*3),3);
    wings.setAttribute('position',vertices);
    const silhouettes = mesh(wings,rig,birds);
    silhouettes.frustumCulled = false;
    function update(t,wind,night) {
      canvas.color.setRGB(.93-night*.83,.91-night*.777,1-night*.74);
      trim.color.set('#cb956a').multiplyScalar(1-night*.8);
      boat.position.set(berth.x, -.15+.078*Math.sin(t*.83)*wind,berth.y);
      boat.rotation.set(.033*Math.sin(t*.91)*wind,-.74+Math.sin(t*.092)*.05,.018*Math.cos(t*.73)*wind);
      boat.updateMatrixWorld(true);
      water.uBoatInverse.value.copy(boat.matrixWorld).invert();
      birds.position.set(21+Math.sin(t*.037-1.1)*17,9+Math.sin(t*.15)*1.13,-54+Math.cos(t*.042)*7);
      birds.rotation.y=-.38;
      let k=0;
      for(let i=0;i<flock.length;i++){
        const [x,h,z]=flock[i],y=h+.6*Math.sin(t*.48+i*4);
        const flap=Math.sin(t*3.15+i)*(.24+.24*Math.cos(t*.93+i));
        for(const dir of [-1,1]){
          const root=[x,y,z],front=[x+dir*.4,y+.18+flap*.39,z-.21];
          const rear=[x+dir*.4,y+.06+flap*.39,z+.11],tip=[x+dir*.93,y+.055+flap,z+.09];
          for(const p of [root,front,rear,rear,front,tip])vertices.setXYZ(k++,...p);
        }
      }
      vertices.needsUpdate=true;
    }
    return {update};
  }
  window.CoastalHarbour={create};
})();
