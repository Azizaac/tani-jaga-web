// Decision engine khusus Padi Sawah — Siklus Penuh 5 Fase Nyata (0–115 HST, Safe AWD IRRI / Balitbangtan).
// Dipakai bersama oleh UI browser dan uji otomatis Node (test.js).
(function (root) {
  'use strict';

  const PADDY_STAGES = {
    awaltanam: {
      id: 'awaltanam',
      hstRange: '0–14 HST',
      label: 'Awal Tanam / Pemulihan Bibit (0–14 HST)',
      shortLabel: 'Awal Tanam',
      awdThresholdCm: 0, // 2 minggu pertama jaga lembap/genang dangkal, belum AWD -15 cm
      targetLevelCm: 3,
      minMoisturePct: 75,
      drainWarningCm: 6, // Bibit muda jangan terendam terlalu dalam
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 2,
      holdForHarvest: false,
      usesSafeAwd: false,
    },
    vegetatif: {
      id: 'vegetatif',
      hstRange: '15–50 HST',
      label: 'Vegetatif / Anakan Aktif (15–50 HST)',
      shortLabel: 'Vegetatif (AWD)',
      awdThresholdCm: -15, // Safe AWD tanah liat/lempung (-10 cm untuk tanah berpasir)
      sandyThresholdCm: -10,
      targetLevelCm: 4,
      minMoisturePct: 55,
      drainWarningCm: 8,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 3,
      holdForHarvest: false,
      usesSafeAwd: true,
    },
    pembungaan: {
      id: 'pembungaan',
      hstRange: '51–75 HST',
      label: 'Bunting & Berbunga (51–75 HST)',
      shortLabel: 'Berbunga (Kritis)',
      awdThresholdCm: 1, // IRRI: wajib tergenang tipis selama pembungaan agar gabah tidak hampa
      targetLevelCm: 4,
      minMoisturePct: 78,
      drainWarningCm: 8,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 1, // Prioritas antrean tertinggi!
      holdForHarvest: false,
      usesSafeAwd: false,
    },
    generatif: {
      id: 'generatif',
      hstRange: '76–95 HST',
      label: 'Pengisian Bulir & Matang Susu (76–95 HST)',
      shortLabel: 'Pengisian Bulir',
      awdThresholdCm: 0, // Jaga minimal macak-macak (0 cm)
      targetLevelCm: 3,
      minMoisturePct: 72,
      drainWarningCm: 8,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 2,
      holdForHarvest: false,
      usesSafeAwd: false,
    },
    prapanen: {
      id: 'prapanen',
      hstRange: '96–115 HST',
      label: 'Pra-Panen / Pengeringan (96–115 HST)',
      shortLabel: 'Pra-Panen',
      awdThresholdCm: -20,
      targetLevelCm: -10,
      minMoisturePct: 35,
      drainWarningCm: 2,
      flowRateLpm: 28,
      litersPerCm: 45,
      priorityWeight: 4,
      holdForHarvest: true,
      usesSafeAwd: false,
    },
  };

  function getEffectiveThresholdCm(stage, soilType) {
    if (stage.usesSafeAwd && soilType === 'berpasir' && typeof stage.sandyThresholdCm === 'number') {
      return stage.sandyThresholdCm;
    }
    return stage.awdThresholdCm;
  }

  function formatCm(val) {
    if (val > 0) return '+' + val + ' cm';
    return val + ' cm';
  }

  function evaluateIrrigation(plot, weather) {
    const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
    const soilType = plot.soilType === 'berpasir' ? 'berpasir' : 'lempung';
    const thresholdCm = getEffectiveThresholdCm(stage, soilType);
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
        thresholdCm,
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
        thresholdCm,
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
        thresholdCm,
        reasons: [
          'Nilai sensor (kelembapan ' + plot.soilMoisture + '%, muka air sawah ' + formatCm(plot.paddyWaterCm) + ') keluar dari rentang normal.',
          'Verifikasi probe tanah dan tabung A02YYUW secara fisik sebelum menyetujui irigasi.',
        ],
      };
    }

    // 4. Fase pra-panen: tahan irigasi (10–14 hari sebelum panen)
    if (stage.holdForHarvest) {
      if (plot.paddyWaterCm > stage.drainWarningCm) {
        return {
          action: 'DRAIN_WARNING',
          title: 'Tahan irigasi dan buka saluran pembuangan',
          recommendedMinutes: 0,
          estimatedLiters: 0,
          confidence: 93,
          severity: 'warning',
          thresholdCm,
          reasons: [
            'Petak berada di fase ' + stage.label + ', tetapi sawah masih tergenang ' + formatCm(plot.paddyWaterCm) + '.',
            'Keringkan sawah 10–14 hari sebelum panen agar bulir masak serempak dan tidak mudah rebah.',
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
        thresholdCm,
        reasons: [
          'Meski muka air sawah ' + formatCm(plot.paddyWaterCm) + ' dan kelembapan ' + plot.soilMoisture + '%, fase ' + stage.label + ' tidak memerlukan genangan baru.',
          'Agen AI menyesuaikan keputusan dengan kalender tanam padi (96–115 HST), bukan ambang kering statis.',
        ],
      };
    }

    // 5. Genangan sawah berlebih (penting terutama saat bibit muda 0–14 HST)
    if (plot.paddyWaterCm >= stage.drainWarningCm) {
      return {
        action: 'DRAIN_WARNING',
        title: 'Genangan sawah terlalu tinggi (' + formatCm(plot.paddyWaterCm) + ')',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 92,
        severity: 'warning',
        thresholdCm,
        reasons: [
          'Sensor tabung air mencatat genangan ' + formatCm(plot.paddyWaterCm) + ' (batas aman fase ' + stage.shortLabel + ' maksimal +' + (stage.drainWarningCm - 1) + ' cm).',
          stage.id === 'awaltanam'
            ? 'Bibit muda 0–14 HST rawan tenggelam bila genangan terlalu dalam. Buka saluran pembuangan.'
            : 'Tidak perlu pengairan. Buka pematang buang bila hujan susulan turun.',
        ],
      };
    }

    const needsWaterByLevel = plot.paddyWaterCm <= thresholdCm;
    const needsWaterByMoisture = plot.soilMoisture < stage.minMoisturePct && plot.paddyWaterCm <= Math.max(0, thresholdCm);

    // 6. Muka air sawah masih aman sesuai fase
    if (!needsWaterByLevel && !needsWaterByMoisture) {
      reasons.push(
        'Muka air sawah ' + formatCm(plot.paddyWaterCm) + ' masih di atas batas aman fase ' + stage.label + ' (' + formatCm(thresholdCm) + ').'
      );
      if (stage.usesSafeAwd && plot.paddyWaterCm < 0) {
        reasons.push(
          'Safe AWD aktif untuk tanah ' +
            soilType +
            ': membiarkan air surut hingga ' +
            formatCm(thresholdCm) +
            ' menghemat 25–30% air dan merangsang anakan produktif.'
        );
      } else if (stage.id === 'awaltanam') {
        reasons.push('Genangan dangkal (+1 s.d. +3 cm) membantu pemulihan bibit muda dan menekan gulma awal.');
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
        thresholdCm,
        reasons,
      };
    }

    // 7. Prakiraan hujan lebat -> tunda irigasi (kecuali pembungaan sudah kering di bawah 0 cm!)
    if (
      weather.rainChancePct >= 75 &&
      weather.rainMm >= 15 &&
      plot.paddyWaterCm > thresholdCm - 4 &&
      !(stage.id === 'pembungaan' && plot.paddyWaterCm < 0)
    ) {
      return {
        action: 'DELAY_RAIN',
        title: 'Tunda pengairan — prakiraan hujan lebat tinggi',
        recommendedMinutes: 0,
        estimatedLiters: 0,
        confidence: 83,
        severity: 'warning',
        thresholdCm,
        reasons: [
          'Muka air sawah ' + formatCm(plot.paddyWaterCm) + ', namun API cuaca memprediksi hujan ' + weather.rainChancePct + '% (' + weather.rainMm + ' mm) dalam 12 jam.',
          'Menunda buka katup menghemat air dan energi pompa; petani tetap bisa mengairi bila hujan batal.',
        ],
      };
    }

    // 8. Rekomendasikan buka katup cabang hingga target genangan tercapai
    let deltaCm = Math.max(2, stage.targetLevelCm - plot.paddyWaterCm);
    if (weather.rainChancePct >= 50 && weather.rainMm >= 6) {
      deltaCm = Math.max(2, Math.round(deltaCm * 0.65));
      reasons.push('Target volume dikurangi 35% karena prakiraan hujan sedang (' + weather.rainChancePct + '%, ' + weather.rainMm + ' mm).');
    }

    const estimatedLiters = Math.round(deltaCm * stage.litersPerCm);
    const recommendedMinutes = Math.max(4, Math.round(estimatedLiters / stage.flowRateLpm));
    const confidence = weather.rainChancePct >= 50 ? 82 : 93;

    reasons.unshift(
      needsWaterByLevel
        ? 'Muka air sawah ' +
            formatCm(plot.paddyWaterCm) +
            ' (kelembapan ' +
            plot.soilMoisture +
            '%) menyentuh batas fase ' +
            stage.label +
            ' (' +
            formatCm(thresholdCm) +
            (stage.usesSafeAwd ? ', tanah ' + soilType : '') +
            ').'
        : 'Kelembapan tanah ' +
            plot.soilMoisture +
            '% turun di bawah batas minimal ' +
            stage.minMoisturePct +
            '% untuk fase ' +
            stage.label +
            ' (muka air ' +
            formatCm(plot.paddyWaterCm) +
            ').'
    );
    if (stage.id === 'pembungaan') {
      reasons.push('Fase bunting & berbunga (51–75 HST) adalah fase paling kritis air; sawah dijaga tergenang tipis agar gabah tidak hampa.');
    } else if (stage.id === 'awaltanam') {
      reasons.push('Pada 0–14 HST belum memakai AWD -15 cm agar akar bibit cepat pulih dan gulma tertekan.');
    }
    reasons.push(
      'Membuka katup pipa ' + recommendedMinutes + ' menit (estimasi ' + estimatedLiters + ' liter) menaikkan muka air menuju target ' + formatCm(stage.targetLevelCm) + '.'
    );

    return {
      action: 'IRRIGATE',
      title: 'Rekomendasi buka katup pipa ' + recommendedMinutes + ' menit',
      recommendedMinutes,
      estimatedLiters,
      confidence,
      severity: 'action',
      thresholdCm,
      reasons,
    };
  }

  function buildClusterQueue(plotsList, weather) {
    const entries = plotsList.map((plot) => {
      const stage = PADDY_STAGES[plot.stageId] || PADDY_STAGES.vegetatif;
      const evalRes = evaluateIrrigation(plot, weather);
      const deficitBelowThreshold = evalRes.thresholdCm - plot.paddyWaterCm;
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

  const api = { PADDY_STAGES, getEffectiveThresholdCm, formatCm, evaluateIrrigation, buildClusterQueue };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaEngine = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
