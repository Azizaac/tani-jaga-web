const assert = require('assert');
const { evaluateIrrigation, buildClusterQueue, formatPlotIdentity, computeClusterReport, calcAreaWaterLiters } = require('./engine.js');
const { calcPlotHardware, calculatePackage, toSpreadsheetTsv } = require('./pricing.js');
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

// --- Engine Tests (1-15) ---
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

// --- Pricing & Business Model Tests (16-24) ---
const komMed = calculatePackage('komunitas', 'medium');
const komPro = calculatePackage('komunitas', 'pro');
const manMed = calculatePackage('mandiri', 'medium');

assert.ok(komMed.bom.totalIotCogs < komPro.bom.totalIotCogs);
assert.strictEqual(komMed.bom.totalIotCogs, 12495000);
assert.strictEqual(komMed.bom.pipeCost, 4750000);
assert.strictEqual(komMed.bom.totalWithPipeAndInstall, 18745000);
assert.ok(komMed.bom.iotCogsPerPlot < manMed.bom.iotCogsPerPlot);
assert.ok(komMed.beli.aiMonthlyPerPlot < manMed.beli.aiMonthlyPerPlot);
assert.strictEqual(komMed.beli.upfrontTotal, 18990000);
assert.strictEqual(komMed.beli.aiMonthlyTotal, 325000);
assert.strictEqual(komMed.beli.aiYearlyTotal, 3900000);
assert.strictEqual(komMed.beli.monthlyOpexAi, 85000);
assert.ok(komMed.beli.cashflow.threeYearNet > 12000000);

// --- Bahasa awam (25-31) ---
assert.strictEqual(Copy.describeWater(-2), '2 cm di bawah permukaan tanah');
assert.strictEqual(Copy.describeWater(0), 'Pas di permukaan tanah');
assert.strictEqual(Copy.describeWater(4), 'Tergenang 4 cm di atas tanah');
assert.strictEqual(Copy.plotStatus('IRRIGATE', false).label, 'Perlu air');
assert.strictEqual(Copy.plotStatus('IRRIGATE', true).label, 'Sedang diairi');
assert.strictEqual(Copy.plotStatus('STOP_ANOMALY', true).label, 'Ada masalah');
assert.ok(Copy.headline('IRRIGATE', 'Sawah 2', 10).includes('10 menit'));

// --- Kustomisasi lahan, pembagian petani & BOM Finance (32-48) ---
const custom8 = calculatePackage('komunitas', 'medium', { plots: 8, pipeMeters: 160, farmers: 16, sponsorPipe: true });
assert.strictEqual(custom8.scale.plots, 8);
assert.strictEqual(custom8.split.farmers, 16);
assert.strictEqual(custom8.split.farmerPipeTotal, 0);
assert.strictEqual(custom8.split.beliMonthlyPerFarmer, Math.round(custom8.beli.aiMonthlyTotal / 16));

const sumLineItems = custom8.lineItems.reduce((acc, item) => acc + item.subtotal, 0);
assert.strictEqual(sumLineItems, custom8.bom.totalWithPipeAndInstall);

const tsv = toSpreadsheetTsv(custom8);
assert.ok(tsv.includes('Total Investasi Fisik') && tsv.includes('Beli Putus (+40%'));

assert.deepStrictEqual(calcPlotHardware(2000), { nodes: 1, soilProbes: 1, waterTubes: 1, valves: 1 });
assert.deepStrictEqual(calcPlotHardware(4000), { nodes: 1, soilProbes: 2, waterTubes: 1, valves: 1 });
assert.deepStrictEqual(calcPlotHardware(6000), { nodes: 2, soilProbes: 3, waterTubes: 2, valves: 2 });
assert.deepStrictEqual(calcPlotHardware(10000), { nodes: 2, soilProbes: 4, waterTubes: 2, valves: 2 });

const mixedPkg = calculatePackage('komunitas', 'medium', {
  plotSpecs: [
    { owner: 'Pak Budi', widthM: 20, lengthM: 100 },
    { owner: 'Pak Joko', widthM: 60, lengthM: 100 },
    { owner: 'Bu Sari', widthM: 15, lengthM: 60 },
  ],
  splitMode: 'proportional',
});
assert.strictEqual(mixedPkg.scale.pipeMeters, 95);
assert.strictEqual(mixedPkg.scale.totalAreaM2, 8900);
assert.strictEqual(mixedPkg.scale.totalNodes, 4);
assert.strictEqual(mixedPkg.scale.totalSoilProbes, 5);
assert.ok(mixedPkg.split.perPlotShares[1].beliUpfront > mixedPkg.split.perPlotShares[2].beliUpfront);
assert.strictEqual(mixedPkg.lineItems.reduce((a, b) => a + b.subtotal, 0), mixedPkg.bom.totalWithPipeAndInstall);
assert.strictEqual(Copy.rupiah(-250000), '-Rp250.000');

// --- Siklus penuh 5 fase (0–115 HST) + koreksi tanah berpasir (49-55) ---
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'awaltanam', paddyWaterCm: 0, soilMoisture: 74 }, { rainChancePct: 10, rainMm: 0 }).action, 'IRRIGATE');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'awaltanam', paddyWaterCm: 6, soilMoisture: 92 }, { rainChancePct: 10, rainMm: 0 }).action, 'DRAIN_WARNING');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'pembungaan', paddyWaterCm: 1, soilMoisture: 76 }, { rainChancePct: 10, rainMm: 0 }).action, 'IRRIGATE');
const fullCycleQueue = buildClusterQueue([
  { ...basePlot, id: 'p1', name: 'Sawah 1', stageId: 'vegetatif', paddyWaterCm: -15, soilMoisture: 54 },
  { ...basePlot, id: 'p2', name: 'Sawah 2', stageId: 'generatif', paddyWaterCm: 0, soilMoisture: 68 },
  { ...basePlot, id: 'p3', name: 'Sawah 3', stageId: 'pembungaan', paddyWaterCm: 0, soilMoisture: 72 },
], { rainChancePct: 10, rainMm: 0 });
assert.strictEqual(fullCycleQueue.needsQueue[0].plotId, 'p3');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'vegetatif', soilType: 'berpasir', paddyWaterCm: -11, soilMoisture: 58 }, { rainChancePct: 10, rainMm: 0 }).action, 'IRRIGATE');
assert.strictEqual(evaluateIrrigation({ ...basePlot, stageId: 'vegetatif', soilType: 'lempung', paddyWaterCm: -11, soilMoisture: 58 }, { rainChancePct: 10, rainMm: 0 }).action, 'HOLD');

// --- Kesesuaian Proposal Tech League: Bypass Manual, Laporan C.3/J.1, Anonimisasi UU PDP (56-65) ---
const bypassRes = evaluateIrrigation({ ...basePlot, manualBypass: true }, { rainChancePct: 10, rainMm: 0 });
assert.strictEqual(bypassRes.action, 'MANUAL_BYPASS');
assert.strictEqual(Copy.plotStatus('MANUAL_BYPASS', false).label, 'Bypass manual');
assert.ok(Copy.headline('MANUAL_BYPASS', 'Sawah 2', 0).includes('bypass manual'));

const repDefault = computeClusterReport(clusterPlots, { approved: 17, rejected: 3, anomaliesDetected: 2, sessionLiters: 0, awdDryDays: 18 });
assert.ok(repDefault.waterSavedPct >= 25);
assert.ok(repDefault.pumpSavedPct >= 20);
assert.strictEqual(repDefault.approvalRatePct, 85);
assert.ok(repDefault.ch4ReductionPct >= 30 && repDefault.ch4ReductionPct <= 40);

const repAfterApprove = computeClusterReport(clusterPlots, { approved: 18, rejected: 3, anomaliesDetected: 3, sessionLiters: 280, awdDryDays: 18 });
assert.strictEqual(repAfterApprove.approvalRatePct, 86);
assert.strictEqual(repAfterApprove.sessionLiters, 280);

assert.strictEqual(formatPlotIdentity({ name: 'Sawah 2', owner: 'Pak Slamet' }, 1, true), 'Petak #2 (Anonim)');
assert.strictEqual(formatPlotIdentity({ name: 'Sawah 2', owner: 'Pak Slamet' }, 1, false), 'Sawah 2 · Pak Slamet');

// --- Fisika Volume & Durasi Irigasi Berbasis Luas Petak Riil (66-72) ---
assert.strictEqual(calcAreaWaterLiters(2500, 0, 4), 100000); // 2.500 m² × 4 cm × 10 L/m²
assert.strictEqual(calcAreaWaterLiters(1600, -15, 4), 124000); // (15×2,5 + 4×10) × 1.600
const smallPlotIrr = evaluateIrrigation({ ...basePlot, stageId: 'pembungaan', paddyWaterCm: 0, soilMoisture: 72, areaM2: 900, hw: { valves: 1 } }, { rainChancePct: 10, rainMm: 0 });
const bigPlotIrr = evaluateIrrigation({ ...basePlot, stageId: 'pembungaan', paddyWaterCm: 0, soilMoisture: 72, areaM2: 3000, hw: { valves: 1 } }, { rainChancePct: 10, rainMm: 0 });
assert.ok(bigPlotIrr.estimatedLiters > smallPlotIrr.estimatedLiters * 3);
assert.ok(bigPlotIrr.recommendedMinutes > smallPlotIrr.recommendedMinutes * 3);
assert.strictEqual(Copy.formatDuration(150), '2 jam 30 mnt');
assert.strictEqual(Copy.formatDuration(45), '45 menit');
assert.ok(Copy.formatVolume(75000).includes('75 m³'));

console.log('ALL 72 ASSERTIONS PASSED');
