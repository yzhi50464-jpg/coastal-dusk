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
        float band=exp(-pow((h-.045)/.085,2.));
        col+=vec3(.88,.135,.010)*band*(.25+.75*glow)*(1.-night)*1.05;
        col+=vec3(.15,.035,.025)*exp(-pow((h-.16)/.08,2.))*(1.-night);
        col*=mix(vec3(1.),vec3(1.,.82,.45),glow*band*(1.-night));
        col=mix(mix(vec3(.10,.065,.11),vec3(.014,.022,.05),night),col,smoothstep(0.,.018,h));return col;
      }
      vec3 skyColor(vec3 d,float night){
        float azimuth=atan(sin(atan(d.x,-d.z)-.6947),cos(atan(d.x,-d.z)-.6947));
        // The generated sky is visually a broad photographic panorama, not a
        // calibrated HDRI. Fit its cloud scale and gradient to the reference view.
        float u=clamp(.5+azimuth/3.14159265,.001,.999);
        float elevation=asin(clamp(d.y,-1.,1.));
        float v=clamp(.445+elevation*1.12,0.,1.);
        vec3 photographed=texture2D(uSkyTexture,vec2(u,v)).rgb*.72;
        photographed=mix(vec3(dot(photographed,vec3(.2126,.7152,.0722))),photographed,.86);
        float darkness=clamp((night-.16)/.84,0.,1.);
        photographed*=mix(vec3(1.),vec3(.10,.15,.23),darkness);
        float photoMask=(1.-smoothstep(1.12,1.55,abs(azimuth)))*(1.-smoothstep(.45,.64,elevation));
        return mix(proceduralSkyColor(d,night),mix(photographed,proceduralSkyColor(d,night),darkness*.15),photoMask);
      }`;
    const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: atmosphereUniforms,
      vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vDir;uniform float uTime,uNight;${noiseGLSL}
        void main(){vec3 d=normalize(vDir);vec3 col=skyColor(d,uNight);
        gl_FragColor=vec4(col,1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>}`.replace('1.);#include', '1.);\n#include') });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), skyMat));
    const starPositions = [];
    for (let i = 0; i < 520; i++) { const a = rr(0, Math.PI * 2), h = rr(.22, 1), r = Math.sqrt(1 - h * h) * 1600; starPositions.push(Math.cos(a) * r, h * 1600, Math.sin(a) * r); }
    const starsGeo = new THREE.BufferGeometry(); starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
    const starsMat = new THREE.PointsMaterial({ color: '#e5eaff', size: 1.35, sizeAttenuation: false, transparent: true, opacity: .08, depthWrite: false });
    scene.add(new THREE.Points(starsGeo, starsMat));
    // At this point the scene contains only the sky and faint stars. Capture that
    // exact orientation for material lighting, matching water and glazing.
    const environmentBackdrop=new Set(scene.children);
    let environmentTarget;
    function rebuildEnvironment(){
      if (!hdr) { scene.environment = null; return; }
      const previous = environmentTarget;
      const visibility = scene.children.filter(object => !environmentBackdrop.has(object))
        .map(object => [object, object.visible]);
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = null;
      for (const [object] of visibility) object.visible = false;
      try {
        environmentTarget = pmrem.fromScene(scene, .06, .1, 2800);
        previous?.dispose();
      } finally {
        for (const [object, visible] of visibility) object.visible = visible;
        scene.environment = environmentTarget?.texture ?? null;
        pmrem.dispose();
      }
    }
    rebuildEnvironment();
    return { atmosphereUniforms, starsMat, rebuildEnvironment, skyGLSL: noiseGLSL };
  }

  window.CoastalSky = { create };
})();
