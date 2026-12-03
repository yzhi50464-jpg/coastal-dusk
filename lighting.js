(() => {
  'use strict';

  function create({ THREE, scene }) {
    const hemi = new THREE.HemisphereLight('#7898ca', '#50402c', .85); scene.add(hemi);
    const sunset = new THREE.DirectionalLight('#cbb6ac', .20); sunset.position.set(60, 12, -75); scene.add(sunset);
    sunset.castShadow = true; sunset.shadow.mapSize.set(2048, 2048);
    Object.assign(sunset.shadow.camera, { left: -27, right: 27, top: 24, bottom: -24, near: 1, far: 130 });
    sunset.shadow.bias = -.0003; sunset.shadow.normalBias = .025;sunset.shadow.radius=3;
    const coolFill = new THREE.DirectionalLight('#8ba6d0', .38); coolFill.position.set(-20, 28, 18); scene.add(coolFill);
    const warmLights = [];
    const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
    const gc = glowCanvas.getContext('2d'), grad = gc.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'rgba(255,217,154,1)');grad.addColorStop(.12,'rgba(255,191,100,.65)');grad.addColorStop(.4,'rgba(255,151,57,.12)');grad.addColorStop(1,'rgba(255,130,30,0)');gc.fillStyle=grad;gc.fillRect(0,0,128,128);
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    function halo(parent, x, y, z, size = 1.2, opacity = .5) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: '#ffe0ab', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity, toneMapped: false }));
      sp.position.set(x,y,z);sp.scale.setScalar(size);parent.add(sp);return sp;
    }
    function warmLight(parent,x,y,z,intensity=15,distance=8,shadow=false) {
      const l=new THREE.PointLight('#ffb65e',intensity,distance,2);l.position.set(x,y,z);parent.add(l);l.castShadow=shadow;
      if(shadow){l.shadow.mapSize.set(1024,1024);l.shadow.bias=-.0005;l.shadow.normalBias=.012;l.shadow.radius=4;}return trackWarmLight(l);
    }

    function trackWarmLight(light) {
      warmLights.push({ light, base: light.intensity });
      return light;
    }
    return { hemi, sunset, coolFill, warmLights, glowTexture, halo, warmLight, trackWarmLight };
  }

  window.CoastalLighting = { create };
})();
