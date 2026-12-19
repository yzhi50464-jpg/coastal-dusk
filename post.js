/* Coastal contact shading. No addon, image, model, or network dependency. */
(() => {
  'use strict';
  window.CoastalPost = {
    create({ THREE, renderer, scene, camera, quality }) {
      const fallback = { enabled: false, available:false, render: () => renderer.render(scene, camera), resize() {},setQuality(){},releaseTargets(){} };
      if (!quality.capabilities.webgl2 || !quality.capabilities.hdr) return fallback;
      const profile=quality.current();
      let active=profile.post!=='off',lite=profile.post==='lite';

      const size = new THREE.Vector2();
      function createColorTarget(samples) {
        const depth = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
        depth.format = THREE.DepthFormat;
        depth.minFilter = depth.magFilter = THREE.NearestFilter;
        // WebGL 2 resolves multisampled depth into this texture for SSAO.
        return new THREE.WebGLRenderTarget(1, 1, {
          type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.LinearSRGBColorSpace,
          minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
          depthBuffer: true, stencilBuffer: false, depthTexture: depth, samples
        });
      }
      let color = createColorTarget(profile.samples);
      // Keep a smaller target warm on slow devices. The displayed canvas
      // and controls never resize on a step, so the view cannot jump. Use
      // the full image again for every pause, panorama and still frame.
      const movingColor=createColorTarget(0);
      const lastEye=new THREE.Vector3(),lastAim=new THREE.Quaternion();
      let lastChange=0,slow=0;
      function sceneTarget(walking,elapsed){
        if(!walking||!lite||movingColor.width<=1||elapsed>.25){
          slow=0;
          return color;
        }
        const now=performance.now();
        const moved=camera.position.distanceToSquared(lastEye)>.000016||
          1-Math.abs(camera.quaternion.dot(lastAim))>1e-7;
        if(moved){
          lastEye.copy(camera.position);lastAim.copy(camera.quaternion);
          lastChange=now;
          if(slow<3)slow=elapsed>.041?slow+1:0;
        }else if(now-lastChange>175)slow=0;
        return slow===3?movingColor:color;
      }
      const target = () => new THREE.WebGLRenderTarget(1, 1, {
        type: THREE.HalfFloatType, format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
        depthBuffer: false, stencilBuffer: false
      });
      const aoA = target(), aoB = target(), bloomA = target(), bloomB = target();
      const spillA=target(),spillB=target();
      const passScene = new THREE.Scene();
      const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
      quad.frustumCulled = false;
      passScene.add(quad);
      const vertexShader = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
      const reconstruct = `
        uniform sampler2D tDepth;
        uniform mat4 projectionInverse;
        vec3 viewPosition(vec2 uv) {
          float d=texture2D(tDepth,uv).x;
          vec4 p=projectionInverse*vec4(uv*2.-1.,d*2.-1.,1.);
          return p.xyz/p.w;
        }
      `;
      function shader(uniforms, fragmentShader, toneMapped = false) {
        return new THREE.ShaderMaterial({
          vertexShader, fragmentShader, uniforms, toneMapped,
          depthTest: false, depthWrite: false, blending: THREE.NoBlending
        });
      }
      const depthInput = { value: color.depthTexture };
      const ao = shader({
        tDepth: depthInput, projectionInverse: { value: camera.projectionMatrixInverse },
        projection: { value: camera.projectionMatrix },
        viewInverse: { value: camera.matrixWorld },
        radius: { value: .68 },sampleCount:{value:profile.aoSamples||8}
      }, `
        varying vec2 vUv;
        uniform mat4 projection,viewInverse;
        uniform float radius,sampleCount;
        ${reconstruct}
        void main(){
          float d=texture2D(tDepth,vUv).x;
          if(d>.999995){gl_FragColor=vec4(1.);return;}
          vec3 p=viewPosition(vUv);
          // Only nearby solid surfaces need contact shading. Neither the sky
          // nor the distant sea should acquire a layer of screen-space dirt.
          if(-p.z>65.){gl_FragColor=vec4(1.);return;}
          vec3 world=(viewInverse*vec4(p,1.)).xyz;
          float surfaceMask=smoothstep(-.1,.8,world.y);
          vec3 n=normalize(cross(dFdx(p),dFdy(p)));
          if(dot(n,-p)<0.)n=-n;
          // Integrate nearby depth over directions in the image plane. The
          // tangent term rejects flat surfaces and preserves folded cotton.
          float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          vec2 scale=.5*vec2(projection[0][0],projection[1][1])/max(-p.z,.35);
          float occlusion=0.;
          for(int i=0;i<12;i++){
            if(float(i)>=sampleCount)break;
            float f=float(i)+.5;
            float a=angle+f*2.399963;
            float span=radius*(.032+.968*(f/sampleCount)*(f/sampleCount));
            vec2 uv=vUv+vec2(cos(a),sin(a))*scale*span;
            if(uv.x<.002||uv.y<.002||uv.x>.998||uv.y>.998)continue;
            vec3 delta=viewPosition(uv)-p;
            float l=max(.002,length(delta));
            float facing=max(0.,(dot(n,delta)-.005)/l-.055);
            occlusion+=facing*(1.-smoothstep(.04,radius,l));
          }
          float fade=1.-smoothstep(30.,65.,-p.z);
          gl_FragColor=vec4(vec3(max(.36,1.-occlusion/sampleCount*1.84*fade*surfaceMask)),1.);
        }
      `);
      ao.extensions.derivatives = true;
      const aoBlur = shader({
        tDepth: depthInput, tInput: { value: aoA.texture }, stepUV: { value: new THREE.Vector2() },
        cameraNear: { value: camera.near }, cameraFar: { value: camera.far }
      }, `
        varying vec2 vUv;
        uniform sampler2D tInput,tDepth;
        uniform vec2 stepUV;
        uniform float cameraNear,cameraFar;
        #include <packing>
        float viewZ(vec2 uv){
          return perspectiveDepthToViewZ(texture2D(tDepth,uv).x,cameraNear,cameraFar);
        }
        void main(){
          float z=viewZ(vUv);
          float sum=0.,weight=0.;
          for(int i=-3;i<=3;i++){
            float k=float(i);
            vec2 uv=vUv+stepUV*k;
            float dz=abs(viewZ(uv)-z);
            float w=exp(-k*k*.26)*exp(-dz/max(.025,-z*.004));
            sum+=texture2D(tInput,uv).r*w;weight+=w;
          }
          gl_FragColor=vec4(vec3(sum/max(weight,.0001)),1.);
        }
      `);
      const bright = shader({ tInput: { value: color.texture }, pixel: { value: new THREE.Vector2() } }, `
        varying vec2 vUv;uniform sampler2D tInput;uniform vec2 pixel;
        void main(){
          vec3 c=(texture2D(tInput,vUv+pixel*vec2(-.5,-.5)).rgb+
                  texture2D(tInput,vUv+pixel*vec2(.5,-.5)).rgb+
                  texture2D(tInput,vUv+pixel*vec2(-.5,.5)).rgb+
                  texture2D(tInput,vUv+pixel*vec2(.5,.5)).rgb)*.25;
          float l=max(c.r,max(c.g,c.b));
          float threshold=smoothstep(.50,1.28,l)*max(l-.49,0.)/max(l,.001);
          gl_FragColor=vec4(min(c*threshold,vec3(8.)),1.);
        }
      `);
      const blur = shader({ tInput: { value: bloomA.texture }, stepUV: { value: new THREE.Vector2() } }, `
        varying vec2 vUv;uniform sampler2D tInput;uniform vec2 stepUV;
        void main(){
          vec3 c=texture2D(tInput,vUv).rgb*.227027;
          c+=(texture2D(tInput,vUv+stepUV*1.384615).rgb+texture2D(tInput,vUv-stepUV*1.384615).rgb)*.316216;
          c+=(texture2D(tInput,vUv+stepUV*3.230769).rgb+texture2D(tInput,vUv-stepUV*3.230769).rgb)*.070270;
          gl_FragColor=vec4(c,1.);
        }
      `);
      const finish = shader({ tColor: { value: color.texture }, tAO: { value: aoA.texture }, tBloom: { value: bloomA.texture }, tSpill:{value:spillA.texture}, pixel:bright.uniforms.pixel, frame: { value: 0 }, lite:{value:lite} }, `
        varying vec2 vUv;
        uniform sampler2D tColor,tAO,tBloom,tSpill;
        uniform vec2 pixel;
        uniform float frame;
        uniform bool lite;
        const vec3 LUMA=vec3(.2126,.7152,.0722);
        // Estimate edge direction in compressed radiance. Protect the grain
        // of relatively flat surfaces while smoothing contrast along a rail.
        float luma(vec3 c) { float y=dot(c,LUMA);return y/(.14+y); }
        void main(){
          vec3 c=texture2D(tColor,vUv).rgb;
          vec2 d=pixel*.68;
          vec3 nw=texture2D(tColor,vUv+vec2(-d.x,d.y)).rgb;
          vec3 ne=texture2D(tColor,vUv+d).rgb;
          vec3 sw=texture2D(tColor,vUv-d).rgb;
          vec3 se=texture2D(tColor,vUv+vec2(d.x,-d.y)).rgb;
          vec4 levels=vec4(luma(nw),luma(ne),luma(sw),luma(se));
          float span=max(max(levels.x,levels.y),max(levels.z,levels.w))-min(min(levels.x,levels.y),min(levels.z,levels.w));
          vec3 neighbours=(nw+ne+sw+se)*.25;
          vec2 tangent=vec2(dot(levels,vec4(-1.,-1.,1.,1.)),dot(levels,vec4(-1.,1.,-1.,1.)));
          vec2 hop=.91*pixel*tangent/max(.16,length(tangent));
          vec3 along=.5*(texture2D(tColor,vUv+hop).rgb+texture2D(tColor,vUv-hop).rgb);
          float edgeAA=smoothstep(.085,.52,span);
          c=mix(c,neighbours,.12+.13*edgeAA);
          c=mix(c,along,.52*edgeAA);
          if(lite){
            c+=texture2D(tSpill,vUv).rgb*vec3(.39,.32,.26);
          }else{
            c*=texture2D(tAO,vUv).r;
            c+=texture2D(tBloom,vUv).rgb*.157+texture2D(tSpill,vUv).rgb*vec3(.256,.209,.164);
          }
          vec2 edge=vUv-.5;
          c*=1.02-.42*dot(edge,edge);
          // Keep the warm midtones and restrain orange highlights on the wood.
          float Y=dot(c,vec3(.2126,.7152,.0722));
          c=mix(vec3(Y),c,.965);
          c+=vec3(.0013,.0014,.0022)*(1.-smoothstep(.012,.13,Y));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          // Restrained film grain, mainly in the middle of the tonal range.
          float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+frame*.1)*43758.5453)-.5;
          gl_FragColor.rgb+=grain*(.004+.009*smoothstep(.028,.18,Y));
        }
      `, true);

      function pass(material, out) {
        quad.material = material;
        renderer.setRenderTarget(out);
        renderer.render(passScene, passCamera);
      }
      let width = 1, height = 1, halfWidth = 1, halfHeight = 1;
      function resize() {
        // Drawing-buffer size includes DPR and stays correct if callers resize
        // the renderer before invoking this method.
        renderer.getDrawingBufferSize(size);
        width = active?Math.max(1, Math.floor(size.x)):1; height = active?Math.max(1, Math.floor(size.y)):1;
        halfWidth = Math.max(1, Math.ceil(width / 2)); halfHeight = Math.max(1, Math.ceil(height / 2));
        color.setSize(width, height);
        const scale=lite&&width*height>530000?Math.sqrt(420000/(width*height)):0;
        movingColor.setSize(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale)));
        slow=0;
        for (const rt of [aoA, aoB, bloomA, bloomB]) rt.setSize(lite?1:halfWidth, lite?1:halfHeight);
        // Lite keeps the linear buffer and tone curve with one quarter-size
        // bloom pass in place of screen-space AO and a second bloom scale.
        const divisor=lite?4:8;
        spillA.setSize(Math.ceil(width/divisor),Math.ceil(height/divisor));
        spillB.setSize(spillA.width,spillA.height);
        bright.uniforms.pixel.value.set(1 / width, 1 / height);
      }
      resize();
      let warned = false;
      const api = { enabled: active, available:true,resize,
        releaseTargets(){
          for(const rt of [color,movingColor,aoA,aoB,bloomA,bloomB,spillA,spillB])rt.dispose();
          slow=0;
        },
        setQuality(next){
          active=next.post!=='off';api.enabled=active;ao.uniforms.sampleCount.value=next.aoSamples||8;
          lite=next.post==='lite';finish.uniforms.lite.value=lite;
          if(color.samples!==next.samples){
            const previous=color;
            color=createColorTarget(next.samples);
            depthInput.value=color.depthTexture;
            bright.uniforms.tInput.value=color.texture;
            finish.uniforms.tColor.value=color.texture;
            previous.dispose();
          }
          resize();
        },
        render(walking=false,elapsed=0) {
          if (!api.enabled) { renderer.render(scene, camera); return; }
          const previousTarget = renderer.getRenderTarget();
          const tone = renderer.toneMapping;
          const output = renderer.outputColorSpace;
          const autoClear = renderer.autoClear;
          try {
            renderer.autoClear = true;
            renderer.toneMapping = THREE.NoToneMapping;
            renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
            const frame=sceneTarget(walking,elapsed);
            if(bright.uniforms.tInput.value!==frame.texture){
              bright.uniforms.tInput.value=finish.uniforms.tColor.value=frame.texture;
              bright.uniforms.pixel.value.set(1/frame.width,1/frame.height);
            }
            renderer.setRenderTarget(frame);
            renderer.render(scene, camera);
            if(!lite){
              pass(ao, aoA);
              aoBlur.uniforms.cameraNear.value= camera.near;
              aoBlur.uniforms.cameraFar.value= camera.far;
              aoBlur.uniforms.tInput.value = aoA.texture;
              aoBlur.uniforms.stepUV.value.set(1 / halfWidth, 0); pass(aoBlur, aoB);
              aoBlur.uniforms.tInput.value = aoB.texture;
              aoBlur.uniforms.stepUV.value.set(0, 1 / halfHeight); pass(aoBlur, aoA);
              pass(bright, bloomA);
              blur.uniforms.tInput.value=bloomA.texture;
              blur.uniforms.stepUV.value.set(1.35 / halfWidth, 0); pass(blur, bloomB);
              blur.uniforms.tInput.value = bloomB.texture;
              blur.uniforms.stepUV.value.set(0, 1.35 / halfHeight); pass(blur, bloomA);
            }else{
              pass(bright,spillA);
            }
            blur.uniforms.tInput.value=lite?spillA.texture:bloomA.texture;
            blur.uniforms.stepUV.value.set(1.15/spillA.width,0);pass(blur,spillB);
            blur.uniforms.tInput.value=spillB.texture;
            blur.uniforms.stepUV.value.set(0,1.15/spillA.height);pass(blur,spillA);
            renderer.toneMapping = tone;
            renderer.outputColorSpace = output;
            finish.uniforms.frame.value += 1;
            pass(finish, previousTarget);
          } catch (error) {
            api.enabled = false;
            if (!warned) { console.warn('Contact shading unavailable; using native rendering.', error); warned = true; }
            renderer.toneMapping = tone; renderer.outputColorSpace = output;
            renderer.setRenderTarget(previousTarget); renderer.render(scene, camera);
          } finally {
            renderer.toneMapping = tone; renderer.outputColorSpace = output; renderer.autoClear = autoClear;
            renderer.setRenderTarget(previousTarget);
          }
        }
      };
      return api;
    }
  };
})();
