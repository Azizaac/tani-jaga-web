// Decision engine khusus Padi Sawah (1 Pipa Induk -> 5 Petak, Tier Medium Tenaga Surya).
// Dipakai bersama oleh UI browser dan uji otomatis Node (test.js).
(function (root) {
  'use strict';

  const PADDY_STAGES = {
    vegetatif: {
      id: 'vegetatif',
      label: 'Vegetatif (Anakan Aktif)',
      shortLabel: 'Vegetatif',
      awdThresholdCm: -15,
      targetLevelCm: 4,
      minMoisturePct: 55,
      drainWarningCm: 8,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 2, // Prioritas di bawah fase generatif
      pestVulnerable: false,
      holdForHarvest: false,
    },
    generatif: {
      id: 'generatif',
      label: 'Generatif (Pengisian Bulir)',
      shortLabel: 'Pengisian Bulir',
      awdThresholdCm: 0,
      targetLevelCm: 4,
      minMoisturePct: 72,
      drainWarningCm: 8,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 1, // Prioritas tertinggi: kritis air saat pengisian bulir
      pestVulnerable: true,
      holdForHarvest: false,
    },
    prapanen: {
      id: 'prapanen',
      label: 'Pra-Panen (Pengeringan Lahan)',
      shortLabel: 'Pra-Panen',
      awdThresholdCm: -20,
      targetLevelCm: -10,
      minMoisturePct: 35,
      drainWarningCm: 2,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 3,
      pestVulnerable: true,
      holdForHarvest: true,
    },
  };

  function formatCm(val) {
    if (val > 0) return '+' + val + ' cm';
    return val + ' cm';
  }

  function evaluateIrrigation(plot, weather) {
    const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
    const reasons = [];

    // 1. Anomali pompa mati / saringan 2" tersumbat saat katup terbuka
    if (plot.valveOpen && plot.flowRateLpm < 2) {
      return {
        action: 'STOP_ANOMALY',
        title: 'Anomali: katup terbuka tetapi debit pipa induk 0',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 95,
        severity: 'danger',
        reasons: [
          'Flow sensor kuningan YF-B10 di pangkal pipa induk terbaca ' + plot.flowRateLpm + ' L/menit saat katup terbuka.',
          'Kemungkinan pompa saluran induk mati, sumber air kering, atau screen filter 2" tersumbat lumut.',
          'Tutup katup segera dan bersihkan filter atau periksa pompa sebelum mengulang.',
        ],
      };
    }

    // 2. Anomali kebocoran pipa saat katup tertutup
    if (plot.pipeLeakDetected) {
      return {
        action: 'STOP_ANOMALY',
        title: 'Dugaan kebocoran pipa atau katup tidak rapat',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 92,
        severity: 'danger',
        reasons: [
          'Flow sensor YF-B10 pipa induk mencatat ' + plot.flowRateLpm + ' L/menit padahal seluruh katup berstatus tertutup.',
          'Agen AI menahan giliran irigasi otomatis untuk mencegah pemborosan air dan BBM pompa.',
          'Periksa sambungan pipa PVC 2"/1", watermur, dan keran bypass manual di jalur ini.',
        ],
      };
    }

    // 3. Anomali kalibrasi sensor sawah
    if (plot.soilMoisture <= 5 || plot.soilMoisture >= 99 || plot.paddyWaterCm < -30 || plot.paddyWaterCm > 25) {
      return {
        action: 'CHECK_SENSOR',
        title: 'Periksa kalibrasi sensor sawah sebelum mengairi',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 89,
        severity: 'warning',
        reasons: [
          'Nilai sensor (kelembapan ' + plot.soilMoisture + '%, muka air sawah ' + formatCm(plot.paddyWaterCm) + ') keluar dari rentang normal.',
          'Verifikasi probe DFRobot dan tabung A02YYUW secara fisik sebelum menyetujui irigasi.',
        ],
      };
    }

    // 4. Fase pra-panen: tahan irigasi
    if (stage.holdForHarvest) {
      if (plot.paddyWaterCm > stage.drainWarningCm) {
        return {
          action: 'DRAIN_WARNING',
          title: 'Tahan irigasi dan buka saluran pembuangan',
          recommendedMinutes: 0,
          estimatedLiters: 0,
          confidence: 93,
          severity: 'warning',
          reasons: [
            'Petak berada di fase ' + stage.label + ', tetapi sawah masih tergenang ' + formatCm(plot.paddyWaterCm) + '.',
            'Keringkan sawah 10–14 hari sebelum panen agar bulir masak serempak dan tidak rebah.',
          ],
        };
      }
      return {
        action: 'HOLD_HARVEST',
        title: 'Tahan pengairan — fase pengeringan pra-panen',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 94,
        severity: 'ok',
        reasons: [
          'Meski muka air sawah ' + formatCm(plot.paddyWaterCm) + ' dan kelembapan ' + plot.soilMoisture + '%, fase ' + stage.label + ' tidak memerlukan genangan baru.',
          'Agen AI menyesuaikan keputusan dengan fase tanam padi, bukan sekadar ambang kering statis.',
        ],
      };
    }

    // 5. Genangan sawah berlebih
    if (plot.paddyWaterCm >= stage.drainWarningCm) {
      return {
        action: 'DRAIN_WARNING',
        title: 'Genangan sawah terlalu tinggi (' + formatCm(plot.paddyWaterCm) + ')',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 92,
        severity: 'warning',
        reasons: [
          'Sensor A02YYUW pada tabung AWD mencatat genangan ' + formatCm(plot.paddyWaterCm) + ' (batas ideal +' + stage.targetLevelCm + ' cm).',
          'Tidak perlu pengairan. Buka pematang buang bila hujan susulan turun.',
        ],
      };
    }

    const needsWaterByLevel = plot.paddyWaterCm <= stage.awdThresholdCm;
    const needsWaterByMoisture = plot.soilMoisture < stage.minMoisturePct && plot.paddyWaterCm <= 0;

    // 6. Muka air sawah masih aman sesuai fase
    if (!needsWaterByLevel && !needsWaterByMoisture) {
      reasons.push(
        'Muka air sawah ' + formatCm(plot.paddyWaterCm) + ' masih di atas batas aman fase ' + stage.shortLabel + ' (' + formatCm(stage.awdThresholdCm) + ').'
      );
      if (stage.id === 'vegetatif' && plot.paddyWaterCm < 0) {
        reasons.push('Metode AWD (Basah-Kering) aktif: membiarkan air surut hingga -15 cm menghemat 25–30% air dan BBM pompa.');
      } else {
        reasons.push('Kelembapan tanah ' + plot.soilMoisture + '% mendukung pertumbuhan optimal.');
      }
      return {
        action: 'HOLD',
        title: 'Belum perlu pengairan — muka air sawah aman',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 91,
        severity: 'ok',
        reasons,
      };
    }

    // 7. Prakiraan hujan lebat -> tunda irigasi
    if (weather.rainChancePct >= 75 && weather.rainMm >= 15 && plot.paddyWaterCm > stage.awdThresholdCm - 4) {
      return {
        action: 'DELAY_RAIN',
        title: 'Tunda pengairan — prakiraan hujan lebat tinggi',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 83,
        severity: 'warning',
        reasons: [
          'Muka air sawah mencapai ' + formatCm(plot.paddyWaterCm) + ', namun API cuaca memprediksi hujan ' + weather.rainChancePct + '% (' + weather.rainMm + ' mm) dalam 12 jam.',
          'Menunda buka katup menghemat air dan energi pompa; petani tetap dapat menyetujui pengairan singkat bila hujan batal.',
        ],
      };
    }

    // 8. Rekomendasikan buka katup cabang 1" hingga target tercapai
    let deltaCm = Math.max(2, stage.targetLevelCm - plot.paddyWaterCm);
    if (weather.rainChancePct >= 50 && weather.rainMm >= 6) {
      deltaCm = Math.max(2, Math.round(deltaCm * 0.65));
      reasons.push('Target volume dikurangi 35% karena prakiraan hujan sedang (' + weather.rainChancePct + '%, ' + weather.rainMm + ' mm).');
    }

    const estimatedLiters = Math.round(deltaCm * stage.litersPerCm);
    const recommendedMinutes = Math.max(4, Math.round(estimatedLiters / stage.flowRateLpm));
    const confidence = weather.rainChancePct >= 50 ? 82 : 93;

    reasons.unshift(
      'Muka air sawah ' + formatCm(plot.paddyWaterCm) + ' (kelembapan ' + plot.soilMoisture + '%) menyentuh batas irigasi fase ' + stage.shortLabel + ' (' + formatCm(stage.awdThresholdCm) + ').'
    );
    reasons.push(
      'Membuka katup pipa 1" selama ' + recommendedMinutes + ' menit (estimasi ' + estimatedLiters + ' liter) menaikkan muka air sawah menuju target ' + formatCm(stage.targetLevelCm) + '.'
    );

    return {
      action: 'IRRIGATE',
      title: 'Rekomendasi buka katup pipa ' + recommendedMinutes + ' menit',
      recommendedMinutes,
      estimatedLiters,
      confidence,
      severity: 'action',
      reasons,
    };
  }

  // Koordinasi giliran air lintas 5 sawah pada 1 jalur pipa induk 2"
  function buildClusterQueue(plotsList, weather) {
    const entries = plotsList.map((plot) => {
      const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
      const evalRes = evaluateIrrigation(plot, weather);
      const deficitBelowThreshold = stage.awdThresholdCm - plot.paddyWaterCm;
      return {
        plotId: plot.id,
        plotName: plot.name,
        stageShort: stage.shortLabel,
        paddyWaterCm: plot.paddyWaterCm,
        valveOpen: plot.valveOpen,
        action: evalRes.action,
        recommendedMinutes: evalRes.recommendedMinutes,
        priorityWeight: stage.priorityWeight,
        deficitBelowThreshold,
      };
    });

    const needsQueue = entries
      .filter((item) => item.action === 'IRRIGATE' || item.valveOpen)
      .sort((a, b) => {
        if (a.valveOpen !== b.valveOpen) return a.valveOpen ? -1 : 1;
        if (a.priorityWeight !== b.priorityWeight) return a.priorityWeight - b.priorityWeight;
        return b.deficitBelowThreshold - a.deficitBelowThreshold;
      });

    return { entries, needsQueue };
  }

  function evaluatePestRisk(plot, pestSignals, farmerReports) {
    const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;

    if (pestSignals.pirTriggered && !pestSignals.acousticTriggered && pestSignals.windKmh >= 18 && farmerReports.length === 0) {
      return {
        level: 'AMAN',
        severity: 'ok',
        suspectedPest: 'Tidak ada (pemicu angin disaring)',
        confidence: 80,
        summary: 'PIR AM312 terpicu saat angin ' + pestSignals.windKmh + ' km/jam tanpa pola suara hama. Disaring otomatis sebagai pemicu palsu.',
        recommendations: [
          'Tidak perlu tindakan lapangan.',
          'Pastikan tutup pelindung (shroud) PIR mengarah ke dasar pematang, bukan ke daun padi tinggi.',
        ],
      };
    }

    const latestReport = farmerReports[0];

    if (pestSignals.timeOfDay === 'malam' && pestSignals.pirTriggered && pestSignals.acousticTriggered) {
      const confidence = Math.min(95, 76 + (stage.pestVulnerable ? 11 : 0) + (latestReport && latestReport.pestType === 'tikus' ? 8 : 0));
      return {
        level: 'WASPADA TINGGI',
        severity: 'danger',
        suspectedPest: 'Indikasi tikus sawah di pematang',
        confidence,
        summary: 'PIR AM312 dan mikrofon INMP441 mendeteksi pergerakan berulang malam hari di titik rawan ' + plot.name + ' (fase ' + stage.shortLabel + ').',
        recommendations: [
          'Periksa lubang aktif dan jalur lintasan tikus di sepanjang pematang pagi ini.',
          'Pasang perangkap bubu atau pagar plastik TBS (Trap Barrier System) di titik masuk pematang.',
          'Kirim peringatan dini anonim ke 4 sawah tetangga di jalur pipa ini untuk koordinasi gropyokan.',
        ],
      };
    }

    if (pestSignals.timeOfDay === 'siang' && pestSignals.acousticTriggered) {
      const confidence = Math.min(94, 73 + (stage.pestVulnerable ? 13 : 0) + (pestSignals.pirTriggered ? 6 : 0));
      return {
        level: stage.pestVulnerable ? 'WASPADA TINGGI' : 'WASPADA',
        severity: stage.pestVulnerable ? 'danger' : 'warning',
        suspectedPest: 'Indikasi kawanan burung pipit/emprit',
        confidence,
        summary: 'Mikrofon INMP441 menangkap lonjakan kicauan kawanan burung pada fase ' + stage.shortLabel + ' di ' + plot.name + '.',
        recommendations: [
          'Lakukan pengecekan visual pada jam aktif makan burung (06.00–09.00 dan 15.30–17.30).',
          'Pasang jaring pengaman atau tali reflektor di petak yang sedang mengisi bulir.',
          'Konfirmasi foto/laporan di app agar ambang deteksi suara lokal makin akurat.',
        ],
      };
    }

    if (latestReport) {
      const mapAdvice = {
        tikus: [
          'Bersihkan gulma di pematang yang menjadi sarang tikus.',
          'Pasang perangkap bubu pada jalur lintasan yang dilaporkan petani.',
          'Sebarkan peringatan dini anonim ke 5 sawah dalam klaster Gapoktan ini.',
        ],
        burung: [
          'Pasang jaring tipis atau pita reflektor cahaya pada petak rentan.',
          'Atur jadwal penjagaan bergilir kelompok tani pada jam pagi dan sore.',
        ],
        wereng: [
          'Amati pangkal batang padi pada beberapa rumpun untuk cek populasi wereng cokelat.',
          'Lapor ke penyuluh pertanian (PPL) dan gunakan perangkap lampu sebelum pengendalian terpadu.',
        ],
      };
      return {
        level: 'WASPADA',
        severity: 'warning',
        suspectedPest: 'Laporan petani: ' + latestReport.label,
        confidence: 86,
        summary: 'Berdasarkan laporan lapangan ("' + latestReport.note + '") pada fase ' + stage.shortLabel + '.',
        recommendations: mapAdvice[latestReport.pestType] || mapAdvice.wereng,
      };
    }

    return {
      level: 'AMAN',
      severity: 'ok',
      suspectedPest: 'Aktivitas hama rendah',
      confidence: 87,
      summary: 'PIR AM312 dan mikrofon INMP441 IP65 normal. Belum ada laporan serangan di klaster 5 sawah ini.',
      recommendations: [
        stage.pestVulnerable
          ? 'Petak sedang di fase rentan (' + stage.shortLabel + '). Lakukan patroli pematang pagi dan sore.'
          : 'Lanjutkan pemantauan rutin mingguan; kesiagaan hama meningkat saat masuk fase Pengisian Bulir.',
        'Gunakan form lapor cepat di bawah bila melihat jejak tikus, burung, atau wereng.',
      ],
    };
  }

  const api = { PADDY_STAGES, formatCm, evaluateIrrigation, buildClusterQueue, evaluatePestRisk };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
