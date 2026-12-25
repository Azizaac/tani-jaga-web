import { createPaddy3DScene } from './scene3d.js';

const { PADDY_STAGES, getEffectiveThresholdCm, evaluateIrrigation, buildClusterQueue } = window.TaniJagaEngine;
const { SENSOR_TIERS, calcPlotHardware, calculatePackage, toSpreadsheetTsv } = window.TaniJagaPricing;
const Copy = window.TaniJagaCopy;

const STAGE_PLAIN = {
  awaltanam: 'Awal tanam (0–14 HST)',
  vegetatif: 'Tumbuh anakan · AWD (15–50 HST)',
  pembungaan: 'Bunting & berbunga · Kritis (51–75 HST)',
  generatif: 'Pengisian bulir (76–95 HST)',
  prapanen: 'Jelang panen (96–115 HST)',
};

const TIER_PLAIN = { ekonomis: 'Hemat', medium: 'Rekomendasi', pro: 'Tahan lama' };

const BLOCKED_NOTES = {
  HOLD_HARVEST: 'Sawah sedang dikeringkan supaya padi matang merata.',
  DRAIN_WARNING: 'Air sudah terlalu banyak. Tidak perlu ditambah.',
  CHECK_SENSOR: 'Pastikan alat di sawah terbaca benar dulu.',
};

// ---------- State ----------
const PRESET_SPECS = {
  mandiri: [{ owner: 'Sawah saya', widthM: 20, lengthM: 100 }],
  mixed: [
    { owner: 'Pak Budi', widthM: 20, lengthM: 100 },
    { owner: 'Pak Slamet', widthM: 25, lengthM: 100 },
    { owner: 'Bu Sari', widthM: 20, lengthM: 80 },
    { owner: 'Pak Joko', widthM: 30, lengthM: 100 },
    { owner: 'Pak Hendra', widthM: 15, lengthM: 60 },
  ],
  uniform: [
    { owner: 'Petani 1', widthM: 20, lengthM: 100 },
    { owner: 'Petani 2', widthM: 20, lengthM: 100 },
    { owner: 'Petani 3', widthM: 20, lengthM: 100 },
    { owner: 'Petani 4', widthM: 20, lengthM: 100 },
    { owner: 'Petani 5', widthM: 20, lengthM: 100 },
  ],
  large: [
    { owner: 'Blok Utara (Pak Darto)', widthM: 50, lengthM: 100 },
    { owner: 'Blok Tengah (Pak Agung)', widthM: 40, lengthM: 100 },
    { owner: 'Blok Selatan (Bu Rini)', widthM: 60, lengthM: 100 },
  ],
};

function makePlot(id, name, owner, widthM, lengthM, stageId, paddyWaterCm, soilMoisture, soilType = 'lempung') {
  const areaM2 = widthM * lengthM;
  return {
    id,
    name,
    owner,
    widthM,
    lengthM,
    areaM2,
    soilType,
    initialStageId: stageId,
    hw: calcPlotHardware(areaM2),
    stageId,
    paddyWaterCm,
    soilMoisture,
    pumpReady: true,
    flowRateLpm: 0,
    batteryPct: 88,
    valveOpen: false,
    pipeLeakDetected: false,
    remainingSec: 0,
    totalSec: 0,
    deliveredLiters: 0,
  };
}

function buildPlotsFromSpecs(specs) {
  // 5 petak default menampilkan 1 siklus penuh padi (0–115 HST) secara nyata di 3D!
  const templates = [
    ['awaltanam', 2, 84],     // 0–14 HST: bibit pendek, genangan dangkal +2 cm
    ['pembungaan', 0, 74],    // 51–75 HST: fase berbunga kritis (batas +1 cm -> Prioritas #1)
    ['vegetatif', -15, 54],   // 15–50 HST: Safe AWD -15 cm -> Prioritas #2
    ['generatif', 2, 80],     // 76–95 HST: pengisian bulir, macak-macak aman
    ['prapanen', -9, 46],     // 96–115 HST: padi kuning emas, tahan pengairan
  ];
  return specs.map((spec, i) => {
    const [stageId, cm, moist] = specs.length === 1 ? ['pembungaan', 0, 74] : templates[i % templates.length];
    const name = specs.length === 1 ? 'Sawah saya' : 'Sawah ' + (i + 1);
    return makePlot('sawah' + (i + 1), name, spec.owner, spec.widthM, spec.lengthM, stageId, cm, moist);
  });
}

function nowStr() {
  return new Date().toTimeString().slice(0, 5);
}

function createState(scale = 'komunitas', sensorTier = 'medium', pay = 'sewa', custom) {
  const defaultSpecs = (scale === 'mandiri' ? PRESET_SPECS.mandiri : PRESET_SPECS.mixed).map((s) => ({ ...s }));
  const plotSpecs = (custom && custom.plotSpecs && custom.plotSpecs.length) ? custom.plotSpecs.map((s) => ({ ...s })) : defaultSpecs;
  const sponsorPipe = Boolean(custom && custom.sponsorPipe);
  const splitMode = (custom && custom.splitMode) || 'proportional';
  const plots = buildPlotsFromSpecs(plotSpecs);
  return {
    view: 'field',
    scale: plots.length === 1 ? 'mandiri' : 'komunitas',
    sensorTier,
    pay,
    custom: { plotSpecs, sponsorPipe, splitMode },
    activePlotId: plots.length > 1 ? 'sawah2' : 'sawah1',
    weather: { condition: 'cerah berawan', rainChancePct: 20, rainMm: 1, windKmh: 9 },
    plots,
    log: [{ time: nowStr(), actor: 'AI', text: 'Sistem aktif (' + plots.length + ' petak). Saran pengairan siap ditinjau petani.' }],
  };
}

let state = createState();
const ui = { duration: 10, durationKey: '', timerId: null, toastTimer: null };

// ---------- Elemen ----------
const $ = (id) => document.getElementById(id);
const els = {
  tabField: $('tab-field'),
  tabPlan: $('tab-plan'),
  viewField: $('view-field'),
  viewPlan: $('view-plan'),
  weather: $('weather-chip'),
  btnDemo: $('btn-demo'),
  demoPanel: $('demo-panel'),
  demoTarget: $('demo-target'),
  strip: $('plot-strip'),
  guide: $('guide'),
  pName: $('p-name'),
  pStage: $('p-stage'),
  pStatus: $('p-status'),
  pStatusText: $('p-status-text'),
  pHeadline: $('p-headline'),
  fWater: $('f-water'),
  fWaterSub: $('f-water-sub'),
  fSoil: $('f-soil'),
  fFlow: $('f-flow'),
  runBox: $('run-box'),
  runBar: $('run-bar'),
  runText: $('run-text'),
  ctrlBox: $('ctrl-box'),
  stepper: $('stepper'),
  durMinus: $('dur-minus'),
  durPlus: $('dur-plus'),
  durVal: $('dur-val'),
  btnWater: $('btn-water'),
  btnFix: $('btn-fix'),
  ctrlNote: $('ctrl-note'),
  btnSkip: $('btn-skip'),
  skipBox: $('skip-box'),
  whyConf: $('why-conf'),
  whyList: $('why-list'),
  logList: $('log-list'),
  techList: $('tech-list'),
  sliderWater: $('slider-water'),
  outWater: $('out-water'),
  sliderMoisture: $('slider-moisture'),
  outMoisture: $('out-moisture'),
  sliderRain: $('slider-rain'),
  outRain: $('out-rain'),
  selectStage: $('select-stage'),
  selectSoil: $('select-soil'),
  toast: $('toast'),
  rSum: $('r-sum'),
  rUpfront: $('r-upfront'),
  rMonthly: $('r-monthly'),
  rPerplot: $('r-perplot'),
  rPipe: $('r-pipe'),
  rPipeLabel: $('r-pipe-label'),
  r3y: $('r-3y'),
  rIncluded: $('r-included'),
  rCompare: $('r-compare'),
  rSplitTitle: $('r-split-title'),
  rShareList: $('r-share-list'),
  landTotalSub: $('land-total-sub'),
  plotSpecList: $('plot-spec-list'),
  splitModeWrap: $('split-mode-wrap'),
  btnAddPlot: $('btn-add-plot'),
  cfgSponsorPipe: $('cfg-sponsor-pipe'),
  sensorLegend: $('sensor-legend'),
  btnLegend: $('btn-legend'),
  bomTable: $('bom-table'),
  finGrid: $('fin-grid'),
  tierNotes: $('tier-notes'),
  bizNote: $('biz-note'),
};

// ---------- Utilitas ----------
function activePlot() {
  return state.plots.find((p) => p.id === state.activePlotId) || state.plots[0];
}

function busyPlot() {
  return state.plots.find((p) => p.valveOpen && p.flowRateLpm >= 2) || null;
}

function stopTimer() {
  if (ui.timerId !== null) {
    clearInterval(ui.timerId);
    ui.timerId = null;
  }
}

function addLog(actor, text) {
  state.log.unshift({ time: nowStr(), actor, text });
  if (state.log.length > 30) state.log.pop();
}

function toast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2600);
}

function setTone(el, tone) {
  el.className = el.className.replace(/\btone-\w+/g, '').trim() + ' tone-' + tone;
}

function fillList(el, items) {
  el.replaceChildren(
    ...items.map((t) => {
      const li = document.createElement('li');
      li.textContent = t;
      return li;
    })
  );
}

// ---------- 3D ----------
const scene3d = createPaddy3DScene($('canvas-3d'), (id) => selectPlot(id, false));

function selectPlot(id, moveCamera = true) {
  state.activePlotId = id;
  els.skipBox.hidden = true;
  render();
  if (moveCamera) scene3d.setCameraPreset('focus', state);
}

// ---------- Render halaman sawah ----------
function renderField() {
  const plot = activePlot();
  const stage = PADDY_STAGES[plot.stageId];
  const irr = evaluateIrrigation(plot, state.weather);
  const queue = buildClusterQueue(state.plots, state.weather);
  const busy = busyPlot();
  const running = plot.valveOpen && plot.flowRateLpm >= 2;
  const blockedByOther = busy && busy.id !== plot.id;

  els.weather.textContent = 'Cuaca: ' + state.weather.condition + ' · peluang hujan ' + state.weather.rainChancePct + '%';
  els.demoTarget.textContent = plot.name;

  // Pilihan sawah
  els.strip.replaceChildren(
    ...queue.entries.map((entry) => {
      const st = Copy.plotStatus(entry.action, entry.valveOpen);
      const irrigateQueue = queue.needsQueue.filter((q) => q.action === 'IRRIGATE' && !q.valveOpen);
      const rank = irrigateQueue.findIndex((q) => q.plotId === entry.plotId);
      let label = st.label;
      if (rank >= 0 && irrigateQueue.length > 1) label += ' · giliran ' + (rank + 1);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'plot-chip tone-' + st.tone;
      btn.setAttribute('aria-pressed', entry.plotId === state.activePlotId ? 'true' : 'false');
      const name = document.createElement('span');
      name.className = 'chip-name';
      name.textContent = entry.plotName;
      const status = document.createElement('span');
      status.className = 'chip-status';
      status.innerHTML = '<span class="dot" aria-hidden="true"></span>';
      status.append(label);
      btn.append(name, status);
      btn.addEventListener('click', () => selectPlot(entry.plotId));
      return btn;
    })
  );

  // Ringkasan sawah
  const st = Copy.plotStatus(irr.action, plot.valveOpen);
  els.pName.textContent = plot.name + (plot.owner && plot.owner !== 'Sawah saya' ? ' · ' + plot.owner : '');
  const hwNote = plot.hw.nodes > 1 || plot.hw.soilProbes > 1 ? ' · ' + plot.hw.nodes + ' node, ' + plot.hw.soilProbes + ' sensor tanah' : '';
  els.pStage.textContent =
    STAGE_PLAIN[plot.stageId] +
    ' · ' +
    plot.widthM +
    '×' +
    plot.lengthM +
    ' m (' +
    plot.areaM2.toLocaleString('id-ID') +
    ' m²' +
    hwNote +
    ')';
  els.pStatusText.textContent = st.label;
  setTone(els.pStatus, st.tone);
  els.pHeadline.textContent = running
    ? 'Air sedang dialirkan ke ' + plot.name + '.'
    : Copy.headline(irr.action, plot.name, irr.recommendedMinutes);

  const effThreshold = getEffectiveThresholdCm(stage, plot.soilType);
  els.fWater.textContent = Copy.describeWater(plot.paddyWaterCm);
  els.fWaterSub.textContent = stage.holdForHarvest
    ? 'Sedang sengaja dikeringkan menjelang panen'
    : 'Batas aman (' + (plot.soilType === 'berpasir' && stage.usesSafeAwd ? 'tanah berpasir' : stage.hstRange) + '): ' + Copy.describeWater(effThreshold).toLowerCase();
  els.fSoil.textContent = Copy.describeMoisture(plot.soilMoisture) + ' (' + plot.soilMoisture + '%)';
  if (running) els.fFlow.textContent = plot.flowRateLpm + ' liter per menit';
  else if (plot.pipeLeakDetected) els.fFlow.textContent = plot.flowRateLpm + ' liter per menit (bocor)';
  else if (plot.valveOpen) els.fFlow.textContent = 'Keran terbuka, air tidak keluar';
  else if (blockedByOther) els.fFlow.textContent = 'Pipa sedang dipakai ' + busy.name;
  else els.fFlow.textContent = 'Tidak mengalir';

  // Durasi ikut saran AI, kecuali petani sudah mengubahnya
  const key = plot.id + '|' + irr.action + '|' + irr.recommendedMinutes;
  if (!running && key !== ui.durationKey) {
    ui.duration = irr.recommendedMinutes || 10;
    ui.durationKey = key;
  }

  // Tindakan
  els.runBox.hidden = !running;
  els.ctrlBox.hidden = running;

  if (running) {
    const pct = plot.totalSec ? (1 - plot.remainingSec / plot.totalSec) * 100 : 0;
    els.runBar.style.width = Math.min(100, pct) + '%';
    els.runText.textContent =
      plot.remainingSec + ' menit lagi · ' + plot.deliveredLiters + ' liter masuk · air ' + Copy.describeWater(plot.paddyWaterCm).toLowerCase();
  } else {
    const anomaly = irr.action === 'STOP_ANOMALY';
    let enabled = true;
    let primary = true;
    let label = 'Airi sekarang';
    let note = '';
    let showSkip = false;

    if (anomaly) {
      note = 'Periksa pipa, keran, dan pompa di lapangan. Tekan tombol merah setelah diperbaiki.';
    } else if (blockedByOther) {
      enabled = false;
      label = 'Tunggu ' + busy.name + ' selesai';
      note = 'Satu pipa dipakai bergantian supaya air mengalir kuat.';
    } else if (BLOCKED_NOTES[irr.action]) {
      enabled = false;
      note = BLOCKED_NOTES[irr.action];
    } else if (irr.action === 'IRRIGATE') {
      showSkip = true;
    } else {
      label = 'Tetap airi';
      primary = false;
      note = 'AI tidak menyarankan pengairan sekarang, tapi keputusan tetap di tanganmu.';
    }

    els.btnFix.hidden = !anomaly;
    els.btnWater.hidden = anomaly;
    els.stepper.hidden = anomaly || !enabled;
    els.btnWater.disabled = !enabled;
    els.btnWater.textContent = label;
    els.btnWater.className = 'btn btn-lg ' + (primary ? 'btn-primary' : 'btn-secondary');
    els.durVal.textContent = ui.duration;
    els.durMinus.disabled = ui.duration <= 1;
    els.durPlus.disabled = ui.duration >= 90;
    els.ctrlNote.textContent = note;
    els.ctrlNote.hidden = !note;
    els.btnSkip.hidden = !showSkip;
    if (!showSkip) els.skipBox.hidden = true;
  }

  // Alasan AI
  els.whyConf.textContent = 'AI yakin ' + irr.confidence + '%. Keputusan akhir tetap di tangan petani.';
  fillList(els.whyList, irr.reasons);

  // Riwayat
  els.logList.replaceChildren(
    ...state.log.map((item) => {
      const li = document.createElement('li');
      const meta = document.createElement('div');
      meta.className = 'log-meta';
      const who = document.createElement('strong');
      who.textContent = item.actor;
      const when = document.createElement('span');
      when.textContent = item.time;
      meta.append(who, when);
      const text = document.createElement('div');
      text.textContent = item.text;
      li.append(meta, text);
      return li;
    })
  );

  // Alat terpasang di petak terpilih (fokus murni irigasi pipa tenaga surya)
  const t = SENSOR_TIERS[state.sensorTier];
  fillList(els.techList, [
    'Kualitas alat: ' + TIER_PLAIN[state.sensorTier] + ' (' + plot.hw.nodes + ' node, ' + plot.hw.soilProbes + ' sensor tanah)',
    'Sensor tanah: ' + plot.hw.soilProbes + '× ' + t.soilSensor.name + ' (1 per 2.500 m²)',
    'Sensor tinggi air: ' + plot.hw.waterTubes + '× ' + t.waterSensor.name + ' (1 per 5.000 m²)',
    'Keran otomatis: ' + plot.hw.valves + '× ' + t.valveUnit.name,
    'Pengukur aliran: 1× ' + t.flowSensor.name + ' (pangkal pipa)',
    'Listrik: ' + plot.hw.nodes + '× ' + t.powerBox.name,
    state.scale === 'komunitas'
      ? 'Internet: 1 Gateway 4G tenaga surya 20Wp bersama'
      : 'Internet: modul 4G tenaga surya 20Wp mandiri',
    t.extraClusterLabel,
  ]);

  // Sinkron slider
  els.sliderWater.value = Math.max(-20, Math.min(10, plot.paddyWaterCm));
  els.outWater.textContent = (plot.paddyWaterCm > 0 ? '+' : '') + plot.paddyWaterCm + ' cm';
  els.sliderMoisture.value = plot.soilMoisture;
  els.outMoisture.textContent = plot.soilMoisture + '%';
  els.sliderRain.value = state.weather.rainChancePct;
  els.outRain.textContent = state.weather.rainChancePct + '%';
  els.selectStage.value = plot.stageId;
  els.selectSoil.value = plot.soilType || 'lempung';
}

// ---------- Render halaman biaya ----------
function payFigures(pkg, pay) {
  if (pay === 'sewa') {
    return {
      upfront: pkg.sewa.activation,
      monthly: pkg.sewa.monthlyTotal,
      perPlot: pkg.sewa.monthlyPerPlot,
      threeYear: pkg.sewa.threeYearTotal,
    };
  }
  return {
    upfront: pkg.beli.upfrontTotal,
    monthly: pkg.beli.aiMonthlyTotal,
    perPlot: pkg.beli.aiMonthlyPerPlot,
    threeYear: pkg.beli.threeYearTotal,
  };
}

function syncPlotsFromCustomSpecs() {
  const specs = state.custom.plotSpecs;
  const oldByIndex = state.plots;
  state.scale = specs.length === 1 ? 'mandiri' : 'komunitas';
  state.plots = buildPlotsFromSpecs(specs).map((p, idx) => {
    const prev = oldByIndex[idx];
    if (!prev) return p;
    return {
      ...prev,
      id: p.id,
      name: p.name,
      owner: p.owner,
      widthM: p.widthM,
      lengthM: p.lengthM,
      areaM2: p.areaM2,
      hw: p.hw,
    };
  });
  if (!state.plots.some((p) => p.id === state.activePlotId)) {
    state.activePlotId = state.plots[0].id;
  }
}

function renderPlotSpecEditor(pkg) {
  els.landTotalSub.textContent =
    'Total: ' +
    pkg.scale.totalAreaM2.toLocaleString('id-ID') +
    ' m² (' +
    pkg.scale.totalAreaHa.toLocaleString('id-ID') +
    ' ha) · Pipa induk: ' +
    pkg.scale.pipeMeters +
    ' m · Total ' +
    pkg.scale.totalNodes +
    ' node & ' +
    pkg.scale.totalSoilProbes +
    ' sensor tanah';

  els.btnAddPlot.disabled = state.custom.plotSpecs.length >= 10;
  els.splitModeWrap.hidden = state.custom.plotSpecs.length <= 1;
  document.querySelectorAll('input[name="splitMode"]').forEach((r) => (r.checked = r.value === state.custom.splitMode));
  els.cfgSponsorPipe.checked = state.custom.sponsorPipe;

  els.plotSpecList.replaceChildren(
    ...state.custom.plotSpecs.map((spec, idx) => {
      const row = document.createElement('div');
      row.className = 'plot-spec-row';

      const ownerInput = document.createElement('input');
      ownerInput.type = 'text';
      ownerInput.value = spec.owner;
      ownerInput.setAttribute('aria-label', 'Nama pemilik sawah ' + (idx + 1));
      ownerInput.addEventListener('change', () => {
        spec.owner = ownerInput.value.trim() || 'Petani ' + (idx + 1);
        syncPlotsFromCustomSpecs();
        render();
      });

      const wInput = document.createElement('input');
      wInput.type = 'number';
      wInput.min = '8';
      wInput.max = '120';
      wInput.value = spec.widthM;
      wInput.title = 'Lebar sisi pematang (meter)';
      wInput.setAttribute('aria-label', 'Lebar meter sawah ' + (idx + 1));
      wInput.addEventListener('change', () => {
        spec.widthM = Math.max(8, Math.min(120, parseInt(wInput.value, 10) || 20));
        syncPlotsFromCustomSpecs();
        render();
      });

      const xSpan = document.createElement('span');
      xSpan.className = 'spec-x';
      xSpan.textContent = '×';

      const lInput = document.createElement('input');
      lInput.type = 'number';
      lInput.min = '15';
      lInput.max = '200';
      lInput.value = spec.lengthM;
      lInput.title = 'Panjang petak (meter)';
      lInput.setAttribute('aria-label', 'Panjang meter sawah ' + (idx + 1));
      lInput.addEventListener('change', () => {
        spec.lengthM = Math.max(15, Math.min(200, parseInt(lInput.value, 10) || 100));
        syncPlotsFromCustomSpecs();
        render();
      });

      const areaSpan = document.createElement('span');
      areaSpan.className = 'spec-area';
      const area = spec.widthM * spec.lengthM;
      const hw = calcPlotHardware(area);
      areaSpan.textContent = area.toLocaleString('id-ID') + ' m² · ' + hw.nodes + 'N/' + hw.soilProbes + 'T';
      areaSpan.title = hw.nodes + ' node IoT, ' + hw.soilProbes + ' sensor tanah (aturan: 1 sensor tanah per 2.500 m², 1 node per 5.000 m²)';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'spec-del';
      delBtn.textContent = '×';
      delBtn.title = 'Hapus petak ini';
      delBtn.setAttribute('aria-label', 'Hapus petak ' + (idx + 1));
      delBtn.disabled = state.custom.plotSpecs.length <= 1;
      delBtn.addEventListener('click', () => {
        if (state.custom.plotSpecs.length <= 1) return;
        state.custom.plotSpecs.splice(idx, 1);
        stopTimer();
        syncPlotsFromCustomSpecs();
        render();
      });

      row.append(ownerInput, wInput, xSpan, lInput, areaSpan, delBtn);
      return row;
    })
  );
}

function renderPlan() {
  document.querySelectorAll('input[name="scale"]').forEach((r) => (r.checked = r.value === state.scale));
  document.querySelectorAll('input[name="tier"]').forEach((r) => (r.checked = r.value === state.sensorTier));
  document.querySelectorAll('input[name="pay"]').forEach((r) => (r.checked = r.value === state.pay));

  const pkg = calculatePackage(state.scale, state.sensorTier, state.custom);
  renderPlotSpecEditor(pkg);

  // Petunjuk harga pada tiap pilihan
  ['mandiri', 'komunitas'].forEach((s) => {
    const f = payFigures(calculatePackage(s, state.sensorTier), state.pay);
    $('hint-' + s).textContent = '±' + Copy.rupiah(f.perPlot) + ' per petak/bulan';
  });
  ['ekonomis', 'medium', 'pro'].forEach((t) => {
    const p = calculatePackage(state.scale, t, state.custom);
    $('hint-' + t).textContent = 'Alat ±' + Copy.rupiah(p.bom.iotCogsPerPlot) + ' per petak';
  });
  ['sewa', 'beli'].forEach((p) => {
    const f = payFigures(pkg, p);
    $('hint-' + p).textContent = 'Awal ' + Copy.rupiah(f.upfront) + ' · ' + Copy.rupiah(f.monthly) + '/bulan';
  });

  // Hasil utama
  const f = payFigures(pkg, state.pay);
  const n = pkg.scale.plots;
  els.rSum.textContent =
    (n === 1
      ? 'Sawah sendiri · ' + pkg.plotSpecs[0].widthM + '×' + pkg.plotSpecs[0].lengthM + ' m (' + pkg.scale.totalAreaM2.toLocaleString('id-ID') + ' m²)'
      : 'Kelompok tani · ' + n + ' petak · ' + pkg.scale.totalAreaM2.toLocaleString('id-ID') + ' m² (' + pkg.scale.pipeMeters + ' m pipa)') +
    ' · alat ' +
    TIER_PLAIN[state.sensorTier].toLowerCase() +
    ' · ' +
    (state.pay === 'sewa' ? 'sewa' : 'beli + AI');
  els.rUpfront.textContent = Copy.rupiah(f.upfront);
  els.rMonthly.textContent = Copy.rupiah(f.monthly);
  els.rPerplot.textContent = n > 1 ? 'Rata-rata ' + Copy.rupiah(f.perPlot) + ' per petak per bulan' : '';

  // Pembagian per petak / pemilik
  const sp = pkg.split;
  els.rSplitTitle.textContent =
    n === 1
      ? 'Rincian biaya pemilik' + (sp.sponsorPipe ? ' (pipa dibantu Desa/BUMDes)' : '')
      : 'Pembagian per pemilik (' + (sp.mode === 'proportional' ? 'sesuai luas sawah' : 'bagi rata') + ')';

  els.rShareList.replaceChildren(
    ...sp.perPlotShares.map((s) => {
      const row = document.createElement('div');
      row.className = 'share-item';
      const mo = state.pay === 'sewa' ? s.sewaMonthly : s.beliMonthly;
      const up = state.pay === 'sewa' ? s.sewaUpfront : s.beliUpfront;
      const left = document.createElement('div');
      left.className = 'share-left';
      const nameEl = document.createElement('strong');
      nameEl.textContent = s.owner;
      const dimEl = document.createElement('span');
      dimEl.textContent = s.widthM + '×' + s.lengthM + ' m (' + s.areaM2.toLocaleString('id-ID') + ' m² · ' + s.sharePct + '%)';
      left.append(nameEl, dimEl);

      const right = document.createElement('div');
      right.className = 'share-right';
      const moEl = document.createElement('strong');
      moEl.textContent = Copy.rupiah(mo) + '/bln';
      const upEl = document.createElement('span');
      upEl.textContent = 'Awal ' + Copy.rupiah(up);
      right.append(moEl, upEl);

      row.append(left, right);
      return row;
    })
  );

  els.rPipeLabel.textContent = sp.sponsorPipe ? 'Pipa PVC (ditanggung Desa / BUMDes)' : 'Pipa PVC (sekali, milik sendiri)';
  els.rPipe.textContent = Copy.rupiah(pkg.bom.pipeCost);
  els.r3y.textContent = Copy.rupiah(f.threeYear);

  fillList(
    els.rIncluded,
    state.pay === 'sewa'
      ? [
          'Alat sensor dan keran otomatis tenaga surya (tetap milik TaniJaga)',
          'Saran AI pengairan Safe AWD 5 fase di HP',
          'Internet 4G untuk alat',
          'Perbaikan dan ganti alat rusak wajar',
          'Penyetelan ulang alat tiap musim tanam',
        ]
      : [
          'Alat jadi milik sendiri atau kelompok',
          'Garansi alat 1 tahun',
          'Langganan saran AI pengairan Safe AWD 5 fase',
          'Internet 4G untuk alat dan data cuaca',
        ]
  );

  const other = state.pay === 'sewa' ? 'beli' : 'sewa';
  const o = payFigures(pkg, other);
  els.rCompare.textContent =
    'Kalau pilih ' +
    (other === 'sewa' ? 'sewa' : 'beli alat') +
    ': awal ' +
    Copy.rupiah(o.upfront) +
    ', lalu ' +
    Copy.rupiah(o.monthly) +
    '/bulan. Total 3 tahun ' +
    Copy.rupiah(o.threeYear) +
    '.';

  // Rincian BOM lengkap per item untuk tim finance
  const thead = '<thead><tr><th>Komponen &amp; Spesifikasi</th><th>Qty</th><th>Satuan</th><th>Subtotal</th></tr></thead>';
  const body = document.createElement('tbody');
  let lastGroup = '';
  pkg.lineItems.forEach((item) => {
    if (item.group !== lastGroup) {
      const grpTr = document.createElement('tr');
      grpTr.className = 'bom-group';
      const td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = item.group;
      grpTr.appendChild(td);
      body.appendChild(grpTr);
      lastGroup = item.group;
    }
    const tr = document.createElement('tr');
    [item.name, item.qty + ' ' + item.unit, Copy.rupiah(item.unitPrice), Copy.rupiah(item.subtotal)].forEach((v) => {
      const td = document.createElement('td');
      td.textContent = v;
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });

  [
    ['Subtotal Modal Perangkat IoT (COGS Ritel)', n + ' petak', Copy.rupiah(pkg.bom.iotCogsPerPlot) + '/ptk', Copy.rupiah(pkg.bom.totalIotCogs)],
    ['Estimasi Grosir OEM (-20%, produksi massal)', n + ' petak', Copy.rupiah(Math.round(pkg.bom.iotCogsWholesale / n)) + '/ptk', Copy.rupiah(pkg.bom.iotCogsWholesale)],
    ['TOTAL INVESTASI FISIK (IoT + Pipa + Pasang)', pkg.scale.totalAreaHa.toLocaleString('id-ID') + ' ha', Copy.rupiah(pkg.bom.grandTotalPerPlot) + '/ptk', Copy.rupiah(pkg.bom.totalWithPipeAndInstall)],
  ].forEach((summaryRow) => {
    const tr = document.createElement('tr');
    summaryRow.forEach((v) => {
      const td = document.createElement('td');
      td.textContent = v;
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });

  els.bomTable.innerHTML = thead;
  els.bomTable.appendChild(body);

  // Ringkasan Finance 3 Tahun
  const ob = pkg.sewa.opexBreakdown;
  const cf = state.pay === 'sewa' ? pkg.sewa.cashflow : pkg.beli.cashflow;
  const finCards = [
    ['Modal IoT TaniJaga (COGS)', Copy.rupiah(pkg.bom.totalIotCogs), 'Grosir OEM (-20%): ' + Copy.rupiah(pkg.bom.iotCogsWholesale)],
    [
      'OPEX Langsung / Bulan (Sewa)',
      Copy.rupiah(pkg.sewa.monthlyOpexTaniJaga),
      'AI/Cloud ' + Copy.rupiah(ob.aiCloud) + ' · SIM 4G ' + Copy.rupiah(ob.sim4g) + ' · Rawat ' + Copy.rupiah(ob.maintenance),
    ],
    [
      state.pay === 'sewa' ? 'Balik Modal Alat (Sewa)' : 'Margin Jual Hardware (+25%)',
      state.pay === 'sewa' ? '~' + pkg.sewa.paybackMonths + ' bulan' : Copy.rupiah(pkg.beli.hardwarePrice - pkg.bom.totalIotCogs),
      state.pay === 'sewa' ? 'Kontribusi bersih per bulan ' + Copy.rupiah(pkg.sewa.monthlyTotal - pkg.sewa.monthlyOpexTaniJaga) : 'Ditambah langganan AI ' + Copy.rupiah(pkg.beli.aiMonthlyTotal) + '/bln',
    ],
    [
      'Kontribusi Bersih 3 Tahun',
      Copy.rupiah(cf.threeYearNet),
      'Thn 1: ' + Copy.rupiah(cf.year1Net) + ' · Thn 2: ' + Copy.rupiah(cf.year2Net) + ' · Thn 3: ' + Copy.rupiah(cf.year3Net),
    ],
  ];
  els.finGrid.replaceChildren(
    ...finCards.map(([label, val, sub]) => {
      const d = document.createElement('div');
      d.className = 'fin-card';
      d.innerHTML = '<span></span><strong></strong><span></span>';
      d.children[0].textContent = label;
      d.children[1].textContent = val;
      d.children[2].textContent = sub;
      return d;
    })
  );

  els.tierNotes.replaceChildren();
  [
    ['Kelebihan alat ' + TIER_PLAIN[state.sensorTier].toLowerCase(), pkg.tier.pros],
    ['Yang perlu diperhatikan', pkg.tier.cons],
  ].forEach(([title, items]) => {
    const wrap = document.createElement('div');
    const h = document.createElement('h3');
    h.textContent = title;
    const ul = document.createElement('ul');
    ul.className = 'list';
    fillList(ul, items);
    wrap.append(h, ul);
    els.tierNotes.appendChild(wrap);
  });

  els.bizNote.textContent =
    'Aturan skala sensor: 1 sensor tanah per 2.500 m² (0,25 ha) dan 1 node irigasi lengkap (tabung air, katup, surya) per 5.000 m² (0,5 ha). Harga acuan eceran marketplace Indonesia 2026.';
}

// ---------- Render utama ----------
function render() {
  const isField = state.view === 'field';
  els.viewField.hidden = !isField;
  els.viewPlan.hidden = isField;
  els.tabField.setAttribute('aria-pressed', String(isField));
  els.tabPlan.setAttribute('aria-pressed', String(!isField));
  els.btnDemo.hidden = !isField;
  if (!isField) closeDemo();

  renderField();
  renderPlan();
  scene3d.updateState(state);
  scene3d.setPaused(!isField);
}

function showView(view) {
  state.view = view;
  render();
  if (view === 'field') {
    scene3d.resize();
    scene3d.setCameraPreset('overview', state);
  }
}

// ---------- Panel skenario ----------
function openDemo() {
  els.demoPanel.hidden = false;
  els.btnDemo.setAttribute('aria-expanded', 'true');
}

function closeDemo() {
  els.demoPanel.hidden = true;
  els.btnDemo.setAttribute('aria-expanded', 'false');
}

function resetPlotFlow(plot) {
  stopTimer();
  plot.valveOpen = false;
  plot.pipeLeakDetected = false;
  plot.pumpReady = true;
  plot.flowRateLpm = 0;
}

const SIMS = {
  dry(plot) {
    resetPlotFlow(plot);
    if (plot.stageId === 'prapanen') plot.stageId = 'vegetatif';
    plot.paddyWaterCm = plot.stageId === 'generatif' ? -3 : -16;
    plot.soilMoisture = plot.stageId === 'generatif' ? 60 : 50;
    state.weather = { condition: 'cerah panas', rainChancePct: 15, rainMm: 0, windKmh: 8 };
    return 'Sawah kekeringan';
  },
  rain(plot) {
    resetPlotFlow(plot);
    if (plot.stageId === 'prapanen') plot.stageId = 'vegetatif';
    plot.paddyWaterCm = plot.stageId === 'generatif' ? -1 : -15;
    plot.soilMoisture = 58;
    state.weather = { condition: 'akan hujan lebat', rainChancePct: 85, rainMm: 24, windKmh: 16 };
    return 'Akan hujan deras';
  },
  flood(plot) {
    resetPlotFlow(plot);
    plot.paddyWaterCm = 9;
    plot.soilMoisture = 92;
    return 'Air terlalu banyak';
  },
  leak(plot) {
    resetPlotFlow(plot);
    plot.pipeLeakDetected = true;
    plot.flowRateLpm = 9;
    return 'Pipa bocor';
  },
  pump(plot) {
    stopTimer();
    state.plots.forEach((p) => {
      p.valveOpen = false;
      p.flowRateLpm = 0;
    });
    plot.valveOpen = true;
    plot.pipeLeakDetected = false;
    plot.pumpReady = false;
    plot.flowRateLpm = 0;
    return 'Pompa mati';
  },
};

// ---------- Event ----------
els.tabField.addEventListener('click', () => showView('field'));
els.tabPlan.addEventListener('click', () => showView('plan'));
$('btn-to-field').addEventListener('click', () => showView('field'));

els.btnDemo.addEventListener('click', () => (els.demoPanel.hidden ? openDemo() : closeDemo()));
$('btn-demo-close').addEventListener('click', closeDemo);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.demoPanel.hidden) {
    closeDemo();
    els.btnDemo.focus();
  }
});

document.querySelectorAll('[data-sim]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const kind = btn.dataset.sim;
    if (kind === 'reset') {
      stopTimer();
      const keep = { scale: state.scale, tier: state.sensorTier, pay: state.pay, custom: { ...state.custom } };
      state = createState(keep.scale, keep.tier, keep.pay, keep.custom);
      closeDemo();
      render();
      scene3d.setCameraPreset('overview', state);
      toast('Dimulai ulang dari awal');
      return;
    }
    const plot = activePlot();
    const label = SIMS[kind](plot);
    addLog('Skenario', plot.name + ': ' + label.toLowerCase() + '.');
    closeDemo();
    render();
    scene3d.setCameraPreset('focus', state);
    toast('Skenario: ' + label.toLowerCase());
  });
});

document.querySelectorAll('[data-cam]').forEach((btn) => {
  btn.addEventListener('click', () => scene3d.setCameraPreset(btn.dataset.cam, state));
});

els.sliderWater.addEventListener('input', () => {
  activePlot().paddyWaterCm = parseInt(els.sliderWater.value, 10);
  render();
});
els.sliderMoisture.addEventListener('input', () => {
  activePlot().soilMoisture = parseInt(els.sliderMoisture.value, 10);
  render();
});
els.sliderRain.addEventListener('input', () => {
  const pct = parseInt(els.sliderRain.value, 10);
  state.weather.rainChancePct = pct;
  state.weather.rainMm = pct >= 75 ? 24 : pct >= 50 ? 9 : pct >= 25 ? 2 : 0;
  state.weather.condition = pct >= 75 ? 'akan hujan lebat' : pct >= 50 ? 'mendung' : 'cerah berawan';
  render();
});
els.selectStage.addEventListener('change', () => {
  activePlot().stageId = els.selectStage.value;
  render();
});
els.selectSoil.addEventListener('change', () => {
  activePlot().soilType = els.selectSoil.value;
  render();
});

els.durMinus.addEventListener('click', () => {
  ui.duration = Math.max(1, ui.duration - 1);
  render();
});
els.durPlus.addEventListener('click', () => {
  ui.duration = Math.min(90, ui.duration + 1);
  render();
});

els.btnWater.addEventListener('click', () => {
  const plot = activePlot();
  if (busyPlot()) return;
  const stage = PADDY_STAGES[plot.stageId];
  const minutes = ui.duration;

  plot.valveOpen = true;
  plot.pumpReady = true;
  plot.flowRateLpm = stage.flowRateLpm;
  plot.remainingSec = minutes;
  plot.totalSec = minutes;
  plot.deliveredLiters = 0;
  els.skipBox.hidden = true;
  addLog('Petani', 'Menyetujui pengairan ' + plot.name + ' selama ' + minutes + ' menit.');
  toast('Air dialirkan ke ' + plot.name);
  render();

  stopTimer();
  ui.timerId = setInterval(() => {
    if (!plot.valveOpen) return stopTimer();
    plot.remainingSec -= 1;
    plot.deliveredLiters += stage.flowRateLpm;
    plot.paddyWaterCm = Math.min(stage.targetLevelCm + 1, plot.paddyWaterCm + 1);
    plot.soilMoisture = Math.min(92, plot.soilMoisture + 2);
    if (plot.remainingSec <= 0 || plot.paddyWaterCm >= stage.targetLevelCm) {
      plot.valveOpen = false;
      plot.flowRateLpm = 0;
      stopTimer();
      addLog('Sistem', plot.name + ' selesai diairi (' + plot.deliveredLiters + ' liter). Keran tertutup otomatis.');
      toast(plot.name + ' selesai diairi');
    }
    render();
  }, 850);
});

$('btn-stop').addEventListener('click', () => {
  const plot = activePlot();
  resetPlotFlow(plot);
  addLog('Petani', 'Menghentikan air ke ' + plot.name + '.');
  toast('Air dihentikan');
  render();
});

els.btnFix.addEventListener('click', () => {
  const plot = activePlot();
  resetPlotFlow(plot);
  addLog('Petani', 'Masalah pipa/pompa di ' + plot.name + ' ditandai sudah diperbaiki.');
  toast('Ditandai sudah diperbaiki');
  render();
});

els.btnSkip.addEventListener('click', () => {
  els.skipBox.hidden = !els.skipBox.hidden;
});

document.querySelectorAll('[data-reason]').forEach((chip) => {
  chip.addEventListener('click', () => {
    const plot = activePlot();
    addLog('Petani', 'Tidak mengairi ' + plot.name + ': ' + chip.dataset.reason.toLowerCase() + '.');
    els.skipBox.hidden = true;
    toast('Terima kasih, AI akan belajar dari ini');
    render();
  });
});

// Panduan awal: tampil sekali
try {
  if (localStorage.getItem('tj_guide_done') === '1') els.guide.hidden = true;
} catch (_) {
  /* localStorage tidak tersedia */
}
$('btn-guide-close').addEventListener('click', () => {
  els.guide.hidden = true;
  try {
    localStorage.setItem('tj_guide_done', '1');
  } catch (_) {
    /* abaikan */
  }
});

els.btnLegend.addEventListener('click', () => {
  const nextHidden = !els.sensorLegend.hidden;
  els.sensorLegend.hidden = nextHidden;
  els.btnLegend.setAttribute('aria-pressed', String(!nextHidden));
});

function loadPresetSpecs(presetKey) {
  stopTimer();
  const specs = (PRESET_SPECS[presetKey] || PRESET_SPECS.mixed).map((s) => ({ ...s }));
  state = createState(specs.length === 1 ? 'mandiri' : 'komunitas', state.sensorTier, state.pay, {
    plotSpecs: specs,
    sponsorPipe: state.custom.sponsorPipe,
    splitMode: state.custom.splitMode,
  });
  state.view = 'plan';
  render();
}

document.querySelectorAll('input[name="scale"]').forEach((r) =>
  r.addEventListener('change', () => loadPresetSpecs(r.value === 'mandiri' ? 'mandiri' : 'mixed'))
);

document.querySelectorAll('[data-preset]').forEach((btn) =>
  btn.addEventListener('click', () => loadPresetSpecs(btn.dataset.preset))
);

els.btnAddPlot.addEventListener('click', () => {
  if (state.custom.plotSpecs.length >= 10) return;
  const idx = state.custom.plotSpecs.length + 1;
  state.custom.plotSpecs.push({ owner: 'Petani ' + idx, widthM: 20, lengthM: 100 });
  stopTimer();
  syncPlotsFromCustomSpecs();
  render();
});

document.querySelectorAll('input[name="splitMode"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.custom.splitMode = r.value;
    render();
  })
);

els.cfgSponsorPipe.addEventListener('change', () => {
  state.custom.sponsorPipe = els.cfgSponsorPipe.checked;
  render();
});

$('btn-copy-excel').addEventListener('click', async () => {
  const pkg = calculatePackage(state.scale, state.sensorTier, state.custom);
  const tsv = toSpreadsheetTsv(pkg, state.pay);
  try {
    await navigator.clipboard.writeText(tsv);
    toast('Tabel disalin — tinggal tempel (Ctrl+V) di Excel / Sheets');
  } catch (_) {
    toast('Gagal salin otomatis; pilih teks tabel manual');
  }
});

document.querySelectorAll('input[name="tier"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.sensorTier = r.value;
    render();
  })
);
document.querySelectorAll('input[name="pay"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.pay = r.value;
    render();
  })
);

render();
