// Kalkulator BOM & Model Bisnis TaniJaga: fokus penuh Padi Sawah Safe AWD tenaga surya (harga eceran pasar Indonesia 2026).
(function (root) {
  'use strict';

  const SENSOR_TIERS = {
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
      pros: ['A02YYUW non-kontak anti-lumpur dengan blind zone hanya 3 cm.', 'Katup dan flow meter kuningan tahan panas dan air keruh sawah.', 'Seimbang antara harga beli terjangkau dan umur pakai 2–3 tahun.'],
      cons: ['Kabel sensor tanah analog SEN0193 idealnya maksimal 2–3 meter dari box node.', 'Konektor SEN0193 perlu dilapisi resin/silikon agar tahan kelembapan sawah.'],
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
      cons: ['Investasi awal lebih tinggi (cocok untuk BUMDes, CSR, atau klaster besar).', 'Waktu pengadaan sensor RS485 lebih lama dibanding tipe standar.'],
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
      direct4GCost: 1050000,
      gatewayCost: 0,
      aiSubMonthlyPerPlot: 75000,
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
    },
  };

  // Aturan skala sensor per petak padi (1 sumber kebenaran untuk pricing, UI & 3D):
  // - 1 sensor tanah per 2.500 m2 (0,25 ha)
  // - 1 node lengkap (ESP32+Surya + tabung air AWD + katup cabang) per 5.000 m2 (0,5 ha)
  function calcPlotHardware(areaM2) {
    const safeArea = Math.max(100, areaM2 || 2000);
    const soilProbes = Math.max(1, Math.ceil(safeArea / 2500));
    const nodes = Math.max(1, Math.ceil(safeArea / 5000));
    return { nodes, soilProbes, waterTubes: nodes, valves: nodes };
  }

  function normalizePlotSpecs(baseScale, opts) {
    if (Array.isArray(opts.plotSpecs) && opts.plotSpecs.length > 0) {
      return opts.plotSpecs.slice(0, 10).map((p, idx) => {
        const widthM = Math.max(8, Math.min(250, parseInt(p.widthM, 10) || 20));
        const lengthM = Math.max(15, Math.min(300, parseInt(p.lengthM, 10) || 100));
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
      totalWaterTubes,
      pipeMeters,
      totalAreaM2,
      totalAreaHa,
      farmers,
      hasGateway: !isStandalone || totalNodes > 1,
      direct4GCost: !isStandalone || totalNodes > 1 ? 0 : 1050000,
      gatewayCost: !isStandalone || totalNodes > 1 ? 2150000 : 0,
      aiSubMonthlyPerPlot: isStandalone ? 75000 : 65000,
      farmersCount: farmers + ' petani (' + totalAreaM2.toLocaleString('id-ID') + ' m²)',
    };

    const mcuName = scale.hasGateway ? 'ESP32 DevKit + Modul LoRa SX1278 Ra-02' : 'ESP32 DevKit (kontroler utama)';
    const mcuPrice = scale.hasGateway ? 195000 : 95000;

    const iotNodeItems = [
      {
        group: 'A. Perangkat IoT & Sensor Lapangan',
        name: mcuName + ' (1 node per 0,5 ha)',
        desc: scale.hasGateway
          ? 'Otak kecil di tiap sawah yang membaca semua sensor, menggerakkan katup, dan kirim data jarak jauh via radio LoRa ke Gateway.'
          : 'Otak kontroler utama di sawah yang membaca sensor, menjalankan aturan Safe AWD lokal, dan menggerakkan katup pipa.',
        qty: totalNodes,
        unit: 'unit',
        unitPrice: mcuPrice,
        subtotal: mcuPrice * totalNodes,
        markupEligible: true,
      },
      {
        group: 'A. Perangkat IoT & Sensor Lapangan',
        name: 'Sensor tanah: ' + tier.soilSensor.name + ' (1 per 0,25 ha)',
        desc:
          tier.id === 'pro'
            ? 'Probe stainless IP68 tahan rendam lumpur untuk mengukur kelembapan & suhu tanah padi dengan kabel RS485 anti-gangguan.'
            : 'Probe kapasitif anti-karat yang ditanam di tanah sawah untuk membaca kadar kelembapan tanah secara real-time.',
        qty: totalSoilProbes,
        unit: 'unit',
        unitPrice: tier.soilSensor.price,
        subtotal: tier.soilSensor.price * totalSoilProbes,
        markupEligible: true,
      },
      {
        group: 'A. Perangkat IoT & Sensor Lapangan',
        name: 'Sensor tinggi air AWD: ' + tier.waterSensor.name + ' (1 per 0,5 ha)',
        desc: 'Sensor ultrasonik tahan air (IP67) di atas pipa pantau AWD untuk mengukur tinggi genangan & kedalaman air (-15 cm s.d. +5 cm) tanpa menyentuh lumpur.',
        qty: totalWaterTubes,
        unit: 'unit',
        unitPrice: tier.waterSensor.price,
        subtotal: tier.waterSensor.price * totalWaterTubes,
        markupEligible: true,
      },
      {
        group: 'A. Perangkat IoT & Sensor Lapangan',
        name: 'Katup otomatis: ' + tier.valveUnit.name + ' (1 per 0,5 ha)',
        desc: 'Katup bola kuningan bermotor 12V untuk membuka atau menutup aliran air masuk ke petak sawah setelah disetujui petani di HP.',
        qty: totalValves,
        unit: 'unit',
        unitPrice: tier.valveUnit.price,
        subtotal: tier.valveUnit.price * totalValves,
        markupEligible: true,
      },
      {
        group: 'A. Perangkat IoT & Sensor Lapangan',
        name: 'Daya & box: ' + tier.powerBox.name,
        desc: 'Panel surya 10Wp + baterai LiFePO4 tahan 3–4 hari mendung + boks kedap hujan IP65 + tiang agar alat hidup mandiri tanpa listrik PLN.',
        qty: totalNodes,
        unit: 'paket',
        unitPrice: tier.powerBox.price,
        subtotal: tier.powerBox.price * totalNodes,
        markupEligible: true,
      },
    ];
    const nodesTotalCogs = iotNodeItems.reduce((sum, i) => sum + i.subtotal, 0);
    const nodeUnitCogs = Math.round(nodesTotalCogs / plots);

    const iotSharedItems = [
      {
        group: 'B. Perangkat Bersama (1 Jalur Pipa)',
        name: scale.hasGateway
          ? 'Gateway 4G LTE A7670C + LoRa + Solar 20Wp + LiFePO4 12Ah + Box IP65'
          : 'Modul 4G LTE A7670C Mandiri + Upgrade Solar 20Wp & LiFePO4 12Ah',
        desc: scale.hasGateway
          ? 'Pusat penghubung internet 4G bersama untuk 1 klaster: menerima data LoRa dari semua petak dan meneruskan perintah petani dari aplikasi.'
          : 'Modem internet 4G LTE mandiri dengan panel surya 20Wp & baterai besar agar sawah 1 petak langsung terhubung ke aplikasi HP.',
        qty: 1,
        unit: 'unit',
        unitPrice: scale.hasGateway ? scale.gatewayCost : scale.direct4GCost,
        subtotal: scale.hasGateway ? scale.gatewayCost : scale.direct4GCost,
        markupEligible: true,
      },
      {
        group: 'B. Perangkat Bersama (1 Jalur Pipa)',
        name: 'Pengukur aliran pangkal pipa: ' + tier.flowSensor.name,
        desc: 'Sensor debit air kuningan di pangkal pipa untuk mencatat total liter air irigasi dan mendeteksi pipa bocor atau pompa macet.',
        qty: 1,
        unit: 'unit',
        unitPrice: tier.flowSensor.price,
        subtotal: tier.flowSensor.price,
        markupEligible: true,
      },
    ];

    const sharedHardwareCogs = iotSharedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const totalIotCogs = nodesTotalCogs + sharedHardwareCogs;

    let pipeItems;
    if (isStandalone && totalValves === 1) {
      const pipe1Sticks = Math.ceil(pipeMeters / 4);
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (' + pipeMeters + ' m, cabang & tabung air)', desc: 'Pipa aliran air masuk ke petak sawah sekaligus potongan tabung berlubang untuk sensor tinggi air AWD.', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 55000, subtotal: pipe1Sticks * 55000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 1" (saring lumut)', desc: 'Saringan pangkal pipa untuk menahan lumpur, pasir, dan lumut agar katup otomatis serta sensor debit tidak macet.', qty: 1, unit: 'unit', unitPrice: 180000, subtotal: 180000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" (bypass darurat)', desc: 'Keran putar manual pengaman darurat agar petani tetap bisa mengairi sawah kapan saja meski baterai/sinyal padam.', qty: 1, unit: 'unit', unitPrice: 50000, subtotal: 50000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, Watermur/Union 1", Lem & Seal Tape', desc: 'Sambungan elbow, tee, watermur bongkar-pasang (memudahkan servis katup), lem PVC, dan seal tape anti-bocor.', qty: 1, unit: 'paket', unitPrice: 570000, subtotal: 570000, markupEligible: false },
      ];
    } else {
      const pipe2Sticks = Math.ceil(pipeMeters / 4);
      const pipe1Sticks = totalValves * 2;
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 2" Rucika (pipa induk ' + pipeMeters + ' m sesuai lebar lahan)', desc: 'Jalur pipa induk utama yang membagi air dari pompa/saluran tersier ke seluruh petak anggota klaster.', qty: pipe2Sticks, unit: 'btg (4m)', unitPrice: 120000, subtotal: pipe2Sticks * 120000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (cabang katup, bypass & tabung air AWD)', desc: 'Pipa cabang dari pipa induk menuju tiap petak, jalur bypass darurat, dan tabung pantau tinggi air AWD.', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 55000, subtotal: pipe1Sticks * 55000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 2" (pangkal pipa induk)', desc: 'Saringan besar di pangkal pipa induk untuk menahan lumpur & kotoran agar katup kuningan seluruh petak awet.', qty: 1, unit: 'unit', unitPrice: 300000, subtotal: 300000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" (bypass darurat tiap titik katup)', desc: 'Keran putar manual di setiap petak sebagai jalur darurat jika sinyal/alat sedang perawatan.', qty: totalValves, unit: 'unit', unitPrice: 50000, subtotal: totalValves * 50000, markupEligible: false },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, Tee Reducer, Watermur 1", Lem & Seal Tape', desc: 'Sambungan tee reducer 2" ke 1", watermur bongkar-pasang per katup, lem PVC, dan seal tape.', qty: totalValves, unit: 'set', unitPrice: 130000, subtotal: totalValves * 130000, markupEligible: false },
      ];
    }
    const pipeCost = pipeItems.reduce((sum, i) => sum + i.subtotal, 0);

    const installCost = isStandalone && totalNodes === 1 ? 450000 : totalNodes * 300000;
    const installItems = [
      { group: 'D. Instalasi & Pelatihan', name: 'Pemasangan pipa/node, kalibrasi sensor & pelatihan petani', desc: 'Jasa teknisi pasang lapangan, kalibrasi nol permukaan tanah AWD, tes buka-tutup katup, dan pendampingan petani.', qty: totalNodes, unit: 'node', unitPrice: Math.round(installCost / totalNodes), subtotal: installCost, markupEligible: false },
    ];

    const lineItems = [...iotNodeItems, ...iotSharedItems, ...pipeItems, ...installItems].map((item) => {
      const sellUnitPrice = item.markupEligible ? Math.round((item.unitPrice * 1.4) / 1000) * 1000 : item.unitPrice;
      const sellSubtotal = item.markupEligible ? Math.round((item.subtotal * 1.4) / 1000) * 1000 : item.subtotal;
      return { ...item, sellUnitPrice, sellSubtotal };
    });
    const totalWithPipeAndInstall = totalIotCogs + pipeCost + installCost;

    // --- Skema Penjualan: BELI PUTUS PERANGKAT (+40% di atas eceran, aman 0% diskon) + LANGGANAN AGEN AI TAHUNAN ---
    const buyHardwarePrice = Math.round((totalIotCogs * 1.4) / 10000) * 10000;
    const buyUpfrontTotal = buyHardwarePrice + installCost;
    const rawPlotAiSubs = plotSpecs.map((p) => {
      const extraArea = Math.max(0, (p.areaM2 - 2000) / 1000);
      return Math.round((scale.aiSubMonthlyPerPlot + extraArea * 5000) / 1000) * 1000;
    });
    const buyAiMonthlyTotal = rawPlotAiSubs.reduce((s, v) => s + v, 0);
    const buyAiMonthlyPerPlot = Math.round(buyAiMonthlyTotal / plots);
    const buyAiYearlyTotal = buyAiMonthlyTotal * 12;
    const buyAiYearlyPerPlot = Math.round(buyAiYearlyTotal / plots);
    const buyAiYearlyPrepay = Math.round((buyAiYearlyTotal * 0.9) / 10000) * 10000;
    const buyAiSeasonalTotal = buyAiMonthlyTotal * 4;
    const buyYear1Total = buyUpfrontTotal + buyAiYearlyTotal;
    const buy3YearTotal = buyUpfrontTotal + buyAiYearlyTotal * 3;

    // OPEX riil per klaster (API AI SumoPod + VPS ringan, SIM IoT ~50 MB/bln, dukungan teknis)
    const opexAiCloud = totalNodes * 4000;
    const opexSim4g = 35000;
    const opexSupport = totalNodes * 6000;
    const monthlyOpexAi = opexAiCloud + opexSim4g + opexSupport;
    const buyAnnualOpex = monthlyOpexAi * 12;
    // Cadangan garansi 5% dihitung dari modal eceran penuh (0% asumsi diskon OEM!)
    const warrantyReserve = Math.round(totalIotCogs * 0.05);
    const buyYear1Net = buyHardwarePrice - totalIotCogs - warrantyReserve + buyAiYearlyTotal - buyAnnualOpex;
    const buyYear2Net = buyAiYearlyTotal - buyAnnualOpex;
    const buyYear3Net = buyAiYearlyTotal - buyAnnualOpex;

    const farmerPipeBurden = sponsorPipe ? 0 : pipeCost;

    const perPlotShares = plotSpecs.map((p, idx) => {
      const areaShare = totalAreaM2 > 0 ? p.areaM2 / totalAreaM2 : 1 / plots;
      const equalShare = 1 / plots;
      const share = splitMode === 'proportional' ? areaShare : equalShare;
      const beliMonthly = splitMode === 'proportional' ? rawPlotAiSubs[idx] : Math.round(buyAiMonthlyTotal * equalShare);
      const beliYearly = beliMonthly * 12;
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
        beliMonthly,
        beliYearly,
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
      beliUpfrontPerFarmer: Math.round((buyUpfrontTotal + farmerPipeBurden) / farmers),
      beliMonthlyPerFarmer: Math.round(buyAiMonthlyTotal / farmers),
      beliYearlyPerFarmer: Math.round(buyAiYearlyTotal / farmers),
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
      beli: {
        hardwarePrice: buyHardwarePrice,
        upfrontTotal: buyUpfrontTotal,
        aiMonthlyPerPlot: buyAiMonthlyPerPlot,
        aiMonthlyTotal: buyAiMonthlyTotal,
        aiYearlyPerPlot: buyAiYearlyPerPlot,
        aiYearlyTotal: buyAiYearlyTotal,
        aiYearlyPrepay: buyAiYearlyPrepay,
        aiSeasonalTotal: buyAiSeasonalTotal,
        year1Total: buyYear1Total,
        threeYearTotal: buy3YearTotal,
        monthlyOpexAi,
        opexBreakdown: { aiCloud: opexAiCloud, sim4g: opexSim4g, support: opexSupport },
        warrantyReserve,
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

  function toSpreadsheetTsv(pkg) {
    const lines = [
      ['TaniJaga — Rincian BOM & Pembagian Lahan (' + pkg.scale.name + ' / Tier ' + pkg.tier.shortName + ')'].join('\t'),
      ['Kategori', 'Komponen', 'Fungsi di Sawah', 'Qty', 'Satuan', 'Modal Satuan / HPP (Rp)', 'Subtotal Modal (Rp)', 'Harga Jual Satuan +40% (Rp)', 'Subtotal Jual (Rp)'].join('\t'),
    ];
    pkg.lineItems.forEach((item) => {
      lines.push([item.group, item.name, item.desc || '', item.qty, item.unit, item.unitPrice, item.subtotal, item.sellUnitPrice, item.sellSubtotal].join('\t'));
    });
    lines.push(['TOTAL', 'Total Investasi Fisik + IoT + Pasang', pkg.scale.plots, 'petak', pkg.bom.grandTotalPerPlot, pkg.bom.totalWithPipeAndInstall].join('\t'));
    lines.push('');
    lines.push(['Pembagian per Petak (' + (pkg.split.mode === 'proportional' ? 'Proporsional Luas' : 'Bagi Rata') + ')'].join('\t'));
    lines.push(['Petak', 'Pemilik', 'Ukuran (m)', 'Luas (m2)', 'Node', 'Sensor Tanah', 'Porsi (%)', 'Beli Awal (Rp)', 'Langganan AI/Tahun (Rp)', 'Setara/Bulan (Rp)'].join('\t'));
    pkg.split.perPlotShares.forEach((s) => {
      lines.push([
        s.name,
        s.owner,
        s.widthM + 'x' + s.lengthM,
        s.areaM2,
        s.hw.nodes,
        s.hw.soilProbes,
        s.sharePct + '%',
        s.beliUpfront,
        s.beliYearly,
        s.beliMonthly,
      ].join('\t'));
    });
    lines.push('');
    lines.push(['Ringkasan Finance', 'Beli Putus (+40% eceran, 0% diskon OEM) + Langganan Agen AI Tahunan'].join('\t'));
    lines.push(['Harga Jual Perangkat + Pasang', pkg.beli.upfrontTotal].join('\t'));
    lines.push(['Langganan Agen AI / Tahun', pkg.beli.aiYearlyTotal].join('\t'));
    lines.push(['Total Biaya Pelanggan 3 Tahun (Alat + AI)', pkg.beli.threeYearTotal].join('\t'));
    lines.push(['Kontribusi Bersih TaniJaga (0% diskon OEM) Thn 1 / 2 / 3', pkg.beli.cashflow.year1Net, pkg.beli.cashflow.year2Net, pkg.beli.cashflow.year3Net].join('\t'));
    return lines.join('\n');
  }

  const api = { SENSOR_TIERS, SCALES, calcPlotHardware, calculatePackage, toSpreadsheetTsv };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaPricing = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
