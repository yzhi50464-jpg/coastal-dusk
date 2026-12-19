/* Locally drawn textiles and hand-built fittings. All sizes in scene units. */
(() => {
  'use strict';
  function print(THREE,w,h,draw) {
    const canvas=document.createElement('canvas');
    canvas.width=w; canvas.height=h;
    const ink=canvas.getContext('2d');
    draw(ink,w,h);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }

  function flatweave(THREE,variant) {
    const throwRug=variant==='throw';
    return print(THREE,512,768,(g,w,h)=>{
      const stripe=(x,y,width,height,color)=>{
        g.fillStyle=color;g.fillRect(x,y,width,height);
      };
      const diamond=(x,y,r,color)=>{
        g.beginPath();g.moveTo(x-r,y);g.lineTo(x,y+r*1.22);g.lineTo(x+r,y);g.lineTo(x,y-r*1.22);
        g.closePath();g.fillStyle=color;g.fill();
      };
      const oatmeal='#e6caa1',teal='#456766',clay='#b86e47',reed='#be9768', navy='#2e464b';
      stripe(0,0,w,h,throwRug?teal:reed);
      if(throwRug){
        for(let i=0;i<2;i++){
          g.save();if(i){g.translate(0,h);g.scale(1,-1);}
          for(const [y,size,col] of [[12,5,oatmeal],[24,2,oatmeal],[36,35,navy],[42,22,clay],[50,6,oatmeal],[78,4,oatmeal],[145,3,oatmeal],[155,5,oatmeal],[172,3,navy]])
            stripe(0,y,w,size,col);
          for(let x=0;x<=w;x+=42){diamond(x,114,18,oatmeal);diamond(x,114,12,teal);diamond(x,114,5,reed);}
          for(let y=217;y<385;y+=52)stripe(0,y,w,2,'#77918a');
          g.restore();
        }
      } else {
        for(const [rim,c] of [[2,navy],[5,oatmeal],[11,clay],[23,teal],[30,oatmeal],[32,reed],[48,clay],[53,navy],[56,'#cbab80']])
          stripe(rim,rim,w-2*rim,h-2*rim,c);
        for(let i=0;i<2;i++){
          for(let y=42;y<h-29;y+=18)diamond(i?472:40,y,6,navy);
          for(let x=58;x<w-46;x+=18)diamond(x,i?728:40,6,navy);
        }
        for(let j=0;j<7;j++)for(let i=0;i<5;i++){
          const x=96+i*80,y=96+j*96;
          diamond(x,y,39,'#bb956c');diamond(x,y,31,'#d5b68a');
          diamond(x,y,22,(i+j)%2===0?'#946953':'#898669');
          diamond(x,y,14,'#caaa7f');diamond(x,y,8,clay);
        }
      }
      // Aged yarn varies strand by strand, with a little nap and faded edges.
      const pixels=g.getImageData(0,0,w,h),data=pixels.data;
      let seed=907;
      const fuzz=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
      for(let y=0;y<h;y++){
        const yarn=1+fuzz()*.095-.087*(y%3===0);
        for(let x=0;x<w;x++){
          const i=4*(y*w+x);
          const thread=yarn+fuzz()*.21+.072*(x%4===0);
          const worn=throwRug?.06:.17+.08*Math.cos(x*.065)*Math.cos(y*.051);
          for(let k=0;k<3;k++)data[i+k]=(data[i+k]*(1-worn)+[161,135,104][k]*worn)*thread;
        }
      }
      g.putImageData(pixels,0,0);
    });
  }

  function terrace({THREE,geometry,lighting,materials:m,makeMaterial,cabin,deckY,nearChair,table}){
    const {mesh,cylinder,tube,timber,rod}=geometry;
    const floor=deckY+.075;
    const carpet=makeMaterial('#dccec4',.98,{map:flatweave(THREE,'rug'),bumpMap:m.cushion.bumpMap,bumpScale:.012});
    const backing=new THREE.PlaneGeometry(4.6,6.22,36,54);
    const points=backing.attributes.position;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i);
      const edge=THREE.MathUtils.smoothstep(Math.max(Math.abs(x)/2.3,Math.abs(y)/3.11),.77,1);
      points.setXYZ(i,x+.014*edge*Math.sin(y*6.7),y+.011*edge*Math.sin(x*8.2),
        .003+edge*(.005+.006*Math.sin(x*11+y*3.83)));
    }
    backing.computeVertexNormals();
    const mat=mesh(backing,carpet,cabin,-8.38,floor+.006,4.81);
    const selvedge=makeMaterial('#b8a27e',.99);
    for(const end of [-1,1])for(let i=0;i<118;i++){
      const x=-10.635+i*.0385, z=4.81+end*3.11+.011*Math.sin((x+8.38)*8.2);
      const farZ=z+end*(.076+.028*Math.sin(i*37.1));
      rod([x,floor+.012,z-end*.028],[x+.012*Math.sin(i*11),floor+.008,farZ],.0079,selvedge,cabin,4);
    }
    mat.rotation.x=-Math.PI/2;
    mat.receiveShadow=true;
    mat.name='Terrace kilim';
    const tex=flatweave(THREE,'throw');
    const cloth=makeMaterial('#fff3e3',.92,{map:tex,bumpMap:tex,bumpScale:.009,side:THREE.DoubleSide});
    // Back to front over the curved top rail, with uneven folds and knotted fringe.
    const folds=new THREE.CatmullRomCurve3([
      [0,1.23,-.765],[0,1.57,-.86],[0,2.1,-.973],[0,2.22,-.943],
      [0,2.249,-.888],[0,2.195,-.793],[0,1.9,-.694],[0,1.59,-.53]
    ].map(p=>new THREE.Vector3(...p)));
    function drape(u,t){
      const v=folds.getPointAt(t),x=-.20+(u-.5)*.65+.032*Math.sin(5*t+u);
      const f=.018*Math.sin(26*u+t*2.3)+.012*Math.sin(53*u-t)+.019*Math.cos(15*u+4*t);
      return [x,v.y-.265*x*x+.022*Math.sin(u*15+1)+Math.abs(f)*.5,
        v.z+.17*x*x+f-.049*Math.sin(7*u+2)*(1-t)*(1-t)];
    }
    const blanket=new THREE.PlaneGeometry(1,1,54,38),p=blanket.attributes.position;
    for(let i=0;i<p.count;i++)p.setXYZ(i,...drape(i%55/54,Math.floor(i/55)/38));
    blanket.computeVertexNormals();
    const wrap=mesh(blanket,cloth,nearChair);
    wrap.name='Indigo wrap';wrap.castShadow=wrap.receiveShadow=true;
    for(let i=0;i<=28;i++){
      const [x,y,z]=drape(i/28,0);
      rod([x,y,z],[x+.017*Math.sin(i),y-.079-.016*Math.sin(i*4),z-.015],.006,m.cushion,nearChair,4);
    }

    const brass=makeMaterial('#bf8650',.44,{metalness:.57});
    // A thin amber envelope with a glass rim. The filament remains visible
    // as the camera moves around the bulbs, even without HDR bloom.
    const filament=new THREE.MeshBasicMaterial({color:new THREE.Color(11,4.75,1.32)});
    const shell=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec3 eye,n;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          eye=-p.xyz;n=normalMatrix*normal;
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`varying vec3 eye,n;
        void main(){
          vec3 N=normalize(n),V=normalize(eye);
          float rim=pow(1.-max(0.,dot(N,V)),2.);
          float gleam=pow(max(0.,dot(N,normalize(vec3(.52,.61,.6)))),54.);
          vec3 col=vec3(2.68,.97,.156)*(.75+.41*rim)+vec3(2.2,1.73,1.19)*gleam;
          gl_FragColor=vec4(col,.23+.54*rim+.2*gleam);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    const glass=new THREE.LatheGeometry([[0,-.067],[.023,-.062],[.043,-.05],[.058,-.029],
      [.061,-.008],[.058,.012],[.048,.031],[.032,.052],[.029,.076]].map(p=>new THREE.Vector2(...p)),20);
    glass.computeVertexNormals();
    const lamps=new THREE.Group();
    lamps.name='Canopy and lights';lamps.userData.cutaway=true;cabin.add(lamps);
    function festoon(a,b,n,sag){
      const spot=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-4*t*(1-t)*sag,a[2]+(b[2]-a[2])*t];
      tube(Array.from({length:19},(_,i)=>spot(i/18)),.012,m.metal,lamps,36);
      for(let i=0;i<n;i++){
        const [x,y,z]=spot((i+.5)/n),drop=.095+.023*Math.cos(i*3);
        cylinder(.015,.019,drop,m.metal,lamps,x,y-drop*.5,z,7);
        cylinder(.034,.041,.062,brass,lamps,x,y-drop,z,10);
        const center=y-drop-.097;
        mesh(glass,shell,lamps,x,center,z);
        for(const side of [-1,1]){
          rod([x+side*.008,center+.067,z],[x+side*.022,center+.016,z],.0026,brass,lamps,5);
          rod([x+side*.022,center+.017,z],[x+side*.009,center-.032,z],.0058,filament,lamps,6).castShadow=false;
        }
        rod([x-.009,center-.032,z],[x+.009,center-.032,z],.004,filament,lamps,5).castShadow=false;
        lighting.halo(lamps,x,center,z,.38,.85);
        lighting.halo(lamps,x,center,z,1.09,.29);
      }
    }
    const start=[-10.99,6.85,7.27],corner=[-5.15,7.23,7.486];
    {
      const [x,y,z]=corner;
      const base=deckY+1.36;
      timber(.111,y-base+.12,.111,m.darkWood,lamps,x,(base+y+.12)/2,z);
      cylinder(.092,.095,.069,brass,lamps,x,y+.11,z,8);
      cylinder(.086,.086,.055,brass,lamps,x,base+.19,z,8);
    }
    festoon(start,corner,8,.44);
    // A small spray of garden anemones, cut on the inland side of the house.
    const seedHead=makeMaterial('#58361d'),stem=makeMaterial('#374524'), petal=new THREE.SphereGeometry(1,8,5);
    const corollas=['#edcfae','#b45235','#d19972'].map(color=>makeMaterial(color,.72,{emissive:color,emissiveIntensity:.035}));
    for(let i=0;i<13;i++){
      const a=i*2.4,r=.105+.23*((i*7)%13)/13;
      const x=.18+Math.cos(a)*r,y=2.11+.23*Math.sin(i*4.33),z=-.63+Math.sin(a)*r*.65;
      tube([[.18,1.52,-.63],[.18,1.78,-.63],[x,y,z]],.006,stem,table,9);
      const bloom=new THREE.Group();
      bloom.position.set(x,y,z);bloom.rotation.set(.28+.6*Math.cos(i),a*.55,i*.2);table.add(bloom);
      for(let j=0;j<7;j++){
        const b=j*Math.PI*2/7;
        const flower=mesh(petal,corollas[i%3],bloom,.042*Math.sin(b),.042*Math.cos(b),.011);
        flower.scale.set(.02,.036+.006*Math.cos(j*4.3+i),.006);
        flower.rotation.set(.32*Math.cos(b),-.32*Math.sin(b),-b);
      }
      mesh(petal,seedHead,bloom,0,0,.018).scale.set(.019,.019,.016);
      const leaf=mesh(petal,stem,table,(x+.18)*.5,y-.18,(z-.63)*.5);
      leaf.scale.set(.026,.082,.006);leaf.rotation.z=Math.sin(i*3.12+1)*.88;
    }
    return carpet;
  }
  window.CoastalCraft={print,terrace};
})();
