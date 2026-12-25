// Kalkulator BOM & Model Bisnis TaniJaga dengan dukungan ukuran petak custom (Lebar x Panjang m) & pembagian kelompok tani proporsional luas.
(function (root) {
  'use strict';

  // Acuan harga eceran riset pasar Tokopedia & Shopee (Desember 2026)
  const SENSOR_TIERS = {
    ekonomis: {
      id: 'ekonomis',
      name: 'Ekonomis (Prototipe / MVP)',
      shortName: 'Ekonomis',
      lifespan: '3–6 bulan',
      recommended: false,
      badge: 'Uji Coba',
      soilSensor: { name: 'Capacitive V2.0 lapis resin epoxy', price: 25000 }, // Tokped Rp9,5–14,3rb + resin/kabel
      waterSensor: { name: 'Ultrasonik JSN-SR04T v3.0 (blind zone 25 cm)', price: 70000 }, // Tokped Rp58–74rb (2rb+ terjual)
      valveUnit: { name: 'Motorized Ball Valve 3/4" DC 12V + Relay', price: 405000 }, // Tokped/Shopee DN20 12V Rp385rb + Relay 2ch Rp20rb
      flowSensor: { name: 'Flow Sensor plastik YF-S201', price: 35000 }, // Tokped Rp29,4–47rb (6rb–9rb+ terjual)
      pestNode: { name: 'PIR AM312 + Mic analog (MAX4466)', price: 40000 }, // AM312 Rp15rb + MAX4466 Rp15rb + casing/kabel Rp10rb
      powerBox: { name: 'Solar 10Wp + SCC 10A + LiFePO4 6Ah + Box IP65 + Tiang/Kabel', price: 590000 }, // Solar Rp130rb + SCC Rp55rb + LiFePO4 6Ah Rp200rb + Box Rp85rb + Tiang/Kabel/Buck Rp120rb
      extraClusterCost: 0,
      extraClusterLabel: 'Tanpa kamera (verifikasi foto petani di app)',
      pros: ['Modal awal paling murah untuk uji fungsi lapangan.', 'Cukup untuk demo prototipe atau riset singkat 1 musim.'],
      cons: ['Sensor tanah cepat drift/korosi di lumpur sawah.', 'JSN-SR04T butuh tabung air lebih tinggi karena blind zone 25 cm.', 'Flow plastik rawan getas terkena panas matahari.'],
      rentMonthlyPerPlot: 135000,
      rentBasePerPlot: 95000,
      rentPer1000m2: 20000, // 95rb + 2*20rb = 135rb untuk 2.000 m2 (20x100 m)
    },
    medium: {
      id: 'medium',
      name: 'Medium (Rekomendasi Lapangan)',
      shortName: 'Medium',
      lifespan: '2–3 tahun',
      recommended: true,
      badge: 'Rekomendasi',
      soilSensor: { name: 'DFRobot Gravity Capacitive tahan korosi (SEN0193)', price: 180000 }, // Tokped/Shopee Rp175–189rb (100+ terjual)
      waterSensor: { name: 'Ultrasonik A02YYUW IP67 (blind zone 3 cm)', price: 395000 }, // Tokped Rp395rb (750+ terjual); Shopee Rp330–445rb
      valveUnit: { name: 'Brass Motorized Ball Valve 1" DC 12V + Relay', price: 445000 }, // Tokped/Shopee DN25 12V Rp425rb + Relay 2ch Rp20rb
      flowSensor: { name: 'Brass Flow Sensor YF-B10 1" (kuningan)', price: 165000 }, // Tokped Rp138,5–175,6rb (100+ terjual)
      pestNode: { name: 'PIR AM312 + Mic INMP441 IP65 + membran ePTFE', price: 90000 }, // AM312 Rp15rb + INMP441 Rp48rb + housing/ePTFE Rp27rb
      powerBox: { name: 'Solar 10Wp Mono + SCC Lithium + LiFePO4 6Ah BMS + Box IP65 + Tiang/Kabel', price: 800000 }, // Solar Rp150rb + SCC Rp75rb + LiFePO4 6Ah BMS Rp300rb + Box Rp135rb + Tiang/Kabel/Buck Rp140rb
      extraClusterCost: 0,
      extraClusterLabel: 'Tanpa kamera malam (verifikasi foto petani di app)',
      pros: ['A02YYUW non-kontak anti-lumpur dengan blind zone hanya 3 cm.', 'Katup dan flow meter kuningan tahan panas dan air keruh sawah.', 'Seimbang antara harga sewa terjangkau dan umur pakai 2–3 tahun.'],
      cons: ['Kabel sensor tanah analog idealnya maksimal 2–3 meter dari box node.', 'Verifikasi visual hama mengandalkan laporan foto petani di app.'],
      rentMonthlyPerPlot: 175000,
      rentBasePerPlot: 125000,
      rentPer1000m2: 25000, // 125rb + 2*25rb = 175rb untuk 2.000 m2 (20x100 m)
    },
    pro: {
      id: 'pro',
      name: 'Pro (Agri-Grade Industrial)',
      shortName: 'Pro Agri-Grade',
      lifespan: '3–5+ tahun',
      recommended: false,
      badge: 'Tahan Lama',
      soilSensor: { name: 'Industrial Soil Moisture & Temp RS485 IP68 + MAX485', price: 850000 }, // Tokped RS485 Soil Rp704–848–961rb + MAX485 Rp10rb
      waterSensor: { name: 'Ultrasonik A02YYUW V2 RS485 IP67 (blind zone 3 cm)', price: 410000 }, // Tokped A02YY4W V2 RS485 Rp410rb
      valveUnit: { name: 'Brass Motorized Ball Valve 1" DC 12V IP67 + Relay', price: 475000 }, // DN25 12V Rp445rb + relay/cable gland outdoor Rp30rb
      flowSensor: { name: 'Brass Flow Sensor YF-B10 1" (kuningan)', price: 165000 }, // Tokped Rp138,5–175,6rb (100+ terjual)
      pestNode: { name: 'PIR AM312 + Mic INMP441 IP65 + membran ePTFE', price: 90000 }, // AM312 Rp15rb + INMP441 Rp48rb + housing/ePTFE Rp27rb
      powerBox: { name: 'Solar 10Wp Mono + SCC 10A + LiFePO4 6Ah BMS + Box IP65/67 + Tiang/Kabel', price: 970000 }, // Solar Rp150rb + SCC STEC/RoyalPV Rp135rb + LiFePO4 BMS Rp365rb + Box ABS IP65/67 Rp175rb + Tiang/Kabel Rp145rb
      extraClusterCost: 3300000, // Tokped 4G Solar Trail Camera (BST886-4G / LS Vision 4G Solar) Rp3,3 jt
      extraClusterLabel: '1× 4G/Solar Trail Camera IP66 Night Vision No-Glow (titik hotspot)',
      pros: ['Probe stainless IP68 cor resin tahan rendam lumpur bertahun-tahun.', 'Kabel RS485 Modbus stabil ditarik puluhan meter tanpa noise.', 'Trail Camera 4G Solar IP66 No-Glow memverifikasi tikus malam otomatis.'],
      cons: ['Investasi awal jauh lebih tinggi (cocok untuk BUMDes, CSR, atau klaster besar).', 'Perlu penempatan trail camera aman dari risiko pencurian.'],
      rentMonthlyPerPlot: 235000,
      rentBasePerPlot: 165000,
      rentPer1000m2: 35000, // 165rb + 2*35rb = 235rb untuk 2.000 m2 (20x100 m)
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
      direct4GCost: 895000, // A7670C/E+Antena Rp525rb + upgrade Solar 20Wp (+Rp95rb) + upgrade LiFePO4 12Ah (+Rp275rb)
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
      gatewayCost: 1900000, // ESP32+LoRa Rp200rb + A7670C Rp525rb + Solar 20Wp Rp235rb + SCC Rp75rb + LiFePO4 12Ah Rp575rb + Box/Tiang Rp290rb
      aiSubMonthlyPerPlot: 65000,
      rentSurchargeMonthly: 0,
      activationPerPlot: 500000,
    },
  };

  function normalizePlotSpecs(baseScale, opts) {
    if (Array.isArray(opts.plotSpecs) && opts.plotSpecs.length > 0) {
      return opts.plotSpecs.slice(0, 10).map((p, idx) => {
        const widthM = Math.max(8, Math.min(120, parseInt(p.widthM, 10) || 20));
        const lengthM = Math.max(15, Math.min(200, parseInt(p.lengthM, 10) || 100));
        return {
          id: p.id || 'sawah' + (idx + 1),
          name: p.name || 'Sawah ' + (idx + 1),
          owner: (p.owner || 'Petani ' + (idx + 1)).trim(),
          widthM,
          lengthM,
          areaM2: widthM * lengthM,
        };
      });
    }
    const count = Math.max(1, Math.min(10, parseInt(opts.plots, 10) || baseScale.plots));
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        id: 'sawah' + (i + 1),
        name: count === 1 ? 'Sawah saya' : 'Sawah ' + (i + 1),
        owner: count === 1 ? 'Pemilik' : 'Petani ' + (i + 1),
        widthM: 20,
        lengthM: 100,
        areaM2: 2000,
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

    // Petak luas > 5.000 m2 (> 0,5 ha) butuh 1 probe kelembapan tanah tambahan agar pengukuran merata
    const extraSoilProbes = plotSpecs.reduce((acc, p) => acc + (p.areaM2 > 5000 ? 1 : 0), 0);
    // Petak luas > 4.000 m2 butuh cabang pipa 1" tambahan (3 btg vs 2 btg)
    const extraBranchSticks = plotSpecs.reduce((acc, p) => acc + (p.areaM2 > 4000 ? 1 : 0), 0);

    const scale = {
      ...baseScale,
      id: isStandalone ? 'mandiri' : 'komunitas',
      name: isStandalone
        ? 'Sawah Mandiri (' + plotSpecs[0].widthM + '×' + plotSpecs[0].lengthM + ' m)'
        : 'Kelompok Tani (' + plots + ' Petak · ' + totalAreaHa.toLocaleString('id-ID') + ' ha)',
      plots,
      pipeMeters,
      totalAreaM2,
      totalAreaHa,
      farmers,
      hasGateway: !isStandalone,
      direct4GCost: isStandalone ? SCALES.mandiri.direct4GCost : 0,
      gatewayCost: isStandalone ? 0 : SCALES.komunitas.gatewayCost,
      aiSubMonthlyPerPlot: isStandalone ? 75000 : 65000,
      rentSurchargeMonthly: isStandalone ? 45000 : 0,
      farmersCount: farmers + ' petani (' + totalAreaM2.toLocaleString('id-ID') + ' m²)',
    };

    // --- A. Rincian Field Node per Petak ---
    const mcuName = scale.hasGateway ? 'ESP32 DevKit + Modul LoRa SX1278 Ra-02 + Antena' : 'ESP32 DevKit V1 (kontroler utama)';
    const mcuPrice = scale.hasGateway ? 200000 : 75000; // ESP32 Rp75rb (Tokped Rp63–88rb) + LoRa Ra-02+Antena Rp125rb (Tokped Rp114–130rb)
    const totalSoilProbes = plots + extraSoilProbes;

    const iotNodeItems = [
      { group: 'A. Perangkat IoT per Petak', name: mcuName, qty: plots, unit: 'unit', unitPrice: mcuPrice, subtotal: mcuPrice * plots },
      {
        group: 'A. Perangkat IoT per Petak',
        name: 'Sensor tanah: ' + tier.soilSensor.name + (extraSoilProbes > 0 ? ' (+' + extraSoilProbes + ' ekstra untuk petak >0,5 ha)' : ''),
        qty: totalSoilProbes,
        unit: 'unit',
        unitPrice: tier.soilSensor.price,
        subtotal: tier.soilSensor.price * totalSoilProbes,
      },
      { group: 'A. Perangkat IoT per Petak', name: 'Sensor tinggi air: ' + tier.waterSensor.name, qty: plots, unit: 'unit', unitPrice: tier.waterSensor.price, subtotal: tier.waterSensor.price * plots },
      { group: 'A. Perangkat IoT per Petak', name: 'Katup otomatis: ' + tier.valveUnit.name, qty: plots, unit: 'unit', unitPrice: tier.valveUnit.price, subtotal: tier.valveUnit.price * plots },
      { group: 'A. Perangkat IoT per Petak', name: 'Sensor hama: ' + tier.pestNode.name, qty: plots, unit: 'unit', unitPrice: tier.pestNode.price, subtotal: tier.pestNode.price * plots },
      { group: 'A. Perangkat IoT per Petak', name: 'Daya & box: ' + tier.powerBox.name, qty: plots, unit: 'paket', unitPrice: tier.powerBox.price, subtotal: tier.powerBox.price * plots },
    ];
    const nodesTotalCogs = iotNodeItems.reduce((sum, i) => sum + i.subtotal, 0);
    const nodeUnitCogs = Math.round(nodesTotalCogs / plots);

    // --- B. Perangkat IoT Bersama 1 Jalur Pipa ---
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
    if (tier.extraClusterCost > 0) {
      iotSharedItems.push({
        group: 'B. Perangkat Bersama (1 Jalur Pipa)',
        name: tier.extraClusterLabel,
        qty: 1,
        unit: 'unit',
        unitPrice: tier.extraClusterCost,
        subtotal: tier.extraClusterCost,
      });
    }
    const sharedHardwareCogs = iotSharedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const totalIotCogs = nodesTotalCogs + sharedHardwareCogs;

    // --- C. Infrastruktur Pipa & Mekanikal (mengikuti lebar x panjang lahan!) ---
    // Acuan Tokopedia/Shopee Des 2026: Rucika AW 2" Rp135rb/4m, AW 1" Rp65rb/4m, Filter 1" Rp95rb, Filter 2" Rp285rb, Ball Valve Rucika 1" Rp45rb
    let pipeItems;
    if (isStandalone) {
      const pipe1Sticks = Math.ceil(pipeMeters / 4) + extraBranchSticks;
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (' + pipeMeters + ' m, cabang & tabung air)', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 65000, subtotal: pipe1Sticks * 65000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 1" (saring lumut)', qty: 1, unit: 'unit', unitPrice: 95000, subtotal: 95000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" Rucika (bypass darurat)', qty: 1, unit: 'unit', unitPrice: 45000, subtotal: 45000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, 2× Watermur 1", Lem 400g & Seal Tape', qty: 1, unit: 'paket', unitPrice: 300000, subtotal: 300000 },
      ];
    } else {
      const pipe2Sticks = Math.ceil(pipeMeters / 4);
      const pipe1Sticks = plots * 2 + extraBranchSticks;
      pipeItems = [
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 2" Rucika (pipa induk ' + pipeMeters + ' m sesuai lebar lahan)', qty: pipe2Sticks, unit: 'btg (4m)', unitPrice: 135000, subtotal: pipe2Sticks * 135000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Pipa PVC AW 1" Rucika (cabang, bypass & tabung AWD)', qty: pipe1Sticks, unit: 'btg (4m)', unitPrice: 65000, subtotal: pipe1Sticks * 65000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Screen Filter Irigasi 2" (pangkal pipa induk)', qty: 1, unit: 'unit', unitPrice: 285000, subtotal: 285000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Stop Kran Manual PVC 1" Rucika (bypass darurat per petak)', qty: plots, unit: 'unit', unitPrice: 45000, subtotal: plots * 45000 },
        { group: 'C. Pipa & Mekanikal (Aset Lahan)', name: 'Fitting PVC, Tee Reducer 2"×1", 2× Watermur 1", Lem & Seal Tape', qty: plots, unit: 'set', unitPrice: 185000, subtotal: plots * 185000 },
      ];
    }
    const pipeCost = pipeItems.reduce((sum, i) => sum + i.subtotal, 0);

    // --- D. Instalasi & Pelatihan ---
    const installCost = isStandalone ? 450000 : plots * 300000;
    const installItems = [
      { group: 'D. Instalasi & Pelatihan', name: 'Pemasangan pipa/node, kalibrasi sensor & pelatihan petani', qty: plots, unit: 'petak', unitPrice: Math.round(installCost / plots), subtotal: installCost },
    ];

    const lineItems = [...iotNodeItems, ...iotSharedItems, ...pipeItems, ...installItems];
    const totalWithPipeAndInstall = totalIotCogs + pipeCost + installCost;

    // --- Skema 1: SEWA PENUH (mengikuti ukuran masing-masing petak!) ---
    // Tarif per petak = biaya dasar node + tarif per 1.000 m2 (untuk 20x100m = 2.000 m2 -> persis Rp175.000 di Medium!)
    const rawPlotRents = plotSpecs.map((p) => {
      const areaUnits = p.areaM2 / 1000;
      const monthly = Math.round((tier.rentBasePerPlot + areaUnits * tier.rentPer1000m2 + scale.rentSurchargeMonthly) / 1000) * 1000;
      return monthly;
    });
    const rentMonthlyTotal = rawPlotRents.reduce((s, v) => s + v, 0);
    const rentMonthlyPerPlot = Math.round(rentMonthlyTotal / plots);
    const rentActivation = scale.activationPerPlot * plots;
    const rentSeasonalTotal = rentMonthlyTotal * 4;
    const rentYear1Total = rentActivation + rentMonthlyTotal * 12;
    const rent3YearTotal = rentActivation + rentMonthlyTotal * 36;

    const opexAiCloud = plots * 10000;
    const opexSim4g = 100000;
    const opexMaintenance = plots * 35000;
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
    // Langganan AI ikut luas ringan: 65rb dasar untuk <=2000 m2, +5rb per 1000 m2 di atasnya
    const rawPlotAiSubs = plotSpecs.map((p) => {
      const extraArea = Math.max(0, (p.areaM2 - 2000) / 1000);
      return Math.round((scale.aiSubMonthlyPerPlot + extraArea * 5000) / 1000) * 1000;
    });
    const buyAiMonthlyTotal = rawPlotAiSubs.reduce((s, v) => s + v, 0);
    const buyAiMonthlyPerPlot = Math.round(buyAiMonthlyTotal / plots);
    const buyAiSeasonalTotal = buyAiMonthlyTotal * 4;
    const buyYear1Total = buyUpfrontTotal + buyAiMonthlyTotal * 12;
    const buy3YearTotal = buyUpfrontTotal + buyAiMonthlyTotal * 36;

    const buyAnnualOpex = (plots * 10000 + 100000 + plots * 12000) * 12;
    const buyYear1Net = buyHardwarePrice - totalIotCogs + buyAiMonthlyTotal * 12 - buyAnnualOpex;
    const buyYear2Net = buyAiMonthlyTotal * 12 - buyAnnualOpex;
    const buyYear3Net = buyAiMonthlyTotal * 12 - buyAnnualOpex;

    // --- Pembagian Per Petak / Pemilik (Proporsional Luas vs Bagi Rata) ---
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
    lines.push(['Petak', 'Pemilik', 'Ukuran (m)', 'Luas (m2)', 'Porsi (%)', 'Awal (Rp)', 'Bulanan (Rp)', 'Per Musim 4 Bln (Rp)'].join('\t'));
    pkg.split.perPlotShares.forEach((s) => {
      lines.push([
        s.name,
        s.owner,
        s.widthM + 'x' + s.lengthM,
        s.areaM2,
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

  const api = { SENSOR_TIERS, SCALES, calculatePackage, toSpreadsheetTsv };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaPricing = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
