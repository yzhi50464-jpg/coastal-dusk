'use strict';

const CoastalHeadland = (() => {
  function detail({ THREE, scene, coastHeight, nightUniform = { value: 0 } }) {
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

    const plaster = ['#a6a6a0', '#9a9486', '#c0b5a3', '#9a9b94', '#b4a798', '#a0a4a0'];
    const slates = ['#495563', '#536171', '#656469', '#53494a', '#706054'];
    const rubble = ['#535651', '#696a62', '#616764', '#515954', '#74746a'];
    const glass = ['#dcb477', '#cca77d', '#e0bc98'];
    const leaf = ['#424e49', '#4d5b51', '#465d4e', '#596554', '#5a6250'];
    const settlements = [
      // x, setback from the shore, footprint, wall height, rotation
      [-32, 33, 4.7, 3.4, 3.3, -.22], [-26, 26, 4.0, 3.5, 3.1, -.64],
      [-22, 35, 4.4, 3.5, 3.9, .25], [-16, 24, 5.0, 3.7, 4.2, -.18],
      [-7, 31, 4.3, 3.7, 3.1, .84], [-3, 22, 5.2, 4.0, 4.3, .18],
      [2, 31, 4.4, 3.2, 3.0, -.14], [4, 16, 4.4, 3.7, 3.4, -.60],
      [9, 24, 4.8, 3.8, 3.9, .10], [13, 15, 3.6, 3.0, 2.9, .23],
      [15, 31, 4.1, 3.5, 3.2, -.78], [19, 22, 3.4, 3.0, 2.8, -.24],
    ];
    let litWindows = 0;
    function cottage(site, index) {
      const [x, inset, w, d, h, yaw] = site;
      const z = coastalZ(x, inset);
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const point = (px, py, pz) => new THREE.Vector3(x + px * cos + pz * sin, py, z - px * sin + pz * cos);
      const corners = [
        point(-w / 2, 0, -d / 2), point(w / 2, 0, -d / 2),
        point(w / 2, 0, d / 2), point(-w / 2, 0, d / 2),
      ].map(p => groundAt(p.x, p.z));
      const floor = Math.max(...corners, groundAt(x, z)) + .04;
      const footing = Math.min(...corners) - .22;
      const eave = floor + h;
      const ridge = eave + w * between(.22, .31);
      const wallColor = choose(plaster);
      const slate = choose(slates);
      const roofW = w / 2 + .24;
      const roofD = d / 2 + .27;
      addPrimitive(unitBox, choose(rubble), x, (floor + footing) / 2, z, w + .16, floor - footing, d + .16, yaw);
      addPrimitive(unitBox, wallColor, x, floor + h / 2, z, w, h, d, yaw);
      const frontGable = [point(-w / 2, eave, d / 2), point(w / 2, eave, d / 2), point(0, ridge, d / 2)];
      const backGable = [point(w / 2, eave, -d / 2), point(-w / 2, eave, -d / 2), point(0, ridge, -d / 2)];
      addFace(frontGable, wallColor);
      addFace(backGable, wallColor);

      const leftEdge = [point(-roofW, eave, -roofD), point(-roofW, eave, roofD)];
      const rightEdge = [point(roofW, eave, -roofD), point(roofW, eave, roofD)];
      const cap = [point(0, ridge + .11, -roofD), point(0, ridge + .11, roofD)];
      addFace([leftEdge[0], leftEdge[1], cap[1], cap[0]], slate);
      addFace([cap[0], cap[1], rightEdge[1], rightEdge[0]], slate);
      for (const edge of [leftEdge, rightEdge]) {
        for (let i = 0; i < 2; i++) {
          const a = cap[i];
          const b = edge[i];
          const trimX = (a.x + b.x) / 2;
          const trimY = (a.y + b.y) / 2;
          const trimZ = (a.z + b.z) / 2;
          const trimPitch = Math.atan2(a.y - b.y, roofW) * (edge === leftEdge ? 1 : -1);
          addPrimitive(unitBox, '#4c4849', trimX, trimY - .06, trimZ, a.distanceTo(b), .13, .11, yaw, opaque, trimPitch);
        }
      }
      if (index % 3 !== 0) {
        const chimney = point(w * .23, ridge - .14, -d * .19);
        addPrimitive(unitBox, choose(rubble), chimney.x, chimney.y, chimney.z, .44, .96, .47, yaw);
      }
      const door = point(-w * .24, floor + h * .29, d / 2 + .03);
      addPrimitive(unitBox, '#424849', door.x, door.y, door.z, .55, h * .58, .09, yaw);
      for (const slot of [-1, 1]) {
        const lit = (index * 3 + slot) % 7 < 2 && index > 2;
        const window = point(slot * w * .25, floor + h * .70, d / 2 + .045);
        addPrimitive(unitBox, '#5a5a55', window.x, window.y, window.z, .65, .74, .09, yaw);
        const pane = point(slot * w * .25, window.y, d / 2 + .105);
        addPrimitive(unitBox, lit ? choose(glass) : '#485764', pane.x, pane.y, pane.z, .46, .53, .06, yaw, lit ? bright : opaque);
        if (lit) litWindows++;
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
    const towerZ = coastalZ(towerX, 17);
    const towerY = groundAt(towerX, towerZ);
    const towerFloor = Math.max(towerY, groundAt(towerX - 1, towerZ), groundAt(towerX, towerZ - 1));
    addPrimitive(lantern, '#77766a', towerX, towerFloor - .34, towerZ, 1.34, 1.24, 1.34);
    addPrimitive(towerBase, '#bcbaa9', towerX, towerFloor + 2.42, towerZ, 1.04, 4.92, 1.04);
    addPrimitive(lantern, '#687076', towerX, towerFloor + 4.95, towerZ, 1.03, .26, 1.03);
    addPrimitive(lantern, '#776765', towerX, towerFloor + 5.44, towerZ, .69, .78, .69);
    addPrimitive(unitBox, '#ceac7f', towerX, towerFloor + 5.48, towerZ + .665, .5, .43, .06, 0, bright);
    addPrimitive(towerTop, '#594c4d', towerX, towerFloor + 6.13, towerZ, .92, .68, .92);
    addPrimitive(unitBox, '#555861', towerX, towerFloor + .69, towerZ + .966, .49, 1.32, .11);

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
    renderBatch('Headland lit windows', bright, new THREE.MeshBasicMaterial({ vertexColors: true }));
    for (const geometry of [unitBox, stone, towerBase, towerTop, lantern]) geometry.dispose();
    scene.userData.headlandDetail = {
      buildings: settlements.length,
      litWindows,
      navigationTowers: 1,
      triangles: (opaque.positions.length + bright.positions.length) / 9,
      drawCalls: 2,
    };
  }

  return { detail };
})();
