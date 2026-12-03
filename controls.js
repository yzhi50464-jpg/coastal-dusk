/* Camera presets, orbit input and the room's keyboard controls. */
(() => {
  'use strict';
  window.CoastalControls = {
    create({ THREE, renderer, camera, state, house, landHeight, layout, audio, onViewChange, onDuskInput, onDuskCommit, onResize }) {
      const $ = id => document.getElementById(id);
      const { clamp, lerp } = THREE.MathUtils;
      const canvas = renderer.domElement;
      function cameraPreset(eye, target, fov) {
        const focus = new THREE.Vector3(...target), direction = new THREE.Vector3(...eye).sub(focus);
        const radius = direction.length();
        return { target: focus, radius, theta: Math.atan2(direction.x, direction.z), phi: Math.acos(direction.y / radius), fov };
      }
      const presets = {
        wide: { target: new THREE.Vector3(-2, 1, -4), radius: 36.23, theta: -.1974, phi: 1.3988, fov: 55 },
        deck: { target: new THREE.Vector3(-6.99, 4.8, 1), radius: 10.865, theta: -.34883, phi: 1.52476, fov: 60 },
        room: cameraPreset([-11.8, 4.7, 7.2], [-16.9, 3.9, 4.3], 66),
        bedsea: cameraPreset([-16.45, 4.2, 5.6], [-6.9, 3.8, 3.8], 68),
        plan: cameraPreset([-11.8, 21.8, 9.5], [-11.8, 2.8, 4.3], 42)
      };
      const orbit = { ...presets.deck, target: presets.deck.target.clone() };
      const desired = { ...orbit, target: orbit.target.clone() };
      function copyOrbit(to, from) {
        to.target.copy(from.target);
        to.radius = from.radius;
        to.theta = from.theta;
        to.phi = from.phi;
        to.fov = from.fov;
      }
      const isIndoor = () => state.view === 'room' || state.view === 'bedsea';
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
        const indoor = isIndoor(), radius = orbit.radius * (innerWidth < 650 && !indoor ? 1.35 : 1);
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
        const previous = state.view;
        instant = instant || isIndoor() || previous === 'plan';
        state.view = name;
        copyOrbit(desired, presets[name]);
        // Crossing the cabin shell between presets would pass through walls.
        if (instant || isIndoor() || name === 'plan') copyOrbit(orbit, desired);
        resetIndoor = true;
        held.clear();
        for (const view of ['wide', 'deck']) {
          const button = $('view-' + view);
          button.classList.toggle('active', name === view);
          button.setAttribute('aria-pressed', name === view);
        }
        $('view-interior').value = ['room', 'bedsea', 'plan'].includes(name) ? name : '';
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
      function distanceBetweenPointers() {
        const [a, b] = pointers.values();
        return Math.hypot(a.x - b.x, a.y - b.y);
      }
      canvas.addEventListener('pointerdown', e => {
        if ((e.button !== 0 && e.pointerType === 'mouse') || pointers.size === 2) return;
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
        if (pointers.delete(e.pointerId)) pinchDistance = 0;
      }
      for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, endPointer);
      canvas.addEventListener('wheel', e => {
        e.preventDefault();
        desired.radius = zoomRadius(desired.radius * Math.exp(e.deltaY * .0008));
      }, { passive: false });
      canvas.addEventListener('contextmenu', e => e.preventDefault());

      $('view-wide').onclick = () => setView('wide');
      $('view-deck').onclick = () => setView('deck');
      $('view-interior').onchange = e => { if (e.target.value) setView(e.target.value); };
      function toggleSettings(force = $('atmosphere').hidden) {
        $('atmosphere').hidden = !force;
        $('settings').setAttribute('aria-expanded', force);
      }
      $('settings').onclick = () => toggleSettings();
      $('close-panel').onclick = () => toggleSettings(false);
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
        $('pause').title = label + '（空格）';
      }
      function togglePause() {
        state.paused = !state.paused;
        syncPause();
      }
      syncPause();
      $('pause').onclick = togglePause;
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
      const viewKeys = ['wide', 'deck', 'room', 'bedsea', 'plan'];
      const textControl = target => !!target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])');
      document.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const key = e.key.toLowerCase();
        const walking = isIndoor() && walkKeys.has(e.code);
        if (textControl(e.target) && (e.target !== $('view-interior') || (!walking && key !== 'r'))) return;
        if (walking) {
          e.preventDefault();
          held.add(e.code);
          return;
        }
        if (e.repeat) return;
        if (e.code === 'Space' && !e.target.closest?.('button, a, [role="button"]')) {
          e.preventDefault();
          togglePause();
        }
        if (/^[1-5]$/.test(key)) setView(viewKeys[+key - 1]);
        if (key === 'r') {
          e.preventDefault();
          setView(state.view, true);
        }
        if (key === 'h') document.body.classList.toggle('clean');
        if (key === 'escape') toggleSettings(false);
        if (key === 'm') $('sound').click();
      });
      document.addEventListener('keyup', e => held.delete(e.code));
      document.addEventListener('focusin', e => { if (textControl(e.target)) held.clear(); });
      function clearInput() {
        held.clear();
        pointers.clear();
        pinchDistance = 0;
        finishDusk();
      }
      window.addEventListener('blur', clearInput);
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
      window.addEventListener('resize', () => {
        camera.aspect = innerWidth / Math.max(1, innerHeight);
        camera.updateProjectionMatrix();
        onResize();
      });
      return { setView, update };
    }
  };
})();
