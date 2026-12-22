// Bahasa awam untuk UI: menerjemahkan keputusan engine ke kalimat yang dipahami petani.
(function (root) {
  'use strict';

  function describeWater(cm) {
    if (cm > 0) return 'Tergenang ' + cm + ' cm di atas tanah';
    if (cm === 0) return 'Pas di permukaan tanah';
    return Math.abs(cm) + ' cm di bawah permukaan tanah';
  }

  function describeMoisture(pct) {
    if (pct < 45) return 'Kering';
    if (pct < 65) return 'Agak kering';
    if (pct < 85) return 'Lembap';
    return 'Basah';
  }

  const STATUS = {
    IRRIGATE: { label: 'Perlu air', tone: 'action' },
    HOLD: { label: 'Air cukup', tone: 'ok' },
    HOLD_HARVEST: { label: 'Jelang panen', tone: 'ok' },
    DELAY_RAIN: { label: 'Tunggu hujan', tone: 'warn' },
    DRAIN_WARNING: { label: 'Air berlebih', tone: 'warn' },
    CHECK_SENSOR: { label: 'Cek alat', tone: 'warn' },
    STOP_ANOMALY: { label: 'Ada masalah', tone: 'danger' },
  };

  function plotStatus(action, valveOpen) {
    if (valveOpen && action !== 'STOP_ANOMALY') return { label: 'Sedang diairi', tone: 'flow' };
    return STATUS[action] || { label: 'Aman', tone: 'ok' };
  }

  function headline(action, name, minutes) {
    switch (action) {
      case 'IRRIGATE':
        return name + ' perlu diairi sekitar ' + minutes + ' menit.';
      case 'HOLD':
        return 'Air di ' + name + ' masih cukup. Belum perlu diairi.';
      case 'HOLD_HARVEST':
        return name + ' sedang dikeringkan jelang panen. Jangan diairi dulu.';
      case 'DELAY_RAIN':
        return 'Sebentar lagi hujan deras. Pengairan ' + name + ' ditunda dulu.';
      case 'DRAIN_WARNING':
        return 'Air di ' + name + ' terlalu banyak. Buka saluran buang.';
      case 'CHECK_SENSOR':
        return 'Angka alat di ' + name + ' tidak wajar. Cek alatnya dulu.';
      case 'STOP_ANOMALY':
        return 'Ada masalah di pipa atau pompa ' + name + '. Cek ke lapangan.';
      default:
        return name + ' dalam kondisi aman.';
    }
  }

  const PEST_LEVEL = {
    AMAN: { label: 'Aman', tone: 'ok' },
    WASPADA: { label: 'Waspada', tone: 'warn' },
    'WASPADA TINGGI': { label: 'Bahaya', tone: 'danger' },
  };

  function pestLevel(level) {
    return PEST_LEVEL[level] || PEST_LEVEL.AMAN;
  }

  function rupiah(num) {
    const rounded = Math.round(num);
    const abs = Math.abs(rounded).toLocaleString('id-ID');
    return rounded < 0 ? '-Rp' + abs : 'Rp' + abs;
  }

  const api = { describeWater, describeMoisture, plotStatus, headline, pestLevel, rupiah };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaCopy = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
