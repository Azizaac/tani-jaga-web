# Rincian Biaya Modal, HPP, Harga Jual & BEP — TaniJaga (Siap Finance)

Seluruh angka di bawah ini 100% sinkron dengan `pricing.js` (`tani-jaga-web`) dan Bagian I `PROPOSAL_TANIJAGA.md`, menggunakan skenario **konservatif 0% diskon grosir OEM** (harga eceran penuh pasar Indonesia 2026) dan **gaji penuh UMK Solo Raya sejak Tahun 1**.

---

## 1. Kebutuhan Modal Awal (Tahun 0): **Rp75.000.000**

| Pos Pengeluaran Awal | Nominal (Rp) | Porsi | Keterangan |
| :--- | ---: | ---: | :--- |
| **1. Riset, Purwarupa Fisik & Kalibrasi Sensor** | Rp22.000.000 | 29,3% | Perakitan prototipe node surya, uji tahan air/lumpur, alat ukur & bengkel dasar |
| **2. 2 Klaster *Demo Plot* Fisik (10 Petak)** | Rp21.000.000 | 28,0% | Bukti nyata di sawah mitra Solo Raya (1 musim tanam penuh 0–115 HST) |
| **3. *Backend* Agen AI, Mobile App & Keamanan *Cloud*** | Rp15.000.000 | 20,0% | Infrastruktur Rust/Supabase/MQTT/domain/sertifikasi awal & uji coba |
| **4. Modal Kerja Stok Awal Komponen** | Rp17.000.000 | 22,7% | Buffer beli komponen order perdana (diputar dengan sistem DP 50% pelanggan) |
| **TOTAL MODAL AWAL (TAHUN 0)** | **Rp75.000.000** | **100%** | **Lebih hemat Rp15 jt dibanding skema sewa** |

**Rencana Sumber Modal Awal:**
- Hibah kompetisi / inkubasi kampus (Tech League / P2MW): **Rp35.000.000** (46,7%)
- Kemitraan *pilot* CSR / inkubator agribisnis: **Rp25.000.000** (33,3%)
- Modal mandiri tim (4 orang): **Rp15.000.000** (20,0%)

---

## 2. Rincian Modal Alat per Unit (BOM / HPP Eceran Penuh)

### A. Paket Utama: Klaster Kelompok Tani / P3A (1 Pipa, 5 Petak = 1 ha, Tier Medium Rekomendasi)

| Kategori | Komponen | Qty | Harga Satuan | Subtotal (Rp) |
| :--- | :--- | ---: | ---: | ---: |
| **Node Sawah (×5)** | ESP32 DevKit + Modul LoRa SX1278 Ra-02 | 5 unit | Rp195.000 | Rp975.000 |
| | Sensor tanah DFRobot SEN0193 Gravity Capacitive + resin | 5 unit | Rp200.000 | Rp1.000.000 |
| | Sensor tinggi air AWD Ultrasonik A02YYUW IP67 | 5 unit | Rp340.000 | Rp1.700.000 |
| | Brass Motorized Ball Valve 1" 12V + Relay | 5 unit | Rp440.000 | Rp2.200.000 |
| | Solar 10Wp + SCC + LiFePO4 6Ah + Box IP65 + Tiang/Kabel | 5 paket | Rp850.000 | Rp4.250.000 |
| **Perangkat Bersama** | Gateway 4G LTE A7670C + LoRa + Solar 20Wp + LiFePO4 12Ah + IP65 | 1 unit | Rp2.150.000 | Rp2.150.000 |
| | Brass Flow Sensor YF-B10 1" (pangkal pipa) | 1 unit | Rp220.000 | Rp220.000 |
| **SUBTOTAL HPP IOT (A+B)** | **Modal Perangkat IoT (0% Diskon OEM)** | **1 klaster** | — | **Rp12.495.000** |
| **Jasa & Garansi** | Instalasi, kalibrasi sensor & pelatihan petani (5 node) | 5 node | Rp300.000 | Rp1.500.000 |
| | Cadangan garansi 5% dari HPP IoT (garansi resmi 1 tahun) | 1 paket | 5% | Rp624.750 |
| **TOTAL HPP TANIJAGA** | **Modal Penuh per Klaster (Ditanggung TaniJaga)** | **1 klaster** | — | **Rp14.619.750** |
| *Catatan Pipa Lahan* | *Pipa PVC AW 2" (100m), PVC 1", Filter 2", 5 Stop Kran Bypass 1", Fitting* | *1 set* | *Aset Lahan* | *Rp4.750.000* |

> **Catatan Pipa Lahan:** Pipa PVC (`Rp4.750.000` untuk 5 petak, atau `Rp1.075.000` untuk 1 petak mandiri) dicatat terpisah sebagai **aset fisik lahan** milik petani/BUMDes/swadaya desa (atau dibantu pengadaan desa/CSR) agar tidak membebani margin hardware IoT.

---

## 3. Perbandingan 4 Varian Paket (HPP vs Harga Jual +40% Markup)

| Varian Paket | HPP IoT Eceran | Instalasi | Cadangan Garansi 5% | **Total HPP** | **Harga Jual Alat + Pasang (+40%)** | **Langganan AI / Tahun** | **Laba Kotor / Unit Thn 1** | **Laba Bersih AI / Unit Thn 2+** |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Klaster 5 Petak · Medium** *(Utama)* | Rp12.495.000 | Rp1.500.000 | Rp624.750 | **Rp14.619.750** | **Rp18.990.000** | **Rp3.900.000** | **Rp7.250.250** | **Rp2.880.000** |
| **Klaster 5 Petak · Pro** *(Tahan Lama)* | Rp15.545.000 | Rp1.500.000 | Rp777.250 | **Rp17.822.250** | **Rp23.260.000** | **Rp3.900.000** | **Rp8.317.750** | **Rp2.880.000** |
| **Mandiri 1 Petak · Medium** | Rp3.195.000 | Rp450.000 | Rp159.750 | **Rp3.804.750** | **Rp4.920.000** | **Rp900.000** | **Rp1.475.250** | **Rp360.000** |
| **Mandiri 1 Petak · Pro** | Rp3.805.000 | Rp450.000 | Rp190.250 | **Rp4.445.250** | **Rp5.780.000** | **Rp900.000** | **Rp1.694.750** | **Rp360.000** |

*Catatan OPEX Variabel per unit aktif:*
- **Klaster 5 Petak:** `Rp85.000/bulan` (`Rp1.020.000/tahun`) = API AI & VPS `Rp20.000` + SIM 4G IoT `Rp35.000` + Support teknis `Rp30.000`.
- **Mandiri 1 Petak:** `Rp45.000/bulan` (`Rp540.000/tahun`) = API AI & VPS `Rp4.000` + SIM 4G IoT `Rp35.000` + Support `Rp6.000`.
- **Laba Kotor / Unit Tahun 1** sudah memperhitungkan `Harga Jual + AI Thn 1 - Total HPP - OPEX AI Thn 1` (sebelum biaya tetap tim & PPh 0,5%).

---

## 4. Biaya Operasional Tetap (Fixed OPEX) Tahun 1: **Rp170.000.000 / Tahun**

| Pos Biaya Tetap | Perhitungan | Per Bulan (Rp) | Per Tahun (Rp) |
| :--- | :--- | ---: | ---: |
| **Gaji Tim Inti (4 Orang · UMK Solo Raya)** | 4 org × Rp2.500.000/bln (acuan UMK Sukoharjo 2026) | Rp10.000.000 | Rp120.000.000 |
| **THR (1× gaji) + BPJS Ketenagakerjaan/Kesehatan** | 4 org × Rp5.000.000/thn (total Rp35 jt/org/thn) | Rp1.666.667 | Rp20.000.000 |
| **Bengkel Perakitan, Listrik, Internet & ATK** | Operasional workshop kecil Solo Raya | Rp1.000.000 | Rp12.000.000 |
| **Pemasaran & Demo Lapangan** | Demo plot desa (Rp9 jt), mitra Dinas/CSR (Rp4,5 jt), digital (Rp3 jt), referral (Rp1,5 jt) | Rp1.500.000 | Rp18.000.000 |
| **TOTAL FIXED OPEX TAHUN 1** | **Biaya tetap wajib tutup per tahun** | **Rp14.166.667** | **Rp170.000.000** |

---

## 5. Titik Impas (BEP) & Proyeksi Laba-Rugi 3 Tahun

Acuan paket utama **Klaster 5 Petak Medium** (0% diskon OEM, retensi langganan AI 90%):

| Indikator Keuangan | Tahun 1 (28 Klaster) | Tahun 2 (+46 Baru / 71 Aktif) | Tahun 3 (+70 Baru / 134 Aktif) |
| :--- | ---: | ---: | ---: |
| **Pendapatan Alat + Pasang** | Rp531.720.000 | Rp873.540.000 | Rp1.329.300.000 |
| **Pendapatan Langganan AI Tahunan** | Rp109.200.000 | Rp276.900.000 | Rp522.600.000 |
| **TOTAL PENDAPATAN (OMZET)** | **Rp640.920.000** | **Rp1.150.440.000** | **Rp1.851.900.000** |
| HPP Alat, Pasang & Cadangan Garansi 5% | Rp409.353.000 | Rp672.508.500 | Rp1.023.382.500 |
| OPEX Variabel (AI, Cloud, SIM 4G, Support) | Rp28.560.000 | Rp72.420.000 | Rp136.680.000 |
| Biaya Tetap Tim Inti, Bengkel & Tambahan Teknisi | Rp152.000.000 | Rp193.000.000 | Rp234.000.000 |
| Anggaran Pemasaran | Rp18.000.000 | Rp30.000.000 | Rp48.000.000 |
| PPh Final UMKM (0,5% Omzet) | Rp3.204.600 | Rp5.752.200 | Rp9.259.500 |
| **TOTAL BIAYA** | **Rp611.117.600** | **Rp973.680.700** | **Rp1.451.322.000** |
| **LABA BERSIH (NET PROFIT)** | **+Rp29.802.400** | **+Rp176.759.300** | **+Rp400.578.000** |

### Ringkasan Kelayakan untuk Finance & Juri
- **BEP Tahun 1:** **24 klaster / tahun** (2 klaster per bulan) atau omzet **Rp545.320.777** (Contribution Margin **31,17%**).
- **NPV (@12%):** **+Rp377.644.226** (layak, positif kuat).
- **IRR:** **135,8%** (jauh di atas biaya modal 12%).
- **Payback Period (Balik Modal Awal Rp75 jt):** **1,26 tahun** (±15 bulan).
- **Potensi Bonus Margin (Upside):** Jika Tahun 2–3 mulai beli komponen grosir/OEM diskon 15–20%, HPP turun ±Rp2,5 jt/klaster dan langsung menambah laba bersih tanpa menaikkan harga ke petani.

---

## 6. Aturan Kas Penting untuk Tim Finance (Biar Kas Tidak Jebol)

1. **Wajib DP 50% (Rp9,5 jt/klaster) sebelum beli komponen:** Modal kerja stok Rp17 juta hanya untuk *buffer* 1 klaster; seluruh produksi batch berikutnya dibiayai dari DP pelanggan (model *negative working capital*).
2. **Pelunasan 50% + AI Tahun 1 saat serah terima (BAST) di sawah:** Jadi arus kas langsung positif per klaster begitu terpasang.
3. **Pisahkan rekening Cadangan Garansi 5% (`Rp624.750/klaster`):** Jangan dianggap profit sampai masa garansi 1 tahun habis.
4. **Target penjualan utama = BUMDes / Dana Desa / P3A kolektif (bukan petani perorangan):** 1 desa Solo Raya punya alokasi Dana Desa ketahanan pangan ±Rp200 jt/tahun, sehingga 2–3 klaster/desa sangat masuk akal tanpa membebani petani kecil.
