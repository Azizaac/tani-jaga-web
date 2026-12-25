// Bahasa awam untuk UI produksi Padi Sawah: menerjemahkan keputusan engine ke kalimat yang dipahami petani.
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
    MANUAL_BYPASS: { label: 'Bypass manual', tone: 'warn' },
  };

  function plotStatus(action, valveOpen) {
    if (valveOpen && action !== 'STOP_ANOMALY') return { label: 'Sedang diairi', tone: 'flow' };
    return STATUS[action] || { label: 'Aman', tone: 'ok' };
  }

  function formatDuration(minutes) {
    const m = Math.max(1, Math.round(minutes));
    if (m < 60) return m + ' menit';
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem ? h + ' jam ' + rem + ' mnt' : h + ' jam';
  }

  function formatVolume(liters) {
    if (liters >= 1000) {
      return (liters / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' m³ (' + Math.round(liters).toLocaleString('id-ID') + ' L)';
    }
    return Math.round(liters).toLocaleString('id-ID') + ' L';
  }

  function headline(action, name, minutes, liters) {
    switch (action) {
      case 'IRRIGATE': {
        const vol = liters
          ? liters >= 1000
            ? ' (±' + (liters / 1000).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' m³)'
            : ' (' + Math.round(liters).toLocaleString('id-ID') + ' L)'
          : '';
        return name + ' perlu diairi sekitar ' + formatDuration(minutes) + vol + '.';
      }
      case 'HOLD':
        return 'Air di ' + name + ' masih cukup. Belum perlu diairi.';
      case 'HOLD_HARVEST':
        return name + ' sedang dikeringkan jelang panen. Jangan diairi dulu.';
      case 'DELAY_RAIN':
        return 'Prakiraan hujan deras. Pengairan ' + name + ' ditunda dulu.';
      case 'DRAIN_WARNING':
        return 'Air di ' + name + ' terlalu banyak. Buka saluran pembuangan.';
      case 'CHECK_SENSOR':
        return 'Angka sensor di ' + name + ' tidak wajar. Periksa sensor dulu.';
      case 'STOP_ANOMALY':
        return 'Terdeteksi kendala di pipa atau pompa ' + name + '. Periksa di lapangan.';
      case 'MANUAL_BYPASS':
        return name + ' sedang memakai keran bypass manual. Kontrol katup otomatis ditahan.';
      default:
        return name + ' dalam kondisi aman.';
    }
  }

  function rupiah(num) {
    const rounded = Math.round(num);
    const abs = Math.abs(rounded).toLocaleString('id-ID');
    return rounded < 0 ? '-Rp' + abs : 'Rp' + abs;
  }

  const api = { describeWater, describeMoisture, formatDuration, formatVolume, plotStatus, headline, rupiah };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.TaniJagaCopy = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
