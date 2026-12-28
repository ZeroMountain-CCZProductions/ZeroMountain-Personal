import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

(function () {
  const root = document.getElementById('zVrm');
  if (!root) return;

  const canvas = document.getElementById('zVrmCanvas');
  const loaderEl = document.getElementById('zVrmLoader');
  const barEl = document.getElementById('zVrmLoadBar');
  const percentEl = document.getElementById('zVrmPercent');
  const indexEl = document.getElementById('zVrmIndex');
  const poster = document.getElementById('zVrmPoster');
  const dots = Array.from(root.querySelectorAll('.z-vrm-dots i'));
  const actionLabels = [
    'ZeroMountain 的 3D 自设：静候，轻轻呼吸，目光跟随你。',
    'ZeroMountain 的 3D 自设：抬手挥手。',
    'ZeroMountain 的 3D 自设：抬手扶着帽檐，向你致意。',
    'ZeroMountain 的 3D 自设：向你鞠躬。',
  ];
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const ACTION_COUNT = 4;

  function fail(reason) {
    root.classList.remove('is-loading');
    root.removeAttribute('aria-busy');
    root.classList.add('is-fallback');
    if (poster) poster.alt = 'ZeroMountain 的自设 3D 模型';
    if (reason && window.console) console.warn('3D self-design unavailable:', reason);
  }

  if (!canvas) {
    fail('missing canvas');
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch (error) {
    fail(error);
    return;
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

  scene.add(new THREE.HemisphereLight(0xfff7e8, 0x594632, 2.05));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
  keyLight.position.set(1.7, 2.4, 2.8);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xffc88d, 2.0);
  rimLight.position.set(-2.4, 1.8, -1.6);
  scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xffdfc2, 0.9);
  fillLight.position.set(-1.0, 1.3, 2.2);
  scene.add(fillLight);

  /* ---------------------------------- pose ---------------------------------- */
  const BONE_NAMES = [
    'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm',
    'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
  ];
  const BASE_POSE = {
    leftShoulder: [0, 0, 5],
    rightShoulder: [0, 0, -5],
    leftUpperArm: [0, 0, 68],
    rightUpperArm: [0, 0, -68],
    leftLowerArm: [0, 0, 14],
    rightLowerArm: [0, 0, -14],
  };
  const bones = {};
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const targetQuat = new THREE.Quaternion();

  let vrm = null;
  let currentAction = -1;
  let time = 0;
  let lastTime = 0;
  let rafId = 0;
  let inView = false;
  let ready = false;

  let lookX = 0;
  let lookY = 0;
  let lookTargetX = 0;
  let lookTargetY = 0;

  let nextBlink = 1.8 + Math.random() * 2.8;
  let blinkStart = -1;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  /* ------------------------------- scrolling ------------------------------- */
  function readAction() {
    const rect = root.getBoundingClientRect();
    const span = root.offsetHeight - window.innerHeight;
    if (span <= 0) return 0;
    const progress = clamp(-rect.top / span, 0, 1);
    return Math.min(ACTION_COUNT - 1, Math.floor(progress * ACTION_COUNT));
  }

  function setHud(action) {
    if (indexEl) indexEl.textContent = pad2(action + 1);
    dots.forEach(function (dot, i) {
      dot.classList.toggle('is-active', i === action);
      dot.classList.toggle('is-done', i < action);
    });
    root.setAttribute('data-action', String(action));
    if (canvas) canvas.setAttribute('aria-label', actionLabels[action]);
  }

  function updateAction() {
    const next = readAction();
    if (next !== currentAction) {
      currentAction = next;
      setHud(currentAction);
    }
  }

  /* -------------------------------- animation ------------------------------- */
  function updateBlink(delta) {
    if (reduceMotion) return 0;
    nextBlink -= delta;
    if (blinkStart < 0 && nextBlink <= 0) {
      blinkStart = time;
      nextBlink = 2.6 + Math.random() * 3.6;
    }
    if (blinkStart < 0) return 0;
    const u = (time - blinkStart) / 0.155;
    if (u >= 1) {
      blinkStart = -1;
      return 0;
    }
    return Math.sin(Math.PI * u);
  }

  function addAngle(target, name, axis, amount) {
    if (!target[name]) target[name] = [0, 0, 0];
    target[name][axis] += amount;
  }

  function composePose(action) {
    const target = {};
    BONE_NAMES.forEach(function (name) {
      const base = BASE_POSE[name];
      target[name] = base ? [base[0], base[1], base[2]] : [0, 0, 0];
    });

    const breathe = reduceMotion ? 0 : Math.sin(time * 1.38);
    const sway = reduceMotion ? 0 : Math.sin(time * 0.58);
    const armSwing = reduceMotion ? 0 : Math.sin(time * 0.81);

    addAngle(target, 'hips', 1, sway * 1.25);
    addAngle(target, 'spine', 0, breathe * 0.55);
    addAngle(target, 'chest', 0, breathe * 1.05);
    addAngle(target, 'leftUpperArm', 2, armSwing * 1.1);
    addAngle(target, 'rightUpperArm', 2, -Math.sin(time * 0.81 + 0.7) * 1.1);
    addAngle(target, 'head', 0, reduceMotion ? 0 : Math.sin(time * 0.92) * 0.55);

    if (action === 0) {
      // 静候：头与视线轻轻跟随鼠标（只在精细指针设备上更新 look 值）
      addAngle(target, 'neck', 1, lookX * 5.5);
      addAngle(target, 'neck', 0, lookY * 2.4);
      addAngle(target, 'head', 1, lookX * 11.5);
      addAngle(target, 'head', 0, lookY * 5.2);
    } else if (action === 1) {
      // 挥手：抬起右手（角色左手；屏幕右侧），上下轻轻挥动
      const wave = reduceMotion ? 0 : Math.sin(time * 6.2);
      target.leftShoulder = [0, 0, 7];
      target.leftUpperArm = [-4, -16, -57 - wave * 4.2];
      target.leftLowerArm = [0, 0, 69 + wave * 15.5];
      target.leftHand = [0, 0, wave * 5];
      target.head[1] += 4;
      target.head[2] -= 2.2;
      addAngle(target, 'chest', 2, -2.0);
      addAngle(target, 'neck', 1, lookX * 3.0);
      addAngle(target, 'head', 1, lookX * 5.0);
      addAngle(target, 'head', 0, lookY * 2.2);
    } else if (action === 2) {
      // 扶帽致意
      target.leftShoulder = [0, 0, 6];
      target.leftUpperArm = [-2, -6, -39];
      target.leftLowerArm = [0, 0, -146];
      target.head[0] -= 1.8;
      target.head[2] += 1.8;
    } else if (action === 3) {
      // 躬身
      target.hips = [-4, 0, 0];
      target.spine = [-12, 0, 0];
      target.chest = [-10, 0, 0];
      target.upperChest = [-4, 0, 0];
      target.neck = [-8, 0, 0];
      target.head = [-5, 0, 0];
      target.leftUpperArm = [0, 0, 71];
      target.rightUpperArm = [0, 0, -71];
    }
    return target;
  }

  function applyPose(delta, snap) {
    if (!vrm) return;
    const target = composePose(currentAction);
    BONE_NAMES.forEach(function (name) {
      const bone = bones[name];
      if (!bone) return;
      const value = target[name] || [0, 0, 0];
      euler.set(
        THREE.MathUtils.degToRad(value[0]),
        THREE.MathUtils.degToRad(value[1]),
        THREE.MathUtils.degToRad(value[2]),
        'YXZ',
      );
      targetQuat.setFromEuler(euler);
      if (snap || reduceMotion || !delta) {
        bone.quaternion.copy(targetQuat);
      } else {
        bone.quaternion.slerp(targetQuat, 1 - Math.exp(-delta * 5.2));
      }
    });

    const manager = vrm.expressionManager;
    if (manager) {
      manager.resetValues();
      const blink = updateBlink(delta || 0);
      if (currentAction === 1) {
        manager.setValue('happy', 0.78);
      } else if (currentAction === 2) {
        manager.setValue('happy', 0.32);
      }
      if (blink > 0 && currentAction !== 1) manager.setValue('blink', blink);
    }
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(28 * 0.5));
    const shortViewport = window.innerHeight < 760;
    const distForHeight = (shortViewport ? 3.25 : 2.62) / (2 * halfTan);
    const distForWidth = 1.35 / (camera.aspect * 2 * halfTan);
    const centerY = camera.aspect < 0.8 ? 1.14 : 1.08;
    camera.position.set(0, centerY, Math.max(distForHeight, distForWidth));
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    rafId = 0;
    if (!ready || !inView || document.hidden) return;
    rafId = window.requestAnimationFrame(frame);
    const delta = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
    lastTime = now;
    time += reduceMotion ? 0 : delta;

    lookX += (lookTargetX - lookX) * (1 - Math.exp(-delta * 5));
    lookY += (lookTargetY - lookY) * (1 - Math.exp(-delta * 5));

    updateAction();
    applyPose(delta, false);
    vrm.update(delta);
    renderer.render(scene, camera);
  }

  function start() {
    if (!ready || rafId || document.hidden) return;
    lastTime = performance.now();
    rafId = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  /* --------------------------------- pointer -------------------------------- */
  window.addEventListener('pointermove', function (event) {
    if (reduceMotion) return;
    if (event.pointerType && event.pointerType !== 'mouse') return;
    const x = clamp((event.clientX / window.innerWidth) * 2 - 1, -1, 1);
    const y = clamp(1 - (event.clientY / window.innerHeight) * 2, -1, 1);
    lookTargetX = x;
    lookTargetY = y;
  }, { passive: true });
  document.addEventListener('pointerleave', function () {
    lookTargetX = 0;
    lookTargetY = 0;
  });
  window.addEventListener('blur', function () {
    lookTargetX = 0;
    lookTargetY = 0;
  });

  /* ---------------------------------- load ---------------------------------- */
  root.classList.add('is-loading');
  root.setAttribute('aria-busy', 'true');
  if (barEl) barEl.style.transform = 'scaleX(0)';
  if (percentEl) percentEl.textContent = '0';

  const loader = new GLTFLoader();
  loader.register(function (parser) {
    return new VRMLoaderPlugin(parser);
  });

  loader.load(
    'assets/vrm/ZeroMountain.vrm',
    function (gltf) {
      vrm = gltf.userData.vrm;
      if (!vrm) {
        fail('missing VRM data');
        return;
      }
      VRMUtils.rotateVRM0(vrm);
      vrm.scene.traverse(function (object) {
        if (object.isMesh) object.frustumCulled = false;
      });

      BONE_NAMES.forEach(function (name) {
        const bone = vrm.humanoid.getNormalizedBoneNode(name);
        if (bone) bones[name] = bone;
      });

      scene.add(vrm.scene);
      resize();

      currentAction = readAction();
      setHud(currentAction);
      time = 0;
      applyPose(0, true);
      vrm.update(0);
      renderer.render(scene, camera);

      ready = true;
      if (barEl) barEl.style.transform = 'scaleX(1)';
      if (percentEl) percentEl.textContent = '100';
      root.classList.remove('is-loading');
      root.removeAttribute('aria-busy');
      root.classList.add('is-ready');

      if ('IntersectionObserver' in window) {
        const watcher = new IntersectionObserver(function (entries) {
          inView = entries.some(function (entry) { return entry.isIntersecting; });
          if (inView) start();
          else stop();
        }, { threshold: 0.01 });
        watcher.observe(root);
      } else {
        inView = true;
        start();
      }
      start();
    },
    function (event) {
      if (!event || !event.total) return;
      const ratio = clamp(event.loaded / event.total, 0, 1);
      if (barEl) barEl.style.transform = 'scaleX(' + ratio.toFixed(3) + ')';
      if (percentEl) percentEl.textContent = String(Math.round(ratio * 100));
      root.classList.add('is-loading');
    },
    function (error) {
      fail(error);
    },
  );

  window.addEventListener('resize', function () {
    resize();
  }, { passive: true });

  if ('ResizeObserver' in window) {
    new ResizeObserver(function () {
      if (ready) resize();
    }).observe(canvas);
  }

  window.addEventListener('scroll', function () {
    if (ready) updateAction();
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (inView) start();
  });
})();
