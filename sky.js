(() => {
  'use strict';

  function create({ THREE, scene, renderer, hdr, dusk, skyAsset, rr }) {
    const atmosphereUniforms = { uTime: { value: 0 }, uNight: { value: dusk },uSkyTexture:{value:skyAsset} };
    const noiseGLSL = `
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+13.1;a*=.5;}return s;}
      uniform sampler2D uSkyTexture;
      vec3 proceduralSkyColor(vec3 d,float night){
        float h=max(d.y,0.);float glow=pow(max(0.,dot(normalize(vec3(.64,.035,-.77)),d)),4.);
        vec3 horizon=mix(vec3(.16,.072,.10),vec3(.014,.022,.05),night);
        vec3 middle=mix(vec3(.060,.092,.19),vec3(.012,.019,.05),night);
        vec3 top=mix(vec3(.025,.065,.18),vec3(.005,.012,.035),night);
        vec3 col=mix(horizon,middle,smoothstep(0.,.22,h));col=mix(col,top,smoothstep(.16,.65,h));
        float band=exp(-pow(abs(h-.045)/.085,2.));
        col+=vec3(.88,.135,.010)*band*(.25+.75*glow)*(1.-night)*1.05;
        col+=vec3(.15,.035,.025)*exp(-pow(abs(h-.16)/.08,2.))*(1.-night);
        col*=mix(vec3(1.),vec3(1.,.82,.45),glow*band*(1.-night));
        col=mix(mix(vec3(.10,.065,.11),vec3(.014,.022,.05),night),col,smoothstep(0.,.018,h));return col;
      }
      vec3 skyColor(vec3 d,float night){
        float azimuth=atan(sin(atan(d.x,-d.z)-.6947),cos(atan(d.x,-d.z)-.6947));
        // The generated sky is visually a broad photographic panorama, not a
        // calibrated HDRI. Fit its cloud scale and gradient to the reference view.
        float u=clamp(.5+azimuth/3.14159265,.001,.999);
        float elevation=asin(clamp(d.y,-1.,1.));
        float v=clamp(.445+elevation*.94,0.,1.);
        vec3 photographed=texture2D(uSkyTexture,vec2(u,v)).rgb*.90;
        photographed=mix(vec3(dot(photographed,vec3(.2126,.7152,.0722))),photographed,.91);
        // A low afterglow under the clouds, with mauve skylight above it.
        float west=exp(-azimuth*azimuth*3.9);
        float height=(elevation-.082)*10.5;
        photographed*=mix(vec3(.82,.82,.89),vec3(.88,.91,1.06),smoothstep(.1,.48,elevation));
        photographed+=vec3(.52,.091,.009)*exp(-height*height)*west;
        photographed+=vec3(.029,.019,.046)*smoothstep(0.,.24,elevation);
        photographed+=vec3(.055,.014,.024)*exp(-abs(elevation-.17)*11.);
        float darkness=clamp((night-.16)/.84,0.,1.);
        photographed*=mix(vec3(1.),vec3(.023,.064,.17),darkness);
        float photoMask=(1.-smoothstep(1.12,1.55,abs(azimuth)))*(1.-smoothstep(.45,.64,elevation));
        vec3 gradient=proceduralSkyColor(d,night);
        vec3 inland=gradient;
        // Continue the upper cloud deck around the reverse view. Only the
        // higher, cooler part of the panorama reaches the sheltered hillside.
        if(photoMask<1. && elevation>0. && elevation<.64){
          float rear=atan(-sin(azimuth),-cos(azimuth));
          float cloudU=clamp(.47+rear*.234+.036*sin(elevation*7.),.001,.999);
          float cloudV=.49+elevation*.78+.016*sin(rear*5.);
          vec3 cloud=texture2D(uSkyTexture,vec2(cloudU,cloudV)).rgb;
          cloud=cloud*vec3(.57,.62,.92)+vec3(.020,.019,.049);
          cloud*=mix(vec3(1.),vec3(.046,.091,.21),darkness);
          float strength=smoothstep(.005,.063,elevation)*(1.-smoothstep(.31,.54,elevation));
          inland=mix(gradient,cloud,strength*.79);
        }
        return mix(inland,mix(photographed,gradient,darkness*.15),photoMask);
      }`;
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: atmosphereUniforms,
      vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader: `varying vec3 vDir;uniform float uTime,uNight;${noiseGLSL}
        void main(){vec3 d=normalize(vDir);vec3 col=skyColor(d,uNight);
        // Work in the moon's tangent plane to keep its limb round at any FOV.
        vec3 moon=normalize(vec3(.836,.203,-.553));
        vec3 right=normalize(cross(moon,vec3(0.,1.,0.)));
        vec2 p=vec2(dot(d,right),dot(d,cross(right,moon)));
        float r=length(p),aa=.0011;
        float phase=smoothstep(.0104-aa,.0104+aa,length(p-vec2(.0043,.0026)));
        float disk=(1.-smoothstep(.0098-aa,.0098+aa,r))*phase;
        if(dot(d,moon)>0.)col+=vec3(1.,.81,.54)*(disk*2.4+.070*exp(-r*24.));
        gl_FragColor=vec4(col,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`.replace('1.);#include', '1.);\n#include') });
    // Draw the far plane only where opaque surfaces have left sky visible.
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24),skyMat);
    dome.renderOrder=90;
    scene.add(dome);
    const starPositions = [];
    for (let i = 0; i < 520; i++) { const a = rr(0, Math.PI * 2), h = rr(.22, 1), r = Math.sqrt(1 - h * h) * 1600; starPositions.push(Math.cos(a) * r, h * 1600, Math.sin(a) * r); }
    const starsGeo = new THREE.BufferGeometry(); starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: '#e5eaff', size: 1.15, sizeAttenuation: false, transparent: true, opacity: .08, fog: false, depthWrite: false });
    scene.add(new THREE.Points(starsGeo, starsMat));
    // At this point the scene contains only the sky and faint stars. Capture that
    // exact orientation for material lighting, matching water and glazing.
    const environmentBackdrop=new Set(scene.children);
    let environmentTarget;
    function releaseEnvironment(){
      scene.environment=null;
      environmentTarget?.dispose();
      environmentTarget=null;
    }
    function rebuildEnvironment(){
      if (!hdr) { scene.environment = null; return; }
      const liveNight=atmosphereUniforms.uNight.value;
      // Keep the same lighting reference after WebGL context restoration.
      // The render loop scales this dusk capture as the sky darkens.
      atmosphereUniforms.uNight.value=dusk;
      const visibility = scene.children.filter(object => !environmentBackdrop.has(object))
        .map(object => [object, object.visible]);
      const pmrem = new THREE.PMREMGenerator(renderer);
      releaseEnvironment();
      for (const [object] of visibility) object.visible = false;
      try {
        // At a 256 px face size, 0.04 rad fits r160's 20 sample blur kernel.
        environmentTarget = pmrem.fromScene(scene, .04, .1, 2800);
      } finally {
        atmosphereUniforms.uNight.value=liveNight;
        for (const [object, visible] of visibility) object.visible = visible;
        scene.environment = environmentTarget?.texture ?? null;
        pmrem.dispose();
      }
    }
    rebuildEnvironment();
    return { atmosphereUniforms, starsMat, rebuildEnvironment, releaseEnvironment, skyGLSL: noiseGLSL };
  }

  window.CoastalSky = { create };
})();
