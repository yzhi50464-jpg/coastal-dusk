'use strict';

const CoastalHeadland = (() => {
  function detail({ THREE, scene, coastHeight, nightUniform, beacon, quay, halo }) {
    const land = scene.getObjectByName('Forested headland');
    const grid = land.geometry.attributes.position;
    const columns = land.geometry.parameters.widthSegments;
    const rows = land.geometry.parameters.heightSegments;
    const stride = columns + 1;
    const firstX = grid.getX(0);
    const stepX = grid.getX(1) - firstX;
    let seed = 9213157;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const between = (min, max) => min + (max - min) * random();
    const choose = items => items[Math.floor(random() * items.length)];
    const mix = THREE.MathUtils.lerp;
    const columnAt = x => THREE.MathUtils.clamp((x - firstX) / stepX, 0, columns - 1e-5);
    function edgeAt(x, row) {
      const column = columnAt(x);
      const ix = Math.floor(column);
      const offset = row * stride + ix;
      return mix(grid.getZ(offset), grid.getZ(offset + 1), column - ix);
    }
    function groundAt(x, z) {
      const column = columnAt(x);
      const ix = Math.floor(column);
      const fx = column - ix;
      const back = edgeAt(x, 0);
      const front = edgeAt(x, rows);
      if (z <= back || z >= front) return coastHeight(x, z) - .18;
      // The coast curves with x. Use the two triangles of the rendered grid
      // cell so foundations and paths sit on the mesh between vertices.
      const row = (z - back) / (front - back) * rows;
      const iy = Math.floor(row);
      const fz = row - iy;
      const a = iy * stride + ix;
      const b = a + stride;
      if (fx + fz < 1) {
        const y = grid.getY(a);
        return y + (grid.getY(a + 1) - y) * fx + (grid.getY(b) - y) * fz;
      }
      const y = grid.getY(b + 1);
      return y + (grid.getY(b) - y) * (1 - fx) + (grid.getY(a + 1) - y) * (1 - fz);
    }
    const coastalZ = (x, inset) => edgeAt(x, rows) - inset;

    const opaque = { positions: [], normals: [], colors: [] };
    const bright = { positions: [], normals: [], colors: [] };
    const transform = new THREE.Object3D();
    const normalMatrix = new THREE.Matrix3();
    const vertex = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const tint = new THREE.Color();
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const stone = new THREE.IcosahedronGeometry(1, 0);
    const towerBase = new THREE.CylinderGeometry(.82, 1, 1, 8);
    const towerTop = new THREE.CylinderGeometry(0, 1, 1, 8);
    const lantern = new THREE.CylinderGeometry(1, 1, 1, 8);

    function addPrimitive(geometry, color, x, y, z, w, h, d, yaw = 0, batch = opaque, pitch = 0) {
      transform.position.set(x, y, z);
      transform.rotation.set(0, yaw, pitch);
      transform.scale.set(w, h, d);
      transform.updateMatrix();
      normalMatrix.getNormalMatrix(transform.matrix);
      const positions = geometry.attributes.position;
      const normals = geometry.attributes.normal;
      const indices = geometry.index;
      tint.set(color);
      const count = indices ? indices.count : positions.count;
      for (let i = 0; i < count; i++) {
        const at = indices ? indices.getX(i) : i;
        vertex.fromBufferAttribute(positions, at).applyMatrix4(transform.matrix);
        normal.fromBufferAttribute(normals, at).applyMatrix3(normalMatrix).normalize();
        batch.positions.push(vertex.x, vertex.y, vertex.z);
        batch.normals.push(normal.x, normal.y, normal.z);
        batch.colors.push(tint.r, tint.g, tint.b);
      }
    }
    function addFace(points, color) {
      normal.subVectors(points[1], points[0]).cross(vertex.subVectors(points[2], points[0])).normalize();
      tint.set(color);
      for (let i = 1; i < points.length - 1; i++) {
        for (const point of [points[0], points[i], points[i + 1]]) {
          opaque.positions.push(point.x, point.y, point.z);
          opaque.normals.push(normal.x, normal.y, normal.z);
          opaque.colors.push(tint.r, tint.g, tint.b);
        }
      }
    }

    const plaster = ['#776c60', '#786d61', '#9a8876', '#666969', '#8c806e', '#746762'];
    const slates = ['#323842', '#393e49', '#51453c', '#4a3933', '#423a32'];
    const rubble = ['#454744','#49483f','#434842','#373b3c','#5d584d'];
    const glass = ['#f2a65f', '#ffce8a', '#eca462', '#ffc986', '#eac699'];
    const leaf = ['#29332e','#343e32','#354438','#3a4839','#3b4230'];
    // Stagger the quay, the middle terrace and a few houses in the saddle.
    // The long axis faces the shore on some roofs and crosses it on others.
    const settlements = [
      [-46,17,4.3,3.1,2.7,-.46],[-41,15,3.6,3.2,2.3,-.28],
      [-35,29,3.6,3.2,2.3,.12],[-30,9,4.9,2.9,2.0,.14],
      [-26,21,4.0,3.1,3.1,.23],[-22,19,3.1,2.7,1.9,.49],
      [-20,7,3.9,2.7,2.1,.19],[-13,14,4.5,3.4,3.1,-.08],
      [-9,17,3.5,3.1,2.4,-.42],[-4,6.8,4.9,2.9,2.2,-.29],
      [2,16,3.46,3.4,2.3,-.18],[6,6.2,3.5,2.7,1.7,-.48],
      [11,7.6,4.4,2.8,2.8,.23],[17,4,3.4,2.4,1.9,-.38]
    ];
    let litWindows = 0;
    function cottage(site,index) {
      const [x,inset,w,d,h,yaw]=site;
      const z=coastalZ(x,inset);
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const point=(px,py,pz)=>new THREE.Vector3(x+px*cos+pz*sin,py,z-px*sin+pz*cos);
      function block(tint,px,py,pz,sx,sy,sz,batch=opaque) {
        const v=point(px,py,pz);
        addPrimitive(unitBox,tint,v.x,v.y,v.z,sx,sy,sz,yaw,batch);
      }
      const corners=[point(-w/2,0,-d/2),point(w/2,0,-d/2),point(w/2,0,d/2),point(-w/2,0,d/2)]
        .map(p=>groundAt(p.x,p.z));
      const floor=Math.max(...corners,groundAt(x,z))+.04, bottom=Math.min(...corners)-.24;
      const walls=choose(plaster),roof=choose(slates), trim='#342f2e';
      const sideways=index%4!==0&&index%4!==2;
      const eave=floor+h,ridge=eave+(sideways?d:w)*between(.134,.219);
      // Remap roof coordinates rather than rotating the whole house.
      const across=(sideways?d:w)*.5,run=(sideways?w:d)*.5;
      const roofPoint=(a,y,b)=>sideways?point(b,y,-a):point(a,y,b);
      block(choose(rubble),0,(floor+bottom)/2,0,w+.13,floor-bottom,d+.13);
      block(walls,0,floor+h/2,0,w,h,d);
      block(trim,0,eave-.06,0,w+.11,.11,d+.11);
      for(const side of [-1,1]){
        addFace([roofPoint(-across*side,eave,run*side),roofPoint(across*side,eave,run*side),
          roofPoint(0,ridge,run*side)],walls);
        const r=run+.22,edge=(across+.21)*side;
        addFace([roofPoint(0,ridge+.04,-r*side),roofPoint(0,ridge+.04,r*side),
          roofPoint(edge,eave-.03,r*side),roofPoint(edge,eave-.03,-r*side)],roof);
      }
      block(roof,0,ridge+.056,0,sideways?w+.48:.13,.1,sideways?.13:d+.48);
      if(index%3!==1){
        block(choose(rubble),w*.21,ridge-.06,-d*.19,.34,.87,.38);
        block(trim,w*.21,ridge+.37,-d*.19,.42,.09,.45);
      }
      // Recessed bands and shutters are left dark around the smaller
      // light sources. A porch throws a low pool instead of bleaching the wall.
      const levels=h>2.6?2:1, b=d*.5;
      block(trim,-w*.34,floor+.59,b+.018,.57,1.21,.09);
      const bays=w>4?4:3;
      for(let k=0;k<levels;k++)for(let i=k===0?1:0;i<bays;i++){
        const center=((i+.5)/bays-.5)*w*.93;
        const y=floor+(k+.61)*h/levels;
        const width=between(.36,.58),glow=random();
        block('#2d2b29',center,y,b+.039,width+.16,.63,.075);
        if(glow<.35)continue;
        const color=new THREE.Color(choose(glass)).multiplyScalar(.48+1.11*glow);
        block(color,center,y,b+.09,width,.39,.035,bright);
        block(trim,center+.04,y,b+.115,.052,.46,.035);
        litWindows++;
      }
      const side=yaw>0?-1:1;
      for(const slot of [-.25,.23]){
        const y=eave-.73;
        block(trim,side*(w*.5+.028),y,slot*d,.079,.59,.5);
        if(random()<.46){
          block(choose(glass),side*(w*.5+.076),y,slot*d,.035,.37,.32,bright);
          litWindows++;
        }
      }
      if(!sideways||levels===2){
        const y=floor+h/levels;
        block(roof,0,y+.023,b+.26,w+.09,.135,.72);
        for(const a of [-.47,.02,.47])block(trim,a*w,floor+(y-floor)*.5,b+.5,.068,y-floor,.068);
      }
      if(index%3!==1){
        const p=point(-w*.29,floor+1.1,b+.27);
        block('#ffac4a',-w*.29,floor+1.1,b+.27,.23,.29,.23,bright);
        halo(scene,p.x,p.y,p.z+.22,between(2.9,4.6),.50);
      }
    }
    settlements.forEach(cottage);

    // Footpaths follow the front terraces around the groups of buildings.
    function path(alignment, color) {
      for (let i = 0; i < alignment.length - 1; i++) {
        const [x1, inset1] = alignment[i];
        const [x2, inset2] = alignment[i + 1];
        const z1 = coastalZ(x1, inset1);
        const z2 = coastalZ(x2, inset2);
        const width = between(.65, .88);
        const distance = Math.hypot(x2 - x1, z2 - z1);
        const perpendicular = [(z2 - z1) / distance * width / 2, (x1 - x2) / distance * width / 2];
        const steps = Math.ceil(distance / .65);
        const rim = (j, sign) => {
          const x = mix(x1, x2, j / steps) + perpendicular[0] * sign;
          const z = mix(z1, z2, j / steps) + perpendicular[1] * sign;
          return new THREE.Vector3(x, groundAt(x, z) + .075, z);
        };
        for (let j = 0; j < steps; j++) {
          addFace([rim(j, 1), rim(j, -1), rim(j + 1, -1), rim(j + 1, 1)], color);
        }
      }
    }
    path([[-36, 23], [-29, 20], [-23, 19], [-17, 21], [-10, 18], [-3, 18], [4, 14], [8, 17], [13, 12]], '#797361');
    path([[8, 17], [12, 19], [16, 17], [20, 16], [23, 16], [26, 12]], '#726e62');

    // Broken shoreline ledges, with openings between exposed stone groups.
    for (const [origin, extent, inset, amount] of [[-35, 16, 6, 21], [-11, 22, 5, 31], [10, 14, 4, 26], [22, 11, 1.8, 16]]) {
      for (let i = 0; i < amount; i++) {
        const x = origin + between(-extent / 2, extent / 2);
        if (x >= 29.8) continue;
        const z = coastalZ(x, Math.max(.05, inset + between(-3.2, 3)));
        const y = groundAt(x, z);
        const radius = between(.55, 2.15);
        addPrimitive(stone, choose(rubble), x, y - between(.16, .42), z, radius, radius * between(.38, .66), radius * between(.48, .86), between(0, 6.283));
      }
    }

    for (const [origin, inset, amount] of [[-37, 25, 34], [-26, 16, 26], [-19, 30, 21], [-10, 13, 28], [1, 33, 33], [5, 8, 27], [14, 10, 27], [19, 34, 25], [22, 17, 19]]) {
      for (let i = 0; i < amount; i++) {
        const x = origin + between(-3.2, 3.2);
        const z = coastalZ(x, inset + between(-2.8, 2.8));
        if (settlements.some(site => Math.abs(x - site[0]) < site[2] / 2 + .4
          && Math.abs(z - coastalZ(site[0], site[1])) < site[3] / 2 + .35)) continue;
        const radius = between(.36, 1.25);
        const height = radius * between(.55, .91);
        addPrimitive(stone, choose(leaf), x + .15, groundAt(x, z) + height * .28, z, radius, height, radius * .75, between(0, 6.283), opaque, -.22);
      }
    }

    const towerX = 24.5;
    const towerZ = coastalZ(towerX, 8);
    beacon.set(towerX,towerZ);
    const towerY = groundAt(towerX, towerZ);
    const towerFloor = Math.max(towerY, groundAt(towerX - 1, towerZ), groundAt(towerX, towerZ - 1));
    addPrimitive(lantern, '#77766a', towerX, towerFloor - .34, towerZ, 1.34, 1.24, 1.34);
    addPrimitive(towerBase, '#bcbaa9', towerX, towerFloor + 2.42, towerZ, 1.04, 4.92, 1.04);
    addPrimitive(lantern, '#687076', towerX, towerFloor + 4.95, towerZ, 1.03, .26, 1.03);
    addPrimitive(lantern, '#776765', towerX, towerFloor + 5.44, towerZ, .69, .78, .69);
    addPrimitive(unitBox, '#ceac7f', towerX, towerFloor + 5.48, towerZ + .665, .5, .43, .06, 0, bright);
    addPrimitive(towerTop, '#594c4d', towerX, towerFloor + 6.13, towerZ, .92, .68, .92);
    addPrimitive(unitBox, '#555861', towerX, towerFloor + .69, towerZ + .966, .49, 1.32, .11);

    // An iron walk around the light, with a narrow parapet and a dark cap.
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,x=towerX+Math.sin(a),z=towerZ+Math.cos(a);
      addPrimitive(unitBox,'#252937',x,towerFloor+5.28,z,.051,.56,.057,a);
      addPrimitive(unitBox,'#272938',x,towerFloor+5.57,z,.55,.049,.057,a);
    }
    addPrimitive(lantern,'#432e28',towerX,towerFloor+5.86,towerZ,.86,.16,.86);
    addPrimitive(lantern,'#382b26',towerX,towerFloor+6.63,towerZ,.046,.53,.046);
    const beaconGlow = halo(scene,towerX,towerFloor+5.49,towerZ+.8,6.2,.85);
    beaconGlow.name = 'Harbour beacon';
    addPrimitive(lantern, '#ffd798', towerX, towerFloor + 5.44, towerZ, .74, .65, .74, 0, bright);
    // The quay hugs a single surveyed contour. Short stepped lengths avoid
    // stretching one flat wall across the gullies between the houses.
    const wharf=x=>coastalZ(x,1.87+.34*Math.cos(x*.39)+.41*Math.sin(x*.71));
    for(let i=0;i<86;i++){
      const x=-63+i,z=wharf(x),next=wharf(x+1),dz=next-z;
      const top=groundAt(x+.5,z+.5*dz)+.173;
      if(top<.21||i%26>21)continue;
      const run=Math.hypot(1,dz)+.056,angle=-Math.atan(dz);
      addPrimitive(unitBox,choose(rubble),x+.5,(top-.25)/2,z+dz*.5,run,top+.25,.52,angle);
      addPrimitive(unitBox,'#897664',x+.5,top,z+dz*.5,run,.096,.59,angle);
      if(i%4===0)addPrimitive(unitBox,'#625f51',x,top*.5,z+.14,.28,top+.36,.58,angle);
    }
    for(let j=0;j<52;j++){
      const x=-60+j*1.64+between(-.8,.8), depth=between(.38,1.34);
      const z=coastalZ(x,between(.02,.62));
      if(Math.sin(x*.33)<-.83)continue;
      for(let k=0;k<6;k++){
        const r=depth*between(.41,1.03);
        addPrimitive(stone,choose(rubble),x+between(-1.1,1.1)*depth,groundAt(x,z)*.51-r*.23,
          z+between(-.48,1.57)*depth,r*1.4,r*between(.49,1.16),r*.87,x+.5*k,opaque,between(-.49,.38));
      }
    }
    // Beacon coordinates are shared by the water shader and the light meshes.
    for (let i=0; i<38; i++) {
      const x=-62+i*2.32+between(-.71,.71), z=wharf(x);
      const y=groundAt(x,z)+1.05;
      const index=[18,26,32].indexOf(i);
      if(index!==-1)quay[index].set(x,z);
      else if(i%7===0||i%11===0||y<.83)continue;
      const hot=index!==-1;
      addPrimitive(unitBox,'#5c5048',x,y-.91,z,.275,.74,.269);
      addPrimitive(unitBox,'#403430',x,y-.48,z,.08,.96,.08);
      addPrimitive(unitBox,'#322720',x,y+.15,z,.34,.067,.34);
      addPrimitive(unitBox,'#504338',x,y-.144,z,.31,.085,.31);
      addPrimitive(unitBox,new THREE.Color(choose(glass)).multiplyScalar(hot?3:1.15),x,y,z,.21,.29,.21,0,bright);
      halo(scene,x,y,z+.18,hot?3.8:between(1.55,2.48),hot?.66:.52);
    }
    function renderBatch(name, batch, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(batch.normals, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3));
      const object = new THREE.Mesh(geometry, material);
      object.name = name;
      scene.add(object);
    }
    const stoneMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    stoneMaterial.onBeforeCompile = shader => {
      shader.uniforms.uHeadlandNight = nightUniform;
      shader.fragmentShader = 'uniform float uHeadlandNight;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        // A faint, cool sky fill keeps dressed stone visible on the shaded coast.
        totalEmissiveRadiance += diffuseColor.rgb * vec3(.050, .060, .072) * (1.0 - uHeadlandNight * .86);
      `);
    };
    renderBatch('Headland stone village and navigation tower', opaque, stoneMaterial);
    renderBatch('Headland lit windows', bright, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.15, 1.55, 1.09), fog: false }));
    for (const geometry of [unitBox, stone, towerBase, towerTop, lantern]) geometry.dispose();
    scene.userData.headlandDetail = {
      buildings: settlements.length,
      litWindows,
      navigationTowers: 1,
      triangles: (opaque.positions.length + bright.positions.length) / 9,
      drawCalls: 2,
    };
    return { coastalZ, groundAt, wharf, settlements };
  }

  return { detail };
})();
