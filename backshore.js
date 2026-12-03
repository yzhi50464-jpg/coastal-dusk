/* Inland footpath, dry-stone bank and wind-pruned coastal pines. */
(() => {
  'use strict';

  const route = [
    [-10.28, 17.04], [-11.23, 17.04], [-11.76, 16.35], [-11.82, 14.85],
    [-11.87, 12.32], [-11.93, 10.67], [-12.55, 9.65], [-14.36, 9.26],
    [-16.5, 9.38], [-18.6, 9.38], [-20.09, 9.29], [-21.13, 8.09],
    [-21.42, 6.11], [-21.23, 4.74], [-21.07, 3.31], [-21.42, 1.76],
    [-22.54, 1.31], [-24.18, 1.65]
  ];
  const bank = [
    [-21.31, 10.07], [-22.38, 8.68], [-22.64, 7.14], [-22.54, 5.85],
    [-22.83, 4.88], [-23.52, 3.97], [-24.09, 3.72]
  ];

  window.CoastalBackshore = {
    create({ THREE, scene, landHeight, shoreEdge }) {
      const group = new THREE.Group();
      group.name = 'Backshore footpath and pine bank';
      scene.add(group);
      const clamp = THREE.MathUtils.clamp;
      const lerp = THREE.MathUtils.lerp;
      let seed = 67300517;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const range = (a, b) => lerp(a, b, random());
      const vector = (x, y, z) => new THREE.Vector3(x, y, z);
      const up = vector(0, 1, 0);
      const color = hex => new THREE.Color(hex);

      // Sample the rendered ground triangles, including the skewed shoreline grid.
      // The analytic height alone can put a ribbon visibly above a coarse cell.
      function groundY(x, z) {
        const row = (z + 139) / .95;
        const j = Math.floor(row), t = row - j;
        const z0 = -139 + j * .95, z1 = z0 + .95;
        const right0 = shoreEdge(z0) + .15, right1 = shoreEdge(z1) + .15;
        const i = Math.floor((x + 74) * 110 / (lerp(right0, right1, t) + 74));
        const ax = lerp(-74, right0, i / 110), bx = lerp(-74, right1, i / 110);
        const dx = lerp(-74, right0, (i + 1) / 110), cx = lerp(-74, right1, (i + 1) / 110);
        const ay = landHeight(ax, z0), by = landHeight(bx, z1);
        const dy = landHeight(dx, z0), cy = landHeight(cx, z1);
        const diagonalX = lerp(dx, bx, t), diagonalY = lerp(dy, by, t);
        if (x < diagonalX) {
          const leftX = lerp(ax, bx, t), leftY = lerp(ay, by, t);
          return lerp(leftY, diagonalY, (x - leftX) / (diagonalX - leftX)) - .16;
        }
        const rightX = lerp(dx, cx, t), rightY = lerp(dy, cy, t);
        return lerp(diagonalY, rightY, (x - diagonalX) / (rightX - diagonalX)) - .16;
      }

      function curve(points) {
        return new THREE.CatmullRomCurve3(points.map(([x, z]) => vector(x, 0, z)));
      }

      const batches = {};
      function batch(name) {
        const data = { name, positions: [], colors: [] };
        batches[name] = data;
        return data;
      }
      function face(data, a, b, c, tint) {
        for (const p of [a, b, c]) data.positions.push(p.x, p.y, p.z);
        for (const shade of Array.isArray(tint) ? tint : [tint, tint, tint]) {
          data.colors.push(shade.r, shade.g, shade.b);
        }
      }
      function mesh(data, materialOptions = {}, castShadow = false) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3));
        geometry.computeVertexNormals();
        const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, ...materialOptions });
        const object = new THREE.Mesh(geometry, material);
        object.name = data.name;
        object.receiveShadow = true;
        object.castShadow = castShadow;
        group.add(object);
        return object;
      }

      const trail = curve(route);
      const trailLength = trail.getLength();
      // Four narrow sections between two rough shoulders keep the trail from
      // looking like a uniformly colored ribbon at either viewing distance.
      const trailData = batch('Compacted gravel and eroded shoulders');
      const pathCenter = color('#928471'), pathEdge = color('#57594e');
      const bands = [-1, -.78, -.42, 0, .42, .78, 1];
      const sectionCount = Math.ceil(trailLength / .105);
      const halfWidth = u => {
        const d = u * trailLength;
        const bendClearance = d > 1.5 && d < 8.25 ? .41 : .56;
        const taper = 1 - .72 * THREE.MathUtils.smoothstep(u, .91, 1);
        return (bendClearance + Math.sin(d * 1.69) * .035 + Math.sin(d * 3.87) * .024) * taper;
      };
      const rampY = landHeight(-10, 16.8) + .075;
      function trailHeight(x, z, u, across) {
        const grade = groundY(x, z) + .013 + .035 * (1 - across * across);
        const apron = 1 - THREE.MathUtils.smoothstep(u * trailLength, .12, 1.50);
        return lerp(grade, rampY - .012 - .025 * Math.abs(across), apron);
      }
      let previous;
      for (let j = 0; j <= sectionCount; j++) {
        const u = j / sectionCount;
        const p = trail.getPointAt(u), tangent = trail.getTangentAt(u);
        const fade = THREE.MathUtils.smoothstep(u, .93, 1);
        const width = halfWidth(u);
        const current = bands.map(k => {
          const drift = range(-.024, .024);
          const x = p.x - tangent.z * (k * width + drift);
          const z = p.z + tangent.x * (k * width + drift);
          const shade = pathCenter.clone().lerp(pathEdge, Math.pow(Math.abs(k), 3) * (1 - fade) + fade);
          shade.multiplyScalar(range(.79, 1.13) * (.96 + .07 * Math.sin(j * .37 + k)));
          return { p: vector(x, trailHeight(x, z, u, k), z), shade };
        });
        if (previous) for (let k = 1; k < bands.length; k++) {
          const a = previous[k - 1], b = previous[k], c = current[k - 1], d = current[k];
          face(trailData, a.p, b.p, c.p, [a.shade, b.shade, c.shade]);
          face(trailData, b.p, d.p, c.p, [b.shade, d.shade, c.shade]);
        }
        // The ramp meets the last stone tread at its top, with a buried skirt.
        if (previous && u * trailLength < 1.7) for (const k of [0, bands.length - 1]) {
          const a = previous[k].p, b = current[k].p;
          const c = vector(a.x, groundY(a.x, a.z) - .025, a.z);
          const d = vector(b.x, groundY(b.x, b.z) - .025, b.z);
          if (k === 0) {
            face(trailData, a, c, b, pathEdge);
            face(trailData, b, c, d, pathEdge);
          } else {
            face(trailData, a, b, c, pathEdge);
            face(trailData, b, d, c, pathEdge);
          }
        }
        previous = current;
      }

      // Split shale with stepped bedding and dark lower faces. The same tooling
      // yields centimeter-scale gravel without a separate material or texture.
      const shale = batch('Dry-stacked shale and gravel');
      const grayStone = color('#777872'), ochreStone = color('#857967'), mossStone = color('#77795b');
      function slab(x, y, z, length, depth, height, angle, shade) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const corner = [
          [-.52, -.25], [-.40, -.53], [.39, -.48], [.54, -.13],
          [.37, .49], [-.33, .51]
        ];
        const base = [], rim = [];
        for (const [u, v] of corner) {
          const dx = (u + range(-.10, .10)) * length, dz = (v + range(-.12, .12)) * depth;
          base.push(vector(x + dx * c - dz * s, y + height * range(-.56, -.39), z + dx * s + dz * c));
          rim.push(vector(x + dx * c * .86 - dz * s * .86, y + height * range(.34, .60), z + dx * s * .86 + dz * c * .86));
        }
        const top = vector(x + range(-.14, .14) * length, y + height * range(.48, .67), z);
        for (let k = 0; k < rim.length; k++) {
          const next = (k + 1) % rim.length;
          const side = shade.clone().multiplyScalar(range(.68, .94));
          face(shale, base[k], rim[k], rim[next], side);
          face(shale, base[k], rim[next], base[next], side);
          face(shale, rim[next], rim[k], top, shade.clone().multiplyScalar(range(.92, 1.14)));
        }
      }

      const wall = curve(bank);
      const bankLength = wall.getLength();
      let wallStones = 0;
      for (let level = 0; level < 3; level++) {
        let d = .12 + level * .20;
        while (d < bankLength - level * .36) {
          const length = range(.32, .75);
          const u = d / bankLength;
          const extent = .24 + .59 * Math.pow(Math.sin(Math.PI * u), .75) + .09 * Math.sin(u * 18);
          if (level * .22 < extent && (level < 2 || random() > .18)) {
            const p = wall.getPointAt(u), tan = wall.getTangentAt(u);
            const inset = level * .083;
            const x = p.x - Math.abs(tan.z) * inset, z = p.z + tan.x * inset;
            const y = groundY(x, z) + .043 + level * .200;
            const shade = grayStone.clone().lerp(ochreStone, range(0, .85)).lerp(mossStone, range(0, .40));
            slab(x, y, z, length * 1.04, range(.32, .48), range(.22, .31), Math.atan2(tan.z, tan.x) + range(-.19, .19), shade);
            wallStones++;
          }
          d += length * range(.83, .98);
        }
      }
      const wallTriangles = shale.positions.length / 9;
      for (let i = 0; i < 104; i++) {
        const u = range(.025, .95), p = trail.getPointAt(u), tan = trail.getTangentAt(u);
        const k = range(-.94, .94), offset = halfWidth(u) * k;
        const x = p.x - tan.z * offset, z = p.z + tan.x * offset;
        const size = range(.029, .10) * range(.55, 1.0);
        const shade = grayStone.clone().lerp(pathCenter, range(0, .78)).multiplyScalar(range(.76, 1.34));
        slab(x, trailHeight(x, z, u, k), z, size, size * .75, size * .46, range(-Math.PI, Math.PI), shade);
      }

      // Asymmetric, tapered main limbs remain visible between small needles.
      const barkData = batch('Wind-sheared pine trunks and limbs');
      const needleData = batch('Coastal pine needle sprays');
      const bark = color('#5b5041'), youngBark = color('#736451');
      const needleDark = color('#293f38'), needleLight = color('#5c7155');
      function branch(a, b, rootRadius, tipRadius, sides, tint) {
        const axis = b.clone().sub(a).normalize();
        const ref = Math.abs(axis.y) > .94 ? vector(1, 0, 0) : up;
        const side = ref.clone().cross(axis).normalize();
        const across = axis.clone().cross(side);
        const foot = [], tip = [];
        for (let i = 0; i < sides; i++) {
          const angle = 2 * Math.PI * i / sides;
          const normal = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle));
          foot.push(a.clone().addScaledVector(normal, rootRadius));
          tip.push(b.clone().addScaledVector(normal, tipRadius));
        }
        for (let i = 0; i < sides; i++) {
          const k = (i + 1) % sides, shade = tint.clone().multiplyScalar(range(.74, 1.16));
          face(barkData, foot[i], foot[k], tip[i], shade);
          face(barkData, foot[k], tip[k], tip[i], shade);
        }
      }

      function needles(start, direction, size, tint) {
        const side = up.clone().cross(direction).normalize();
        const sweep = direction.clone().cross(side);
        for (let i = 0; i < 14; i++) {
          const phase = i * 2.399963 + range(-.29, .29);
          const progress = i / 14;
          const base = start.clone().addScaledVector(direction, size * progress * .84);
          const flare = side.clone().multiplyScalar(Math.cos(phase)).addScaledVector(sweep, Math.sin(phase));
          const length = size * range(.49, .88) * (1 - progress * .38);
          const distal = base.clone().addScaledVector(direction, length * .62).addScaledVector(flare, length * .77);
          const mid = base.clone().lerp(distal, .57).addScaledVector(flare, size * .035);
          const width = size * range(.023, .053);
          const across = flare.clone().cross(direction).normalize();
          const a = mid.clone().addScaledVector(across, width), b = mid.clone().addScaledVector(across, -width);
          const shade = tint.clone().multiplyScalar(range(.82, 1.21));
          face(needleData, base, a, b, shade);
          face(needleData, a, distal, b, [shade, shade.clone().lerp(needleLight, .35), shade]);
        }
      }

      const trees = [
        { x: -24.10, z: 2.69, height: 5.36, reach: 2.10, lean: .92, turn: .24 },
        { x: -21.64, z: -3.47, height: 5.92, reach: 2.18, lean: 1.42, turn: -.36 },
        { x: -18.16, z: -11.62, height: 4.56, reach: 1.99, lean: 1.23, turn: .44 }
      ];
      for (const { x, z, height, reach, lean, turn } of trees) {
        const base = vector(x, groundY(x, z) - .17, z);
        const wind = vector(-1, 0, -.30 + turn).normalize();
        const stemAt = t => base.clone().addScaledVector(wind, lean * t * t)
          .add(vector(Math.sin(t * 5.4) * .15, height * t, Math.sin(t * 4.3) * .31));
        for (let i = 0; i < 7; i++) {
          const t = i / 7;
          branch(stemAt(t), stemAt(t + 1 / 7), .215 * (1 - t) + .014, .215 * (1 - t - 1 / 7) + .014, 7, bark);
        }

        for (let i = 0; i < 12; i++) {
          const t = .37 + i * .055 + range(-.018, .018);
          const angle = turn + i * 2.399963 + range(-.35, .35);
          const direction = vector(Math.cos(angle), 0, Math.sin(angle)).addScaledVector(wind, .60).normalize();
          const run = reach * range(.59, 1.17) * (1.1 - t * .57);
          const root = stemAt(t);
          const elbow = root.clone().addScaledVector(direction, run * .53).add(vector(0, range(-.21, .13), 0));
          const end = root.clone().addScaledVector(direction, run).addScaledVector(wind, run * .21).add(vector(0, range(.16, .51), 0));
          const rootRadius = range(.053, .091) * (1.14 - t * .45);
          branch(root, elbow, rootRadius, rootRadius * .56, 6, bark);
          branch(elbow, end, rootRadius * .56, .012, 5, youngBark);

          for (let fork = 0; fork < 6; fork++) {
            const start = elbow.clone().lerp(end, .15 + fork * .17);
            const a = Math.atan2(direction.z, direction.x) + (fork % 2 ? 1 : -1) * range(.36, 1.35);
            const spray = vector(Math.cos(a), range(.20, .76), Math.sin(a)).addScaledVector(wind, .40).normalize();
            const tip = start.clone().addScaledVector(spray, range(.28, .58));
            branch(start, tip, .014, .003, 4, youngBark);
            for (let cast = 0; cast < 4; cast++) {
              const position = start.clone().lerp(tip, .22 + cast * .26);
              const ray = spray.clone().add(vector(range(-.55, .55), range(-.23, .50), range(-.55, .55))).normalize();
              const shade = needleDark.clone().lerp(needleLight, range(.14, .72));
              needles(position, ray, range(.20, .41), shade);
            }
          }
        }
      }

      const grass = batch('Backshore bent grasses');
      const straw = color('#8b7850'), bladeGreen = color('#536148');
      let tufts = 0;
      for (let i = 0; i < 56; i++) {
        const u = range(.31, .96), p = trail.getPointAt(u), tan = trail.getTangentAt(u);
        const sign = random() < .59 ? 1 : -1;
        const offset = sign * (halfWidth(u) + range(.17, .57));
        const x = p.x - tan.z * offset, z = p.z + tan.x * offset;
        if (x > -19.53 && z < 9.25) continue;
        tufts++;
        const tall = range(.22, .48);
        for (let j = 0; j < 11; j++) {
          const a = j * 2.399963 + range(-.14, .14), r = range(.03, .14);
          const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
          const root = vector(bx, groundY(bx, bz) + .009, bz);
          const h = tall * range(.48, 1.25), width = range(.008, .020);
          const side = vector(Math.cos(a) * width, 0, Math.sin(a) * width);
          const bend = vector(-h * range(.26, .75), 0, Math.sin(a) * h * .33);
          const top = root.clone().add(bend).add(vector(0, h, 0));
          const middle = root.clone().addScaledVector(bend, .34).add(vector(0, h * .63, 0));
          const bottomA = root.clone().add(side), bottomB = root.clone().sub(side);
          const midA = middle.clone().addScaledVector(side, .55), midB = middle.clone().addScaledVector(side, -.55);
          const shade = bladeGreen.clone().lerp(straw, range(.07, .68));
          const litTip = shade.clone().lerp(straw, .51);
          face(grass, bottomA, bottomB, midA, shade);
          face(grass, bottomB, midB, midA, shade);
          face(grass, midA, midB, top, [shade, shade, litTip]);
        }
      }

      mesh(trailData);
      mesh(shale);
      mesh(barkData, {}, true);
      mesh(needleData, { side: THREE.DoubleSide, roughness: .83 });
      mesh(grass, { side: THREE.DoubleSide });

      group.userData = {
        seed: 67300517, route, bank, trees, trailLength, bankLength,
        wallStones, wallTriangles, gravelStones: 104, tufts,
        drawCalls: group.children.length,
        triangles: Object.fromEntries(Object.values(batches).map(data => [data.name, data.positions.length / 9]))
      };
      return group;
    }
  };
})();
