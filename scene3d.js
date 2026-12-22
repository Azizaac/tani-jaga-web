import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

// Procedural canvas textures so soil, solar panels, and water look crafted rather than flat primitives.
function makeSoilTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c5439';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 2.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(48,34,20,0.28)' : 'rgba(138,112,82,0.25)';
    ctx.fillRect(x, y, r, r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeSolarTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#153459';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(175, 215, 255, 0.42)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 128; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 21.3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrassBundTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#536b3c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(98,125,62,0.35)' : 'rgba(65,52,35,0.24)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAGE_COLORS = {
  vegetatif: new THREE.Color('#47942b'),
  generatif: new THREE.Color('#6ea32b'),
  prapanen: new THREE.Color('#d1a332'),
};

export function createPaddy3DScene(container, onSelectPlot) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    container.innerHTML =
      '<div class="webgl-fallback">WebGL 3D tidak tersedia di perangkat ini. Panel inspeksi kanan dan kalkulator paket tetap dapat digunakan penuh.</div>';
    return {
      updateState() {},
      setCameraPreset() {},
      setPaused() {},
      resize() {},
      isFallback: true,
    };
  }

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth <= 768 || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const daySky = new THREE.Color('#d7eaf3');
  const nightSky = new THREE.Color('#162634');
  scene.background = daySky.clone();
  scene.fog = new THREE.FogExp2('#d7eaf3', 0.015);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 180);
  camera.position.set(0, 12.5, 16.5);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI * 0.46;
  controls.minDistance = 3.5;
  controls.maxDistance = 90;
  controls.target.set(0, 0.4, 0);

  // Lighting rig: warm Indonesian morning sun + paddy bounce hemisphere
  const hemiLight = new THREE.HemisphereLight('#f0f8ff', '#4b6641', 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#fff5e0', 1.65);
  sunLight.position.set(14, 22, 12);
  sunLight.castShadow = true;
  const shadowRes = isMobile ? 1024 : 2048;
  sunLight.shadow.mapSize.set(shadowRes, shadowRes);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 85;
  sunLight.shadow.camera.left = -36;
  sunLight.shadow.camera.right = 36;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight('#b7dcff', 0.35);
  rimLight.position.set(-14, 10, -12);
  scene.add(rimLight);

  // Shared materials & textures
  const soilTex = makeSoilTexture();
  const solarTex = makeSolarTexture();
  const bundTex = makeGrassBundTexture();

  const matGround = new THREE.MeshStandardMaterial({ color: '#8ea37a', roughness: 0.96, metalness: 0 });
  const matBund = new THREE.MeshStandardMaterial({ map: bundTex, roughness: 0.92, metalness: 0 });
  const matMud = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 0.88, metalness: 0.02 });
  const matPvcMain = new THREE.MeshStandardMaterial({ color: '#6b7d87', roughness: 0.45, metalness: 0.1 });
  const matPvcBranch = new THREE.MeshStandardMaterial({ color: '#8396a1', roughness: 0.45, metalness: 0.08 });
  const matBrass = new THREE.MeshStandardMaterial({ color: '#c89b3c', roughness: 0.32, metalness: 0.78 });
  const matActuator = new THREE.MeshStandardMaterial({ color: '#1b354f', roughness: 0.4, metalness: 0.2 });
  const matBypassRed = new THREE.MeshStandardMaterial({ color: '#c43a2b', roughness: 0.42, metalness: 0.1 });
  const matPole = new THREE.MeshStandardMaterial({ color: '#b4bec4', roughness: 0.4, metalness: 0.65 });
  const matBoxIp65 = new THREE.MeshStandardMaterial({ color: '#e6ebe8', roughness: 0.5, metalness: 0.05 });
  const matSolar = new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.25, metalness: 0.4 });
  const matSolarFrame = new THREE.MeshStandardMaterial({ color: '#cfd8dc', roughness: 0.35, metalness: 0.7 });
  const matTubeGlass = new THREE.MeshPhysicalMaterial({
    color: '#e5f5fa',
    transparent: true,
    opacity: 0.42,
    roughness: 0.15,
    metalness: 0,
    depthWrite: false,
  });
  const matWood = new THREE.MeshStandardMaterial({ color: '#6e4e32', roughness: 0.88 });
  const matRoof = new THREE.MeshStandardMaterial({ color: '#8c442b', roughness: 0.78 });
  const matTrailCam = new THREE.MeshStandardMaterial({ color: '#3b4a36', roughness: 0.65, metalness: 0.1 });

  // Surrounding distant rice-field valley floor + subtle horizon hills for depth
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), matGround);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  scene.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: '#789372', roughness: 1, metalness: 0 });
  [
    [-26, 2.8, -32, 18, 7],
    [-4, 4.0, -38, 24, 9],
    [22, 3.2, -34, 20, 8],
  ].forEach(([hx, hy, hz, rad, h]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), hillMat);
    hill.position.set(hx, hy - 0.5, hz);
    hill.scale.set(1.6, 1, 0.7);
    scene.add(hill);
  });

  // Subtle decorative irrigation canal along the front edge (wide enough for up to 10 plots)
  const canalBed = new THREE.Mesh(
    new THREE.BoxGeometry(64, 0.25, 1.8),
    new THREE.MeshStandardMaterial({ color: '#4f4638', roughness: 0.95 })
  );
  canalBed.position.set(0, -0.32, 4.9);
  scene.add(canalBed);

  const canalWater = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 1.5),
    new THREE.MeshStandardMaterial({ color: '#2b7a94', roughness: 0.18, metalness: 0.25 })
  );
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, -0.15, 4.9);
  scene.add(canalWater);

  // Dynamic world root rebuilt when scale (1 vs 5) changes
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const plotMeshes = new Map(); // plotId -> object refs for live state updates
  const pickTargets = []; // meshes for raycast click selection
  const flowDroplets = []; // animated blue water pulses along pipe
  let gatewayGroup = null;
  let trailCamGroup = null;
  let currentLayoutSig = null;
  let currentWorldHalfSpan = 14;
  let currentState = null;

  // Camera smooth target transition
  let camAnim = null;

  // Shared rice tuft geometry for InstancedMesh
  function buildRiceBladeGeometry() {
    const geo = new THREE.ConeGeometry(0.055, 0.72, 4, 1);
    geo.translate(0, 0.36, 0);
    return geo;
  }
  const sharedBladeGeo = buildRiceBladeGeometry();

  function buildPumpSaung(xPos, hasGateway) {
    const g = new THREE.Group();
    g.position.set(xPos, 0, 3.15);

    // Timber platform & posts
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.25, 1.8), matWood);
    base.position.y = 0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const postGeo = new THREE.BoxGeometry(0.11, 1.55, 0.11);
    [
      [-0.85, 0.9, -0.7],
      [0.85, 0.9, -0.7],
      [-0.85, 0.9, 0.7],
      [0.85, 0.9, 0.7],
    ].forEach(([px, py, pz]) => {
      const post = new THREE.Mesh(postGeo, matWood);
      post.position.set(px, py, pz);
      post.castShadow = true;
      g.add(post);
    });

    // Pitched saung roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.75, 4), matRoof);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 2.02, 0);
    roof.castShadow = true;
    g.add(roof);

    // Pump unit + intake pipe into canal
    const pump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.56, 14),
      new THREE.MeshStandardMaterial({ color: '#244d38', roughness: 0.45, metalness: 0.4 })
    );
    pump.rotation.z = Math.PI / 2;
    pump.position.set(0.15, 0.5, 0.2);
    pump.castShadow = true;
    g.add(pump);

    const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10), matPvcMain);
    intake.rotation.x = Math.PI / 2.4;
    intake.position.set(0.15, 0.2, 1.0);
    g.add(intake);

    // Screen Filter 2" T-body right at pipe outlet
    const filterBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.12, 0.46, 12),
      new THREE.MeshStandardMaterial({ color: '#1f2933', roughness: 0.5 })
    );
    filterBody.rotation.x = 0.5;
    filterBody.position.set(1.25, 0.34, 0);
    filterBody.castShadow = true;
    g.add(filterBody);

    // Brass Flow Sensor YF-B10 right after filter
    const flowSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.38, 14), matBrass);
    flowSensor.rotation.z = Math.PI / 2;
    flowSensor.position.set(1.75, 0.36, 0);
    flowSensor.castShadow = true;
    g.add(flowSensor);

    // Gateway 4G Solar 20Wp Mast (visible in Komunitas mode)
    const gw = new THREE.Group();
    gw.position.set(-1.35, 0, -0.3);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.1, 10), matPole);
    mast.position.y = 1.55;
    mast.castShadow = true;
    gw.add(mast);

    const gwBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.26), matBoxIp65);
    gwBox.position.set(0, 1.6, 0.14);
    gwBox.castShadow = true;
    gw.add(gwBox);

    // 20Wp larger solar panel on gateway
    const panel20 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 0.72), matSolarFrame);
    panel20.position.set(0, 2.55, 0);
    panel20.rotation.x = 0.34;
    panel20.castShadow = true;
    const face20 = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.64), matSolar);
    face20.rotation.x = -Math.PI / 2;
    face20.position.y = 0.028;
    panel20.add(face20);
    gw.add(panel20);

    // Omni 4G & LoRa antennas
    const antMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 });
    const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.7, 8), antMat);
    ant1.position.set(-0.18, 3.35, 0);
    const ant2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.55, 8), antMat);
    ant2.position.set(0.18, 3.28, 0);
    gw.add(ant1, ant2);

    gw.visible = hasGateway;
    gatewayGroup = gw;
    g.add(gw);

    worldGroup.add(g);
  }

  function buildPlotUnit(plot, xCenter, plotWidth, plotDepth) {
    const group = new THREE.Group();
    const zOffset = (4.9 - plotDepth) / 2; // Selaraskan semua tepi depan petak sejajar pipa induk z=3.15
    group.position.set(xCenter, 0, zOffset);

    // Outer raised earthen bund frame (pematang)
    const bundThick = 0.36;
    const bundH = 0.42;
    const bundOuter = new THREE.Mesh(new THREE.BoxGeometry(plotWidth, bundH, plotDepth), matBund);
    bundOuter.position.y = 0.02;
    bundOuter.receiveShadow = true;
    bundOuter.castShadow = true;
    group.add(bundOuter);

    // Recessed wet paddy bed (mud surface at y = 0.24)
    const innerW = plotWidth - bundThick * 2;
    const innerD = plotDepth - bundThick * 2;
    const mudBed = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.14, innerD), matMud);
    mudBed.position.y = 0.19;
    mudBed.receiveShadow = true;
    mudBed.userData.plotId = plot.id;
    group.add(mudBed);
    pickTargets.push(mudBed);

    // Selection highlight ring around bund top
    const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(plotWidth + 0.06, 0.08, plotDepth + 0.06));
    const selRing = new THREE.LineSegments(
      ringGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0 })
    );
    selRing.position.y = 0.28;
    group.add(selRing);

    // Dynamic paddy water sheet (rises above mud y=0.26 when >0 cm, drops underneath when <=0 cm)
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2287a8',
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.84,
    });
    const waterPlane = new THREE.Mesh(new THREE.BoxGeometry(innerW - 0.04, 0.06, innerD - 0.04), waterMat);
    waterPlane.position.y = 0.24;
    waterPlane.receiveShadow = true;
    waterPlane.userData.plotId = plot.id;
    group.add(waterPlane);
    pickTargets.push(waterPlane);

    // Instanced rice stalks scaled cleanly to plot dimensions (lighter count & shadow pass on mobile)
    const density = isMobile ? 0.65 : 1;
    const cols = Math.max(5, Math.min(14, Math.round(innerW * 3 * density)));
    const rows = Math.max(6, Math.min(14, Math.round(innerD * 2.5 * density)));
    const bladeMat = new THREE.MeshStandardMaterial({
      color: STAGE_COLORS[plot.stageId] || STAGE_COLORS.vegetatif,
      roughness: 0.78,
      metalness: 0,
    });
    const riceInst = new THREE.InstancedMesh(sharedBladeGeo, bladeMat, cols * rows * 2);
    riceInst.castShadow = !isMobile;
    riceInst.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const baseTransforms = [];
    let idx = 0;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const bx = -innerW / 2 + 0.28 + (c / Math.max(1, cols - 1)) * Math.max(0.2, innerW - 0.56);
        const bz = -innerD / 2 + 0.32 + (r / Math.max(1, rows - 1)) * Math.max(0.2, innerD - 0.64);
        for (let b = 0; b < 2; b++) {
          const ox = bx + (b === 0 ? -0.04 : 0.04) + (Math.random() - 0.5) * 0.05;
          const oz = bz + (Math.random() - 0.5) * 0.06;
          const rotZ = (b === 0 ? -0.14 : 0.14) + (Math.random() - 0.5) * 0.08;
          const rotX = (Math.random() - 0.5) * 0.16;
          const scaleY = 0.78 + Math.random() * 0.38;
          dummy.position.set(ox, 0.25, oz);
          dummy.rotation.set(rotX, Math.random() * Math.PI, rotZ);
          dummy.scale.set(1, scaleY, 1);
          dummy.updateMatrix();
          riceInst.setMatrixAt(idx, dummy.matrix);
          baseTransforms.push({ ox, oz, rotX, rotY: dummy.rotation.y, rotZ, scaleY, phase: ox * 0.9 + oz * 0.7 });
          idx++;
        }
      }
    }
    riceInst.instanceMatrix.needsUpdate = true;
    group.add(riceInst);

    const frontLocalZ = plotDepth / 2;
    const pipeLocalZ = 3.15 - zOffset;
    const branchLen = Math.max(0.95, pipeLocalZ - (frontLocalZ - 0.4));
    const branchX = -Math.min(0.45, plotWidth * 0.12);

    // Branch 1" PVC Pipe from front main 2" pipe into paddy plot
    const branchPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, branchLen, 10), matPvcBranch);
    branchPipe.rotation.x = Math.PI / 2;
    branchPipe.position.set(branchX, 0.36, pipeLocalZ - branchLen / 2);
    branchPipe.castShadow = true;
    group.add(branchPipe);

    // Tee connector on main pipe
    const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12), matPvcMain);
    tee.rotation.z = Math.PI / 2;
    tee.position.set(branchX, 0.36, pipeLocalZ);
    group.add(tee);

    // Brass Motorized Ball Valve 1" + Actuator Box + Status LED
    const valveLocalZ = pipeLocalZ - 0.4;
    const valveGroup = new THREE.Group();
    valveGroup.position.set(branchX, 0.36, valveLocalZ);
    const valveBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.26, 12), matBrass);
    valveBody.rotation.x = Math.PI / 2;
    valveGroup.add(valveBody);

    const actuator = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.2), matActuator);
    actuator.position.y = 0.16;
    actuator.castShadow = true;
    valveGroup.add(actuator);

    const valveLedMat = new THREE.MeshStandardMaterial({
      color: '#22c55e',
      emissive: '#14532d',
      emissiveIntensity: 0.7,
      roughness: 0.2,
    });
    const valveLed = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), valveLedMat);
    valveLed.position.y = 0.27;
    valveGroup.add(valveLed);
    group.add(valveGroup);

    // Parallel Manual Bypass PVC 1" + Red Stop Kran beside motorized valve
    const bypassPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), matPvcBranch);
    bypassPipe.rotation.x = Math.PI / 2;
    bypassPipe.position.set(branchX + 0.37, 0.36, valveLocalZ);
    group.add(bypassPipe);
    const stopKran = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), matBypassRed);
    stopKran.position.set(branchX + 0.37, 0.44, valveLocalZ);
    group.add(stopKran);

    // Water splash ring at branch pipe exit inside plot
    const splashMat = new THREE.MeshBasicMaterial({ color: '#67d4f6', transparent: true, opacity: 0 });
    const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.32, 20), splashMat);
    splashRing.rotation.x = -Math.PI / 2;
    splashRing.position.set(branchX, 0.31, frontLocalZ - 0.52);
    group.add(splashRing);

    // Transparent Cutaway AWD Observation Tube on front-right inside paddy
    const awdX = Math.max(0.55, innerW / 2 - 0.38);
    const awdZ = frontLocalZ - 0.72;
    const awdGroup = new THREE.Group();
    awdGroup.position.set(awdX, 0.24, awdZ);

    const awdOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.92, 16, 1, true), matTubeGlass);
    awdOuter.position.y = 0.24;
    awdGroup.add(awdOuter);

    const zeroRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.012, 8, 20),
      new THREE.MeshBasicMaterial({ color: '#5c3f21' })
    );
    zeroRing.rotation.x = Math.PI / 2;
    zeroRing.position.y = 0.12;
    awdGroup.add(zeroRing);

    const awdWaterCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.115, 1, 14),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.2, metalness: 0.1 })
    );
    awdWaterCol.position.y = 0.05;
    awdGroup.add(awdWaterCol);

    const awdCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.11, 16), matActuator);
    awdCap.position.y = 0.72;
    awdCap.castShadow = true;
    awdGroup.add(awdCap);
    group.add(awdGroup);

    // Solar IoT Node Pole on right bund corner
    const nodeX = plotWidth / 2 - 0.28;
    const nodeGroup = new THREE.Group();
    nodeGroup.position.set(nodeX, 0.22, frontLocalZ - 0.1);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.85, 10), matPole);
    pole.position.y = 0.92;
    pole.castShadow = true;
    nodeGroup.add(pole);

    const ipBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.18), matBoxIp65);
    ipBox.position.set(0, 1.18, 0.1);
    ipBox.castShadow = true;
    nodeGroup.add(ipBox);

    const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.46), matSolarFrame);
    solarPanel.position.set(0, 1.88, 0);
    solarPanel.rotation.x = 0.36;
    solarPanel.castShadow = true;
    const solarFace = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), matSolar);
    solarFace.rotation.x = -Math.PI / 2;
    solarFace.position.y = 0.023;
    solarPanel.add(solarFace);
    nodeGroup.add(solarPanel);

    const pirShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 10), matPvcBranch);
    pirShroud.rotation.x = Math.PI / 3;
    pirShroud.position.set(0, 0.75, -0.08);
    nodeGroup.add(pirShroud);
    group.add(nodeGroup);

    // Pest Radar Alert Ring
    const pestRingMat = new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    const pestRing = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.52, 28), pestRingMat);
    pestRing.rotation.x = -Math.PI / 2;
    pestRing.position.set(awdX, 0.45, awdZ + 0.2);
    group.add(pestRing);

    worldGroup.add(group);

    plotMeshes.set(plot.id, {
      group,
      xCenter,
      branchWorldX: xCenter + branchX,
      awdWorldX: xCenter + awdX,
      awdWorldZ: zOffset + awdZ,
      waterPlane,
      waterMat,
      riceInst,
      bladeMat,
      baseTransforms,
      valveLedMat,
      splashRing,
      splashMat,
      awdWaterCol,
      selRing,
      pestRing,
      pestRingMat,
    });
  }

  function layoutSignature(state) {
    return state.scale + '|' + state.plots.map((p) => p.id + ':' + (p.widthM || 20) + 'x' + (p.lengthM || 100)).join(',');
  }

  const sharedMats = new Set([
    matGround, matBund, matMud, matPvcMain, matPvcBranch, matBrass, matActuator,
    matBypassRed, matPole, matBoxIp65, matSolar, matSolarFrame, matTubeGlass,
    matWood, matRoof, matTrailCam,
  ]);

  function disposeWorldResources() {
    worldGroup.traverse((obj) => {
      if (obj.geometry && obj.geometry !== sharedBladeGeo) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!sharedMats.has(m)) m.dispose();
        });
      }
    });
  }

  function rebuildWorld(state) {
    disposeWorldResources();
    while (worldGroup.children.length) {
      worldGroup.remove(worldGroup.children[0]);
    }
    plotMeshes.clear();
    pickTargets.length = 0;
    flowDroplets.length = 0;
    gatewayGroup = null;
    trailCamGroup = null;

    const plots = state.plots;
    const gap = 0.35;
    const dims = plots.map((p) => ({
      w: Math.max(2.6, Math.min(6.4, (p.widthM || 20) * 0.165)),
      d: Math.max(3.2, Math.min(6.2, (p.lengthM || 100) * 0.048)),
    }));
    const totalW = dims.reduce((s, x) => s + x.w, 0) + Math.max(0, plots.length - 1) * gap;
    let cursorX = -totalW / 2;
    const centers = dims.map((dim) => {
      const cx = cursorX + dim.w / 2;
      cursorX += dim.w + gap;
      return cx;
    });

    // Pump house saung at left end of main pipe
    const saungX = -totalW / 2 - 2.35;
    buildPumpSaung(saungX, state.scale === 'komunitas');

    // Continuous 2" PVC Main Pipe from pump outlet across all plots
    const pipeStartX = saungX + 1.1;
    const pipeEndX = totalW / 2 + 0.4;
    const mainLen = pipeEndX - pipeStartX;
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, mainLen, 14), matPvcMain);
    mainPipe.rotation.z = Math.PI / 2;
    mainPipe.position.set((pipeStartX + pipeEndX) / 2, 0.36, 3.15);
    mainPipe.castShadow = true;
    worldGroup.add(mainPipe);

    plots.forEach((plot, i) => {
      buildPlotUnit(plot, centers[i], dims[i].w, dims[i].d);
    });

    // Pro Tier Trail Camera on far-right bund corner
    const tcGroup = new THREE.Group();
    tcGroup.position.set(totalW / 2 + 1.1, 0, 2.15);
    const tcStake = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.35, 8), matWood);
    tcStake.position.y = 0.68;
    tcStake.castShadow = true;
    tcGroup.add(tcStake);
    const tcBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.16), matTrailCam);
    tcBody.position.set(0, 1.18, 0);
    tcBody.rotation.y = -0.5;
    tcBody.castShadow = true;
    const tcLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.05, 12),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.6 })
    );
    tcLens.rotation.x = Math.PI / 2;
    tcLens.position.set(0, 0.04, -0.09);
    tcBody.add(tcLens);
    tcGroup.add(tcBody);
    tcGroup.visible = state.sensorTier === 'pro';
    trailCamGroup = tcGroup;
    worldGroup.add(tcGroup);

    const dropGeo = new THREE.SphereGeometry(0.095, 10, 10);
    const dropMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      m.userData = { phase: i / 14, pipeStartX };
      worldGroup.add(m);
      flowDroplets.push(m);
    }

    currentWorldHalfSpan = totalW / 2 + 4.4;
    currentLayoutSig = layoutSignature(state);
    setCameraPreset('overview', state);
  }

  function updateState(state) {
    currentState = state;
    if (currentLayoutSig !== layoutSignature(state)) {
      rebuildWorld(state);
    }

    if (gatewayGroup) gatewayGroup.visible = state.scale === 'komunitas';
    if (trailCamGroup) trailCamGroup.visible = state.sensorTier === 'pro';

    // Check if any plot is in night rat-trigger mode -> shift lighting to dusk/night gently
    const activePlot = state.plots.find((p) => p.id === state.activePlotId) || state.plots[0];
    const isNight = activePlot && activePlot.pestSignals && activePlot.pestSignals.timeOfDay === 'malam';
    scene.background.copy(isNight ? nightSky : daySky);
    scene.fog.color.copy(isNight ? nightSky : daySky);
    sunLight.intensity = isNight ? 0.55 : 1.65;
    hemiLight.intensity = isNight ? 0.45 : 0.95;

    state.plots.forEach((plot) => {
      const refs = plotMeshes.get(plot.id);
      if (!refs) return;

      // Selection outline
      refs.selRing.material.opacity = plot.id === state.activePlotId ? 0.95 : 0;

      // Crop color by growth stage
      refs.bladeMat.color.copy(STAGE_COLORS[plot.stageId] || STAGE_COLORS.vegetatif);

      // Surface paddy water plane height: visible above mud (y=0.27..0.38) when > 0 cm
      if (plot.paddyWaterCm > 0) {
        refs.waterPlane.visible = true;
        refs.waterPlane.position.y = 0.25 + Math.min(0.14, (plot.paddyWaterCm / 10) * 0.14);
      } else if (plot.paddyWaterCm === 0) {
        refs.waterPlane.visible = true;
        refs.waterPlane.position.y = 0.242; // macak-macak tepat di permukaan lumpur
      } else {
        refs.waterPlane.visible = false; // air surut ke bawah permukaan tanah
      }

      // Inner AWD observation tube water column (maps -20 cm .. +10 cm to height 0.04 .. 0.62)
      const norm = Math.max(0.05, Math.min(1, (plot.paddyWaterCm + 20) / 30));
      const colH = 0.05 + norm * 0.58;
      refs.awdWaterCol.scale.y = colH;
      refs.awdWaterCol.position.y = -0.2 + colH / 2;

      // Valve LED state
      if (plot.pipeLeakDetected || (plot.valveOpen && plot.flowRateLpm < 2)) {
        refs.valveLedMat.color.set('#f87171');
        refs.valveLedMat.emissive.set('#b91c1c');
      } else if (plot.valveOpen) {
        refs.valveLedMat.color.set('#38bdf8');
        refs.valveLedMat.emissive.set('#0284c7');
      } else {
        refs.valveLedMat.color.set('#4ade80');
        refs.valveLedMat.emissive.set('#14532d');
      }

      // Pest spatial radar ring
      const hasPestAlert =
        (plot.pestSignals.timeOfDay === 'malam' && plot.pestSignals.pirTriggered && plot.pestSignals.acousticTriggered) ||
        (plot.pestSignals.timeOfDay === 'siang' && plot.pestSignals.acousticTriggered) ||
        plot.farmerReports.length > 0;
      refs.pestRing.userData.active = hasPestAlert;
      if (!hasPestAlert) {
        refs.pestRingMat.opacity = 0;
      } else {
        const isBird = plot.pestSignals.timeOfDay === 'siang' && plot.pestSignals.acousticTriggered;
        refs.pestRing.position.y = isBird ? 1.25 : 0.46; // Canopy height for birds, bund ground for rats
        refs.pestRingMat.color.set(isNight ? '#ef4444' : '#f59e0b');
      }
    });
  }

  function setCameraPreset(preset, stateOverride) {
    const st = stateOverride || currentState;
    if (!st) return;
    const active = st.plots.find((p) => p.id === st.activePlotId) || st.plots[0];
    const refs = plotMeshes.get(active.id);
    const ax = refs ? refs.xCenter : 0;

    let toPos = new THREE.Vector3(0, 12.5, 16.5);
    let toTarget = new THREE.Vector3(0, 0.4, 0.5);

    if (preset === 'overview') {
      const count = st.plots.length;
      const aspect = Math.max(0.7, camera.aspect || 1);
      const halfSpan = Math.max(5.2, currentWorldHalfSpan);
      const fovRad = (camera.fov * Math.PI) / 180;
      const fitDist = Math.max(10.5, halfSpan / (Math.tan(fovRad / 2) * aspect) + 3.2);
      const height = count === 1 ? 6.4 : Math.min(28, fitDist * 0.44);
      const centerX = -1.0;
      toPos.set(centerX + (count === 1 ? 1.8 : 0.4), height, fitDist);
      toTarget.set(centerX, 0.4, 0.6);
    } else if (preset === 'focus') {
      toPos.set(ax + 2.8, 5.2, 6.8);
      toTarget.set(ax, 0.5, 0.5);
    } else if (preset === 'valve') {
      const bx = refs ? refs.branchWorldX : ax;
      toPos.set(bx + 1.4, 2.3, 5.4);
      toTarget.set(bx, 0.45, 2.75);
    } else if (preset === 'awd') {
      const awx = refs ? refs.awdWorldX : ax + 1.15;
      const awz = refs ? refs.awdWorldZ : 1.65;
      toPos.set(awx + 1.8, 2.1, awz + 2.0);
      toTarget.set(awx, 0.55, awz);
    }

    if (reducedMotion) {
      camera.position.copy(toPos);
      controls.target.copy(toTarget);
      controls.update();
      return;
    }

    camAnim = {
      fromPos: camera.position.clone(),
      toPos,
      fromTarget: controls.target.clone(),
      toTarget,
      t: 0,
    };
  }

  // Click raycasting on 3D plots
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downPos = { x: 0, y: 0 };

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
    if (dist > 6) return; // drag orbit, not click
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0 && hits[0].object.userData.plotId) {
      onSelectPlot(hits[0].object.userData.plotId);
    }
  });

  function resize() {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 480;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  // Render loop with tab/view pause & mobile sway throttling
  const clock = new THREE.Clock();
  const swayDummy = new THREE.Object3D();
  let isPaused = false;
  let rafId = null;
  let frameCount = 0;

  function renderOnce() {
    controls.update();
    renderer.render(scene, camera);
  }

  function animate() {
    rafId = null;
    if (isPaused || document.hidden) return;
    rafId = requestAnimationFrame(animate);
    frameCount++;

    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.getElapsedTime();

    if (camAnim) {
      camAnim.t = Math.min(1, camAnim.t + dt * 2.4);
      const ease = 1 - Math.pow(1 - camAnim.t, 3);
      camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, ease);
      controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, ease);
      if (camAnim.t >= 1) camAnim = null;
    }

    if (currentState && !reducedMotion) {
      const windAmp = Math.min(0.18, (currentState.weather.windKmh || 8) * 0.0045);
      const updateSway = !isMobile || frameCount % 2 === 0;

      const activeFlowPlot = currentState.plots.find((p) => p.valveOpen && p.flowRateLpm >= 2);
      const activeFlowRefs = activeFlowPlot ? plotMeshes.get(activeFlowPlot.id) : null;

      currentState.plots.forEach((plot) => {
        const refs = plotMeshes.get(plot.id);
        if (!refs) return;

        if (updateSway) {
          const bt = refs.baseTransforms;
          for (let i = 0; i < bt.length; i++) {
            const item = bt[i];
            swayDummy.position.set(item.ox, 0.25, item.oz);
            swayDummy.rotation.set(
              item.rotX + Math.sin(elapsed * 2.1 + item.phase) * windAmp,
              item.rotY,
              item.rotZ + Math.cos(elapsed * 1.7 + item.phase) * windAmp * 0.7
            );
            swayDummy.scale.set(1, item.scaleY, 1);
            swayDummy.updateMatrix();
            refs.riceInst.setMatrixAt(i, swayDummy.matrix);
          }
          refs.riceInst.instanceMatrix.needsUpdate = true;
        }

        if (plot.valveOpen && plot.flowRateLpm >= 2) {
          const s = 0.7 + ((elapsed * 1.8) % 1) * 1.5;
          refs.splashRing.scale.set(s, s, 1);
          refs.splashMat.opacity = Math.max(0, 0.85 * (1 - ((elapsed * 1.8) % 1)));
        } else {
          refs.splashMat.opacity = 0;
        }

        if (refs.pestRing.userData.active) {
          const p = (elapsed * 1.15) % 1;
          const sc = 0.8 + p * 2.6;
          refs.pestRing.scale.set(sc, sc, 1);
          refs.pestRingMat.opacity = 0.85 * (1 - p);
        }
      });

      flowDroplets.forEach((drop) => {
        if (!activeFlowRefs) {
          drop.visible = false;
          return;
        }
        drop.visible = true;
        const startX = drop.userData.pipeStartX;
        const branchX = activeFlowRefs.branchWorldX;
        const p = (drop.userData.phase + elapsed * 0.45) % 1;
        if (p < 0.78) {
          const u = p / 0.78;
          drop.position.set(startX + (branchX - startX) * u, 0.42, 3.15);
        } else {
          const v = (p - 0.78) / 0.22;
          drop.position.set(branchX, 0.42 - v * 0.08, 3.15 - v * 1.25);
        }
      });
    }

    renderOnce();
  }

  function startLoop() {
    if (!isPaused && !document.hidden && rafId === null) {
      clock.getDelta();
      animate();
    }
  }

  function setPaused(paused) {
    isPaused = Boolean(paused);
    if (isPaused && rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!isPaused) {
      startLoop();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    } else {
      startLoop();
    }
  });

  startLoop();

  return {
    updateState,
    setCameraPreset,
    setPaused,
    resize,
    isFallback: false,
  };
}
