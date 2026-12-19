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
    [-21.81, 9.39], [-22.38, 8.68], [-22.64, 7.14], [-22.54, 5.85],
    [-22.83, 4.88], [-23.52, 3.97], [-24.09, 3.72]
  ];

  // One surveyed line sets the grade, the tread positions and the clear
  // corridor through the rocks and shrubs. It joins the garden turn at the
  // lower landing and trails off into the woods beyond the last lamp.
  function approach(THREE){
    const curve=new THREE.CatmullRomCurve3([
      [-10,1.325,17.08],[-9.95,1.34,18.35],[-10.85,1.56,19.97],
      [-12.41,2.04,21.56],[-12.92,2.37,23.38],[-13.23,2.57,25.36],
      [-14.85,2.98,27.24],[-17.33,3.36,28.50],[-18.62,3.65,30.23],
      [-20.34,4.09,32.28],[-23.87,4.58,33.78],[-27.4,4.89,35.37],
      [-30.46,5.44,37.85],[-33.7,6.14,40.7],[-36.3,6.46,43.2]
    ].map(p=>new THREE.Vector3(...p)));
    const length=curve.getLength();
    function station(d,across=0){
      const t=Math.min(1,d/length),p=curve.getPointAt(t),v=curve.getTangentAt(t);
      const a=Math.atan2(v.z,v.x);
      p.x+=Math.sin(a)*across;p.z-=Math.cos(a)*across;
      return {p,a};
    }
    return CoastalWalk.connect(THREE,{length,station,curve},route);
  }

  window.CoastalBackshore = {
    approach,
    create({ THREE, scene, landHeight, groundY, walk, materials }) {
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
        if(data===shale || data===trailData || data===barkData){
          // Give each fracture face continuous UVs in metres. The top of a
          // slab takes the horizontal projection; cliffs use their long axis.
          const {position:p,normal:n}=geometry.attributes,uv=new Float32Array(p.count*2);
          const bark=data===barkData,tile=bark?.84:data===shale?.72:1.75;
          for(let i=0;i<p.count;i++){
            const top=Math.abs(n.getY(i))>.63,side=Math.abs(n.getX(i))>Math.abs(n.getZ(i));
            uv[2*i]=(top||!side?p.getX(i):p.getZ(i))*tile;
            uv[2*i+1]=(top?p.getZ(i):p.getY(i))*tile;
          }
          geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
          material.map=bark?materials.wood.map:materials.rockAsset;
          material.color.setScalar(bark?3.55:data===shale?4.4:2.96);
          material.bumpMap=material.map;material.bumpScale=bark?.015:.024;
          material.roughness=bark?.93:data===shale?.78:.96;
        }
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
        const bendClearance = d > 1.5 && d < 8.25 ? .465 : .62;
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
        const bevel=height>.09;
        const lip=rim.map(q=>q.clone().lerp(top,.11));
        for(let k=0;k<lip.length;k++)lip[k].y+=height*.083;
        for (let k = 0; k < rim.length; k++) {
          const next = (k + 1) % rim.length;
          const side = shade.clone().multiplyScalar(range(.68, .94));
          const foot=side.clone().multiplyScalar(.39);
          face(shale, base[k], rim[k], rim[next], [foot,side,side]);
          face(shale, base[k], rim[next], base[next], [foot,side,foot]);
          if(bevel){
            face(shale, rim[k], lip[k], lip[next], [side,shade,shade]);
            face(shale, rim[k], lip[next], rim[next], [side,shade,side]);
          }
          const edge=bevel?lip:rim;
          face(shale, edge[next], edge[k], top, shade.clone().multiplyScalar(range(.92, 1.14)));
        }
      }

      const wall = curve(bank);
      const bankLength = wall.getLength();
      const rim=wall.getSpacedPoints(Math.ceil(bankLength/.52));
      for(let k=1;k<rim.length;k++)walk.barrier(rim[k-1],rim[k],.21);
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
      const needleDark = color('#344337'), needleLight = color('#788663');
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
          const width = size * range(.034, .078);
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
        { x: -18.16, z: -11.62, height: 4.56, reach: 1.99, lean: 1.23, turn: .44 },
        // Lower crowns at the exposed seam between the cedar wood and the shore.
        { x: -13.26, z: -4.18, height: 5.82, reach: 2.83, lean: 1.83, turn: -.82 },
        { x: -12.96, z: -12.6, height: 3.4, reach: 2.33, lean: 1.7, turn: -.27 },
        { x: -20.48, z: 23.45, height: 4.23, reach: 3.02, lean: 2.13, turn: .96 }
      ];
      for (const { x, z, height, reach, lean, turn } of trees) {
        const base = vector(x, groundY(x, z) - .17, z);
        walk.pole(x,z,.25);
        const wind = vector(-1, 0, -.30 + turn).normalize();
        const spraySize = 1.15 + .46 * Math.max(0, reach - 2.18);
        const stemAt = t => base.clone().addScaledVector(wind, lean * t * t)
          .add(vector(Math.sin(t * 5.4) * .15, height * t, Math.sin(t * 4.3) * (.31 - .14 * turn)));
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
          const elbow = root.clone().addScaledVector(direction, run * .46).add(vector(0, range(-.24, .19), 0));
          const end = root.clone().addScaledVector(direction, run).addScaledVector(wind, run * .21).add(vector(0, range(.16, .51), 0));
          const rootRadius = range(.053, .091) * (1.14 - t * .45);
          branch(root, elbow, rootRadius, rootRadius * .56, 6, bark);
          branch(elbow, end, rootRadius * .56, .012, 5, youngBark);

          for (let fork = 0; fork < 6; fork++) {
            const start = elbow.clone().lerp(end, .025 + fork * .19);
            const a = Math.atan2(direction.z, direction.x) + (fork % 2 ? 1 : -1) * range(.36, 1.35);
            const spray = vector(Math.cos(a), range(.20, .76), Math.sin(a)).addScaledVector(wind, .40).normalize();
            const tip = start.clone().addScaledVector(spray, range(.28, .58));
            branch(start, tip, .014, .003, 4, youngBark);
            for (let cast = 0; cast < 4; cast++) {
              const position = start.clone().lerp(tip, .075 + cast * .31);
              const ray = spray.clone().add(vector(range(-.55, .55), range(-.23, .50), range(-.55, .55))).normalize();
              const shade = needleDark.clone().lerp(needleLight, range(.14, .72));
              needles(position, ray, range(.20, .41) * spraySize, shade);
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

      // Set the irregular treads into the actual bank mesh along the upper bend.
      for(let d=10.45;d<trailLength-1.4;d+=range(.47,.59)){
        const u=d/trailLength,p=trail.getPointAt(u),t=trail.getTangentAt(u);
        const offset=range(-.078,.078);
        const x=p.x+t.z*offset,z=p.z-t.x*offset;
        slab(x,groundY(x,z)+.042,z,range(.64,.87),range(.36,.45),.137,
          Math.atan2(-t.x,t.z)+range(-.19,.19),ochreStone.clone().lerp(grayStone,random()));
      }
      // A recessed toe wall retains the cut bank. Returned courses under
      // the exposed side of the stairs tie the landing to the headland.
      function retainingCourse(ax,az,bx,bz,bottom,top){
        const dx=bx-ax,dz=bz-az,span=Math.hypot(dx,dz);
        const rows=Math.max(1,Math.round((top-bottom)/.31)),h=(top-bottom)/rows;
        for(let j=0;j<rows;j++){
          const setback=j*.055;
          for(let d=0;d<span;){
            const run=Math.min(span-d,d===0&&j%2?.44:range(.63,1.06));
            const t=(d+run*.5)/span;
            const shade=grayStone.clone().lerp(ochreStone,range(.18,.76)).multiplyScalar(.52+.43*(j+1)/rows);
            slab(ax+t*dx-setback,bottom+h*(j+.50),az+t*dz,
              run*1.16,range(.55,.75),h*1.13,Math.atan2(dz,dx)+range(-.04,.04),shade);
            d+=run;
          }
        }
      }
      retainingCourse(-7.23,-1.25,-7.23,11.55,.19,1.87);
      retainingCourse(-7.23,11.55,-8.58,12.38,.19,1.8);
      retainingCourse(-8.57,12.29,-8.48,14.1,.34,1.52);
      retainingCourse(-8.48,14.1,-9.05,17.15,.57,1.28);
      retainingCourse(-7.24,-1.35,-11.61,-2.54,-.24,1.75);
      // Keep the trail continuous, with buried shoulders on the downhill
      // side. The last few metres fade into the actual forest floor.
      const walkLength=walk.length,divisions=Math.ceil(walkLength/.18);
      let last;
      for(let i=0;i<=divisions;i++){
        const d=walkLength*i/divisions,{p,a}=walk.station(d);
        const fade=.11*THREE.MathUtils.smoothstep(d,walkLength-4,walkLength);
        const wear=THREE.MathUtils.smoothstep(d,24,walkLength);
        const width=(.706+.08*Math.cos(d*1.4)+.04*Math.sin(d*2.54))*(1-.13*wear-.54*fade);
        const row=bands.map(k=>{
          const across=width*k+range(-.023,.023);
          const x=p.x+across*Math.sin(a),z=p.z-across*Math.cos(a),y=groundY(x,z);
          const edge=Math.abs(k);
          const grade=lerp(p.y-.019*edge*edge,y-.095,Math.max(fade,edge===1?1:0));
          const tint=pathCenter.clone().lerp(pathEdge,Math.max(fade,edge**3,wear*.80));
          return {p:vector(x,grade,z),shade:tint.multiplyScalar(range(.72,1.21))};
        });
        if(last)for(let k=1;k<row.length;k++){
          const a=last[k-1],b=last[k],c=row[k-1],e=row[k];
          face(trailData,a.p,c.p,b.p,[a.shade,c.shade,b.shade]);
          face(trailData,b.p,c.p,e.p,[b.shade,c.shade,e.shade]);
        }
        last=row;
      }
      let flags=0;
      for(let d=.41;d<walkLength-3;d+=range(.48,.64)){
        const {p,a}=walk.station(d,range(-.054,.054));
        const shade=grayStone.clone().lerp(ochreStone,range(.11,.8));
        const wear=THREE.MathUtils.smoothstep(d,22,walkLength-3);
        if(d<9||d>15&&d<21||random()<.45*(1-wear)){
          slab(p.x,p.y-.051-wear*.037,p.z,range(.97,1.22)*(1-.35*wear),range(.40,.53),.203,a-Math.PI/2+range(-.082,.082),shade);
          flags++;
        }
        for(const side of [-1,1]){
          if(wear>0&&random()<wear*1.66)continue;
          const {p:q}=walk.station(d,range(.74,.86)*side);
          const bottom=Math.min(p.y-.074,groundY(q.x,q.z)-.07);
          const top=p.y+range(.04,.19)-.13*wear;
          slab(q.x,(bottom+top)*.5,q.z,range(.54,.73),range(.31,.52),top-bottom,a,
            shade.clone().multiplyScalar(range(.64,.89)));
        }
      }
      // Follow the triangulated bank even at tight bends. Shoulders taper
      // below it, so the road does not hover above a convex patch of terrain.
      for(const path of walk.paths){
        const length=path.curve.getLength(),n=Math.ceil(length/.145);
        const ridge=path.name==='ridge',soil=color(ridge?'#987963':'#a5967b');
        let prev=null;
        for(let j=0;j<=n;j++){
          const t=j/n,d=t*length,center=path.curve.getPointAt(t),dir=path.curve.getTangentAt(t);
          const a=Math.atan2(dir.z,dir.x),dx=Math.sin(a),dz=-Math.cos(a);
          const width=path.width+Math.sin(1.56*d)*.066+range(-.044,.044);
          const section=bands.map(k=>{
            const across=width*k;
            const x=center.x+dx*across,z=center.z+dz*across;
            const edge=Math.abs(k),height=groundY(x,z)+(edge===1?-.057:.018+.031*(1-edge));
            const shade=soil.clone().lerp(pathEdge,edge**2).multiplyScalar(range(.74,1.18));
            return {p:vector(x,height,z),shade};
          });
          if(prev)for(let k=1;k<section.length;k++){
            const a=prev[k-1],b=prev[k],c=section[k-1],e=section[k];
            face(trailData,a.p,c.p,b.p,[a.shade,c.shade,b.shade]);
            face(trailData,b.p,c.p,e.p,[b.shade,c.shade,e.shade]);
          }
          prev=section;
          if(d<.36||length-d<.34)continue;
          if(j%4===0&&(!ridge||d<3.8||Math.cos(d*.71)>.52)){
            const x=center.x+.038*dx,z=center.z+.038*dz;
            slab(x,groundY(x,z)+.014,z,range(.67,1.13),range(.42,.59),.122,
              a-Math.PI/2+range(-.13,.13),grayStone.clone().lerp(ochreStone,range(.26,.93)));
          }
          for(let k=0;k<2;k++){
            const side=(k?1:-1)*range(.35,.94)*width;
            const x=center.x+dx*side,z=center.z+dz*side;
            const chip=range(.038,.139);
            slab(x,groundY(x,z)+.028,z,chip,chip*.65,chip*.44,a+range(-1.4,1.4),
              grayStone.clone().lerp(ochreStone,range(.21,.84)));
          }
        }
      }
      // From eye level the near cedars need real trunks. Keep roots nested
      // in the terrain, a few bare lower limbs and branches above head height.
      // Only the crowns reuse the same atlas as the distant trees.
      const cedars=[];
      function cedar(x,z){
        if(walk.clearing(x,z)||walk.seaView(x,z)||walk.closest(x,z,1.84)||
          cedars.some(c=>Math.hypot(c.x-x,c.z-z)<1.96)||Math.hypot(x+30.65,z-3.3)<4.2)return;
        const y=groundY(x,z),h=range(6.42,10.48),radius=range(.143,.295);
        const lean=range(-.53,.63),bend=range(-.32,.46),heading=range(0,6.28);
        const near=walk.closest(x,z,4.9);
        if(!near||Math.abs(near.y-y)>1.56)return;
        walk.pole(x,z,radius);
        const timber=bark.clone().lerp(youngBark,range(.09,.71));
        const stem=t=>vector(x+t*t*lean+Math.sin(4.3*t)*.084,y-.22+h*t,z+t*t*bend);
        const r=t=>radius*(1.06-.94*t+.54*Math.max(0,1-12*t));
        const levels=[0,.079,.29,.52,.76,1];
        for(let j=1;j<levels.length;j++){
          const a=levels[j-1],b=levels[j];
          branch(stem(a),stem(b),r(a),r(b),j<4?9:6,timber);
        }
        for(let m=0;m<6;m++){
          const a=heading+m*1.047+range(-.3,.3),d=range(.55,1.29);
          const root=t=>{
            const px=x+Math.cos(a+.17*t)*d*t,pz=z+Math.sin(a+.17*t)*d*t;
            return vector(px,groundY(px,pz)+.083-.13*t,pz);
          };
          const joint=root(.44);
          branch(stem(.071),joint,radius*.71,radius*.29,5,timber);
          branch(joint,root(1),radius*.29,.008,4,timber);
        }
        const base=range(3.32,4.36),spread=range(1.46,2.09);
        for(let j=0;j<11;j++){
          const a=j*2.40+heading,bare=j<3;
          const offset=bare?1.46+j*.48:base+(h-base)*(j-3)/11;
          const start=stem(offset/h);
          const dir=vector(Math.cos(a),range(-.17,.13),Math.sin(a));
          const reach=bare?range(.26,.63):spread*(1.37-offset/h);
          const elbow=start.clone().addScaledVector(dir,reach*.53);
          const end=start.clone().addScaledVector(dir,reach);end.y+=.27;
          branch(start,elbow,.069,.037,5,timber);
          branch(elbow,end,.037,.009,4,youngBark);
          if(bare)continue;
          const shade=needleDark.clone().lerp(needleLight,range(.09,.52));
          for(let k=-1;k<=1;k++){
            const spray=dir.clone().applyAxisAngle(up,k*.89);
            spray.y+=.34;
            needles(elbow.clone().lerp(end,k===0?.83:.37),spray.normalize(),range(.43,.75),shade);
          }
        }
        const low=y+base-1.23;
        cedars.push({x,z,y,low,h:y+h-low+1.26,w:spread*2.77});
      }
      const ridge=walk.paths.find(p=>p.name==='ridge').curve;
      for(let side of [1,-1]){
        for(let d=2.4;d<ridge.getLength();d+=range(1.74,3.34)){
          const t=d/ridge.getLength(),p=ridge.getPointAt(t),f=ridge.getTangentAt(t);
          const across=side*range(2.06,4.68);
          cedar(p.x+f.z*across,p.z-f.x*across);
        }
      }
      for(let d=16.7;d<walkLength-2.15;d+=range(2.49,3.88)){
        const {p}=walk.station(d,range(2.2,3.36)*(random()>.46?1:-1));
        cedar(p.x,p.z);
      }
      mesh(trailData);
      mesh(shale);
      mesh(barkData, {}, true);
      mesh(needleData, { side: THREE.DoubleSide, roughness: .83 });
      mesh(grass, { side: THREE.DoubleSide });

      group.userData = {
        seed: 67300517, route, bank, trees, trailLength, bankLength, approach:{length:walkLength,flags},
        wallStones, wallTriangles, gravelStones: 104, tufts,
        drawCalls: group.children.length,
        triangles: Object.fromEntries(Object.values(batches).map(data => [data.name, data.positions.length / 9]))
      };
      return {group,groundY,cedars};
    }
  };
})();
