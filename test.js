const assert = require('assert');
const { evaluateIrrigation, buildClusterQueue, evaluatePestRisk } = require('./engine.js');
const { calculatePackage, toSpreadsheetTsv } = require('./pricing.js');
const Copy = require('./copy.js');

const basePlot = {
  id: 'sawah1',
  name: 'Sawah 1',
  stageId: 'vegetatif',
  paddyWaterCm: -16,
  soilMoisture: 52,
  pumpReady: true,
  flowRateLpm: 0,
  valveOpen: false,
  pipeLeakDetected: false,
};

// --- Engine Tests (1-18) ---
assert.strictEqual(evaluateIrrigation(basePlot, { rainChancePct: 15, rainMm: 0 }).action, 'IRRIGATE');
assert.strictEqual(evaluateIrrigation({ ...basePlot, paddyWaterCm: -8, soilMoisture: 64 }, { rainChancePct: 10, rainMm: 0 }).action, 'HOLD');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'generatif', paddyWaterCm: -2, soilMoisture: 66 }, { rainChancePct: 10, rainMm: 0 }).action, 'IRRIGATE');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'generatif', paddyWaterCm: 3, soilMoisture: 80 }, { rainChancePct: 10, rainMm: 0 }).action, 'HOLD');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'prapanen', paddyWaterCm: -12, soilMoisture: 45 }, { rainChancePct: 5, rainMm: 0 }).action, 'HOLD_HARVEST');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'prapanen', paddyWaterCm: 4, soilMoisture: 88 }, { rainChancePct: 10, rainMm: 0 }).action, 'DRAIN_WARNING');
assert.strictEqual(evaluateIrrigation({ ...basePlot, paddyWaterCm: -15, soilMoisture: 55 }, { rainChancePct: 85, rainMm: 24 }).action, 'DELAY_RAIN');
assert.strictEqual(evaluateIrrigation({ ...basePlot, paddyWaterCm: 9, soilMoisture: 92 }, { rainChancePct: 20, rainMm: 1 }).action, 'DRAIN_WARNING');
assert.strictEqual(evaluateIrrigation({ ...basePlot, pipeLeakDetected: true, flowRateLpm: 9 }, { rainChancePct: 10, rainMm: 0 }).action, 'STOP_ANOMALY');
assert.strictEqual(evaluateIrrigation({ ...basePlot, valveOpen: true, flowRateLpm: 0 }, { rainChancePct: 10, rainMm: 0 }).action, 'STOP_ANOMALY');
assert.strictEqual(evaluateIrrigation({ ...basePlot, soilMoisture: 2 }, { rainChancePct: 10, rainMm: 0 }).action, 'CHECK_SENSOR');

const clusterPlots = [
  { ...basePlot, id: 'sawah1', name: 'Sawah 1', stageId: 'vegetatif', paddyWaterCm: -15, soilMoisture: 54 },
  { ...basePlot, id: 'sawah2', name: 'Sawah 2', stageId: 'generatif', paddyWaterCm: -2, soilMoisture: 64 },
  { ...basePlot, id: 'sawah3', name: 'Sawah 3', stageId: 'vegetatif', paddyWaterCm: -7, soilMoisture: 68 },
  { ...basePlot, id: 'sawah4', name: 'Sawah 4', stageId: 'generatif', paddyWaterCm: 3, soilMoisture: 82 },
  { ...basePlot, id: 'sawah5', name: 'Sawah 5', stageId: 'prapanen', paddyWaterCm: -9, soilMoisture: 46 },
];
const q1 = buildClusterQueue(clusterPlots, { rainChancePct: 20, rainMm: 1 });
assert.strictEqual(q1.needsQueue.length, 2);
assert.strictEqual(q1.needsQueue[0].plotId, 'sawah2');
assert.strictEqual(q1.needsQueue[1].plotId, 'sawah1');

const clusterActive = clusterPlots.map((p) => (p.id === 'sawah1' ? { ...p, valveOpen: true, flowRateLpm: 28 } : p));
assert.strictEqual(buildClusterQueue(clusterActive, { rainChancePct: 20, rainMm: 1 }).needsQueue[0].plotId, 'sawah1');
assert.strictEqual(buildClusterQueue(clusterPlots, { rainChancePct: 85, rainMm: 24 }).needsQueue.length, 0);

assert.strictEqual(evaluatePestRisk(basePlot, { pirTriggered: true, acousticTriggered: false, timeOfDay: 'siang', windKmh: 24 }, []).level, 'AMAN');
assert.strictEqual(evaluatePestRisk(basePlot, { pirTriggered: true, acousticTriggered: true, timeOfDay: 'malam', windKmh: 5 }, []).level, 'WASPADA TINGGI');
assert.strictEqual(evaluatePestRisk({ ...basePlot, stageId: 'generatif' }, { pirTriggered: false, acousticTriggered: true, timeOfDay: 'siang', windKmh: 8 }, []).level, 'WASPADA TINGGI');
assert.strictEqual(
  evaluatePestRisk(basePlot, { pirTriggered: false, acousticTriggered: false, timeOfDay: 'siang', windKmh: 6 }, [{ pestType: 'wereng', label: 'Wereng', note: 'utara' }]).level,
  'WASPADA'
);

// --- Pricing & Business Model Tests (19-26) ---
const komEko = calculatePackage('komunitas', 'ekonomis');
const komMed = calculatePackage('komunitas', 'medium');
const komPro = calculatePackage('komunitas', 'pro');
const manMed = calculatePackage('mandiri', 'medium');

// 19. Tier ordering: Ekonomis < Medium < Pro
assert.ok(komEko.bom.totalIotCogs < komMed.bom.totalIotCogs);
assert.ok(komMed.bom.totalIotCogs < komPro.bom.totalIotCogs);

// 20. Komunitas medium BOM matches verified Tokped/Shopee Des 2026 Rp19,575,000 total (12,615,000 IoT + 5,460,000 Pipa + 1,500,000 Pasang)
assert.strictEqual(komMed.bom.totalIotCogs, 12615000);
assert.strictEqual(komMed.bom.totalWithPipeAndInstall, 19575000);

// 21. Komunitas lebih hemat per sawah daripada Mandiri (shared 4G Gateway & Flow Meter)
assert.ok(komMed.bom.iotCogsPerPlot < manMed.bom.iotCogsPerPlot);
assert.ok(komMed.sewa.monthlyPerPlot < manMed.sewa.monthlyPerPlot);
assert.ok(komMed.beli.aiMonthlyPerPlot < manMed.beli.aiMonthlyPerPlot);

// 22. Beli Putus tetap punya langganan AI bulanan > 0 dan lebih murah dalam 3 tahun dibanding sewa penuh
assert.ok(komMed.beli.aiMonthlyTotal > 0);
assert.ok(komMed.beli.threeYearTotal < komMed.sewa.threeYearTotal);

// 23. Sewa Penuh jauh lebih ringan biaya awalnya (aktivasi) dibanding Beli Putus
assert.ok(komMed.sewa.activation < komMed.beli.upfrontTotal);

// 24. Payback sewa komunitas medium positif & masuk akal (10-24 bulan)
assert.ok(komMed.sewa.paybackMonths > 10 && komMed.sewa.paybackMonths < 24);

// --- Bahasa awam (25-30) ---
assert.strictEqual(Copy.describeWater(-2), '2 cm di bawah permukaan tanah');
assert.strictEqual(Copy.describeWater(0), 'Pas di permukaan tanah');
assert.strictEqual(Copy.describeWater(4), 'Tergenang 4 cm di atas tanah');
assert.strictEqual(Copy.plotStatus('IRRIGATE', false).label, 'Perlu air');
assert.strictEqual(Copy.plotStatus('IRRIGATE', true).label, 'Sedang diairi');
// Pompa mati: katup terbuka tapi anomali tetap tampil sebagai masalah, bukan "sedang diairi"
assert.strictEqual(Copy.plotStatus('STOP_ANOMALY', true).label, 'Ada masalah');
assert.strictEqual(Copy.pestLevel('WASPADA TINGGI').label, 'Bahaya');
assert.ok(Copy.headline('IRRIGATE', 'Sawah 2', 10).includes('10 menit'));

// --- Kustomisasi lahan, pembagian petani & BOM Finance (35-40) ---
const custom8 = calculatePackage('komunitas', 'medium', { plots: 8, pipeMeters: 160, farmers: 16, sponsorPipe: true });
assert.strictEqual(custom8.scale.plots, 8);
assert.strictEqual(custom8.split.farmers, 16);
assert.strictEqual(custom8.split.farmerPipeTotal, 0);
assert.strictEqual(custom8.split.sewaMonthlyPerFarmer, Math.round(custom8.sewa.monthlyTotal / 16));

// Total seluruh lineItems BOM harus sama persis dengan totalWithPipeAndInstall
const sumLineItems = custom8.lineItems.reduce((acc, item) => acc + item.subtotal, 0);
assert.strictEqual(sumLineItems, custom8.bom.totalWithPipeAndInstall);

// Ekspor TSV ke Excel mengandung header dan total
const tsv = toSpreadsheetTsv(custom8, 'sewa');
assert.ok(tsv.includes('Total Investasi Fisik') && tsv.includes('Balik Modal Alat'));

// --- Ukuran tiap petak custom (Lebar x Panjang) & pembagian proporsional (41-46) ---
const mixedPkg = calculatePackage('komunitas', 'medium', {
  plotSpecs: [
    { owner: 'Pak Budi', widthM: 20, lengthM: 100 },  // 2.000 m2
    { owner: 'Pak Joko', widthM: 60, lengthM: 100 },  // 6.000 m2 (>0,5 ha -> +1 sensor tanah ekstra!)
    { owner: 'Bu Sari', widthM: 15, lengthM: 60 },    // 900 m2
  ],
  splitMode: 'proportional',
});
assert.strictEqual(mixedPkg.scale.pipeMeters, 95); // 20 + 60 + 15
assert.strictEqual(mixedPkg.scale.totalAreaM2, 8900);
// Petak 6.000 m2 membayar bulanan lebih tinggi daripada petak 900 m2 pada mode proporsional
assert.ok(mixedPkg.split.perPlotShares[1].sewaMonthly > mixedPkg.split.perPlotShares[2].sewaMonthly);
// Sensor tanah bertambah 1 ekstra untuk petak > 5.000 m2 (total 4 probe untuk 3 petak)
const soilLine = mixedPkg.lineItems.find((i) => i.name.startsWith('Sensor tanah:'));
assert.strictEqual(soilLine.qty, 4);
// Jumlah seluruh lineItems sama persis dengan totalWithPipeAndInstall
assert.strictEqual(mixedPkg.lineItems.reduce((a, b) => a + b.subtotal, 0), mixedPkg.bom.totalWithPipeAndInstall);
// Format minus rupiah benar (-Rp...)
assert.strictEqual(Copy.rupiah(-250000), '-Rp250.000');

console.log('ALL 46 ASSERTIONS PASSED');
