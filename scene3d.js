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

function makeValleyPatchworkTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8aa177';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle neighboring rice paddy patchwork so the 1 ha cluster sits naturally in a real valley
  const patches = [
    [0, 0, 170, 240, '#859c72'],
    [174, 0, 165, 240, '#90a67c'],
    [343, 0, 169, 240, '#7f966d'],
    [0, 246, 210, 266, '#8da479'],
    [214, 246, 145, 266, '#829a70'],
    [363, 246, 149, 266, '#92a87e'],
  ];
  patches.forEach(([x, y, w, h, col]) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  });
  ctx.strokeStyle = 'rgba(92, 108, 72, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 508);
  ctx.beginPath();
  ctx.moveTo(0, 243);
  ctx.lineTo(512, 243);
  ctx.moveTo(172, 0);
  ctx.lineTo(172, 243);
  ctx.moveTo(341, 0);
  ctx.lineTo(341, 243);
  ctx.moveTo(212, 243);
  ctx.lineTo(212, 512);
  ctx.moveTo(361, 243);
  ctx.lineTo(361, 512);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAGE_VISUALS = {
  awaltanam: { color: new THREE.Color('#65b83b'), heightScale: 0.46 },
  vegetatif: { color: new THREE.Color('#47942b'), heightScale: 0.85 },
  pembungaan: { color: new THREE.Color('#35822b'), heightScale: 1.05 },
  generatif: { color: new THREE.Color('#80a828'), heightScale: 1.12 },
  prapanen: { color: new THREE.Color('#d1a332'), heightScale: 1.14 },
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
  const valleyTex = makeValleyPatchworkTexture();

  const matGround = new THREE.MeshStandardMaterial({ map: valleyTex, roughness: 0.96, metalness: 0 });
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
  const matSoilProbe = new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.35, metalness: 0.3 });
  const matMetalProbe = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.85 });

  // Surrounding distant rice-field valley floor + subtle horizon hills for depth
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), matGround);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  scene.add(ground);

  const hillMat = new THREE.MeshStandardMaterial({ color: '#789372', roughness: 1, metalness: 0 });
  [
    [-34, 3.2, -46, 22, 8],
    [-4, 4.6, -54, 30, 11],
    [30, 3.6, -48, 25, 9],
  ].forEach(([hx, hy, hz, rad, h]) => {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), hillMat);
    hill.position.set(hx, hy - 0.5, hz);
    hill.scale.set(1.7, 1, 0.7);
    scene.add(hill);
  });

  // Dynamic irrigation canal positioned cleanly along front edge of active cluster
  const canalGroup = new THREE.Group();
  const canalBed = new THREE.Mesh(
    new THREE.BoxGeometry(110, 0.25, 1.8),
    new THREE.MeshStandardMaterial({ color: '#4f4638', roughness: 0.95 })
  );
  canalBed.position.set(0, -0.32, 0);
  canalGroup.add(canalBed);

  const canalWater = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 1.5),
    new THREE.MeshStandardMaterial({ color: '#2b7a94', roughness: 0.18, metalness: 0.25 })
  );
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(0, -0.15, 0);
  canalGroup.add(canalWater);
  scene.add(canalGroup);

  // Dynamic world root rebuilt when scale or plot dimensions change
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const plotMeshes = new Map(); // plotId -> object refs for live state updates
  const pickTargets = []; // meshes for raycast click selection
  const flowDroplets = []; // animated blue water pulses along pipe
  let gatewayGroup = null;
  let currentLayoutSig = null;
  let currentWorldHalfSpan = 14;
  let currentMaxDepth = 14;
  let currentPipeZ = 7.55;
  let currentFrontEdgeZ = 7.0;
  let currentState = null;

  // Camera smooth target transition
  let camAnim = null;

  // Shared rice blade geometry for InstancedMesh
  function buildRiceBladeGeometry() {
    const geo = new THREE.ConeGeometry(0.055, 0.72, 4, 1);
    geo.translate(0, 0.36, 0);
    return geo;
  }
  const sharedBladeGeo = buildRiceBladeGeometry();

  function buildPumpSaung(xPos, pipeZ, hasGateway) {
    const g = new THREE.Group();
    g.position.set(xPos, 0, pipeZ);
    g.scale.setScalar(0.8);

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

  function buildPlotUnit(plot, xCenter, plotWidth, plotDepth, frontEdgeZ, pipeZ) {
    const group = new THREE.Group();
    const zOffset = frontEdgeZ - plotDepth / 2; // Semua tepi depan petak sejajar saluran & pipa induk!
    group.position.set(xCenter, 0, zOffset);

    // Outer raised earthen bund frame (pematang)
    const bundThick = 0.26;
    const bundH = 0.36;
    const bundOuter = new THREE.Mesh(new THREE.BoxGeometry(plotWidth, bundH, plotDepth), matBund);
    bundOuter.position.y = 0.02;
    bundOuter.receiveShadow = true;
    bundOuter.castShadow = true;
    group.add(bundOuter);

    // Recessed wet paddy bed (mud surface at y = 0.22)
    const innerW = Math.max(0.8, plotWidth - bundThick * 2);
    const innerD = Math.max(1.2, plotDepth - bundThick * 2);
    const mudBed = new THREE.Mesh(new THREE.BoxGeometry(innerW, 0.14, innerD), matMud);
    mudBed.position.y = 0.17;
    mudBed.receiveShadow = true;
    mudBed.userData.plotId = plot.id;
    group.add(mudBed);
    pickTargets.push(mudBed);

    // Selection highlight ring around bund top
    const ringGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(plotWidth + 0.08, 0.1, plotDepth + 0.08));
    const selRing = new THREE.LineSegments(
      ringGeo,
      new THREE.LineBasicMaterial({ color: '#0284c7', transparent: true, opacity: 0 })
    );
    selRing.position.y = 0.25;
    group.add(selRing);

    // Dynamic paddy water sheet (rises/falls with AWD water level)
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#2287a8',
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.84,
    });
    const waterPlane = new THREE.Mesh(new THREE.BoxGeometry(innerW - 0.04, 0.06, innerD - 0.04), waterMat);
    waterPlane.position.y = 0.22;
    waterPlane.receiveShadow = true;
    waterPlane.userData.plotId = plot.id;
    group.add(waterPlane);
    pickTargets.push(waterPlane);

    // Instanced rice stalks scaled evenly across true 1:1 metric plot area
    const density = isMobile ? 0.65 : 1;
    const cols = Math.max(4, Math.min(14, Math.round(innerW * 2.4 * density)));
    const rows = Math.max(8, Math.min(26, Math.round(innerD * 1.9 * density)));
    const vis = STAGE_VISUALS[plot.stageId] || STAGE_VISUALS.vegetatif;
    const bladeMat = new THREE.MeshStandardMaterial({
      color: vis.color.clone(),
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
        const bx = -innerW / 2 + 0.3 + (c / Math.max(1, cols - 1)) * Math.max(0.2, innerW - 0.6);
        const bz = -innerD / 2 + 0.32 + (r / Math.max(1, rows - 1)) * Math.max(0.2, innerD - 0.64);
        for (let b = 0; b < 2; b++) {
          const ox = bx + (b === 0 ? -0.04 : 0.04) + (Math.random() - 0.5) * 0.05;
          const oz = bz + (Math.random() - 0.5) * 0.06;
          const rotZ = (b === 0 ? -0.14 : 0.14) + (Math.random() - 0.5) * 0.08;
          const rotX = (Math.random() - 0.5) * 0.16;
          const scaleY = (0.82 + Math.random() * 0.28) * vis.heightScale;
          dummy.position.set(ox, 0.25, oz);
          dummy.rotation.set(rotX, Math.random() * Math.PI, rotZ);
          dummy.scale.set(1, scaleY, 1);
          dummy.updateMatrix();
          riceInst.setMatrixAt(idx, dummy.matrix);
          baseTransforms.push({ ox, oy: 0.25, oz, rotX, rotY: dummy.rotation.y, rotZ, scaleY, phase: ox * 0.9 + oz * 0.7 });
          idx++;
        }
      }
    }
    riceInst.instanceMatrix.needsUpdate = true;
    group.add(riceInst);

    // Branch 1" PVC Pipe(s), Motorized Valve(s), AWD Tube(s), Solar Node(s) & Soil Probe(s) scaled by plot area!
    const hw = plot.hw || { nodes: 1, soilProbes: 1, waterTubes: 1, valves: 1 };
    const nodeCount = Math.min(3, hw.nodes || 1);
    const soilCount = Math.min(4, hw.soilProbes || 1);
    const frontLocalZ = plotDepth / 2;
    const pipeLocalZ = pipeZ - zOffset;
    const branchLen = Math.max(0.85, pipeLocalZ - (frontLocalZ - 0.38));
    const valveLocalZ = pipeLocalZ - 0.36;

    const valveLedMats = [];
    const splashRings = [];
    const splashMats = [];
    const awdWaterCols = [];
    let primaryBranchX = 0;
    let primaryAwdX = 0;
    let primaryAwdZ = frontLocalZ - 0.72;

    for (let n = 0; n < nodeCount; n++) {
      const slotFrac = nodeCount === 1 ? 0.5 : (n + 0.5) / nodeCount;
      const slotCenterX = -innerW / 2 + slotFrac * innerW;
      const branchX = nodeCount === 1 ? -Math.min(0.45, plotWidth * 0.12) : slotCenterX - 0.35;
      if (n === 0) primaryBranchX = branchX;

      const branchPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, branchLen, 10), matPvcBranch);
      branchPipe.rotation.x = Math.PI / 2;
      branchPipe.position.set(branchX, 0.36, pipeLocalZ - branchLen / 2);
      branchPipe.castShadow = true;
      group.add(branchPipe);

      const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 12), matPvcMain);
      tee.rotation.z = Math.PI / 2;
      tee.position.set(branchX, 0.36, pipeLocalZ);
      group.add(tee);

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
      valveLedMats.push(valveLedMat);
      group.add(valveGroup);

      const bypassPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), matPvcBranch);
      bypassPipe.rotation.x = Math.PI / 2;
      bypassPipe.position.set(branchX + 0.37, 0.36, valveLocalZ);
      group.add(bypassPipe);
      const stopKran = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), matBypassRed);
      stopKran.position.set(branchX + 0.37, 0.44, valveLocalZ);
      group.add(stopKran);

      const splashMat = new THREE.MeshBasicMaterial({ color: '#67d4f6', transparent: true, opacity: 0 });
      const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.32, 20), splashMat);
      splashRing.rotation.x = -Math.PI / 2;
      splashRing.position.set(branchX, 0.31, frontLocalZ - 0.52);
      group.add(splashRing);
      splashRings.push(splashRing);
      splashMats.push(splashMat);

      // Transparent Cutaway AWD Observation Tube
      const awdX = nodeCount === 1 ? Math.max(0.55, innerW / 2 - 0.38) : slotCenterX + 0.45;
      const awdZ = frontLocalZ - 0.72;
      if (n === 0) {
        primaryAwdX = awdX;
        primaryAwdZ = awdZ;
      }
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
      awdWaterCols.push(awdWaterCol);

      const awdCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.11, 16), matActuator);
      awdCap.position.y = 0.72;
      awdCap.castShadow = true;
      awdGroup.add(awdCap);
      group.add(awdGroup);

      // Solar IoT Node Pole (Box IP65 + Solar 10Wp)
      const nodeX = nodeCount === 1 ? plotWidth / 2 - 0.24 : slotCenterX + 0.68;
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(Math.min(plotWidth / 2 - 0.22, nodeX), 0.2, frontLocalZ - 0.08);
      nodeGroup.scale.setScalar(0.8);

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
      group.add(nodeGroup);
    }

    // Visible Soil Moisture Probes distributed realistically along plot length (1 probe per 2.500 m²)
    for (let s = 0; s < soilCount; s++) {
      const fx = soilCount === 1 ? 0.08 : (s % 2 === 0 ? -innerW * 0.22 : innerW * 0.22);
      const fz = soilCount === 1 ? frontLocalZ - Math.min(2.2, innerD * 0.24) : -innerD * 0.32 + (s / (soilCount - 1)) * innerD * 0.64;
      const probeGroup = new THREE.Group();
      probeGroup.position.set(fx, 0.23, fz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.07), matSoilProbe);
      head.position.y = 0.15;
      const prong1 = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.18, 6), matMetalProbe);
      prong1.position.set(-0.03, 0.02, 0);
      const prong2 = prong1.clone();
      prong2.position.x = 0.03;
      probeGroup.add(head, prong1, prong2);
      group.add(probeGroup);
    }

    worldGroup.add(group);

    plotMeshes.set(plot.id, {
      group,
      xCenter,
      plotWidth,
      plotDepth,
      frontEdgeZ,
      branchWorldX: xCenter + primaryBranchX,
      awdWorldX: xCenter + primaryAwdX,
      awdWorldZ: zOffset + primaryAwdZ,
      waterPlane,
      waterMat,
      riceInst,
      bladeMat,
      baseTransforms,
      stageHeightScale: vis.heightScale,
      valveLedMats,
      splashRings,
      splashMats,
      awdWaterCols,
      selRing,
    });
  }

  function layoutSignature(state) {
    return (
      state.scale +
      '|' +
      state.plots
        .map((p) => p.id + ':' + (p.widthM || 20) + 'x' + (p.lengthM || 100) + ':' + ((p.hw && p.hw.nodes) || 1) + ':' + ((p.hw && p.hw.soilProbes) || 1))
        .join(',')
    );
  }

  const sharedMats = new Set([
    matGround, matBund, matMud, matPvcMain, matPvcBranch, matBrass, matActuator,
    matBypassRed, matPole, matBoxIp65, matSolar, matSolarFrame, matTubeGlass,
    matWood, matRoof, matSoilProbe, matMetalProbe,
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

    // Skala metrik 1:1 seragam pada lebar (X) & panjang (Z): 1 meter = 0,14 unit 3D!
    // Petak 20×100 m tampil memanjang 1:5 proporsional, petak 15×60 m tampak jauh lebih kecil dari 30×100 m.
    const plots = state.plots;
    const M_TO_WORLD = 0.14;
    const gap = 0.32;
    const dims = plots.map((p) => ({
      w: Math.max(1.5, Math.min(24, (p.widthM || 20) * M_TO_WORLD)),
      d: Math.max(2.2, Math.min(28, (p.lengthM || 100) * M_TO_WORLD)),
    }));
    const totalW = dims.reduce((s, x) => s + x.w, 0) + Math.max(0, plots.length - 1) * gap;
    const maxD = dims.reduce((m, x) => Math.max(m, x.d), 6);
    const frontEdgeZ = maxD / 2;
    const pipeZ = frontEdgeZ + 0.62;
    canalGroup.position.set(0, 0, pipeZ + 1.45);

    let cursorX = -totalW / 2;
    const centers = dims.map((dim) => {
      const cx = cursorX + dim.w / 2;
      cursorX += dim.w + gap;
      return cx;
    });

    // Pump house saung at left end of main pipe
    const saungX = -totalW / 2 - 2.1;
    buildPumpSaung(saungX, pipeZ, state.scale === 'komunitas');

    // Continuous 2" PVC Main Pipe from pump outlet across all plots
    const pipeStartX = saungX + 0.9;
    const pipeEndX = totalW / 2 + 0.35;
    const mainLen = pipeEndX - pipeStartX;
    const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, mainLen, 14), matPvcMain);
    mainPipe.rotation.z = Math.PI / 2;
    mainPipe.position.set((pipeStartX + pipeEndX) / 2, 0.36, pipeZ);
    mainPipe.castShadow = true;
    worldGroup.add(mainPipe);

    plots.forEach((plot, i) => {
      buildPlotUnit(plot, centers[i], dims[i].w, dims[i].d, frontEdgeZ, pipeZ);
    });

    const dropGeo = new THREE.SphereGeometry(0.095, 10, 10);
    const dropMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      m.visible = false;
      m.userData = { phase: i / 14, pipeStartX, pipeZ };
      worldGroup.add(m);
      flowDroplets.push(m);
    }

    currentWorldHalfSpan = totalW / 2 + 2.8;
    currentMaxDepth = maxD;
    currentFrontEdgeZ = frontEdgeZ;
    currentPipeZ = pipeZ;

    // Fit sun shadow frustum dynamically to real metric cluster size
    const shHalf = Math.max(22, currentWorldHalfSpan + 6, maxD + 6);
    sunLight.shadow.camera.left = -shHalf;
    sunLight.shadow.camera.right = shHalf;
    sunLight.shadow.camera.top = shHalf;
    sunLight.shadow.camera.bottom = -shHalf;
    sunLight.shadow.camera.updateProjectionMatrix();

    currentLayoutSig = layoutSignature(state);
    setCameraPreset('overview', state);
  }

  function updateState(state) {
    currentState = state;
    if (currentLayoutSig !== layoutSignature(state)) {
      rebuildWorld(state);
    }

    if (gatewayGroup) gatewayGroup.visible = state.scale === 'komunitas' || state.plots.some((p) => p.hw && p.hw.nodes > 1);
    scene.background.copy(daySky);
    scene.fog.color.copy(daySky);
    sunLight.intensity = 1.65;
    hemiLight.intensity = 0.95;

    state.plots.forEach((plot) => {
      const refs = plotMeshes.get(plot.id);
      if (!refs) return;

      // Selection outline
      refs.selRing.material.opacity = plot.id === state.activePlotId ? 0.95 : 0;

      // Crop color & height by growth stage (0–14 HST short seedlings -> 96–115 HST tall golden)
      const vis = STAGE_VISUALS[plot.stageId] || STAGE_VISUALS.vegetatif;
      refs.bladeMat.color.copy(vis.color);
      refs.stageHeightScale = vis.heightScale;

      // Surface water plane reflects AWD water level
      if (plot.paddyWaterCm > 0) {
        refs.waterPlane.visible = true;
        refs.waterPlane.position.y = 0.25 + Math.min(0.14, (plot.paddyWaterCm / 10) * 0.14);
      } else if (plot.paddyWaterCm === 0) {
        refs.waterPlane.visible = true;
        refs.waterPlane.position.y = 0.242; // macak-macak tepat di permukaan lumpur
      } else {
        refs.waterPlane.visible = false; // air surut ke bawah permukaan tanah
      }

      // Inner AWD observation tube water column(s)
      const norm = Math.max(0.05, Math.min(1, (plot.paddyWaterCm + 20) / 30));
      const colH = 0.05 + norm * 0.58;
      refs.awdWaterCols.forEach((col) => {
        col.scale.y = colH;
        col.position.y = -0.2 + colH / 2;
      });

      // Valve LED state(s)
      refs.valveLedMats.forEach((ledMat) => {
        if (plot.pipeLeakDetected || (plot.valveOpen && plot.flowRateLpm < 2)) {
          ledMat.color.set('#f87171');
          ledMat.emissive.set('#b91c1c');
        } else if (plot.manualBypass) {
          ledMat.color.set('#f59e0b');
          ledMat.emissive.set('#b45309');
        } else if (plot.valveOpen) {
          ledMat.color.set('#38bdf8');
          ledMat.emissive.set('#0284c7');
        } else {
          ledMat.color.set('#4ade80');
          ledMat.emissive.set('#14532d');
        }
      });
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
      const aspect = Math.max(0.75, camera.aspect || 1);
      const halfSpan = Math.max(4.8, currentWorldHalfSpan + 1.2);
      const fovRad = (camera.fov * Math.PI) / 180;
      const distByWidth = halfSpan / (Math.tan(fovRad / 2) * aspect);
      const distByDepth = (currentMaxDepth * 0.72) / Math.tan(fovRad / 2);
      const fitDist = Math.max(12.5, distByWidth * 1.04, distByDepth * 0.92);
      const height = Math.min(36, fitDist * 0.62);
      const centerX = count === 1 ? -0.8 : -1.5;
      toPos.set(centerX + (count === 1 ? 2.2 : 0.6), height, currentFrontEdgeZ + fitDist * 0.68);
      toTarget.set(centerX, 0.25, 0.6);
    } else if (preset === 'focus') {
      const dFocus = refs ? refs.plotDepth : currentMaxDepth;
      toPos.set(ax + 3.6, 5.8, currentFrontEdgeZ + 5.6);
      toTarget.set(ax, 0.35, currentFrontEdgeZ - Math.min(4.2, dFocus * 0.38));
    } else if (preset === 'valve') {
      const bx = refs ? refs.branchWorldX : ax;
      toPos.set(bx + 1.4, 2.2, currentPipeZ + 2.2);
      toTarget.set(bx, 0.45, currentPipeZ - 0.35);
    } else if (preset === 'awd') {
      const awx = refs ? refs.awdWorldX : ax + 0.8;
      const awz = refs ? refs.awdWorldZ : currentFrontEdgeZ - 0.72;
      toPos.set(awx + 1.6, 1.9, awz + 1.9);
      toTarget.set(awx, 0.5, awz);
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
          const hMult = refs.stageHeightScale ? refs.stageHeightScale / (STAGE_VISUALS[plot.initialStageId]?.heightScale || 0.85) : 1;
          for (let i = 0; i < bt.length; i++) {
            const item = bt[i];
            swayDummy.position.set(item.ox, item.oy || 0.25, item.oz);
            swayDummy.rotation.set(
              item.rotX + Math.sin(elapsed * 2.1 + item.phase) * windAmp,
              item.rotY,
              item.rotZ + Math.cos(elapsed * 1.7 + item.phase) * windAmp * 0.7
            );
            swayDummy.scale.set(1, item.scaleY * hMult, 1);
            swayDummy.updateMatrix();
            refs.riceInst.setMatrixAt(i, swayDummy.matrix);
          }
          refs.riceInst.instanceMatrix.needsUpdate = true;
        }

        if (plot.valveOpen && plot.flowRateLpm >= 2) {
          const s = 0.7 + ((elapsed * 1.8) % 1) * 1.5;
          const op = Math.max(0, 0.85 * (1 - ((elapsed * 1.8) % 1)));
          refs.splashRings.forEach((sr) => sr.scale.set(s, s, 1));
          refs.splashMats.forEach((sm) => (sm.opacity = op));
        } else {
          refs.splashMats.forEach((sm) => (sm.opacity = 0));
        }
      });

      flowDroplets.forEach((drop) => {
        if (!activeFlowRefs) {
          drop.visible = false;
          return;
        }
        drop.visible = true;
        const startX = drop.userData.pipeStartX;
        const pZ = drop.userData.pipeZ || currentPipeZ;
        const branchX = activeFlowRefs.branchWorldX;
        const p = (drop.userData.phase + elapsed * 0.45) % 1;
        if (p < 0.78) {
          const u = p / 0.78;
          drop.position.set(startX + (branchX - startX) * u, 0.42, pZ);
        } else {
          const v = (p - 0.78) / 0.22;
          drop.position.set(branchX, 0.42 - v * 0.08, pZ - v * 1.1);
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
