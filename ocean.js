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
      // A tileable, jittered cell boundary gives the broken edges of bubble
      // rafts. Store it in the unused alpha channel of the ripple mip chain.
      const sites=Float32Array.from({length:16*16*2},()=>.07+.86*random());
      function film(x,y){
        const u=x/16,v=y/16;
        let first=8,second=8;
        for(let j=(y>>4)-1;j<=(y>>4)+1;j++)for(let i=(x>>4)-1;i<=(x>>4)+1;i++){
          const k=2*((j&15)*16+(i&15));
          const dx=i+sites[k]-u,dz=j+sites[k+1]-v;
          const r=dx*dx+dz*dz;
          if(r<first){second=first;first=r;}
          else if(r<second)second=r;
        }
        return Math.round(255*Math.exp(-8*(Math.sqrt(second)-Math.sqrt(first))));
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
        data[i + 2] = Math.max(0, Math.min(255, 128 + h * 170)); data[i + 3] = film(x,y);
      }
      const ripples = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
      ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
      ripples.magFilter = THREE.LinearFilter; ripples.minFilter = THREE.LinearMipmapLinearFilter;
      ripples.generateMipmaps = true; ripples.anisotropy = 8; ripples.needsUpdate = true;
      const uniforms = {
        uTime: timeUniform, uNight: nightUniform,uSkyTexture:{value:skyTexture}, uWind: { value: wind }, uRipples: { value: ripples },
        uWash:{value:null},uBlend:{value:0},
        uShoreMap:{value:null},uShoreBounds:{value:new THREE.Vector4(-44,-85,1/70,1/130)}
      };
      // Five intersecting wave trains. Pack exactly the same parameters into
      // the vertex/fragment shaders and the CPU shore sampler (metres, seconds).
      // Each row holds kx, kz, angular frequency, phase, amplitude and a bend.
      const trains=[
        [.79, .19,1.52, .18,.119, -.12, .39, .31],
        [.40,-.16,1.09,1.37,.105,  .07, .19,-.18],
        [1.06,-.41,1.87,3.68,.076, .17, .46, .49],
        [.54, .34,1.32,5.19,.078, -.14, .27,-.25],
        [1.28, .31,2.11,2.75,.044,-.13, .52,-.47]
      ];
      const swellTerms=trains.map(([kx,kz,omega,offset,amp,bx,bz,rate])=>
        `w+=train(p,t,vec4(${kx},${kz},${omega},${offset}),vec3(${bx},${bz},${rate}))*${amp};`
      ).join('\n          ');
      function elevation(x,z,t,wind){
        let y=0;
        for(let i=0;i<trains.length;i++){
          const a=trains[i];
          const bend=1.08*Math.sin(x*a[5]+z*a[6]+t*a[7]+a[3]);
          const h=Math.sin(x*a[0]+z*a[1]+t*a[2]+a[3]+bend);
          y+=a[4]*(h+.24*(h*h-.5));
        }
        return y*(.28+.72*wind);
      }
      const waveGLSL = `
        uniform vec4 uInlet;
        float shelteredInlet(vec2 p){
          return 1.-smoothstep(.57,1.52,length((p-uInlet.xy)*uInlet.zw));
        }
        vec3 train(vec2 p,float t,vec4 k,vec3 bend){
          float s=dot(bend.xy,p)+t*bend.z+k.w;
          float a=dot(k.xy,p)+k.z*t+k.w+1.08*sin(s);
          float h=sin(a);
          vec2 slope=(k.xy+1.08*cos(s)*bend.xy)*cos(a)*(1.+.48*h);
          return vec3(h+.24*(h*h-.5),slope);
        }
        vec3 coastalWave(vec2 p,float t,float wind,float footprint){
          vec3 w=vec3(0.);
          ${swellTerms}
          float offshore=smoothstep(38.,153.,length(p));
          w*=(.28+.72*wind)*(1.-.72*offshore)/(1.+footprint);
          // Short ripples contribute to the reflection even below mesh resolution.
          float amplitude=.057;
          vec2 course=p*vec2(.049,.057)+t*vec2(.012,-.013);
          p+=offshore*(2.66*sin(course.yx+sin(course*.83))+
                          1.62*cos(course*1.27+course.yx*.73));
          for(int i=2;i<9;i++){
            float f=float(i),k=.445*pow(1.76,f);
            float fk=footprint*k*k;
            if(fk>=25.)break;
            float angle=i==2?-.93:f*2.399963+.43;
            vec2 direction=vec2(cos(angle),sin(angle));
            float phase=dot(direction,p)*k+.76*sin(dot(p,direction.yx)*k*.29+f)+t*sqrt(k*9.81)*.53+f*8.57;
            float fade=(1.-smoothstep(20.,25.,fk))/(1.+fk);
            vec2 packetDirection=vec2(cos(f*.71+.61),sin(f*.71+.61))*(.038+f*.004);
            float packetPhase=dot(p,packetDirection)-t*(.13+f*.003)+f*1.4;
            float packet=.75+.25*sin(packetPhase);
            float height=.82*sin(phase)+.18*sin(phase*2.);
            float slope2=.82*cos(phase)+.36*cos(phase*2.);
            vec2 derivative=packet*slope2*k*direction+height*.25*cos(packetPhase)*packetDirection;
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
          uniform sampler2D uShoreMap,uWash;
          uniform float uBlend;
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
            float cap=smoothstep(.25,.44,wave.x)*smoothstep(.03,.30,-slopes.x);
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
                float windward=smoothstep(-.17,.79,dot(outward,vec2(.98,.2)));
                float energy=smoothstep(.08,1.52,uWind);
                vec2 tangent=vec2(-outward.y,outward.x);
                // Red carries older foam downstream. Green is short-lived
                // entrained air on impact. Interpolate successive solver ticks.
                vec2 warp=micro2*.105+micro*.055;
                vec4 history=texture2D(uWash,shoreUV+warp*uShoreBounds.zw);
                vec2 wash=mix(history.ba,history.rg,uBlend);
                float fresh=wash.g;
                float edge=1.-smoothstep(.2,3.85,d);
                float pressure=smoothstep(.038,.33,wave.x-.32*slopes.x);
                float lip=pressure*edge*windward;
                // Pull holes in the sheet, then fray the boundaries into
                // finer cell walls. Use overlapping scales so the
                // backwash can slide between rocks without texture seams.
                vec2 flow=p+warp*.64+slopes*.23;
                flow+=outward*(.32*pressure-.24*fresh)+tangent*.13*sin(p.y*1.7+uTime);
                flow-=vec2(.32,.055)*uTime;
                float coarse=noise(flow*1.67+vec2(7.1,4.6));
                vec2 curl=vec2(coarse-.5,noise(flow*2.33+uTime*.21)-.5);
                vec2 q=flow+curl*.36+micro*.029;
                vec4 cells=texture2D(uRipples,q*vec2(.26,.31));
                vec4 grain=texture2D(uRipples,mat2(.42,-.54,.62,.41)*q+curl*.1+.037*uTime);
                float mottling=.43*coarse+.37*cells.b+.20*grain.b;
                float lace=clamp(.76*cells.a+.71*grain.a,0.,1.);
                float bubbles=smoothstep(.26,.75,grain.b+.27*grain.a);
                float volume=wash.r*(.41+.56*coarse)+.30*fresh;
                float grit=seaNoise(flow*1.87+curl*.37+drift*.44);
                float textureWeight=.22+.30*bubbles+.26*lace+.46*grit;
                float islands=smoothstep(.24,.71,volume+mottling-.58+lace*.24)*smoothstep(.05,.24,volume);
                float streaks=smoothstep(.027,.36,volume)*(.23+.77*lace)*(.41+.59*bubbles);
                float crestFoam=lip*(.21+.72*energy)*(.18+.82*bubbles);
                float rim=(.092+.25*pressure)*exp(-d*3.)*(.28+.72*bubbles);
                float white=crestFoam*.69+islands*(.28+.43*bubbles)+streaks*.88+fresh*.49+rim;
                float coverage=max(1.-field.g,1.-smoothstep(-.06,.07,field.b*8.-.5-vSeaWorld.y));
                foam=(1.-exp(-white*1.27))*textureWeight*(.65+.35*field.a)*coverage*(1.-smoothstep(4.1,5.5,d));
                float shallow=exp(-d*.57)*(1.-uNight*.82);
                color+=vec3(.006,.079,.093)*(.72*lip+.39*wash.r+.34*fresh)*(1.-.85*uNight);
                // Shelter inside the boulders breaks up the outer foam
                // front. Sky light still reaches the shallow gravel below.
                foam*=1.-.82*inlet;
                color*=(.48+.52*smoothstep(.0,.81,d))*(.74+.26*field.a);
                color+=vec3(.004,.033,.032)*shallow*(.52+1.1*fleck);
                color+=inlet*vec3(.008,.066,.064)*(.21+.52*fleck+.44*coarse)*(.4+.6*field.a)*(1.-.78*uNight);
              }
            }
            vec3 foamColor=mix(vec3(.38,.465,.52),vec3(.047,.073,.116),uNight);
            color=mix(color,foamColor,clamp(foam+.46*capFoam,0.,.86));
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
      mesh.userData.surf={version:4,shoreField:true,phases:['incoming front','impact spray','receding wash'],maximumReach:5.5};
      scene.add(mesh);
      // A narrow, half-resolution copy of the shoreline carries foam between
      // impacts. Solid cells never transport foam, including behind rock lips.
      function createSurf(field){
        const {width,height,data:rgba}=field.texture.image;
        const bounds=field.bounds,inlet=uniforms.uInlet.value;
        const cols=width/2,rows=height/2,dx=1/(bounds.z*cols),dz=1/(bounds.w*rows);
        const cells=[],contacts=[],points=[],seeds=[],directions=[];
        const step=1/14, count=cols*rows, perJet=54;
        const pixels=new Uint8Array(count*4);
        const wash=new THREE.DataTexture(pixels,cols,rows,THREE.RGBAFormat);
        wash.minFilter=wash.magFilter=THREE.LinearFilter;
        uniforms.uWash.value=wash;
        const {clamp,smoothstep}=THREE.MathUtils;

        for(let j=2;j<rows-2;j++)for(let i=2;i<cols-2;i++){
          const id=j*cols+i,n=4*(2*j*width+2*i);
          const d=rgba[n]*8/255;
          if(rgba[n+1]||d>5.6)continue;
          const x=bounds.x+(i+.25)*dx,z=bounds.y+(j+.25)*dz;
          const gx=(rgba[n+12]-rgba[n-12])/dx;
          const gz=(rgba[n+12*width]-rgba[n-12*width])/dz;
          const norm=Math.max(Math.hypot(gx,gz),1),nx=gx/norm,nz=gz/norm;
          cells.push({id,nx,nz,eddy:Math.sin(.68*x+.94*z)+.47*Math.cos(1.87*x-.23*z),
            phase:x*.94+z*.29,fade:1-smoothstep(d,4.1,5.6)});
          if(d>.35||norm<1)continue;
          const exposure=.34+.66*smoothstep(nx*.98+nz*.2,-.18,.94);
          const shelter=smoothstep(Math.hypot((x-inlet.x)*inlet.z,(z-inlet.y)*inlet.w),.57,1.52);
          const power=exposure*(.15+.85*shelter);
          const contact={id,x,z,power,jet:-1,peak:0,last:-100,level:0,rising:false};
          contacts.push(contact);
          // Sample the cliff behind the contact and open water ahead of it.
          // Flat submerged shelves make froth but don't launch a plume.
          const at=r=>n+4*(Math.round(nx*r)+Math.round(nz*r)*width);
          const rim=Math.max(rgba[at(-2)+2],rgba[at(-3)+2],rgba[at(-4)+2]);
          if(power<.38||rim<18||rgba[at(4)]<11||x< -18||Math.abs(z)>61||random()>.69)continue;
          contact.jet=points.length/3;
          const slope=.55+.45*smoothstep(rim,18,47);
          const ledge=d-.075;
          for(let k=0;k<perJet;k++){
            const offset=(random()-.5)*.48;
            points.push(x-nx*ledge-nz*offset,-.10,z-nz*ledge+nx*offset);
            directions.push(nx,nz,slope);
            seeds.push(random(),random(),random(),k<21?1:0);
          }
        }
        const burst=new THREE.BufferAttribute(new Float32Array(points.length/3*2),2);
        burst.setUsage(THREE.DynamicDrawUsage);
        addSpray(points,seeds,directions,burst);
        let previous=new Float32Array(count*2),next=new Float32Array(count*2);
        let tick=null;

        function advance(t,wind){
          const drift=Math.sin(t*.67)*.22;
          // A calm swell wets the edge but traps less air than a wind-driven breaker.
          const aeration=.58+.46*wind;
          // Semi-Lagrangian backtrace. Fresh aerated water pushes away from
          // the ledge, loses momentum and curls sideways as the next set arrives.
          for(let k=0;k<cells.length;k++){
            const {id,nx,nz,eddy,phase,fade}=cells[k],m=2*id;
            const cross=eddy*.25+drift;
            const speed=.26+.19*wind+.76*previous[m+1]+.33*Math.sin(phase+1.57*t);
            const u=-(nx*speed-nz*cross+.10)*step/dx;
            const v=-(nz*speed+nx*cross)*step/dz;
            const iu=Math.floor(u),iv=Math.floor(v);
            const a=m+2*(iu+iv*cols),b=a+2*cols;
            const fx=u-iu,fz=v-iv;
            const aa=(1-fx)*(1-fz),ab=fx*(1-fz),ba=(1-fx)*fz,bb=fx*fz;
            next[m]=fade*.972*(aa*previous[a]+ab*previous[a+2]+ba*previous[b]+bb*previous[b+2]);
            next[m+1]=.884*(aa*previous[a+1]+ab*previous[a+3]+ba*previous[b+1]+bb*previous[b+3]);
          }
          let changed=false;
          for(let k=0;k<contacts.length;k++){
            const c=contacts[k],m=c.id*2;
            const h=elevation(c.x,c.z,t,wind);
            const pressure=clamp((h+.034)*3.6,0,1)*c.power;
            if(c.rising&&h<=c.level&&t-c.last>1.18){
              c.peak=clamp((c.level-.045)*4.45,0,1.6)*c.power;
              c.last=t-step;
              if(c.jet>=0&&c.peak>.16){
                for(let j=c.jet;j<c.jet+perJet;j++)burst.setXY(j,c.last,c.peak);
                changed=true;
              }
            }
            c.rising=h>c.level;c.level=h;
            const surge=c.peak*Math.max(0,1-(t-c.last)/.84);
            const source=Math.min(1,pressure*.86*aeration+surge);
            next[m]=Math.min(1,next[m]+(1-next[m])*source*.55);
            next[m+1]=Math.max(next[m+1],source);
          }
          if(changed)burst.needsUpdate=true;
          const temp=previous;previous=next;next=temp;
        }

        return function updateSurf(t,wind){
          const target=Math.floor(t/step);
          if(tick===null||target<tick||target-tick>16){
            // Pre-roll a few seconds when opening the scene or seeking a frame.
            previous.fill(0);next.fill(0);
            burst.array.fill(0);burst.needsUpdate=true;
            for(const c of contacts){c.last=-100;c.peak=0;c.level=0;c.rising=false;}
            tick=target-42;
          }
          uniforms.uBlend.value=t/step-target;
          if(tick===target)return;
          while(tick<target)advance(++tick*step,wind);
          for(let k=0;k<cells.length;k++){
            const m=cells[k].id*2;
            pixels[m*2]=previous[m]*255;pixels[m*2+1]=previous[m+1]*255;
            pixels[m*2+2]=next[m]*255;pixels[m*2+3]=next[m+1]*255;
          }
          wash.needsUpdate=true;
        };
      }

      function addSpray(points,seeds,directions,burst){
        const drops=new THREE.BufferGeometry();
        drops.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        drops.setAttribute('seed',new THREE.Float32BufferAttribute(seeds,4));
        drops.setAttribute('direction',new THREE.Float32BufferAttribute(directions,3));
        drops.setAttribute('burst',burst);
        const mist=new THREE.ShaderMaterial({
          transparent:true,depthWrite:false,
          uniforms:{uTime:timeUniform,uWind:uniforms.uWind,uNight:nightUniform,uPixels:{value:720},uRipples:uniforms.uRipples},
          vertexShader:`
            uniform float uTime,uWind,uPixels;
            attribute vec4 seed;
            attribute vec3 direction;
            attribute vec2 burst;
            varying vec3 mist;
            void main(){
              // Phase jitter splits the thin splash sheet into fingers and
              // slower, heavier drops. Each impact uses a new fan direction.
              float age=uTime-burst.x-.14*seed.x*seed.x;
              float power=burst.y*direction.z;
              if(age<0.||age>1.45||power<=0.){
                gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;mist=vec3(0.);return;
              }
              float plume=seed.w;
              float jitter=fract(seed.z+burst.x*.371);
              float fan=sin(dot(position.xz,vec2(.82,1.73))+burst.x*.75);
              float velocity=(1.56+2.88*seed.y)*sqrt(power)*(1.-.16*plume)*(.938+.13*fan);
              float life=velocity/4.9+.055;
              float f=age/life;
              vec2 n=direction.xy,side=vec2(-n.y,n.x);
              vec2 push=n*(-.27+1.35*seed.x)+side*((jitter-.5)*4.37+1.28*fan);
              vec3 q=position;
              q.y+=.045+.21*power+age*(velocity-4.9*age);
              q.xz+=age*push*sqrt(power)-vec2(.49,.08)*uWind*age*age;
              vec4 eye=modelViewMatrix*vec4(q,1.);
              float size=mix(.005+.014*seed.z*seed.z,(.078+.155*seed.z+.082*f)*sqrt(power),plume);
              size*=uPixels*projectionMatrix[1][1]/max(-eye.z,.5);
              float alpha=smoothstep(0.,.11,f)*(1.-smoothstep(.37,.99,f));
              alpha*=smoothstep(.10,.58,power)*(1.-smoothstep(32.,69.,-eye.z))*min(1.,size);
              mist=vec3(alpha,plume,jitter);
              gl_PointSize=clamp(size,1.,mix(5.,56.,plume));
              gl_Position=alpha>.004?projectionMatrix*eye:vec4(2.,2.,2.,1.);
            }
          `,
          fragmentShader:`
            uniform float uNight;
            uniform sampler2D uRipples;
            varying vec3 mist;
            void main(){
              vec2 delta=gl_PointCoord*2.-1.;
              float falloff=max(0.,1.-dot(delta,delta));
              vec4 flecks=texture2D(uRipples,gl_PointCoord*.43+mist.z);
              vec2 wisps=texture2D(uRipples,gl_PointCoord*.79-mist.z).rg;
              float veil=.285*smoothstep(.36,.74,dot(flecks.rgb,vec3(.18,.15,.44))+.23*wisps.x);
              veil*=.63+.62*wisps.y;
              float alpha=mist.x*falloff*mix(.72*falloff,veil,mist.y);
              gl_FragColor=vec4(mix(vec3(.65,.78,.89),vec3(.081,.123,.18),uNight),alpha);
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
      function heave(t,wind){
        const {x,y:z}=uniforms.uBoat.value;
        return .64*elevation(x,z,t,wind);
      }
      return { mesh, uniforms, createSurf, heave };
    }
  };
})();
