// Kalkulator BOM & Model Bisnis TaniJaga: fokus penuh irigasi pipa Safe AWD tenaga surya (acuan harga eceran marketplace Indonesia 2026).
(function (root) {
  'use strict';

  const SENSOR_TIERS = {
    ekonomis: {
      id: 'ekonomis',
      name: 'Ekonomis (Prototipe / MVP)',
      shortName: 'Ekonomis',
      lifespan: '3–6 bulan',
      recommended: false,
      badge: 'Uji Coba',
      soilSensor: { name: 'Capacitive V2.0 lapis resin epoxy', price: 25000 },
      waterSensor: { name: 'Ultrasonik JSN-SR04T v3.0 (blind zone 25 cm)', price: 85000 },
      valveUnit: { name: 'Motorized Valve standar 3/4" + Relay', price: 290000 },
      flowSensor: { name: 'Flow Sensor plastik YF-S201', price: 35000 },
      powerBox: { name: 'Solar 10Wp + LiFePO4 6Ah + Box IP65 + Tiang/Kabel', price: 800000 },
      extraClusterCost: 0,
      extraClusterLabel: 'Kontrol penuh lewat aplikasi web & persetujuan petani (human-in-the-loop)',
      pros: ['Modal awal paling murah untuk uji fungsi lapangan.', 'Cukup untuk demo prototipe atau riset singkat 1 musim.'],
      cons: ['Sensor tanah cepat drift/korosi di lumpur sawah.', 'JSN-SR04T butuh tabung air lebih tinggi karena blind zone 25 cm.', 'Flow plastik rawan getas terkena panas matahari.'],
      rentMonthlyPerPlot: 135000,
      rentBasePerPlot: 95000,
      rentPer1000m2: 20000,
    },
    medium: {
      id: 'medium',
      name: 'Medium (Rekomendasi Lapangan)',
      shortName: 'Medium',
      lifespan: '2–3 tahun',
      recommended: true,
      badge: 'Rekomendasi',
      soilSensor: { name: 'DFRobot SEN0193 Gravity Capacitive + resin konektor', price: 200000 },
      waterSensor: { name: 'Ultrasonik A02YYUW IP67 (blind zone 3 cm)', price: 340000 },
      valveUnit: { name: 'Brass Motorized Ball Valve 1" 12V + Relay', price: 440000 },
      flowSensor: { name: 'Brass Flow Sensor YF-B10 1" (kuningan)', price: 220000 },
      powerBox: { name: 'Solar 10Wp + SCC + LiFePO4 6Ah + Box IP65 + Tiang/Kabel', price: 850000 },
      extraClusterCost: 0,
      extraClusterLabel: 'Kontrol penuh lewat aplikasi web & persetujuan petani (human-in-the-loop)',
      pros: ['A02YYUW non-kontak anti-lumpur dengan blind zone hanya 3 cm.', 'Katup dan flow meter kuningan tahan panas dan air keruh sawah.', 'Seimbang antara harga sewa terjangkau dan umur pakai 2–3 tahun.'],
      cons: ['Kabel sensor tanah analog SEN0193 idealnya maksimal 2–3 meter dari box node.', 'Konektor SEN0193 perlu dilapisi resin/silikon agar tahan kelembapan sawah.'],
      rentMonthlyPerPlot: 175000,
      rentBasePerPlot: 125000,
      rentPer1000m2: 25000,
    },
    pro: {
      id: 'pro',
      name: 'Pro (Agri-Grade Industrial)',
      shortName: 'Pro Agri-Grade',
      lifespan: '3–5+ tahun',
      recommended: false,
      badge: 'Tahan Lama',
      soilSensor: { name: 'Industrial Soil Moisture & Temp RS485 IP68 + MAX485', price: 800000 },
      waterSensor: { name: 'Ultrasonik A02YYUW IP67 (atau opsi QDY30A IP68)', price: 340000 },
      valveUnit: { name: 'Brass Motorized Ball Valve 1" 12V IP67 + Relay', price: 440000 },
      flowSensor: { name: 'Brass Flow Sensor YF-B10 1" (kuningan)', price: 220000 },
      powerBox: { name: 'Solar 10Wp + SCC + LiFePO4 6Ah + Box IP65 + Tiang/Kabel', price: 860000 },
      extraClusterCost: 0,
      extraClusterLabel: 'Kontrol penuh lewat aplikasi web & persetujuan petani (human-in-the-loop)',
      pros: ['Probe stainless IP68 cor resin tahan rendam lumpur bertahun-tahun.', 'Kabel RS485 Modbus stabil ditarik puluhan meter tanpa noise.', 'Seluruh komponen utama kelas industri tahan cuaca ekstrem.'],
      cons: ['Investasi awal jauh lebih tinggi (cocok untuk BUMDes, CSR, atau klaster besar).', 'Waktu pengadaan sensor RS485 lebih lama dibanding tipe standar.'],
      rentMonthlyPerPlot: 235000,
      rentBasePerPlot: 165000,
      rentPer1000m2: 35000,
    },
  };

  const SCALES = {
    mandiri: {
      id: 'mandiri',
      name: 'Sawah Mandiri (1 Petak)',
      shortLabel: 'Mandiri · 1 Sawah',
      plots: 1,
      pipeMeters: 20,
      hasGateway: false,
      direct4GCost: 850000,
      gatewayCost: 0,
      aiSubMonthlyPerPlot: 75000,
      rentSurchargeMonthly: 45000,
      activationPerPlot: 500000,
    },
    komunitas: {
      id: 'komunitas',
      name: 'Kelompok Tani (1 Pipa, 5 Petak)',
      shortLabel: 'Komunitas · 5 Sawah',
      plots: 5,
      pipeMeters: 100,
      hasGateway: true,
      direct4GCost: 0,
      gatewayCost: 2150000,
      aiSubMonthlyPerPlot: 65000,
      rentSurchargeMonthly: 0,
      activationPerPlot: 500000,
    },
  };

  // Aturan skala sensor per petak (1 sumber kebenaran untuk pricing, UI & 3D):
  // - 1 sensor tanah per 2.500 m2 (0,25 ha) agar perbedaan kering/basah petak luas terbaca merata
  // - 1 node lengkap (ESP32+Surya + tabung air + katup cabang) per 5.000 m2 (0,5 ha)
  function calcPlotHardware(areaM2) {
    const safeArea = Math.max(100, areaM2 || 2000);
    const soilProbes = Math.max(1, Math.ceil(safeArea / 2500));
    const nodes = Math.max(1, Math.ceil(safeArea / 5000));
    return {
      nodes,
      soilProbes,
      waterTubes: nodes,
      valves: nodes,
    };
  }

  function normalizePlotSpecs(baseScale, opts) {
    if (Array.isArray(opts.plotSpecs) && opts.plotSpecs.length > 0) {
      return opts.plotSpecs.slice(0, 10).map((p, idx) => {
        const widthM = Math.max(8, Math.min(120, parseInt(p.widthM, 10) || 20));
        const lengthM = Math.max(15, Math.min(200, parseInt(p.lengthM, 10) || 100));
        const areaM2 = widthM * lengthM;
        return {
          id: p.id || 'sawah' + (idx + 1),
          name: p.name || 'Sawah ' + (idx + 1),
          owner: (p.owner || 'Petani ' + (idx + 1)).trim(),
          widthM,
          lengthM,
          areaM2,
          hw: calcPlotHardware(areaM2),
        };
      });
    }
    const count = Math.max(1, Math.min(10, parseInt(opts.plots, 10) || baseScale.plots));
    const list = [];
    for (let i = 0; i < count; i++) {
      const areaM2 = 2000;
      list.push({
        id: 'sawah' + (i + 1),
        name: count === 1 ? 'Sawah saya' : 'Sawah ' + (i + 1),
        owner: count === 1 ? 'Pemilik' : 'Petani ' + (i + 1),
        widthM: 20,
        lengthM: 100,
        areaM2,
        hw: calcPlotHardware(areaM2),
      });
    }
    return list;
  }

  function calculatePackage(scaleId, tierId, customOpts) {
    const opts = customOpts || {};
    const baseScale = SCALES[scaleId] || SCALES.komunitas;
    const tier = SENSOR_TIERS[tierId] || SENSOR_TIERS.medium;

    const plotSpecs = normalizePlotSpecs(baseScale, opts);
    const plots = plotSpecs.length;
    const isStandalone = plots === 1;
    const totalAreaM2 = plotSpecs.reduce((s, p) => s + p.areaM2, 0);
    const totalAreaHa = Number((totalAreaM2 / 10000).toFixed(2));
    const autoPipeMeters = plotSpecs.reduce((s, p) => s + p.widthM, 0);
    const pipeMeters = Math.max(12, Math.min(500, parseInt(opts.pipeMeters, 10) || autoPipeMeters));
    const farmers = Math.max(1, Math.min(30, parseInt(opts.farmers, 10) || plots));
    const sponsorPipe = Boolean(opts.sponsorPipe);
    const splitMode = opts.splitMode === 'equal' ? 'equal' : 'proportional';

    // Total jumlah sensor & node dari seluruh petak (otomatis naik jika ada petak besar >0,25 ha / >0,5 ha)
    const totalNodes = plotSpecs.reduce((s, p) => s + p.hw.nodes, 0);
    const totalSoilProbes = plotSpecs.reduce((s, p) => s + p.hw.soilProbes, 0);
    const totalWaterTubes = plotSpecs.reduce((s, p) => s + p.hw.waterTubes, 0);
    const totalValves = plotSpecs.reduce((s, p) => s + p.hw.valves, 0);

    const scale = {
      ...baseScale,
      id: isStandalone ? 'mandiri' : 'komunitas',
      name: isStandalone
        ? 'Sawah Mandiri (' + plotSpecs[0].widthM + '×' + plotSpecs[0].lengthM + ' m)'
        : 'Kelompok Tani (' + plots + ' Petak · ' + totalAreaHa.toLocaleString('id-ID') + ' ha)',
      plots,
      totalNodes,
      totalSoilProbes,
      pipeMeters,
      totalAreaM2,
      totalAreaHa,
      farmers,
      hasGateway: !isStandalone || totalNodes > 1,
      direct4GCost: !isStandalone || totalNodes > 1 ? 0 : 1050000,
      gatewayCost: !isStandalone || totalNodes > 1 ? 2150000 : 0,
      aiSubMonthlyPerPlot: isStandalone ? 75000 : 65000,
      rentSurchargeMonthly: isStandalone ? 45000 : 0,
      activationPerPlot: 500000,
      farmersCount: farmers + ' petani (' + totalAreaM2.toLocaleString('id-ID') + ' m²)',
    };

    // --- A. Rincian Field Node & Sensor (mengikuti luas tiap petak!) ---
    const mcuName = scale.hasGateway ? 'ESP32 DevKit + Modul LoRa SX1278 Ra-02' : 'ESP32 DevKit (kontroler utama)';
    const mcuPrice = scale.hasGateway ? 195000 : 95000;

    const iotNodeItems = [
      { group: 'A. Perangkat IoT & Sensor Lapangan', name: mcuName + ' (1 node per 0,5 ha)', qty: totalNodes, unit: 'unit', unitPrice: mcuPrice, subtotal: mcuPrice * totalNodes },
      { group: 'A. Perangkat IoT & Sensor Lapangan', name: 'Sensor tanah: ' + tier.soilSensor.name + ' (1 per 0,25 ha)', qty: totalSoilProbes, unit: 'unit', unitPrice: tier.soilSensor.price, subtotal: tier.soilSensor.price * totalSoilProbes },
      { group: 'A. Perangkat IoT & Sensor Lapangan', name: 'Sensor tinggi air: ' + tier.waterSensor.name + ' (1 per 0,5 ha)', qty: totalWaterTubes, unit: 'unit', unitPrice: tier.waterSensor.price, subtotal: tier.waterSensor.price * totalWaterTubes },
      { group: 'A. Perangkat IoT & Sensor Lapangan', name: 'Katup otomatis: ' + tier.valveUnit.name + ' (1 per 0,5 ha)', qty: totalValves, unit: 'unit', unitPrice: tier.valveUnit.price, subtotal: tier.valveUnit.price * totalValves },
      { group: 'A. Perangkat IoT & Sensor Lapangan', name: 'Daya & box: ' + tier.powerBox.name, qty: totalNodes, unit: 'paket', unitPrice: tier.powerBox.price, subtotal: tier.powerBox.price * totalNodes },
    ];
    const nodesTotalCogs = iotNodeItems.reduce((sum, i) => sum + i.subtotal, 0);
    const nodeUnitCogs = Math.round(nodesTotalCogs / plots);

    // --- B. Perangkat Bersama 1 Jalur Pipa ---
    const iotSharedItems = [
      {
        group: 'B. Perangkat Bersama (1 Jalur Pipa)',
        name: scale.hasGateway
          ? 'Gateway 4G LTE A7670C + LoRa + Solar 20Wp + LiFePO4 12Ah + Box IP65'
          : 'Modul 4G LTE A7670C Mandiri + Upgrade Solar 20Wp & LiFePO4 12Ah',
        qty: 1,
        unit: 'unit',
        unitPrice: scale.hasGateway ? scale.gatewayCost : scale.direct4GCost,
        subtotal: scale.hasGateway ? scale.gatewayCost : scale.direct4GCost,
      },
      {
        group: 'B. Perangkat Bersama (1 Jalur Pipa)',
        name: 'Pengukur aliran pangkal pipa: ' + tier.flowSensor.name,
        qty: 1,
        unit: 'unit',
        unitPrice: tier.flowSensor.price,
        subtotal: tier.flowSensor.price,
      },
    ];

    const sharedHardwareCogs = iotSharedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const totalIotCogs = nodesTotalCogs + sharedHardwareCogs;

    // --- C. Infrastruktur Pipa & Mekanikal ---
    let pipeItems;
    if (isStandalone && totalValves === 1) {
      const pipe1Sticks = Math.ceil(pipeMeters / 4);
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (' + pipeMeters + ' m, cabang & tabung air)', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 55000, subtotal: pipe1Sticks * 55000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 1" (saring lumut)', qty: 1, unit: 'unit', unitPrice: 180000, subtotal: 180000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" (bypass darurat)', qty: 1, unit: 'unit', unitPrice: 50000, subtotal: 50000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, Watermur/Union 1", Lem & Seal Tape', qty: 1, unit: 'paket', unitPrice: 570000, subtotal: 570000 },
      ];
    } else {
      const pipe2Sticks = Math.ceil(pipeMeters / 4);
      const pipe1Sticks = totalValves * 2;
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 2" Rucika (pipa induk ' + pipeMeters + ' m sesuai lebar lahan)', qty: pipe2Sticks, unit: 'btg (4m)', unitPrice: 120000, subtotal: pipe2Sticks * 120000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (cabang katup, bypass & tabung air)', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 55000, subtotal: pipe1Sticks * 55000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 2" (pangkal pipa induk)', qty: 1, unit: 'unit', unitPrice: 300000, subtotal: 300000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" (bypass darurat tiap titik katup)', qty: totalValves, unit: 'unit', unitPrice: 50000, subtotal: totalValves * 50000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, Tee Reducer, Watermur 1", Lem & Seal Tape', qty: totalValves, unit: 'set', unitPrice: 130000, subtotal: totalValves * 130000 },
      ];
    }
    const pipeCost = pipeItems.reduce((sum, i) => sum + i.subtotal, 0);

    // --- D. Instalasi & Pelatihan ---
    const installCost = isStandalone && totalNodes === 1 ? 450000 : totalNodes * 300000;
    const installItems = [
      { group: 'D. Instalasi & Pelatihan', name: 'Pemasangan pipa/node, kalibrasi sensor & pelatihan petani', qty: totalNodes, unit: 'node', unitPrice: Math.round(installCost / totalNodes), subtotal: installCost },
    ];

    const lineItems = [...iotNodeItems, ...iotSharedItems, ...pipeItems, ...installItems];
    const totalWithPipeAndInstall = totalIotCogs + pipeCost + installCost;

    // --- Skema 1: SEWA PENUH (mengikuti ukuran & jumlah node tiap petak) ---
    const rawPlotRents = plotSpecs.map((p) => {
      const areaUnits = p.areaM2 / 1000;
      const extraNodeFee = (p.hw.nodes - 1) * 50000; // tambahan sewa node ekstra untuk petak >0,5 ha
      const monthly =
        Math.round((tier.rentBasePerPlot + areaUnits * tier.rentPer1000m2 + extraNodeFee + scale.rentSurchargeMonthly) / 1000) * 1000;
      return monthly;
    });
    const rentMonthlyTotal = rawPlotRents.reduce((s, v) => s + v, 0);
    const rentMonthlyPerPlot = Math.round(rentMonthlyTotal / plots);
    const rentActivation = scale.activationPerPlot * totalNodes;
    const rentSeasonalTotal = rentMonthlyTotal * 4;
    const rentYear1Total = rentActivation + rentMonthlyTotal * 12;
    const rent3YearTotal = rentActivation + rentMonthlyTotal * 36;

    const opexAiCloud = totalNodes * 10000;
    const opexSim4g = 100000;
    const opexMaintenance = totalNodes * 35000;
    const monthlyOpexTaniJaga = opexAiCloud + opexSim4g + opexMaintenance;
    const annualOpexTaniJaga = monthlyOpexTaniJaga * 12;

    const monthlyContribMargin = Math.max(10000, rentMonthlyTotal - monthlyOpexTaniJaga);
    const remainingHardwareAfterActivation = Math.max(0, totalIotCogs - rentActivation);
    const paybackMonths = Number((remainingHardwareAfterActivation / monthlyContribMargin).toFixed(1));

    const year1RevenueSewa = rentYear1Total;
    const year2RevenueSewa = rentMonthlyTotal * 12;
    const year3RevenueSewa = rentMonthlyTotal * 12;
    const year3Replacement = Math.round(totalIotCogs * 0.12);
    const year1NetSewa = year1RevenueSewa - totalIotCogs - annualOpexTaniJaga;
    const year2NetSewa = year2RevenueSewa - annualOpexTaniJaga;
    const year3NetSewa = year3RevenueSewa - annualOpexTaniJaga - year3Replacement;

    // --- Skema 2: BELI PUTUS HARDWARE + LANGGANAN AGEN AI ---
    const buyHardwarePrice = Math.round((totalIotCogs * 1.25) / 10000) * 10000;
    const buyUpfrontTotal = buyHardwarePrice + installCost;
    const rawPlotAiSubs = plotSpecs.map((p) => {
      const extraArea = Math.max(0, (p.areaM2 - 2000) / 1000);
      return Math.round((scale.aiSubMonthlyPerPlot + extraArea * 5000) / 1000) * 1000;
    });
    const buyAiMonthlyTotal = rawPlotAiSubs.reduce((s, v) => s + v, 0);
    const buyAiMonthlyPerPlot = Math.round(buyAiMonthlyTotal / plots);
    const buyAiSeasonalTotal = buyAiMonthlyTotal * 4;
    const buyYear1Total = buyUpfrontTotal + buyAiMonthlyTotal * 12;
    const buy3YearTotal = buyUpfrontTotal + buyAiMonthlyTotal * 36;

    const buyAnnualOpex = (totalNodes * 10000 + 100000 + totalNodes * 12000) * 12;
    const buyYear1Net = buyHardwarePrice - totalIotCogs + buyAiMonthlyTotal * 12 - buyAnnualOpex;
    const buyYear2Net = buyAiMonthlyTotal * 12 - buyAnnualOpex;
    const buyYear3Net = buyAiMonthlyTotal * 12 - buyAnnualOpex;

    // --- Pembagian Per Petak / Pemilik ---
    const farmerPipeBurden = sponsorPipe ? 0 : pipeCost;

    const perPlotShares = plotSpecs.map((p, idx) => {
      const areaShare = totalAreaM2 > 0 ? p.areaM2 / totalAreaM2 : 1 / plots;
      const equalShare = 1 / plots;
      const share = splitMode === 'proportional' ? areaShare : equalShare;
      const sewaMonthly = splitMode === 'proportional' ? rawPlotRents[idx] : Math.round(rentMonthlyTotal * equalShare);
      const beliMonthly = splitMode === 'proportional' ? rawPlotAiSubs[idx] : Math.round(buyAiMonthlyTotal * equalShare);
      const sewaUpfront = Math.round((rentActivation + farmerPipeBurden) * share);
      const beliUpfront = Math.round((buyUpfrontTotal + farmerPipeBurden) * share);

      return {
        id: p.id,
        name: p.name,
        owner: p.owner,
        widthM: p.widthM,
        lengthM: p.lengthM,
        areaM2: p.areaM2,
        hw: p.hw,
        sharePct: Math.round(share * 100),
        sewaMonthly,
        sewaSeasonal: sewaMonthly * 4,
        sewaUpfront,
        beliMonthly,
        beliSeasonal: beliMonthly * 4,
        beliUpfront,
      };
    });

    const split = {
      mode: splitMode,
      farmers,
      sponsorPipe,
      sponsorPipeAmount: sponsorPipe ? pipeCost : 0,
      farmerPipeTotal: farmerPipeBurden,
      farmerPipePerPerson: Math.round(farmerPipeBurden / farmers),
      sewaUpfrontPerFarmer: Math.round((rentActivation + farmerPipeBurden) / farmers),
      sewaMonthlyPerFarmer: Math.round(rentMonthlyTotal / farmers),
      sewaSeasonalPerFarmer: Math.round(rentSeasonalTotal / farmers),
      beliUpfrontPerFarmer: Math.round((buyUpfrontTotal + farmerPipeBurden) / farmers),
      beliMonthlyPerFarmer: Math.round(buyAiMonthlyTotal / farmers),
      beliSeasonalPerFarmer: Math.round(buyAiSeasonalTotal / farmers),
      perPlotShares,
    };

    return {
      scale,
      tier,
      plotSpecs,
      lineItems,
      bom: {
        nodeUnitCogs,
        nodesTotalCogs,
        sharedHardwareCogs,
        totalIotCogs,
        iotCogsWholesale: Math.round(totalIotCogs * 0.8),
        iotCogsPerPlot: Math.round(totalIotCogs / plots),
        pipeCost,
        installCost,
        totalWithPipeAndInstall,
        grandTotalPerPlot: Math.round(totalWithPipeAndInstall / plots),
      },
      sewa: {
        activation: rentActivation,
        monthlyPerPlot: rentMonthlyPerPlot,
        monthlyTotal: rentMonthlyTotal,
        seasonalTotal: rentSeasonalTotal,
        year1Total: rentYear1Total,
        threeYearTotal: rent3YearTotal,
        paybackMonths,
        monthlyOpexTaniJaga,
        opexBreakdown: { aiCloud: opexAiCloud, sim4g: opexSim4g, maintenance: opexMaintenance },
        cashflow: {
          year1Revenue: year1RevenueSewa,
          year2Revenue: year2RevenueSewa,
          year3Revenue: year3RevenueSewa,
          annualOpex: annualOpexTaniJaga,
          year3Replacement,
          year1Net: year1NetSewa,
          year2Net: year2NetSewa,
          year3Net: year3NetSewa,
          threeYearNet: year1NetSewa + year2NetSewa + year3NetSewa,
        },
      },
      beli: {
        hardwarePrice: buyHardwarePrice,
        upfrontTotal: buyUpfrontTotal,
        aiMonthlyPerPlot: buyAiMonthlyPerPlot,
        aiMonthlyTotal: buyAiMonthlyTotal,
        aiSeasonalTotal: buyAiSeasonalTotal,
        year1Total: buyYear1Total,
        threeYearTotal: buy3YearTotal,
        cashflow: {
          annualOpex: buyAnnualOpex,
          year1Net: buyYear1Net,
          year2Net: buyYear2Net,
          year3Net: buyYear3Net,
          threeYearNet: buyYear1Net + buyYear2Net + buyYear3Net,
        },
      },
      split,
    };
  }

  function toSpreadsheetTsv(pkg, pay) {
    const lines = [
      ['TaniJaga — Rincian BOM & Pembagian Lahan (' + pkg.scale.name + ' / Tier ' + pkg.tier.shortName + ')'].join('\t'),
      ['Kategori', 'Komponen', 'Qty', 'Satuan', 'Harga Satuan (Rp)', 'Subtotal (Rp)'].join('\t'),
    ];
    pkg.lineItems.forEach((item) => {
      lines.push([item.group, item.name, item.qty, item.unit, item.unitPrice, item.subtotal].join('\t'));
    });
    lines.push(['TOTAL', 'Total Investasi Fisik + IoT + Pasang', pkg.scale.plots, 'petak', pkg.bom.grandTotalPerPlot, pkg.bom.totalWithPipeAndInstall].join('\t'));
    lines.push('');
    lines.push(['Pembagian per Petak (' + (pkg.split.mode === 'proportional' ? 'Proporsional Luas' : 'Bagi Rata') + ')'].join('\t'));
    lines.push(['Petak', 'Pemilik', 'Ukuran (m)', 'Luas (m2)', 'Node', 'Sensor Tanah', 'Porsi (%)', 'Awal (Rp)', 'Bulanan (Rp)', 'Per Musim 4 Bln (Rp)'].join('\t'));
    pkg.split.perPlotShares.forEach((s) => {
      lines.push([
        s.name,
        s.owner,
        s.widthM + 'x' + s.lengthM,
        s.areaM2,
        s.hw.nodes,
        s.hw.soilProbes,
        s.sharePct + '%',
        pay === 'sewa' ? s.sewaUpfront : s.beliUpfront,
        pay === 'sewa' ? s.sewaMonthly : s.beliMonthly,
        pay === 'sewa' ? s.sewaSeasonal : s.beliSeasonal,
      ].join('\t'));
    });
    lines.push('');
    lines.push(['Ringkasan Finance', pay === 'sewa' ? 'Sewa Penuh (IoT-as-a-Service)' : 'Beli Putus + Langganan AI'].join('\t'));
    if (pay === 'sewa') {
      lines.push(['Balik Modal Alat (Bulan)', pkg.sewa.paybackMonths].join('\t'));
      lines.push(['Arus Kas Bersih Tahun 1 / 2 / 3', pkg.sewa.cashflow.year1Net, pkg.sewa.cashflow.year2Net, pkg.sewa.cashflow.year3Net].join('\t'));
    } else {
      lines.push(['Total Biaya 3 Tahun (Alat + AI)', pkg.beli.threeYearTotal].join('\t'));
      lines.push(['Laba Kotor TaniJaga Tahun 1 / 2 / 3', pkg.beli.cashflow.year1Net, pkg.beli.cashflow.year2Net, pkg.beli.cashflow.year3Net].join('\t'));
    }
    return lines.join('\n');
  }

  const api = { SENSOR_TIERS, SCALES, calcPlotHardware, calculatePackage, toSpreadsheetTsv };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaPricing = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
