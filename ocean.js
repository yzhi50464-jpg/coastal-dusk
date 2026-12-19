/* Procedural coastal sea. No external normal maps, photographs or models. */
(() => {
  'use strict';
  window.CoastalOcean = {
    create({ THREE, scene, timeUniform, nightUniform, wind = .85, skyGLSL,skyTexture }) {
      // A periodic directional spectrum, filtered by the GPU's mipmaps, prevents
      // the sub-pixel wavelets from turning into stripes at the horizon.
      const size = 256, data = new Uint8Array(size * size * 4), modes = [];
      let seed = 721191;
      const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < 36; i++) {
        const a = random() * Math.PI * 2, k = 3 + Math.pow(random(), .8) * 46;
        const x = Math.round(Math.cos(a) * k), y = Math.round(Math.sin(a) * k);
        modes.push([x, y, random() * Math.PI * 2, .028 / Math.pow(k / 5, .38)]);
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        let dx = 0, dz = 0, h = 0;
        for (const [kx, kz, phase, amplitude] of modes) {
          const p = (x * kx + y * kz) / size * Math.PI * 2 + phase;
          const d = Math.cos(p) * amplitude;
          dx += d * kx / Math.hypot(kx, kz); dz += d * kz / Math.hypot(kx, kz);
          h += Math.sin(p) * amplitude;
        }
        const i = (y * size + x) * 4;
        data[i] = Math.max(0, Math.min(255, 128 + dx * 310));
        data[i + 1] = Math.max(0, Math.min(255, 128 + dz * 310));
        data[i + 2] = Math.max(0, Math.min(255, 128 + h * 170)); data[i + 3] = 255;
      }
      const ripples = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
      ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
      ripples.magFilter = THREE.LinearFilter; ripples.minFilter = THREE.LinearMipmapLinearFilter;
      ripples.generateMipmaps = true; ripples.anisotropy = 8; ripples.needsUpdate = true;
      const uniforms = {
        uTime: timeUniform, uNight: nightUniform,uSkyTexture:{value:skyTexture}, uWind: { value: wind }, uRipples: { value: ripples },
        uShoreMap:{value:null},uShoreBounds:{value:new THREE.Vector4(-44,-85,1/70,1/130)}
      };
      const waveGLSL = `
        uniform vec4 uInlet;
        float shelteredInlet(vec2 p){
          return 1.-smoothstep(.57,1.52,length((p-uInlet.xy)*uInlet.zw));
        }
        // A steep leading face crosses the bay in uneven groups. Use the same
        // phase for the displaced mesh, reflections, breaking lip and spray.
        float frontPhase(vec2 p,float t){
          return .83*p.x+.19*p.y+1.54*t+.61*sin(.44*p.y-.13*p.x+.28*t)+.54*sin(.21*p.y+.16*t);
        }
        float setStrength(vec2 p,float t){
          return .67+.20*sin(.126*p.x-.17*p.y+.43*t)+.17*sin(.33*p.x+.49*p.y-.35*t)
            +.12*cos(.73*p.y-.224*p.x+.62*t);
        }
        vec3 coastalWave(vec2 p,float t,float wind,float footprint){
          float a=frontPhase(p,t);
          float h=sin(a);
          float steep=.23+.09*wind;
          float envelope=setStrength(p,t);
          float slope=cos(a)*(1.+2.*steep*h);
          vec2 grad=vec2(.83,.19)+.61*vec2(-.13,.44)*cos(.44*p.y-.13*p.x+.28*t);
          grad.y+=.1134*cos(.21*p.y+.16*t);
          float offshore=smoothstep(38.,153.,length(p));
          float swell=(.05+.128*wind)*envelope*(1.-.80*offshore)/(1.+footprint);
          vec3 w=vec3(h+steep*(h*h-.5),grad*slope)*swell;
          // The crossing sea is longer and lower. Only the broad waves move
          // the mesh, shorter waves are resolved per pixel with analytic normals.
          float amplitude=.19;
          vec2 course=p*vec2(.049,.057)+t*vec2(.012,-.013);
          p+=offshore*(2.66*sin(course.yx+sin(course*.83))+
                          1.62*cos(course*1.27+course.yx*.73));
          for(int i=0;i<9;i++){
            float f=float(i),k=.445*pow(1.76,f);
            float fk=footprint*k*k;
            if(fk>=25.)break;
            float angle=i==0?-.39:(i==1?.61:(i==2?-.93:f*2.399963+.43));
            vec2 direction=vec2(cos(angle),sin(angle));
            float phase=dot(direction,p)*k+.76*sin(dot(p,direction.yx)*k*.29+f)+t*sqrt(k*9.81)*.53+f*8.57;
            float fade=(1.-smoothstep(20.,25.,fk))/(1.+fk);
            vec2 packetDirection=vec2(cos(f*.71+.61),sin(f*.71+.61))*(.038+f*.004);
            float packetPhase=dot(p,packetDirection)-t*(.13+f*.003)+f*1.4;
            float packet=.78+.22*sin(packetPhase);
            float height=.82*sin(phase)+.18*sin(phase*2.);
            float slope2=.82*cos(phase)+.36*cos(phase*2.);
            vec2 derivative=packet*slope2*k*direction+height*.22*cos(packetPhase)*packetDirection;
            w+=vec3(packet*height,derivative)*amplitude*fade*(.27+.73*wind);
            amplitude*=.55;
          }
          return w;
        }
      `;
      uniforms.uBoat = { value: new THREE.Vector2(24.4, -24.1) };
      uniforms.uInlet = { value: new THREE.Vector4() };
      uniforms.uBeacon = { value: new THREE.Vector2() };
      uniforms.uQuay = {value:Array.from({length:3},()=>new THREE.Vector2())};
      uniforms.uBoatInverse = {value:new THREE.Matrix4()};
      const material = new THREE.ShaderMaterial({
        uniforms, side: THREE.FrontSide,
        vertexShader: `
          uniform float uTime,uWind;
          varying vec3 vSeaWorld;
          ${waveGLSL}
          void main(){
            vec4 world=modelMatrix*vec4(position,1.);
            float distant=smoothstep(17.,80.,distance(world.xz,cameraPosition.xz));
            world.y+=coastalWave(world.xz,uTime,uWind,.033).x*(1.-.67*shelteredInlet(world.xz))*(1.-.85*distant);
            vSeaWorld=world.xyz;
            gl_Position=projectionMatrix*viewMatrix*world;
          }
        `,
        fragmentShader: `
          uniform float uTime,uNight,uWind;
          uniform sampler2D uRipples;
          uniform sampler2D uShoreMap;
          uniform vec4 uShoreBounds;
          uniform vec2 uBoat,uBeacon,uQuay[3];
          uniform mat4 uBoatInverse;
          varying vec3 vSeaWorld;
          ${skyGLSL}
          ${waveGLSL}
          float seaNoise(vec2 p){return texture2D(uRipples,p).b;}
          void main(){
            vec2 p=vSeaWorld.xz;
            vec3 viewDirection=normalize(cameraPosition-vSeaWorld);
            float distanceToCamera=length(cameraPosition-vSeaWorld);
            float farFootprint=pow(distanceToCamera*.0018,2.);
            vec2 drift=vec2(.026,-.011)*uTime;
            vec2 textureP=p*vec2(.155,.112)+drift;
            textureP+=vec2(noise(p*.033),noise(p*.031+8.))*.35;
            vec2 micro=texture2D(uRipples,textureP).rg*2.-1.;
            vec2 micro2=texture2D(uRipples,mat2(.72,-.69,.69,.72)*p*.067-drift*.73).rg*2.-1.;
            float inlet=shelteredInlet(p);
            vec3 wave=coastalWave(p,uTime,uWind,farFootprint);
            float windPatch=.63+.47*noise(p*.071+uTime*.015);
            // Short cross-ripples break up the reflected horizon between crests.
            vec2 crossRipple=texture2D(uRipples,textureP*vec2(1.81,2.55)-drift*2.73).rg*2.-1.;
            vec2 slopes=wave.yz+(micro*.29+micro2*.152+crossRipple*.105)*(.20+uWind*.8)*windPatch;
            slopes*=1.-.55*inlet;
            vec3 normal=normalize(vec3(-slopes.x,1.,-slopes.y));
            float NoV=max(.015,dot(normal,viewDirection));
            float fresnel=.033+.967*pow(1.-clamp(NoV,0.,1.),4.6);
            vec3 reflectedRay=reflect(-viewDirection,normal);
            vec3 reflection=reflectedRay;
            reflection.y=max(.012,abs(reflection.y));
            vec3 reflectionColor=skyColor(normalize(reflection),uNight);
            // The broad blue sky is reflected over most of the sea. The last
            // orange light occupies a small azimuth on the western horizon.
            vec2 sunset=normalize(vec2(.64,-.77));
            float alignment=max(0.,dot(normalize(reflection.xz),sunset));
            float orangeAzimuth=pow(alignment,37.);
            vec3 coolSky=mix(vec3(.055,.099,.198),vec3(.012,.023,.054),uNight);
            float skyHeight=clamp(reflection.y,0.,1.);
            coolSky*=.82+.18*skyHeight;
            reflectionColor=mix(coolSky,reflectionColor,.115+orangeAzimuth*.22);
            // Rough reflection of the luminous band, broken into short wavelets.
            float reflectionBand=exp(-pow(reflection.y/.19,2.))*orangeAzimuth;
            float rippledLight=smoothstep(.22,.7,texture2D(uRipples,textureP*.47+vec2(.12,1.3)).b);
            reflectionColor+=vec3(.26,.074,.021)*reflectionBand*(.18+rippledLight*.82)*(1.-uNight);
            vec3 body=mix(vec3(.010,.033,.065),vec3(.005,.014,.029),uNight);
            float swellLight=.90+.10*sin(p.x*.18+p.y*.13+uTime*.19);
            body*=swellLight;
            vec3 color=mix(body,reflectionColor,.12+fresnel*.85);
            float sunward=smoothstep(-.11,.31,-slopes.x+.4*slopes.y);
            float tipped=smoothstep(.07,.36,wave.x)*(1.-.7*inlet)*(1.-smoothstep(20.,69.,distanceToCamera));
            vec3 subsurface=vec3(.008,.056,.071)*(1.-.84*uNight);
            color+=subsurface*tipped*(.27+.94*sunward)*(.4+.88*rippledLight);
            float swellContrast=1.-.52*smoothstep(36.,144.,distanceToCamera);
            color*=.98+swellContrast*(.67*smoothstep(-.22,.28,wave.x)-.32);
            color+=vec3(.030,.038,.057)*sunward*(.13+.87*rippledLight)*(1.-.8*uNight);
            // Looking back into the cove, long swells are interrupted by
            // finer ripples and the cooler reflection of the tree line.
            float coveView=smoothstep(-.08,.71,viewDirection.x)*(1.-smoothstep(30.,62.,length(p-vec2(-5.,4.))));
            float fleck=smoothstep(.23,.76,seaNoise(textureP*vec2(1.41,.57)-drift*1.6+wave.x*.22));
            float glitter=smoothstep(.2,.72,reflection.y+slopes.x*.25);
            // At grazing angles the reflected slope meets the shadow of
            // the cedar crowns. Steeper facets pick up the mauve sky.
            float ridgeHeight=.23+.055*sin(p.y*.42+reflectedRay.z*5.)+.09*micro2.x;
            float behind=smoothstep(ridgeHeight-.12,ridgeHeight+.07,reflectedRay.y);
            color*=1.-coveView*(.42-.21*fleck)*(1.-behind);
            vec3 spill=mix(vec3(.012,.026,.039),vec3(.037,.04,.059),behind);
            color+=spill*coveView*fleck*(.18+glitter)*(1.-uNight*.82);
            float skyGlint=behind*exp(-5.6*abs(reflectedRay.y-ridgeHeight-.11));
            color+=vec3(.051,.025,.034)*coveView*skyGlint*(.24+fleck)*(1.-uNight*.91);
            // Only wavelets facing the afterglow break into small copper facets.
            float facet=abs(reflection.y-.077);
            float glint=pow(alignment,108.)*exp(-facet*20.);
            float glimmer=pow(alignment,198.)*exp(-facet*64.);
            color+=vec3(.87,.228,.054)*(glint*.61+glimmer*1.95)*(.23+.77*rippledLight)*(1.-uNight);
            // Reflected sightline meets the local sail plane. The rolling hull
            // and mast move with it; individual wave slopes scatter the image.
            vec3 hullP=(uBoatInverse*vec4(vSeaWorld,1.)).xyz;
            if(dot(hullP.xz,hullP.xz)<1225. && reflectedRay.y>-.04){
              vec3 D=mat3(uBoatInverse)*reflectedRay;
              if(abs(D.z)>.08 && hullP.z*D.z<0.){
                vec2 hit=hullP.xy-D.xy*(hullP.z/D.z);
                hit+=vec2(micro.x,micro2.y)*abs(hullP.z)*vec2(.17,.35);
                float sailV=clamp((hit.y-1.18)/5.65,0.,1.);
                float jib=(1.-smoothstep(2.74,2.98,abs(hit.x-.46)/(1.05-sailV)))*step(.46,hit.x);
                float mainSail=smoothstep(-2.85,-2.58,hit.x-1.81*sailV)*step(hit.x,.24)
                  *(1.-smoothstep(5.88,6.03,hit.y+hit.x*.84));
                float cloth=max(jib,mainSail)*smoothstep(1.08,1.33,hit.y)*(1.-smoothstep(6.68,6.93,hit.y));
                float hull=smoothstep(-.27,.03,hit.y)*(1.-smoothstep(.42,.61,hit.y))*(1.-smoothstep(2.64,3.01,abs(hit.x-.20)));
                float visibility=(1.-smoothstep(2.,26.,abs(hullP.z)))*(.26+.68*rippledLight);
                color=mix(color,vec3(.333,.216,.159)*(1.-.96*uNight),cloth*.54*visibility);
                color*=1.-hull*.81*visibility;
              }
            }
            vec2 toYacht=p-uBoat;
            float keel=length(vec2(dot(toYacht,vec2(.74,.673))*.36,dot(toYacht,vec2(-.673,.74))));
            color*=.52+.48*smoothstep(.5,1.52,keel+micro.x*.24);
            vec2 boatRay=uBoat-cameraPosition.xz, seaRay=p-cameraPosition.xz;
            float along=dot(seaRay,normalize(boatRay));
            float side=abs(dot(seaRay,normalize(vec2(-boatRay.y,boatRay.x)))+slopes.x*6.);
            float shimmer=(1.-smoothstep(.05,2.6,side))*smoothstep(.42,1.,along/length(boatRay))*step(along,length(boatRay));
            color+=vec3(.11,.063,.036)*shimmer*rippledLight;
            color+=vec3(.57,.195,.039)*pow(shimmer,6.)*rippledLight;
            // Lantern at the tip of the headland.
            vec2 ray=uBeacon-cameraPosition.xz;
            float crossTrack=dot(seaRay,normalize(vec2(-ray.y,ray.x)));
            float lit=exp(-abs(crossTrack+3.*micro.x+.035*along*micro2.y)*.86);
            color+=vec3(.81,.257,.046)*lit*smoothstep(23.,112.,dot(seaRay,normalize(ray)))*pow(rippledLight,3.);
            // Only the stretch of water between the eye and a quay lamp
            // can mirror it. Break the faint columns along tilted wavelets.
            if(p.y< -21. && p.y> -144.){
              float glittering=pow(rippledLight,3.)*smoothstep(.15,.84,fleck);
              float pathLight=0.;
              for(int k=0;k<3;k++){
                vec2 line=uQuay[k]-cameraPosition.xz;
                float t=dot(seaRay,line)/max(dot(line,line),.01);
                if(t<.38||t>1.02)continue;
                float d=length(seaRay-line*t+vec2(micro2.x*1.26+slopes.x*4.3,0.));
                pathLight+=exp(-d*(.57+t*.47))*smoothstep(.38,.96,t);
              }
              color+=vec3(1.18,.402,.118)*pathLight*glittering;
            }
            float crest=smoothstep(.045,.22,wave.x);
            color+=vec3(.009,.018,.021)*crest*(1.-uNight*.7);
            // Project rough reflected rays onto the sea-facing glazing and
            // test the nearer deck rim before admitting light from the windows.
            // Both hits use world metres. No second scene render is needed.
            if(coveView>.001 && p.x> -5. && p.x<29.){
              vec2 rough=slopes*vec2(1.11,.89)+vec2(micro2.y,crossRipple.x)*vec2(.096,.052);
              vec3 bounce=reflect(-viewDirection,normalize(vec3(-rough.x,1.,-rough.y)));
              if(bounce.x<-.09){
                vec2 slope=bounce.yz/(-bounce.x);
                vec2 pane=vSeaWorld.yz+(p.x+11.12)*slope;
                vec2 rail=vSeaWorld.yz+(p.x+4.95)*slope;
                float glass=(1.-smoothstep(3.48,4.26,abs(pane.y-4.1)))*
                  (1.-smoothstep(1.21,2.04,abs(pane.x-4.91)));
                float through=smoothstep(1.9,2.96,rail.x);
                float posts=.66+.34*smoothstep(.05,.42,abs(sin((rail.y+1.3)*1.787)));
                float lamps=exp(-.84*abs(abs(pane.y-4.1)-2.66)-1.45*abs(pane.x-5.68));
                float edge=(1.-smoothstep(5.44,6.62,abs(rail.y-4.85)))*exp(-2.94*abs(rail.x-3.82));
                float scatter=exp(-.48*abs(pane.x-5.05)-.25*abs(pane.y-4.1));
                float intensity=through*posts*(glass*.46+lamps*1.19+edge*.45+scatter*.34);
                float glints=.10+.68*fleck+1.18*pow(rippledLight,3.);
                float falloff=1.-smoothstep(7.,29.,p.x);
                color+=vec3(.35,.118,.029)*intensity*falloff*coveView*glints*(.42+2.67*fresnel);
              }
            }
            // Surf follows a baked field of the actual rock/ground footprints.
            // Advancing wave fronts and receding lace break along that shore.
            // Broken whitecaps only where two trains reinforce one another.
            float cap=smoothstep(.21,.39,wave.x)*smoothstep(.03,.30,-slopes.x);
            float flecks=smoothstep(.44,.64,mix(fleck,rippledLight,.38));
            float capFoam=cap*flecks*(1.-inlet)*smoothstep(.44,1.27,uWind)
              *(1.-smoothstep(48.,115.,distanceToCamera));
            float foam=0.;
            if(distanceToCamera<155.){
              vec2 shoreUV=(p-uShoreBounds.xy)*uShoreBounds.zw;
              if(shoreUV.x>0.&&shoreUV.x<1.&&shoreUV.y>0.&&shoreUV.y<1.){
                vec4 field=texture2D(uShoreMap,shoreUV);
                float d=field.r*8.;
                vec2 texel=vec2(2.75/512.,2.75/1024.);
                vec2 gradient=vec2(texture2D(uShoreMap,shoreUV+vec2(texel.x,0.)).r-texture2D(uShoreMap,shoreUV-vec2(texel.x,0.)).r,
                  texture2D(uShoreMap,shoreUV+vec2(0.,texel.y)).r-texture2D(uShoreMap,shoreUV-vec2(0.,texel.y)).r);
                vec2 outward=gradient/max(length(gradient),.063);
                float windward=smoothstep(-.12,.75,dot(outward,normalize(vec2(1.,.2))));
                // Trace the incoming front back to the closest rock. Its phase
                // there determines when the advancing lip turns into backwash.
                float phase=frontPhase(p,uTime);
                float group=setStrength(p,uTime);
                float energy=smoothstep(.06,1.55,uWind);
                float strength=(.36+.91*energy)*(.56+.44*group);
                float reach=(1.38+2.24*strength)*(.56+.44*windward);
                float edgePhase=phase-d*dot(outward,vec2(.83,.19));
                float hit=smoothstep(.1,.95,sin(edgePhase));
                float ebb=.5+.5*sin(edgePhase-1.58);
                vec2 tangent=vec2(-outward.y,outward.x);
                vec2 flow=p+vec2(.33,.08)*sin(phase)+.14*micro2;
                flow+=outward*(.18*hit-.23*ebb)+tangent*.105*sin(edgePhase*.88);
                flow+=vec2(.058,.031)*uTime;
                float coarse=noise(flow*1.22+vec2(5.,9.));
                float broken=noise(flow*4.8+coarse*2.3);
                float bubbles=seaNoise(flow*.68+vec2(.1,-uTime*.024));
                float lacy=1.-smoothstep(.012,.098,abs(broken*.61+bubbles*.39-.5));
                float froth=smoothstep(.26,.67,noise(flow*10.4)*.55+seaNoise(flow*1.65)*.45);
                float holes=smoothstep(.37,.69,coarse*.51+broken*.36+bubbles*.13);
                float ragged=(coarse-.5)*.92+(broken-.5)*.52+(bubbles-.5)*.32;
                float r=max(0.,d+ragged*.61);
                float shore=1.-smoothstep(.4,reach,r);
                float lip=smoothstep(.73,.99,sin(phase+ragged-.16));
                float incoming=lip*shore*(.19+.81*windward)*(.41+.59*holes);
                float crash=hit*exp(-r*1.6)*(.22+.78*windward);
                float sheets=1.-smoothstep(.0,.74,abs(r-.22-ebb*reach*.54));
                float wash=(.14+.86*ebb)*shore*(.22+.78*windward);
                float wisps=.19*holes+.49*lacy+.66*froth;
                float speckle=seaNoise(flow*2.24+vec2(broken*.1,.03*uTime));
                float foamGrain=.13+.57*froth+.31*lacy+.21*holes+.42*smoothstep(.24,.69,speckle);
                float residual=exp(-1.52*r)*(.16+.42*ebb+.24*hit)*(.42+.58*windward);
                foam=incoming*(.21+.5*wisps)+crash*(.23+.65*wisps);
                foam+=wash*(.41*sheets+.37*holes)*wisps+residual*wisps;
                float coverage=1.-field.g;
                // Allow a thin film on newly submerged rocks as the crest climbs.
                coverage=max(coverage,1.-smoothstep(-.06,.07,field.b*8.-.5-vSeaWorld.y));
                foam=(1.-exp(-foam*strength*1.34))*foamGrain*coverage*(1.-smoothstep(4.1,5.5,d));
                float shallow=exp(-d*.57)*(1.-uNight*.82);
                color+=vec3(.006,.066,.078)*shore*(.28+.72*lip)*(.45+windward)*(1.-.85*uNight);
                // Shelter inside the boulders breaks up the outer foam
                // front. Sky light still reaches the shallow gravel below.
                foam*=1.-.82*inlet;
                color*=(.48+.52*smoothstep(.0,.81,d))*(.74+.26*field.a);
                color+=vec3(.004,.033,.032)*shallow*(.52+1.1*fleck);
                color+=inlet*vec3(.008,.066,.064)*(.21+.52*fleck+.44*coarse)*(.4+.6*field.a)*(1.-.78*uNight);
              }
            }
            vec3 foamColor=mix(vec3(.43,.49,.53),vec3(.065,.095,.13),uNight);
            color=mix(color,foamColor,clamp(foam+.65*capFoam,0.,.92));
            // Quiet amber flicker near the lit terrace rather than five long streaks.
            vec3 deckLight=vec3(-5.1,3.9,7.8)-vSeaWorld;
            float deckDistance=length(deckLight);
            vec3 halfVector=normalize(normalize(deckLight)+viewDirection);
            float deckSpec=pow(max(0.,dot(normal,halfVector)),95.);
            color+=vec3(.35,.126,.025)*deckSpec*(.2+fleck)/(1.+deckDistance*deckDistance*.044);
            float underDeck=(1.-smoothstep(-5.15,-4.9,p.x))*smoothstep(-11.8,-11.1,p.x)*(1.-smoothstep(10.9,11.4,p.y))*smoothstep(-1.5,-1.,p.y);
            color*=1.-underDeck*.52;
            vec3 haze=mix(vec3(.085,.095,.135),vec3(.009,.016,.035),uNight);
            color=mix(color,haze,1.-exp(-distanceToCamera*.00052));
            gl_FragColor=vec4(color,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `
      });
      // Concentrate vertices where the low waves meet the boulders. Keep
      // fewer than 65536 vertices so this grid still fits WebGL 1 indices.
      const geometry = new THREE.PlaneGeometry(2, 2, 254, 254);
      geometry.rotateX(-Math.PI / 2);
      const positions = geometry.attributes.position;
      const stretch = v => {
        const a = Math.abs(v);
        if(a<.72)return Math.sign(v)*a/.72*44;
        const f=(a-.72)/.28;
        return Math.sign(v)*(44+17*f+1739*f*f*f);
      };
      for (let i = 0; i < positions.count; i++) positions.setXYZ(i, stretch(positions.getX(i)), 0, stretch(positions.getZ(i)));
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'Procedural coastal sea'; mesh.position.y = -.14;
      // The cabin, woodland and rocks fill depth first. Hidden waves need
      // no refraction, foam or specular lighting when looking inland.
      mesh.renderOrder=80;
      mesh.userData.surf={version:3,shoreField:true,phases:['incoming front','impact spray','receding wash'],maximumReach:5.5};
      scene.add(mesh);
      // Pick exposed rock lips from the same height map that drives the surf.
      // Keep all drops in one draw call. Their motion uses the scene clock,
      // so pausing, resuming or changing the frame rate never spawns a burst.
      function addSpray(field){
        const {width,height,data:rgba}=field.texture.image;
        const bounds=field.bounds,points=[],seeds=[];
        const cellX=1/(bounds.z*width),cellZ=1/(bounds.w*height);
        for(let j=4;j<height-4;j++){
          const z=bounds.y+(j+.5)*cellZ;
          if(z< -56||z>60)continue;
          for(let i=4;i<width-10;i++){
            const n=4*(j*width+i);
            if(rgba[n+1]||!rgba[n-3]||rgba[n+4*7]<19)continue;
            const x=bounds.x+(i+.5)*cellX;
            if(x< -11||Math.max(rgba[n-2],rgba[n-6],rgba[n-10])<23||random()>.66)continue;
            const energy=.5+random()*.5;
            for(let k=0;k<42;k++){
              points.push(x+random()*.16,-.085,z+(random()-.5)*.37);
              seeds.push(random(),random(),random(),energy);
            }
          }
        }
        const drops=new THREE.BufferGeometry();
        drops.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        drops.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,4));
        const mist=new THREE.ShaderMaterial({
          transparent:true,depthWrite:false,
          uniforms:{uTime:timeUniform,uWind:uniforms.uWind,uNight:nightUniform,uInlet:uniforms.uInlet,uPixels:{value:720}},
          vertexShader:`
            uniform float uTime,uWind,uPixels;
            attribute vec4 seed;
            varying float alpha;
            ${waveGLSL}
            void main(){
              vec2 p=position.xz;
              float phase=frontPhase(p,uTime);
              float age=mod(phase-.85-seed.x*.75,6.2831853)/1.54;
              float exposure=(1.-shelteredInlet(p))*setStrength(p,uTime);
              float power=seed.w*(.42+.74*uWind)*exposure;
              float velocity=(1.8+2.46*seed.y)*sqrt(power);
              float life=velocity/4.9;
              float f=age/max(.01,life);
              vec3 q=position;
              q.y+=.16*power+age*(velocity-4.9*age);
              q.x+=age*(.25+.82*seed.x)*power;
              q.z+=age*(seed.z-.5)*2.84;
              vec4 eye=modelViewMatrix*vec4(q,1.);
              float size=(.008+.033*seed.x*seed.x)*uPixels*projectionMatrix[1][1]/max(-eye.z,.5);
              alpha=(.22+.44*seed.y)*smoothstep(0.,.16,f)*(1.-smoothstep(.44,1.,f));
              alpha*=smoothstep(.05,.61,power)*(1.-smoothstep(32.,76.,-eye.z))*min(1.,size);
              gl_PointSize=clamp(size,1.,7.);
              gl_Position=alpha>.004?projectionMatrix*eye:vec4(2.,2.,2.,1.);
            }
          `,
          fragmentShader:`
            uniform float uNight;
            varying float alpha;
            void main(){
              vec2 delta=gl_PointCoord*2.-1.;
              float falloff=max(0.,1.-dot(delta,delta));
              gl_FragColor=vec4(mix(vec3(.79,.87,.96),vec3(.115,.156,.208),uNight),alpha*falloff*falloff);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }
          `
        });
        const spray=new THREE.Points(drops,mist);
        spray.name='Shore spray';spray.renderOrder=82;
        const viewport=new THREE.Vector4();
        spray.onBeforeRender=renderer=>{mist.uniforms.uPixels.value=renderer.getCurrentViewport(viewport).w};
        scene.add(spray);
      }
      // A moored hull averages the long waves across its waterline instead
      // of following individual short ripples. Match frontPhase at the berth.
      function heave(t,wind){
        const {x,y:z}=uniforms.uBoat.value;
        const a=.83*x+.19*z+1.54*t+.61*Math.sin(.44*z-.13*x+.28*t)+.54*Math.sin(.21*z+.16*t);
        const b=.445*(.925*x-.38*z)+.76*Math.sin((-.38*x+.925*z)*.129)+t*1.107;
        return (.03+.052*wind)*Math.sin(a)+(.024+.054*wind)*Math.sin(b);
      }
      return { mesh, uniforms, addSpray, heave };
    }
  };
})();
