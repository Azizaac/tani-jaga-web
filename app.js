import { createPaddy3DScene } from './scene3d.js';

const { PADDY_STAGES, getEffectiveThresholdCm, getPlotFlowRateLpm, evaluateIrrigation, buildClusterQueue, formatPlotIdentity, computeClusterReport } = window.TaniJagaEngine;
const { SENSOR_TIERS, calcPlotHardware, calculatePackage, toSpreadsheetTsv } = window.TaniJagaPricing;
const Copy = window.TaniJagaCopy;

const STORAGE_KEY = 'tj_prod_v1';
const TIER_PLAIN = { medium: 'Rekomendasi', pro: 'Tahan lama' };

const BLOCKED_NOTES = {
  HOLD_HARVEST: 'Sawah sedang sengaja dikeringkan menjelang panen.',
  DRAIN_WARNING: 'Air sudah terlalu banyak. Tidak perlu ditambah.',
  CHECK_SENSOR: 'Pastikan sensor di sawah terbaca benar dulu.',
  MANUAL_BYPASS: 'Keran bypass manual PVC 1" sedang aktif. Matikan mode bypass di "Atur petak & bypass" untuk kembali ke kontrol otomatis.',
};

// ---------- Preset & Data Awal ----------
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

// Siklus penuh 5 fase Padi Sawah (0–115 HST) + baterai & sinyal LoRa realistis
const PADDY_TEMPLATES = [
  ['awaltanam', 2, 84, 92, 'Kuat'],    // 0–14 HST: bibit muda, genangan dangkal +2 cm
  ['pembungaan', 0, 74, 88, 'Baik'],   // 51–75 HST: fase kritis berbunga (Prioritas #1)
  ['vegetatif', -15, 54, 86, 'Baik'],  // 15–50 HST: Safe AWD -15 cm (Prioritas #2)
  ['generatif', 2, 80, 91, 'Kuat'],    // 76–95 HST: pengisian bulir, macak-macak aman
  ['prapanen', -9, 46, 89, 'Baik'],    // 96–115 HST: padi kuning emas, tahan pengairan
];

function nowStr() {
  return new Date().toTimeString().slice(0, 5);
}

function makePlot(id, name, owner, widthM, lengthM, stageId, paddyWaterCm, soilMoisture, batteryPct = 88, signalLabel = 'Baik', soilType = 'lempung') {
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
    batteryPct,
    signalLabel,
    valveOpen: false,
    manualBypass: false,
    pipeLeakDetected: false,
    remainingSec: 0,
    totalSec: 0,
    deliveredLiters: 0,
    sessionLiters: 0,
  };
}

function buildPlotsFromSpecs(specs) {
  return specs.map((spec, i) => {
    const [stageId, cm, moist, bat, sig] = specs.length === 1 ? PADDY_TEMPLATES[1] : PADDY_TEMPLATES[i % PADDY_TEMPLATES.length];
    const name = specs.length === 1 ? 'Sawah saya' : 'Sawah ' + (i + 1);
    return makePlot('sawah' + (i + 1), name, spec.owner, spec.widthM, spec.lengthM, stageId, cm, moist, bat, sig);
  });
}

function createState(scale = 'komunitas', sensorTier = 'medium', custom) {
  const defaultSpecs = (scale === 'mandiri' ? PRESET_SPECS.mandiri : PRESET_SPECS.mixed).map((s) => ({ ...s }));
  const plotSpecs = (custom && custom.plotSpecs && custom.plotSpecs.length) ? custom.plotSpecs.map((s) => ({ ...s })) : defaultSpecs;
  const sponsorPipe = Boolean(custom && custom.sponsorPipe);
  const splitMode = (custom && custom.splitMode) || 'proportional';
  const plots = buildPlotsFromSpecs(plotSpecs);
  return {
    view: 'field',
    scale: plots.length === 1 ? 'mandiri' : 'komunitas',
    sensorTier: SENSOR_TIERS[sensorTier] ? sensorTier : 'medium',
    priceMode: (custom && custom.priceMode) === 'cost' ? 'cost' : 'sell',
    custom: { plotSpecs, sponsorPipe, splitMode },
    activePlotId: plots.length > 1 ? 'sawah2' : 'sawah1',
    anonymized: false,
    lastSync: nowStr(),
    weather: { condition: 'cerah berawan', rainChancePct: 20, rainMm: 1, windKmh: 9, live: false },
    metrics: { approved: 17, rejected: 3, anomaliesDetected: 2, sessionLiters: 0, awdDryDays: 18 },
    plots,
    log: [{ time: nowStr(), actor: 'AI', text: 'Telemetri klaster P3A Sukoharjo (' + plots.length + ' petak) tersinkronisasi. Saran irigasi siap ditinjau.' }],
  };
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.plots) || !parsed.plots.length) return createState();
    const base = createState(parsed.scale, parsed.sensorTier, parsed.custom);
    base.activePlotId = parsed.plots.some((p) => p.id === parsed.activePlotId) ? parsed.activePlotId : base.plots[0].id;
    base.anonymized = Boolean(parsed.anonymized);
    if (parsed.metrics && typeof parsed.metrics === 'object') {
      base.metrics = {
        approved: typeof parsed.metrics.approved === 'number' ? parsed.metrics.approved : 17,
        rejected: typeof parsed.metrics.rejected === 'number' ? parsed.metrics.rejected : 3,
        anomaliesDetected: typeof parsed.metrics.anomaliesDetected === 'number' ? parsed.metrics.anomaliesDetected : 2,
        sessionLiters: typeof parsed.metrics.sessionLiters === 'number' ? parsed.metrics.sessionLiters : 0,
        awdDryDays: typeof parsed.metrics.awdDryDays === 'number' ? parsed.metrics.awdDryDays : 18,
      };
    }
    base.plots = parsed.plots.slice(0, 10).map((p, idx) => {
      const w = Math.max(8, Math.min(250, parseInt(p.widthM, 10) || 20));
      const l = Math.max(15, Math.min(300, parseInt(p.lengthM, 10) || 100));
      const stageId = PADDY_STAGES[p.stageId] ? p.stageId : 'vegetatif';
      return {
        ...makePlot(
          p.id || 'sawah' + (idx + 1),
          p.name || 'Sawah ' + (idx + 1),
          p.owner || 'Petani ' + (idx + 1),
          w,
          l,
          stageId,
          typeof p.paddyWaterCm === 'number' ? p.paddyWaterCm : 0,
          typeof p.soilMoisture === 'number' ? p.soilMoisture : 70,
          typeof p.batteryPct === 'number' ? p.batteryPct : 88,
          p.signalLabel || 'Baik',
          p.soilType === 'berpasir' ? 'berpasir' : 'lempung'
        ),
        manualBypass: Boolean(p.manualBypass),
        pipeLeakDetected: Boolean(p.pipeLeakDetected),
        flowRateLpm: p.pipeLeakDetected ? 9 : 0,
        sessionLiters: typeof p.sessionLiters === 'number' ? p.sessionLiters : 0,
      };
    });
    if (Array.isArray(parsed.log) && parsed.log.length) {
      base.log = parsed.log.slice(0, 30);
    }
    return base;
  } catch (_) {
    return createState();
  }
}

function saveState() {
  try {
    const snapshot = {
      scale: state.scale,
      sensorTier: state.sensorTier,
      custom: state.custom,
      activePlotId: state.activePlotId,
      anonymized: state.anonymized,
      metrics: state.metrics,
      plots: state.plots.map((p) => ({
        id: p.id,
        name: p.name,
        owner: p.owner,
        widthM: p.widthM,
        lengthM: p.lengthM,
        stageId: p.stageId,
        soilType: p.soilType,
        paddyWaterCm: p.paddyWaterCm,
        soilMoisture: p.soilMoisture,
        batteryPct: p.batteryPct,
        signalLabel: p.signalLabel,
        manualBypass: p.manualBypass,
        pipeLeakDetected: p.pipeLeakDetected,
        sessionLiters: p.sessionLiters || 0,
      })),
      log: state.log.slice(0, 30),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (_) {
    /* abaikan bila penyimpanan tidak tersedia */
  }
}

let state = loadSavedState();
const ui = { duration: 6, durationKey: '', timerId: null, toastTimer: null, weatherOverridden: false };

// ---------- Elemen ----------
const $ = (id) => document.getElementById(id);
const els = {
  tabField: $('tab-field'),
  tabReport: $('tab-report'),
  tabPlan: $('tab-plan'),
  viewField: $('view-field'),
  viewReport: $('view-report'),
  viewPlan: $('view-plan'),
  liveBadgeText: $('live-badge-text'),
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
  fDevice: $('f-device'),
  fDeviceSub: $('f-device-sub'),
  petakStage: $('petak-stage'),
  petakSoil: $('petak-soil'),
  petakBypass: $('petak-bypass'),
  repSub: $('rep-sub'),
  repKpiGrid: $('rep-kpi-grid'),
  repPrivacyPill: $('rep-privacy-pill'),
  repPlotTable: $('rep-plot-table'),
  repLogCount: $('rep-log-count'),
  repLogList: $('rep-log-list'),
  toggleAnon: $('toggle-anon'),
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
  rModePill: $('r-mode-pill'),
  rTitle: $('r-title'),
  rSum: $('r-sum'),
  rUpfrontLabel: $('r-upfront-label'),
  rUpfront: $('r-upfront'),
  rMonthlyLabel: $('r-monthly-label'),
  rMonthly: $('r-monthly'),
  rPerplot: $('r-perplot'),
  rPipe: $('r-pipe'),
  rPipeLabel: $('r-pipe-label'),
  r3yLabel: $('r-3y-label'),
  r3y: $('r-3y'),
  bomModeLead: $('bom-mode-lead'),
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

// ---------- Cuaca Live Open-Meteo (Solo Raya / Sukoharjo, tanpa API key) ----------
function wmoConditionText(code) {
  if (code === 0) return 'cerah';
  if (code <= 2) return 'cerah berawan';
  if (code === 3) return 'berawan';
  if (code <= 48) return 'berkabut';
  if (code <= 57) return 'gerimis';
  if (code <= 63) return 'hujan ringan';
  if (code <= 65 || (code >= 80 && code <= 82)) return 'hujan lebat';
  if (code >= 95) return 'hujan petir';
  return 'berawan';
}

async function fetchLiveWeatherSoloRaya() {
  if (typeof fetch !== 'function') return;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
  try {
    const url =
      'https://api.open-meteo.com/v1/forecast?latitude=-7.5755&longitude=110.8243&current=wind_speed_10m,weather_code&hourly=precipitation_probability,precipitation&forecast_days=1&timezone=Asia%2FJakarta';
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res.ok) return;
    const data = await res.json();
    if (ui.weatherOverridden) return;

    const nowHour = new Date().getHours();
    const probs = (data.hourly && data.hourly.precipitation_probability) || [];
    const precs = (data.hourly && data.hourly.precipitation) || [];
    const sliceProbs = probs.slice(nowHour, nowHour + 12);
    const slicePrecs = precs.slice(nowHour, nowHour + 12);
    const maxProb = sliceProbs.length ? Math.max(...sliceProbs) : 20;
    const sumRainMm = slicePrecs.length ? Math.round(slicePrecs.reduce((a, b) => a + (b || 0), 0)) : 1;
    const wmoCode = data.current && typeof data.current.weather_code === 'number' ? data.current.weather_code : 2;
    const windKmh = data.current && typeof data.current.wind_speed_10m === 'number' ? Math.round(data.current.wind_speed_10m) : 9;

    state.weather = {
      condition: wmoConditionText(wmoCode),
      rainChancePct: Math.min(100, Math.max(0, Math.round(maxProb / 5) * 5)),
      rainMm: sumRainMm,
      windKmh,
      live: true,
    };
    state.lastSync = nowStr();
    render();
  } catch (_) {
    /* fallback lokal tetap dipakai tanpa gangguan UI */
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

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
  state.lastSync = nowStr();
  state.log.unshift({ time: state.lastSync, actor, text });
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
  const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
  const irr = evaluateIrrigation(plot, state.weather);
  const queue = buildClusterQueue(state.plots, state.weather);
  const busy = busyPlot();
  const running = plot.valveOpen && plot.flowRateLpm >= 2;
  const blockedByOther = busy && busy.id !== plot.id;

  els.liveBadgeText.textContent =
    state.scale === 'komunitas'
      ? 'Gateway 4G Aktif · P3A Sukoharjo'
      : 'Node 4G Aktif · Sawah Mandiri';
  els.weather.textContent =
    (state.weather.live ? 'Solo Raya (Live): ' : 'Solo Raya: ') +
    state.weather.condition +
    ' · peluang hujan ' +
    state.weather.rainChancePct +
    '%';
  els.demoTarget.textContent = plot.name;

  // Pilihan petak sawah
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

  // Ringkasan petak
  const st = Copy.plotStatus(irr.action, plot.valveOpen);
  const haText = (plot.areaM2 / 10000).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  els.pName.textContent = plot.name + (plot.owner && plot.owner !== 'Sawah saya' ? ' · ' + plot.owner : '');
  els.pStage.textContent =
    stage.shortLabel +
    ' (' +
    stage.hstRange +
    ') · ' +
    plot.widthM +
    '×' +
    plot.lengthM +
    ' m (' +
    plot.areaM2.toLocaleString('id-ID') +
    ' m² / ' +
    haText +
    ' ha) · ' +
    plot.hw.nodes +
    ' node, ' +
    plot.hw.soilProbes +
    ' sensor tanah';
  els.pStatusText.textContent = st.label;
  setTone(els.pStatus, st.tone);
  els.pHeadline.textContent = running
    ? 'Air sedang dialirkan ke ' + plot.name + '.'
    : Copy.headline(irr.action, plot.name, irr.recommendedMinutes, irr.estimatedLiters);

  const effThreshold = getEffectiveThresholdCm(stage, plot.soilType);
  els.fWater.textContent = Copy.describeWater(plot.paddyWaterCm);
  els.fWaterSub.textContent = stage.holdForHarvest
    ? 'Sedang sengaja dikeringkan menjelang panen'
    : 'Batas aman (' + (plot.soilType === 'berpasir' && stage.usesSafeAwd ? 'tanah berpasir' : stage.hstRange) + '): ' + Copy.describeWater(effThreshold).toLowerCase();
  els.fSoil.textContent = Copy.describeMoisture(plot.soilMoisture) + ' (' + plot.soilMoisture + '%)';

  if (running) els.fFlow.textContent = plot.flowRateLpm + ' liter per menit';
  else if (plot.pipeLeakDetected) els.fFlow.textContent = plot.flowRateLpm + ' liter per menit (dugaan bocor)';
  else if (plot.valveOpen) els.fFlow.textContent = 'Katup terbuka, air tidak keluar';
  else if (blockedByOther) els.fFlow.textContent = 'Pipa sedang dipakai ' + busy.name;
  else els.fFlow.textContent = 'Tidak mengalir';

  const radioLabel = state.scale === 'komunitas' ? 'LoRa ' + (plot.signalLabel || 'Baik').toLowerCase() : '4G LTE aktif';
  els.fDevice.textContent = 'Baterai surya ' + (plot.batteryPct || 88) + '% · ' + radioLabel;
  els.fDeviceSub.textContent =
    (plot.manualBypass ? 'Bypass manual PVC 1" AKTIF' : 'Bypass manual siap') + ' · Sinkron ' + state.lastSync;

  // Durasi ikut saran AI kecuali diubah petani
  const key = plot.id + '|' + irr.action + '|' + irr.recommendedMinutes;
  if (!running && key !== ui.durationKey) {
    ui.duration = irr.recommendedMinutes || 60;
    ui.durationKey = key;
  }

  // Tindakan pengairan
  els.runBox.hidden = !running;
  els.ctrlBox.hidden = running;

  if (running) {
    const pct = plot.totalSec ? (1 - plot.remainingSec / plot.totalSec) * 100 : 0;
    els.runBar.style.width = Math.min(100, pct) + '%';
    els.runText.textContent =
      'Sisa ' +
      Copy.formatDuration(plot.remainingSec) +
      ' · ' +
      Copy.formatVolume(plot.deliveredLiters) +
      ' masuk · air ' +
      Copy.describeWater(plot.paddyWaterCm).toLowerCase();
  } else {
    const anomaly = irr.action === 'STOP_ANOMALY';
    let enabled = true;
    let primary = true;
    let label = 'Airi sekarang';
    let note = '';
    let showSkip = false;

    if (anomaly) {
      note = 'Periksa pipa, katup, dan pompa di lapangan. Tekan tombol merah setelah diperbaiki.';
    } else if (blockedByOther) {
      enabled = false;
      label = 'Tunggu ' + busy.name + ' selesai';
      note = 'Satu pipa dipakai bergantian supaya tekanan air tetap kuat.';
    } else if (BLOCKED_NOTES[irr.action]) {
      enabled = false;
      note = BLOCKED_NOTES[irr.action];
    } else if (irr.action === 'IRRIGATE') {
      showSkip = true;
    } else {
      label = 'Tetap airi';
      primary = false;
      note = 'Agen AI tidak menyarankan pengairan sekarang, tetapi keputusan akhir tetap di tangan petani.';
    }

    els.btnFix.hidden = !anomaly;
    els.btnWater.hidden = anomaly;
    els.stepper.hidden = anomaly || !enabled;
    els.btnWater.disabled = !enabled;
    els.btnWater.textContent = label;
    els.btnWater.className = 'btn btn-lg ' + (primary ? 'btn-primary' : 'btn-secondary');
    els.durVal.textContent = Copy.formatDuration(ui.duration);
    els.durMinus.disabled = ui.duration <= 5;
    els.durPlus.disabled = ui.duration >= 1440;
    els.ctrlNote.textContent = note;
    els.ctrlNote.hidden = !note;
    els.btnSkip.hidden = !showSkip;
    if (!showSkip) els.skipBox.hidden = true;
  }

  // Alasan AI
  els.whyConf.textContent = 'AI yakin ' + irr.confidence + '%. Keputusan akhir tetap di tangan petani.';
  fillList(els.whyList, irr.reasons);

  // Riwayat audit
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

  // Daftar perangkat terpasang di petak terpilih
  const t = SENSOR_TIERS[state.sensorTier];
  fillList(els.techList, [
    'Kualitas alat: ' + TIER_PLAIN[state.sensorTier] + ' (' + plot.hw.nodes + ' node, ' + plot.hw.soilProbes + ' sensor tanah)',
    'Sensor tanah: ' + plot.hw.soilProbes + '× ' + t.soilSensor.name + ' (1 per 2.500 m²)',
    'Sensor tinggi air AWD: ' + plot.hw.waterTubes + '× ' + t.waterSensor.name + ' (1 per 5.000 m²)',
    'Katup otomatis: ' + plot.hw.valves + '× ' + t.valveUnit.name,
    'Pengukur aliran: 1× ' + t.flowSensor.name + ' (pangkal pipa induk)',
    'Daya surya: ' + plot.hw.nodes + '× ' + t.powerBox.name,
    state.scale === 'komunitas'
      ? 'Konektivitas: 1 Gateway 4G LTE tenaga surya 20Wp bersama seluruh petak'
      : 'Konektivitas: modul 4G LTE tenaga surya 20Wp mandiri',
    t.extraClusterLabel,
  ]);

  // Sinkron kontrol simulasi manual & pengaturan petak operasional
  els.sliderWater.value = Math.max(-20, Math.min(10, plot.paddyWaterCm));
  els.outWater.textContent = (plot.paddyWaterCm > 0 ? '+' : '') + plot.paddyWaterCm + ' cm';
  els.sliderMoisture.value = plot.soilMoisture;
  els.outMoisture.textContent = plot.soilMoisture + '%';
  els.sliderRain.value = state.weather.rainChancePct;
  els.outRain.textContent = state.weather.rainChancePct + '%';
  els.selectStage.value = plot.stageId;
  els.selectSoil.value = plot.soilType || 'lempung';
  els.petakStage.value = plot.stageId;
  els.petakSoil.value = plot.soilType || 'lempung';
  els.petakBypass.checked = Boolean(plot.manualBypass);
}

// ---------- Render halaman laporan musim & dampak ----------
function maskLogText(text) {
  if (!state.anonymized) return text;
  let masked = text;
  state.plots.forEach((p, idx) => {
    if (p.owner && p.owner !== 'Sawah saya') {
      masked = masked.split(p.owner).join('Petak #' + (idx + 1));
    }
  });
  return masked;
}

function renderReport() {
  const rep = computeClusterReport(state.plots, state.metrics);
  els.toggleAnon.checked = Boolean(state.anonymized);
  els.repSub.textContent =
    (state.scale === 'komunitas' ? 'Klaster P3A Sukoharjo' : 'Sawah Mandiri') +
    ' · ' +
    state.plots.length +
    ' petak (' +
    rep.totalAreaHa.toLocaleString('id-ID') +
    ' ha) · Sinkron ' +
    state.lastSync;

  const kpis = [
    [
      'Hemat air irigasi (Safe AWD)',
      rep.waterSavedPct + '%',
      'Target ≥ 25% · hemat ±' + rep.waterSavedM3.toLocaleString('id-ID') + ' m³/musim (sesi ini: ' + Copy.formatVolume(rep.sessionLiters) + ')',
    ],
    [
      'Estimasi hemat biaya pompa',
      rep.pumpSavedPct + '%',
      'Target ≥ 20% · ±' + Copy.rupiah(rep.pumpSavedRupiah) + '/musim dibanding genangan harian',
    ],
    [
      'Persetujuan petani (AI)',
      rep.approvalRatePct + '%',
      'Target ≥ 80% · ' + rep.approved + ' disetujui, ' + rep.rejected + ' ditunda · ' + rep.anomaliesDetected + ' anomali terdeteksi',
    ],
    [
      'Reduksi metana (CH₄) & kerja',
      rep.ch4ReductionPct + '%',
      'Target 30–40% (' + rep.awdDryDays + ' hari kering AWD) · jam cek air turun ~' + rep.laborReductionPct + '%',
    ],
  ];

  els.repKpiGrid.replaceChildren(
    ...kpis.map(([label, val, sub]) => {
      const card = document.createElement('div');
      card.className = 'kpi-card';
      card.innerHTML = '<span class="kpi-label"></span><strong class="kpi-val"></strong><span class="kpi-target"></span>';
      card.children[0].textContent = label;
      card.children[1].textContent = val;
      card.children[2].textContent = sub;
      return card;
    })
  );

  els.repPrivacyPill.textContent = state.anonymized
    ? 'Mode anonim aktif (UU PDP No. 27/2022)'
    : 'Data identitas aktif (internal P3A)';

  const thead = '<thead><tr><th>Petak &amp; Pemilik</th><th>Fase Padi</th><th>Muka Air</th><th>Status</th><th>Air Masuk Sesi</th></tr></thead>';
  const body = document.createElement('tbody');
  state.plots.forEach((plot, idx) => {
    const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
    const irr = evaluateIrrigation(plot, state.weather);
    const st = Copy.plotStatus(irr.action, plot.valveOpen);
    const tr = document.createElement('tr');
    [
      formatPlotIdentity(plot, idx, state.anonymized),
      stage.shortLabel + ' (' + stage.hstRange + ')',
      Copy.describeWater(plot.paddyWaterCm),
      st.label,
      Copy.formatVolume(plot.sessionLiters || 0),
    ].forEach((val) => {
      const td = document.createElement('td');
      td.textContent = val;
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
  els.repPlotTable.innerHTML = thead;
  els.repPlotTable.appendChild(body);

  els.repLogCount.textContent = state.log.length + ' catatan';
  els.repLogList.replaceChildren(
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
      text.textContent = maskLogText(item.text);
      li.append(meta, text);
      return li;
    })
  );
}

// ---------- Render halaman biaya ----------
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
      wInput.max = '250';
      wInput.value = spec.widthM;
      wInput.title = 'Lebar sisi pematang (meter)';
      wInput.setAttribute('aria-label', 'Lebar meter sawah ' + (idx + 1));
      wInput.addEventListener('change', () => {
        spec.widthM = Math.max(8, Math.min(250, parseInt(wInput.value, 10) || 20));
        syncPlotsFromCustomSpecs();
        render();
      });

      const xSpan = document.createElement('span');
      xSpan.className = 'spec-x';
      xSpan.textContent = '×';

      const lInput = document.createElement('input');
      lInput.type = 'number';
      lInput.min = '15';
      lInput.max = '300';
      lInput.value = spec.lengthM;
      lInput.title = 'Panjang petak (meter)';
      lInput.setAttribute('aria-label', 'Panjang meter sawah ' + (idx + 1));
      lInput.addEventListener('change', () => {
        spec.lengthM = Math.max(15, Math.min(300, parseInt(lInput.value, 10) || 100));
        syncPlotsFromCustomSpecs();
        render();
      });

      const areaSpan = document.createElement('span');
      areaSpan.className = 'spec-area';
      const area = spec.widthM * spec.lengthM;
      const hw = calcPlotHardware(area);
      areaSpan.textContent = area.toLocaleString('id-ID') + ' m² · ' + hw.nodes + 'N/' + hw.soilProbes + 'T';
      areaSpan.title = hw.nodes + ' node IoT, ' + hw.soilProbes + ' sensor tanah, ' + hw.waterTubes + ' tabung air AWD';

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
  const isCostMode = state.priceMode === 'cost';
  document.querySelectorAll('input[name="priceMode"]').forEach((r) => (r.checked = r.value === (isCostMode ? 'cost' : 'sell')));

  const pkg = calculatePackage(state.scale, state.sensorTier, state.custom);
  renderPlotSpecEditor(pkg);

  // Petunjuk harga pada tiap pilihan
  ['mandiri', 'komunitas'].forEach((s) => {
    const p = calculatePackage(s, state.sensorTier);
    $('hint-' + s).textContent = isCostMode
      ? 'OPEX AI/SIM ' + Copy.rupiah(p.beli.cashflow.annualOpex) + '/thn'
      : 'Langganan AI ±' + Copy.rupiah(p.beli.aiYearlyPerPlot) + ' per petak/tahun';
  });
  ['medium', 'pro'].forEach((t) => {
    const p = calculatePackage(state.scale, t, state.custom);
    $('hint-' + t).textContent = isCostMode
      ? 'Modal alat ' + Copy.rupiah(p.bom.iotCogsPerPlot) + '/petak'
      : 'Harga jual alat ±' + Copy.rupiah(Math.round(p.beli.hardwarePrice / p.scale.plots)) + '/petak';
  });

  // Ringkasan harga (Mode Harga Jual Customer +40% vs Mode Harga Modal Kita / HPP)
  const b = pkg.beli;
  const n = pkg.scale.plots;
  const totalHppWithWarranty = pkg.bom.totalIotCogs + pkg.bom.installCost + b.warrantyReserve;

  if (els.rModePill) {
    els.rModePill.textContent = isCostMode ? 'HARGA MODAL KITA (HPP · 0% DISKON)' : 'HARGA JUAL CUSTOMER (+40%)';
    els.rModePill.classList.toggle('price-mode-pill--cost', isCostMode);
  }
  if (els.rTitle) {
    els.rTitle.textContent = isCostMode ? 'Rincian modal kita (Finance)' : 'Perkiraan harga jual';
  }
  if (els.bomModeLead) {
    els.bomModeLead.textContent = isCostMode
      ? 'Mode MODAL KITA (HPP): menampilkan harga beli komponen eceran (0% diskon OEM) bersandingan dengan harga jual +40%.'
      : 'Mode HARGA JUAL CUSTOMER: menampilkan harga jual satuan (+40% alat IoT, pipa & pasang at-cost) beserta fungsi tiap alat.';
  }

  els.rSum.textContent =
    (n === 1
      ? 'Sawah sendiri · ' + pkg.plotSpecs[0].widthM + '×' + pkg.plotSpecs[0].lengthM + ' m'
      : 'Kelompok P3A · ' + n + ' petak · ' + pkg.scale.totalAreaM2.toLocaleString('id-ID') + ' m² (' + pkg.scale.pipeMeters + ' m pipa)') +
    ' · alat ' +
    TIER_PLAIN[state.sensorTier].toLowerCase();

  if (isCostMode) {
    if (els.rUpfrontLabel) els.rUpfrontLabel.textContent = 'Total HPP (alat + pasang + garansi 5%)';
    if (els.rMonthlyLabel) els.rMonthlyLabel.textContent = 'Modal OPEX AI/SIM tiap tahun';
    els.rUpfront.textContent = Copy.rupiah(totalHppWithWarranty);
    els.rMonthly.textContent = Copy.rupiah(b.cashflow.annualOpex);
    els.rPerplot.textContent =
      'Modal alat IoT ' +
      Copy.rupiah(pkg.bom.totalIotCogs) +
      ' + pasang ' +
      Copy.rupiah(pkg.bom.installCost) +
      ' + garansi 5% ' +
      Copy.rupiah(b.warrantyReserve) +
      ' · Untung kotor Thn 1: ' +
      Copy.rupiah(b.cashflow.year1Net);
  } else {
    if (els.rUpfrontLabel) els.rUpfrontLabel.textContent = 'Beli alat & pasang (sekali)';
    if (els.rMonthlyLabel) els.rMonthlyLabel.textContent = 'Langganan AI tiap tahun';
    els.rUpfront.textContent = Copy.rupiah(b.upfrontTotal);
    els.rMonthly.textContent = Copy.rupiah(b.aiYearlyTotal);
    els.rPerplot.textContent =
      n > 1
        ? 'Rata-rata ' + Copy.rupiah(b.aiYearlyPerPlot) + '/petak/tahun (setara ' + Copy.rupiah(b.aiMonthlyPerPlot) + '/bln · lunas awal thn ' + Copy.rupiah(b.aiYearlyPrepay) + ')'
        : 'Setara ' + Copy.rupiah(b.aiMonthlyTotal) + '/bulan (lunas awal thn ' + Copy.rupiah(b.aiYearlyPrepay) + ')';
  }

  // Pembagian per petak / pemilik
  const sp = pkg.split;
  els.rSplitTitle.textContent = isCostMode
    ? 'Perbandingan Modal vs Harga Jual (per unit ini)'
    : n === 1
      ? 'Rincian biaya pemilik' + (sp.sponsorPipe ? ' (pipa dibantu Desa/BUMDes)' : '')
      : 'Pembagian per pemilik (' + (sp.mode === 'proportional' ? 'sesuai luas sawah' : 'bagi rata') + ')';

  if (isCostMode) {
    const compareRows = [
      ['Modal alat IoT (HPP eceran)', 'Harga beli komponen marketplace', Copy.rupiah(pkg.bom.totalIotCogs), 'OEM -20%: ' + Copy.rupiah(pkg.bom.iotCogsWholesale)],
      ['Harga jual alat + pasang (+40%)', 'Tagihan awal ke customer/BUMDes', Copy.rupiah(b.upfrontTotal), 'Margin alat: +' + Copy.rupiah(b.hardwarePrice - pkg.bom.totalIotCogs)],
      ['Kontribusi bersih Tahun 1', 'Jual + AI Thn 1 - HPP - OPEX', Copy.rupiah(b.cashflow.year1Net), 'Thn 2+: ' + Copy.rupiah(b.cashflow.year2Net) + '/thn'],
    ];
    els.rShareList.replaceChildren(
      ...compareRows.map(([title, sub, mainVal, subVal]) => {
        const row = document.createElement('div');
        row.className = 'share-item';
        const left = document.createElement('div');
        left.className = 'share-left';
        const nameEl = document.createElement('strong');
        nameEl.textContent = title;
        const dimEl = document.createElement('span');
        dimEl.textContent = sub;
        left.append(nameEl, dimEl);
        const right = document.createElement('div');
        right.className = 'share-right';
        const moEl = document.createElement('strong');
        moEl.textContent = mainVal;
        const upEl = document.createElement('span');
        upEl.textContent = subVal;
        right.append(moEl, upEl);
        row.append(left, right);
        return row;
      })
    );
  } else {
    els.rShareList.replaceChildren(
      ...sp.perPlotShares.map((s) => {
        const row = document.createElement('div');
        row.className = 'share-item';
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
        moEl.textContent = Copy.rupiah(s.beliYearly) + '/thn';
        const upEl = document.createElement('span');
        upEl.textContent = 'Alat ' + Copy.rupiah(s.beliUpfront);
        right.append(moEl, upEl);

        row.append(left, right);
        return row;
      })
    );
  }

  els.rPipeLabel.textContent = sp.sponsorPipe ? 'Pipa PVC (ditanggung Desa / BUMDes)' : 'Pipa PVC (aset lahan, di luar margin IoT)';
  els.rPipe.textContent = Copy.rupiah(pkg.bom.pipeCost);
  if (els.r3yLabel) {
    els.r3yLabel.textContent = isCostMode ? 'Total kontribusi bersih 3 tahun' : 'Total 3 tahun (alat + layanan)';
  }
  els.r3y.textContent = isCostMode ? Copy.rupiah(b.cashflow.threeYearNet) : Copy.rupiah(b.threeYearTotal);

  fillList(els.rIncluded, [
    'Alat sensor AWD, katup kuningan otomatis, dan panel surya jadi milik sendiri/BUMDes',
    'Garansi 1 tahun cacat alat & elektronik (tukar unit ≤ 3 hari; probe tanah garansi 6 bln)',
    'Langganan Agen AI Padi Safe AWD (5 fase 0–115 HST) + pelatihan awal petani',
    'Internet 4G M2M untuk alat, prakiraan cuaca, & diskon suku cadang 15% pasca-garansi',
  ]);

  els.rCompare.textContent =
    'Pembelian perangkat dapat didanai lewat BUMDes, Dana Desa ketahanan pangan, CSR, atau patungan kelompok tani, lalu langganan AI dibayar tahunan ' +
    Copy.rupiah(b.aiYearlyPerPlot) +
    '/petak/tahun (cocok siklus APBDes).';

  // Rincian BOM lengkap 1 per 1 dengan penjelasan fungsi + mode Modal vs Harga Jual
  const colSpan = isCostMode ? 5 : 4;
  const thead = isCostMode
    ? '<thead><tr><th>Komponen &amp; Fungsi di Sawah</th><th>Qty</th><th>Modal Satuan</th><th>Subtotal Modal</th><th>Harga Jual (+40%)</th></tr></thead>'
    : '<thead><tr><th>Komponen &amp; Fungsi di Sawah</th><th>Qty</th><th>Harga Jual Satuan</th><th>Subtotal Jual</th></tr></thead>';
  const body = document.createElement('tbody');
  let lastGroup = '';
  pkg.lineItems.forEach((item) => {
    if (item.group !== lastGroup) {
      const grpTr = document.createElement('tr');
      grpTr.className = 'bom-group';
      const td = document.createElement('td');
      td.colSpan = colSpan;
      td.textContent = item.group;
      grpTr.appendChild(td);
      body.appendChild(grpTr);
      lastGroup = item.group;
    }
    const tr = document.createElement('tr');
    const nameTd = document.createElement('td');
    const titleEl = document.createElement('div');
    titleEl.className = 'bom-name';
    titleEl.textContent = item.name;
    nameTd.appendChild(titleEl);
    if (item.desc) {
      const descEl = document.createElement('div');
      descEl.className = 'bom-desc';
      descEl.textContent = item.desc;
      nameTd.appendChild(descEl);
    }
    tr.appendChild(nameTd);

    const cells = isCostMode
      ? [item.qty + ' ' + item.unit, Copy.rupiah(item.unitPrice), Copy.rupiah(item.subtotal), Copy.rupiah(item.sellSubtotal)]
      : [item.qty + ' ' + item.unit, Copy.rupiah(item.sellUnitPrice), Copy.rupiah(item.sellSubtotal)];
    cells.forEach((v) => {
      const td = document.createElement('td');
      td.textContent = v;
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });

  const summaryRows = isCostMode
    ? [
        ['Subtotal Modal Perangkat IoT (HPP Eceran)', n + ' petak', Copy.rupiah(pkg.bom.iotCogsPerPlot) + '/ptk', Copy.rupiah(pkg.bom.totalIotCogs), Copy.rupiah(b.hardwarePrice)],
        ['Cadangan Garansi 5% (dari HPP IoT)', '1 tahun', '5%', Copy.rupiah(b.warrantyReserve), 'Termasuk'],
        ['TOTAL HPP TANIJAGA (IoT + Pasang + Garansi)', n + ' petak', Copy.rupiah(Math.round(totalHppWithWarranty / n)) + '/ptk', Copy.rupiah(totalHppWithWarranty), Copy.rupiah(b.upfrontTotal)],
        ['Estimasi Grosir OEM (-20%, produksi massal)', n + ' petak', Copy.rupiah(Math.round(pkg.bom.iotCogsWholesale / n)) + '/ptk', Copy.rupiah(pkg.bom.iotCogsWholesale), 'Upside margin'],
        ['TOTAL FISIK + PIPA LAHAN (IoT + Pipa + Pasang)', pkg.scale.totalAreaHa.toLocaleString('id-ID') + ' ha', Copy.rupiah(pkg.bom.grandTotalPerPlot) + '/ptk', Copy.rupiah(pkg.bom.totalWithPipeAndInstall), Copy.rupiah(b.upfrontTotal + pkg.bom.pipeCost)],
      ]
    : [
        ['Subtotal Harga Jual Perangkat IoT (+40%)', n + ' petak', Copy.rupiah(Math.round(b.hardwarePrice / n)) + '/ptk', Copy.rupiah(b.hardwarePrice)],
        ['TOTAL BELI ALAT & PASANG (ke TaniJaga)', n + ' petak', Copy.rupiah(Math.round(b.upfrontTotal / n)) + '/ptk', Copy.rupiah(b.upfrontTotal)],
        ['TOTAL + PIPA PVC LAHAN (jika tanpa bantuan desa)', pkg.scale.totalAreaHa.toLocaleString('id-ID') + ' ha', Copy.rupiah(Math.round((b.upfrontTotal + pkg.bom.pipeCost) / n)) + '/ptk', Copy.rupiah(b.upfrontTotal + pkg.bom.pipeCost)],
      ];

  summaryRows.forEach((summaryRow) => {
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

  // Ringkasan Finance 3 Tahun (0% diskon OEM, markup +40% eceran, langganan tahunan)
  const ob = pkg.beli.opexBreakdown;
  const cf = pkg.beli.cashflow;
  const finCards = [
    ['Modal IoT Eceran (0% Diskon)', Copy.rupiah(pkg.bom.totalIotCogs), 'Bonus bila grosir OEM (-20%): ' + Copy.rupiah(pkg.bom.iotCogsWholesale)],
    [
      'OPEX AI & SIM 4G / Tahun',
      Copy.rupiah(cf.annualOpex),
      'AI/Cloud ' + Copy.rupiah(ob.aiCloud) + ' · SIM IoT ' + Copy.rupiah(ob.sim4g) + ' · Dukungan ' + Copy.rupiah(ob.support) + ' /bln',
    ],
    [
      'Margin Jual Hardware (+40%)',
      Copy.rupiah(pkg.beli.hardwarePrice - pkg.bom.totalIotCogs),
      'Cadangan garansi 5% eceran: ' + Copy.rupiah(pkg.beli.warrantyReserve) + ' · AI ' + Copy.rupiah(pkg.beli.aiYearlyTotal) + '/thn',
    ],
    [
      'Kontribusi Bersih 3 Thn (0% Diskon)',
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
    'Perhitungan di atas memakai modal komponen eceran penuh (0% diskon OEM) dengan markup perangkat +40% dan langganan AI tahunan agar arus kas aman sejak klaster pertama. Jika volume membesar dan mendapat diskon grosir -15–20%, selisihnya menjadi tambahan laba bersih.';
}

// ---------- Render utama ----------
function render() {
  const isField = state.view === 'field';
  const isReport = state.view === 'report';
  const isPlan = state.view === 'plan';
  els.viewField.hidden = !isField;
  els.viewReport.hidden = !isReport;
  els.viewPlan.hidden = !isPlan;
  els.tabField.setAttribute('aria-pressed', String(isField));
  els.tabReport.setAttribute('aria-pressed', String(isReport));
  els.tabPlan.setAttribute('aria-pressed', String(isPlan));
  els.btnDemo.hidden = !isField;
  if (!isField) closeDemo();

  renderField();
  renderReport();
  renderPlan();
  scene3d.updateState(state);
  scene3d.setPaused(!isField);
  saveState();
}

function showView(view) {
  state.view = view;
  render();
  if (view === 'field') {
    scene3d.resize();
    scene3d.setCameraPreset('overview', state);
  }
}

// ---------- Panel uji kondisi ----------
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
    plot.paddyWaterCm = plot.stageId === 'generatif' || plot.stageId === 'pembungaan' ? -3 : -16;
    plot.soilMoisture = plot.stageId === 'generatif' || plot.stageId === 'pembungaan' ? 60 : 50;
    ui.weatherOverridden = true;
    state.weather = { condition: 'cerah panas', rainChancePct: 15, rainMm: 0, windKmh: 8, live: false };
    return 'Sawah kekeringan';
  },
  rain(plot) {
    resetPlotFlow(plot);
    if (plot.stageId === 'prapanen') plot.stageId = 'vegetatif';
    plot.paddyWaterCm = plot.stageId === 'generatif' ? -1 : -15;
    plot.soilMoisture = 58;
    ui.weatherOverridden = true;
    state.weather = { condition: 'akan hujan lebat', rainChancePct: 85, rainMm: 24, windKmh: 16, live: false };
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
    plot.manualBypass = false;
    plot.pipeLeakDetected = true;
    plot.flowRateLpm = 9;
    state.metrics.anomaliesDetected += 1;
    return 'Pipa bocor';
  },
  pump(plot) {
    stopTimer();
    state.plots.forEach((p) => {
      p.valveOpen = false;
      p.flowRateLpm = 0;
    });
    plot.manualBypass = false;
    plot.valveOpen = true;
    plot.pipeLeakDetected = false;
    plot.pumpReady = false;
    plot.flowRateLpm = 0;
    state.metrics.anomaliesDetected += 1;
    return 'Pompa mati';
  },
};

// ---------- Event ----------
els.tabField.addEventListener('click', () => showView('field'));
els.tabReport.addEventListener('click', () => showView('report'));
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
      ui.weatherOverridden = false;
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch (_) {
        /* abaikan */
      }
      const keep = { scale: state.scale, tier: state.sensorTier, custom: { ...state.custom } };
      state = createState(keep.scale, keep.tier, keep.custom);
      closeDemo();
      render();
      scene3d.setCameraPreset('overview', state);
      fetchLiveWeatherSoloRaya();
      toast('Data lapangan dipulihkan ke kondisi awal');
      return;
    }
    const plot = activePlot();
    const label = SIMS[kind](plot);
    addLog('Simulasi', plot.name + ': ' + label.toLowerCase() + '.');
    closeDemo();
    render();
    scene3d.setCameraPreset('focus', state);
    toast('Simulasi: ' + label.toLowerCase());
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
  ui.weatherOverridden = true;
  state.weather.live = false;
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

// Pengaturan operasional petak langsung oleh petani (H.1 Tahap 1 & 3)
els.petakStage.addEventListener('change', () => {
  const plot = activePlot();
  plot.stageId = els.petakStage.value;
  const st = PADDY_STAGES[plot.stageId];
  addLog('Petani', 'Memperbarui fase ' + plot.name + ' ke ' + st.shortLabel + ' (' + st.hstRange + ').');
  toast('Fase ' + plot.name + ' diperbarui');
  render();
});
els.petakSoil.addEventListener('change', () => {
  const plot = activePlot();
  plot.soilType = els.petakSoil.value;
  addLog('Petani', 'Mengatur jenis tanah ' + plot.name + ' menjadi ' + plot.soilType + '.');
  toast('Jenis tanah diperbarui');
  render();
});
els.petakBypass.addEventListener('change', () => {
  const plot = activePlot();
  plot.manualBypass = els.petakBypass.checked;
  if (plot.manualBypass) {
    resetPlotFlow(plot);
    addLog('Petani', 'Mengaktifkan bypass manual PVC 1" pada ' + plot.name + ' (katup otomatis dikunci).');
    toast('Bypass manual aktif di ' + plot.name);
  } else {
    addLog('Petani', 'Menonaktifkan bypass manual pada ' + plot.name + '; kontrol otomatis siap kembali.');
    toast('Bypass manual dimatikan');
  }
  render();
});
document.querySelectorAll('[data-fault]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const plot = activePlot();
    const label = SIMS[btn.dataset.fault](plot);
    addLog('Petani', 'Melaporkan kendala lapangan di ' + plot.name + ': ' + label.toLowerCase() + '.');
    toast('Kendala dilaporkan: ' + label.toLowerCase());
    render();
  });
});

els.toggleAnon.addEventListener('change', () => {
  state.anonymized = els.toggleAnon.checked;
  toast(state.anonymized ? 'Mode anonim UU PDP aktif' : 'Identitas internal P3A ditampilkan');
  render();
});

els.durMinus.addEventListener('click', () => {
  const step = ui.duration > 60 ? 15 : 5;
  ui.duration = Math.max(5, ui.duration - step);
  render();
});
els.durPlus.addEventListener('click', () => {
  const step = ui.duration >= 60 ? 15 : 5;
  ui.duration = Math.min(1440, ui.duration + step);
  render();
});

els.btnWater.addEventListener('click', () => {
  const plot = activePlot();
  if (busyPlot()) return;
  const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
  const minutes = ui.duration;
  const flowLpm = getPlotFlowRateLpm(plot, stage);
  const startWaterCm = plot.paddyWaterCm;
  const startMoist = plot.soilMoisture;
  const stepMinutes = Math.max(1, Math.ceil(minutes / 10));

  plot.valveOpen = true;
  plot.pumpReady = true;
  plot.flowRateLpm = flowLpm;
  plot.remainingSec = minutes;
  plot.totalSec = minutes;
  plot.deliveredLiters = 0;
  state.metrics.approved += 1;
  els.skipBox.hidden = true;
  addLog('Petani', 'Menyetujui pengairan ' + plot.name + ' selama ' + Copy.formatDuration(minutes) + ' (' + flowLpm + ' L/mnt).');
  toast('Air dialirkan ke ' + plot.name);
  render();

  stopTimer();
  ui.timerId = setInterval(() => {
    if (!plot.valveOpen) return stopTimer();
    const tickMin = Math.min(plot.remainingSec, stepMinutes);
    plot.remainingSec -= tickMin;
    const tickLiters = tickMin * flowLpm;
    plot.deliveredLiters += tickLiters;
    plot.sessionLiters = (plot.sessionLiters || 0) + tickLiters;
    state.metrics.sessionLiters += tickLiters;
    const progress = plot.totalSec > 0 ? 1 - plot.remainingSec / plot.totalSec : 1;
    plot.paddyWaterCm = Math.round(startWaterCm + (stage.targetLevelCm - startWaterCm) * progress);
    plot.soilMoisture = Math.min(92, Math.round(startMoist + (88 - startMoist) * progress));
    if (plot.remainingSec <= 0 || plot.paddyWaterCm >= stage.targetLevelCm) {
      plot.valveOpen = false;
      plot.flowRateLpm = 0;
      stopTimer();
      addLog('Sistem', plot.name + ' selesai diairi (' + Copy.formatVolume(plot.deliveredLiters) + '). Katup tertutup otomatis.');
      toast(plot.name + ' selesai diairi');
    }
    render();
  }, 850);
});

$('btn-stop').addEventListener('click', () => {
  const plot = activePlot();
  resetPlotFlow(plot);
  addLog('Petani', 'Menghentikan pengairan di ' + plot.name + '.');
  toast('Pengairan dihentikan');
  render();
});

els.btnFix.addEventListener('click', () => {
  const plot = activePlot();
  resetPlotFlow(plot);
  addLog('Petani', 'Kendala pipa/pompa di ' + plot.name + ' ditandai sudah diperbaiki.');
  toast('Ditandai sudah diperbaiki');
  render();
});

els.btnSkip.addEventListener('click', () => {
  els.skipBox.hidden = !els.skipBox.hidden;
});

document.querySelectorAll('[data-reason]').forEach((chip) => {
  chip.addEventListener('click', () => {
    const plot = activePlot();
    state.metrics.rejected += 1;
    addLog('Petani', 'Menunda pengairan ' + plot.name + ': ' + chip.dataset.reason.toLowerCase() + '.');
    els.skipBox.hidden = true;
    toast('Alasan dicatat untuk kalibrasi AI');
    render();
  });
});

// Ekspor CSV log audit persetujuan (menghormati mode anonim UU PDP)
function downloadAuditCsv() {
  const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const rows = [
    ['Waktu', 'Aktor', 'Aktivitas', 'Mode Privasi'],
    ...state.log.map((i) => [i.time, i.actor, maskLogText(i.text), state.anonymized ? 'Anonim (UU PDP)' : 'Internal P3A']),
  ];
  const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = state.anonymized ? 'tanijaga-audit-log-anonim.csv' : 'tanijaga-audit-log.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Riwayat audit diunduh (' + a.download + ')');
}

$('btn-export-log').addEventListener('click', downloadAuditCsv);
$('btn-export-report-csv').addEventListener('click', downloadAuditCsv);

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
  const prevPriceMode = state.priceMode;
  state = createState(specs.length === 1 ? 'mandiri' : 'komunitas', state.sensorTier, {
    plotSpecs: specs,
    sponsorPipe: state.custom.sponsorPipe,
    splitMode: state.custom.splitMode,
    priceMode: prevPriceMode,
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
  const tsv = toSpreadsheetTsv(pkg);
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

document.querySelectorAll('input[name="priceMode"]').forEach((r) =>
  r.addEventListener('change', () => {
    state.priceMode = r.value === 'cost' ? 'cost' : 'sell';
    renderPlan();
  })
);

render();
fetchLiveWeatherSoloRaya();
