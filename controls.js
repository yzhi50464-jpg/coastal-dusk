/* Seven photo angles, local room navigation and first-person walking. */
(() => {
  'use strict';
  window.CoastalControls = {
    create({ THREE, renderer, camera, state, house, terrain, landHeight, layout, audio, onViewChange, onDuskInput, onDuskCommit, onResize }) {
      const $ = id => document.getElementById(id);
      const { clamp, lerp } = THREE.MathUtils;
      const canvas = renderer.domElement;
      function cameraPreset(eye, target, fov) {
        const focus = new THREE.Vector3(...target), direction = new THREE.Vector3(...eye).sub(focus);
        const radius = direction.length();
        return { target: focus, radius, theta: Math.atan2(direction.x, direction.z), phi: Math.acos(direction.y / radius), fov };
      }
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
      function bayView(){
        // Keep the glasshouse and the mooring on opposite sides of a wide
        // screen. On narrow landscapes leave the shore, not the boat, in frame.
        const t=THREE.MathUtils.smoothstep(camera.aspect,1.84,2.13);
        const narrow=1-THREE.MathUtils.smoothstep(camera.aspect,.89,1.34);
        const fov=clamp(THREE.MathUtils.radToDeg(2*Math.atan(.866/camera.aspect)),49,64);
        return cameraPreset([-2.58,7.63,32.76], [lerp(-8.48,-5.12,t)-5.3*narrow,3.64,.6],fov);
      }
      const landscape = {
        wide: bayView(),
        deck: cameraPreset([-10.16, 5.18, 11.82], [-6.1, 4.63, 1.8], 53),
        trail: cameraPreset([-23.02, 6.68, 9.81], [-19.86, 4.62, 4.63], 61),
        desk: cameraPreset([-15.48,4.96,4.88],[-16.72,4.27,.85],59),
        room: cameraPreset([-11.72, 4.72, 7.57], [-16.82, 3.82, 4.37], 66),
        bedsea: cameraPreset([-16.45, 4.2, 5.6], [-6.9, 3.8, 3.8], 68),
        plan: cameraPreset([-11.8, 21.8, 9.5], [-11.8, 2.8, 4.3], 42)
      };
      // Portrait framing is composed around each subject instead of backing
      // the same lens through the rail or through the bedroom wall.
      const portrait = {
        deck: cameraPreset([-10.15,5.44,14.35],[-8.2,4.45,5],69),
        wide: cameraPreset([10,12.4,28],[-14.8,4.05,4.8],69),
        desk: cameraPreset([-15.46,4.87,5.24],[-16.54,4.21,.8],92),
        room: cameraPreset([-11.62,4.65,7.57],[-17.8,3.81,5.36],83),
        bedsea: cameraPreset([-16.42,4.31,5.64],[-7.9,4.03,4.76],83),
        plan: cameraPreset([-5.8,22.6,4.9],[-12.2,2.7,4.9],76),
        trail: cameraPreset([-22.2,6.01,10.72],[-19.93,4.49,5.34],74)
      };
      const viewFamily = () => camera.aspect < .89 ? portrait : landscape;
      let presets = viewFamily();
      const orbit = { ...presets.deck, target: presets.deck.target.clone() };
      const desired = { ...orbit, target: orbit.target.clone() };
      function copyOrbit(to, from) {
        to.target.copy(from.target);
        to.radius = from.radius;
        to.theta = from.theta;
        to.phi = from.phi;
        to.fov = from.fov;
      }
      const isIndoor = () => walking() ? traveller.inside() : state.view === 'desk' || state.view === 'room' || state.view === 'bedsea';
      const indoorEye = new THREE.Vector3(), lastOrbitEye = new THREE.Vector3();
      const viewEye = new THREE.Vector3(), viewTarget = new THREE.Vector3(), forward = new THREE.Vector3();
      const held = new Set();
      let resetIndoor = true, bedEscape = null, toastTimer;

      // Camera radius adds clearance to the furniture's recorded local bounds.
      const clearance = .18;
      function footprint(minX, minZ, maxX, maxZ) {
        return { minX: minX - clearance, minZ: minZ - clearance, maxX: maxX + clearance, maxZ: maxZ + clearance };
      }
      const furniture = layout?.bounds || {};
      const obstacles = Object.entries(furniture).map(([name, { min, max }]) => ({
        ...footprint(min[0], min[2], max[0], max[2]), name
      }));
      const bed = obstacles.find(o => o.name === 'Double bed');
      if (bed) {
        // The bed preset is above the mattress. The raised headboard remains
        // solid even before the camera has left the bed's footprint.
        obstacles.push(footprint(-10.145, -7.60, -7.155, -7.38));
      }
      for (const x of [-10.48, -6.82]) obstacles.push(footprint(x - .34, -7.59, x + .34, -6.87));
      const contains = (box, x, z) => x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ;
      function moveIndoor(dx, dz) {
        if (!dx && !dz) return;
        // Short steps prevent fast orbit/zoom events from skipping furniture.
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .07));
        const sx = dx / steps, sz = dz / steps;
        const blocked = (x, z) => obstacles.some(box => box !== bedEscape && contains(box, x, z));
        for (let i = 0; i < steps; i++) {
          const x = clamp(indoorEye.x + sx, -10.8, -3.4);
          if (!blocked(x, indoorEye.z)) indoorEye.x = x;
          const z = clamp(indoorEye.z + sz, -7.8, -.85);
          if (!blocked(indoorEye.x, z)) indoorEye.z = z;
          if (bedEscape && !contains(bedEscape, indoorEye.x, indoorEye.z)) bedEscape = null;
        }
      }
      function update(elapsed) {
        if(walking()){updateWalk(elapsed);return}
        const ease = 1 - Math.exp(-elapsed * 3.4);
        orbit.target.lerp(desired.target, ease);
        orbit.radius = lerp(orbit.radius, desired.radius, ease);
        orbit.theta = lerp(orbit.theta, desired.theta, ease);
        orbit.phi = lerp(orbit.phi, desired.phi, ease);
        orbit.fov = lerp(orbit.fov, desired.fov, ease);
        if (Math.abs(camera.fov - orbit.fov) > .001) {
          camera.fov = orbit.fov;
          camera.updateProjectionMatrix();
        }
        const indoor = isIndoor(), radius = orbit.radius;
        const horizontal = radius * Math.sin(orbit.phi);
        viewEye.set(orbit.target.x + horizontal * Math.sin(orbit.theta),
          orbit.target.y + radius * Math.cos(orbit.phi), orbit.target.z + horizontal * Math.cos(orbit.theta));
        if (!indoor) {
          viewEye.y = Math.max(viewEye.y, landHeight(viewEye.x, viewEye.z) + 1.1, .6);
          camera.position.copy(viewEye);
          camera.lookAt(orbit.target);
          return;
        }
        house.worldToLocal(viewEye);
        viewEye.set(clamp(viewEye.x, -10.8, -3.4),
          clamp(viewEye.y, state.view === 'bedsea' ? 4.05 : 3.85, 6.2),
          clamp(viewEye.z, state.view === 'bedsea' ? -5.95 : -7.8, -.85));
        if (resetIndoor) {
          indoorEye.copy(viewEye);
          lastOrbitEye.copy(viewEye);
          bedEscape = bed && contains(bed, viewEye.x, viewEye.z) ? bed : null;
          resetIndoor = false;
        } else {
          moveIndoor(viewEye.x - lastOrbitEye.x, viewEye.z - lastOrbitEye.z);
          lastOrbitEye.copy(viewEye);
          indoorEye.y = viewEye.y;
        }
        viewTarget.copy(orbit.target);
        house.worldToLocal(viewTarget);
        const advance = Number(held.has('KeyW')) - Number(held.has('KeyS'));
        const strafe = Number(held.has('KeyD')) - Number(held.has('KeyA'));
        if (advance || strafe) {
          forward.subVectors(viewTarget, viewEye).setY(0).normalize();
          const travel = Math.min(elapsed, .05) * 1.65 / Math.hypot(advance, strafe);
          moveIndoor((forward.x * advance - forward.z * strafe) * travel,
            (forward.z * advance + forward.x * strafe) * travel);
        }
        // Keep the viewing direction when the physical orbit meets an obstacle.
        viewTarget.sub(viewEye).add(indoorEye);
        camera.position.copy(indoorEye);
        house.localToWorld(camera.position);
        camera.lookAt(house.localToWorld(viewTarget));
      }
      function setView(name, instant = false) {
        if (!Object.prototype.hasOwnProperty.call(presets, name)) return;
        if(walking()){leaveWalk();instant=true}
        const previous = state.view;
        instant = instant || isIndoor() || previous === 'plan' || previous === 'trail' || name === 'trail' || reducedMotion.matches;
        state.view = name;
        copyOrbit(desired, presets[name]);
        // Crossing the cabin shell between presets would pass through walls.
        if (instant || isIndoor() || name === 'plan') copyOrbit(orbit, desired);
        resetIndoor = true;
        held.clear();
        for (const view of viewKeys) {
          const button = $('view-' + view);
          button.classList.toggle('active', name === view);
          button.setAttribute('aria-pressed', name === view);
        }
        document.body.dataset.view = name;
        audio.sync(state.wind, isIndoor());
        onViewChange(name);
      }
      function zoomRadius(value) {
        const indoorRadius = presets[state.view].radius;
        return clamp(value, isIndoor() ? indoorRadius * .72 : state.view === 'plan' ? 15 : 6, isIndoor() ? indoorRadius * 1.16 : 68);
      }
      const pointers = new Map();
      let pinchDistance = 0;

      // Orbit state remains intact while the visitor is on foot.
      const traveller=CoastalWalk.traveller({THREE,terrain,house,layout});
      const stick=$('stick'),knob=stick.querySelector('i'),place=$('walk-place');
      const walking=()=>state.view==='walk';
      const keyboard=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight',
        'ArrowUp','ArrowDown','ShiftLeft','ShiftRight']);
      const touchQuery=matchMedia('(pointer: coarse)');
      let fromView,reframe=false,yaw=0,pitch=0,eye=0,locked=false;
      let stickId=null,stickX=0,stickY=0,lookId=null;
      const jumpButton=$('walk-jump'),freeHint=$('walk-help').textContent;
      const lockedHint='鼠标环顾　空格跳跃　P 暂停　Esc 退出';
      let wishX=0,wishZ=0;
      const skyFov=()=>clamp(THREE.MathUtils.radToDeg(2*Math.atan(1.10/camera.aspect)),58,77);
      canvas.tabIndex=-1;
      function setZone(){
        const {x,z}=traveller.position;
        const zone=traveller.inside()?'海景卧室':
          x> -11.5&&x< -4.9&&z> -1.5&&z<11.23?'临海露台':
          Math.hypot(x+30.65,z-3.30)<2.56?'玻璃花房':
          x< -21.4&&x> -29&&z>3&&z<11.6?'花房石阶':
          z>22.6&&z<32&&x> -10.5?'南岸礁台':
          z< -2&&z> -10.6&&x> -15.1?'北岸潮池':
          z< -41?'北岬':z>46?'南岬':
          z< -5.1&&x> -32?'北岸林坡':
          Math.hypot(x-terrain.walk.seat.x,z-terrain.walk.seat.z)<2.95?'观海长椅':
          x< -31||z>32?'山脊松林':
          x< -11.55&&z<14?'屋后花径':z>17.45?'沿海石径':'木屋入口';
        if(place.textContent!==zone)place.textContent=zone;
      }
      function readMotion(jumping){
        const forward=Number(held.has('KeyW')||held.has('ArrowUp'))-Number(held.has('KeyS')||held.has('ArrowDown'))-stickY;
        const right=Number(held.has('KeyD'))-Number(held.has('KeyA'))+stickX;
        const fast=held.has('ShiftLeft')||held.has('ShiftRight');
        // A full throw of the stick gives touch users the same long jump.
        const push=jumping?THREE.MathUtils.smoothstep(Math.hypot(stickX,stickY),.74,1):0;
        const speed=THREE.MathUtils.lerp(3.04,5.12,fast?1:push)/Math.max(1,Math.hypot(forward,right));
        const c=Math.cos(yaw),s=Math.sin(yaw);
        wishX=(right*c-forward*s)*speed;
        wishZ=(-right*s-forward*c)*speed;
      }
      function tryJump(){
        if(!walking()||traveller.airborne||!$('atmosphere').hidden)return;
        readMotion(true);
        if(traveller.jump(wishX,wishZ))jumpButton.setAttribute('aria-disabled','true');
      }
      jumpButton.addEventListener('pointerdown',e=>{
        if(e.button!==0)return;
        e.preventDefault();
        tryJump();
      });
      // Pointer jumps already happened on press, even if release comes after landing.
      jumpButton.addEventListener('click',e=>{if(e.detail===0)tryJump()});
      function updateWalk(seconds){
        const dt=Math.min(seconds,.15);
        const turn=Number(held.has('ArrowLeft'))-Number(held.has('ArrowRight'));
        yaw+=turn*dt*1.92;
        const flying=traveller.airborne;
        readMotion(flying);
        traveller.advance(dt,wishX,wishZ);
        if(flying&&!traveller.airborne)jumpButton.setAttribute('aria-disabled','false');
        const p=traveller.position;
        // Absorb the discontinuity at the edge of a stair. No head bob.
        const target=p.y+traveller.eyeHeight;
        eye=traveller.airborne?target:target+clamp((eye-target)*Math.exp(-dt*16),-.25,.25);
        camera.position.set(p.x,eye,p.z);
        camera.rotation.set(pitch,yaw,0,'YXZ');
        if(camera.fov!==skyFov()){camera.fov=skyFov();camera.updateProjectionMatrix()}
        $('needle').style.transform='rotate('+(yaw*180/Math.PI)+'deg)';
        setZone();
        audio.sync(state.wind,traveller.inside());
      }
      function resetStick(){
        if(stickId!==null&&stick.hasPointerCapture(stickId))stick.releasePointerCapture(stickId);
        stickId=null;stickX=stickY=0;knob.style.transform='';stick.classList.remove('held');
      }
      function adjustStick(e){
        if(e.pointerId!==stickId)return;
        const b=stick.getBoundingClientRect(),reach=b.width*.325;
        const x=(e.clientX-b.left-b.width/2)/reach,z=(e.clientY-b.top-b.height/2)/reach;
        const r=Math.hypot(x,z),denom=Math.max(r,1);
        stickX=r<.11?0:x/denom;stickY=r<.11?0:z/denom;
        knob.style.transform='translate('+stickX*reach+'px,'+stickY*reach+'px)';
      }
      stick.addEventListener('pointerdown',e=>{
        if(!walking()||stickId!==null)return;
        e.preventDefault();
        stickId=e.pointerId;stick.setPointerCapture(stickId);stick.classList.add('held');adjustStick(e);
      });
      stick.addEventListener('pointermove',adjustStick);
      for(const event of ['pointerup','pointercancel','lostpointercapture']){
        stick.addEventListener(event,e=>{if(e.pointerId===stickId)resetStick()});
      }
      function look(dx,dy,scale){
        yaw-=dx*scale;
        pitch=clamp(pitch-dy*scale,-1.44,1.37);
      }
      function home(){
        held.clear();resetStick();lookId=null;pointers.clear();
        ({yaw,pitch}=traveller.start(fromView));
        jumpButton.setAttribute('aria-disabled','false');
        eye=traveller.position.y+traveller.eyeHeight;
        updateWalk(0);
        canvas.focus({preventScroll:true});
      }
      function enterWalk(touch){
        if(walking())return;
        fromView=state.view;reframe=false;
        // Freeze the frame on screen even when a drag or wheel zoom is
        // still easing. Otherwise the previous orbit resumes after the walk.
        copyOrbit(desired,orbit);
        pinchDistance=0;
        toggleSettings(false);
        if(document.body.classList.contains('clean'))toggleImmersion();
        document.body.toggleAttribute('data-touch',touch);
        state.view=document.body.dataset.view='walk';
        $('walk-tools').hidden=false;
        syncPause();
        onViewChange('walk');
        home();
        if(touch)toast('左摇杆行走，右侧滑动环顾，推满摇杆可远跳');
      }
      function leaveWalk(){
        if(!walking())return;
        held.clear();resetStick();lookId=null;pointers.clear();
        const returnFocus=document.activeElement===canvas?canvas:$('walk-open');
        state.view=document.body.dataset.view=fromView;
        if(locked)document.exitPointerLock();
        locked=false;document.body.classList.remove('locked');
        $('walk-tools').hidden=true;
        syncPause();
        $('walk-help').textContent=freeHint;
        if(document.body.classList.contains('clean'))toggleImmersion();
        toggleSettings(false);
        if(reframe)setView(fromView,true);
        else{onViewChange(fromView);audio.sync(state.wind,isIndoor())}
        update(0);
        returnFocus.focus({preventScroll:true});
      }
      $('walk-open').onclick=e=>enterWalk(e.pointerType==='touch'||touchQuery.matches);
      $('walk-exit').onclick=leaveWalk;
      $('walk-home').onclick=home;
      // Drag and keyboard navigation work without pointer-lock permission.
      function lockFailed(){
        if(walking())toast('浏览器未启用鼠标跟随，拖动画面仍可环顾');
      }
      $('walk-lock').hidden=typeof canvas.requestPointerLock!=='function';
      $('walk-lock').onclick=()=>{
        if(!walking())return;
        canvas.focus({preventScroll:true});
        try{canvas.requestPointerLock()?.catch(lockFailed)}catch(error){lockFailed()}
      };
      document.addEventListener('pointerlockerror',lockFailed);
      document.addEventListener('pointerlockchange',()=>{
        if(document.pointerLockElement===canvas){
          if(!walking()){document.exitPointerLock();return}
          locked=true;lookId=null;pointers.clear();
          document.body.classList.add('locked');$('walk-help').textContent=lockedHint;
        }else if(locked)leaveWalk();
      });
      document.addEventListener('mousemove',e=>{
        if(locked&&walking())look(e.movementX,e.movementY,.00235);
      });
      function distanceBetweenPointers() {
        const [a, b] = pointers.values();
        return Math.hypot(a.x - b.x, a.y - b.y);
      }
      canvas.addEventListener('pointerdown', e => {
        if ((e.button !== 0 && e.pointerType === 'mouse') || pointers.size === 2) return;
        if(walking()){
          if(locked||lookId!==null)return;
          if(e.pointerType==='touch')document.body.setAttribute('data-touch','');
          lookId=e.pointerId;
          canvas.focus({preventScroll:true});
        }
        canvas.setPointerCapture(e.pointerId);
        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.size === 2) pinchDistance = distanceBetweenPointers();
      });
      canvas.addEventListener('pointermove', e => {
        const point = pointers.get(e.pointerId);
        if (!point) return;
        const dx = e.clientX - point.x, dy = e.clientY - point.y;
        point.x = e.clientX;
        point.y = e.clientY;
        if(walking()){
          if(e.pointerId===lookId)look(dx,dy,e.pointerType==='touch'?clamp(2.6/Math.min(innerWidth,innerHeight),.0034,.0074):.004);
          return;
        }
        if (pointers.size === 2) {
          const distance = distanceBetweenPointers();
          if (pinchDistance > 0) desired.radius = zoomRadius(desired.radius * pinchDistance / Math.max(distance, 1));
          pinchDistance = distance;
          return;
        }
        const indoor = isIndoor(), theta = presets[state.view].theta;
        desired.theta = clamp(desired.theta - dx * .003, indoor ? theta - .8 : -1.48, indoor ? theta + .8 : 1.6);
        desired.phi = clamp(desired.phi - dy * .002, state.view === 'plan' ? .08 : indoor ? 1.05 : .77, indoor ? 1.85 : 1.53);
      });
      function endPointer(e) {
        if(e.pointerId===lookId)lookId=null;
        if (pointers.delete(e.pointerId)) pinchDistance = 0;
      }
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, endPointer);
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        if(walking())return;
        desired.radius = zoomRadius(desired.radius * Math.exp(e.deltaY * .0008));
      }, { passive: false });
      canvas.addEventListener('contextmenu', e => e.preventDefault());

      const viewKeys = ['wide','deck','room','bedsea','plan','trail','desk'];
      for (const view of viewKeys) $('view-'+view).onclick = () => {
        toggleSettings(false);
        setView(view);
      };
      function toggleImmersion(){
        toggleSettings(false);
        if(walking())resetStick();
        document.body.classList.toggle('clean');
        document.querySelectorAll('.ui').forEach(el=>el.inert=document.body.classList.contains('clean'));
      }
      canvas.addEventListener('dblclick',toggleImmersion);
      function toggleSettings(force = $('atmosphere').hidden) {
        $('atmosphere').hidden = !force;
        $('settings').setAttribute('aria-expanded', force);
      }
      $('settings').onclick = () => toggleSettings();
      canvas.addEventListener('pointerdown',()=>toggleSettings(false));
      $('close-panel').onclick = () => { toggleSettings(false); $('settings').focus(); };
      function toast(text) {
        const element = $('toast');
        element.textContent = text;
        element.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => element.classList.remove('show'), 2300);
      }
      function syncPause() {
        const label = state.paused ? '继续画面' : '暂停画面';
        $('pause-symbol').setAttribute('d', state.paused ? 'M9 5 19 12 9 19Z' : 'M9 6v12m6-12v12');
        $('pause').setAttribute('aria-label', label);
        $('pause').title = label + (walking() ? '（P）' : '（空格）');
        $('pause').setAttribute('aria-keyshortcuts',walking()?'P':'Space');
      }
      function togglePause() {
        state.paused = !state.paused;
        syncPause();
      }
      syncPause();
      $('pause').onclick = e => {
        togglePause();
        if(walking()&&e.detail)canvas.focus({preventScroll:true});
      };
      $('fullscreen').onclick = async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch (error) {
          toast('当前窗口不支持全屏，可使用浏览器 F11');
        }
      };

      const dusk = $('dusk'), duskKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']);
      let duskPointer = null, committedDusk = state.dusk;
      const heldDuskKeys = new Set();
      function commitDusk() {
        if (committedDusk === state.dusk) return;
        committedDusk = state.dusk;
        onDuskCommit(committedDusk);
      }
      dusk.addEventListener('input', e => {
        state.dusk = +e.target.value;
        $('dusk-value').textContent = state.dusk < .3 ? '日暮' : state.dusk < .7 ? '蓝调' : '夜色';
        $('time-label').textContent = state.dusk < .3 ? '蓝调时刻 · 18:42' : state.dusk < .7 ? '暮色渐深 · 19:06' : '星光初现 · 19:35';
        onDuskInput(state.dusk);
      });
      dusk.addEventListener('change', () => {
        if (duskPointer === null && !heldDuskKeys.size) commitDusk();
      });
      dusk.addEventListener('pointerdown', e => { duskPointer = e.pointerId; });
      function finishDuskPointer(e) {
        if (e.pointerId !== duskPointer) return;
        duskPointer = null;
        commitDusk();
      }
      for (const event of ['pointerup', 'pointercancel']) window.addEventListener(event, finishDuskPointer);
      dusk.addEventListener('lostpointercapture', finishDuskPointer);
      dusk.addEventListener('keydown', e => { if (duskKeys.has(e.key)) heldDuskKeys.add(e.key); });
      dusk.addEventListener('keyup', e => {
        if (heldDuskKeys.delete(e.key) && !heldDuskKeys.size) commitDusk();
      });
      function finishDusk() {
        duskPointer = null;
        heldDuskKeys.clear();
        commitDusk();
      }
      dusk.addEventListener('blur', finishDusk);
      $('waves').oninput = e => {
        state.wind = +e.target.value;
        $('waves-value').textContent = state.wind < .7 ? '轻柔' : state.wind < 1.2 ? '微风' : '起风';
        audio.sync(state.wind, isIndoor());
      };
      $('sound').setAttribute('aria-pressed', false);
      $('sound').onclick = async () => {
        try {
          const playing = await audio.toggle(state.wind, isIndoor());
          const label = playing ? '关闭海浪声' : '开启海浪声';
          document.body.classList.toggle('has-sound', playing);
          $('sound').setAttribute('aria-label', label);
          $('sound').setAttribute('aria-pressed', playing);
          $('sound').title = label + '（M）';
        } catch (error) {
          toast('浏览器暂时无法播放声音');
        }
      };

      const walkKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
      const textControl = target => !!target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
      document.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const key = e.key.toLowerCase();
        const moving = walking()?keyboard.has(e.code):isIndoor()&&walkKeys.has(e.code);
        if (textControl(e.target) && key !== 'escape') return;
        if (moving) {
          e.preventDefault();
          held.add(e.code);
          return;
        }
        if (e.repeat) return;
        if (e.code === 'Space' && !e.target.closest?.('button, a, [role="button"]')) {
          e.preventDefault();
          if(walking())tryJump();else togglePause();
        }
        if (walking() && e.code === 'KeyP') togglePause();
        if (/^[1-7]$/.test(key)) setView(viewKeys[+key - 1]);
        if(e.code==='KeyF'){
          if(walking())leaveWalk();else enterWalk(touchQuery.matches);
        }
        if (key === 'r') {
          e.preventDefault();
          if(walking())home();else setView(state.view, true);
        }
        if (key === 'h') toggleImmersion();
        if (key === 'escape') {
          if(walking()&&$('atmosphere').hidden){leaveWalk();return}
          if(document.body.classList.contains('clean'))toggleImmersion();
          else if(!$('atmosphere').hidden){toggleSettings(false);$('settings').focus();}
        }
        if (key === 'm') $('sound').click();
      });
      document.addEventListener('keyup', e => held.delete(e.code));
      document.addEventListener('focusin', e => { if (textControl(e.target)) held.clear(); });
      function clearInput() {
        held.clear();
        pointers.clear();
        pinchDistance = 0;
        lookId=null;resetStick();
        finishDusk();
      }
      window.addEventListener('blur', clearInput);
      canvas.addEventListener('webglcontextlost', clearInput);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
      window.addEventListener('resize', () => {
        camera.aspect = innerWidth / Math.max(1, innerHeight);
        camera.updateProjectionMatrix();
        const old=landscape.wide;
        landscape.wide=bayView();
        if(walking()){
          reframe=true;presets=viewFamily();resetStick();lookId=null;pointers.clear();
          updateWalk(0);
        } else if (presets !== viewFamily()) {
          presets = viewFamily();
          setView(state.view,true);
        } else if(state.view==='wide'&&presets===landscape) {
          // Retain any orbit or zoom offset during a window resize.
          desired.target.copy(landscape.wide.target);
          desired.theta+=landscape.wide.theta-old.theta;
          desired.phi+=landscape.wide.phi-old.phi;
          desired.radius=zoomRadius(desired.radius*landscape.wide.radius/old.radius);
          desired.fov=landscape.wide.fov;
          copyOrbit(orbit,desired);
        }
        onResize();
      });
      return { setView, update };
    }
  };
})();
