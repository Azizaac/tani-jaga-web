# TaniJaga Mobile & Platform — Phase 0 Audit & Phase 1 Design Foundation

**Dokumen Acuan:** `TaniJaga_PRD_Mobile_Platform_v1.0.md`, `TaniJaga_UI_Reference.png`, `TaniJaga_Master_Prompt_Antigravity_Figcraft_v1.0.md`  
**Status:** Phase 0 (Audit & Alignment) & Phase 1 (Design Foundation in FigCraft) **SELESAI & TERVERIFIKASI**  
**Tanggal:** 25 Desember 2026

---

## 1. Phase 0 — Audit & Alignment

### 1.1 Struktur & Stack Aktual Repository (`tani-jaga-web`)
Lokasi workspace saat ini: `C:\Users\MDK\.gemini\antigravity\scratch\tani-jaga-web`

- **Stack Frontend:** Static Web App (HTML5, CSS3, Vanilla ES Modules, lokal Three.js di `vendor/`), deployment config `vercel.json` (security headers + static cache policy), dan PWA manifest `manifest.webmanifest`.
- **Testing:** Node.js unit test suite (`test.js`) — **72/72 assertions passing** (`node test.js`).
- **Struktur File:**
  - `index.html`, `styles.css`, `app.js`, `copy.js` — UI utama 3 tab (`Pantau sawah`, `Laporan`, `Hitung biaya`).
  - `engine.js` — Rule engine 5 fase Padi Sawah Safe AWD (0–115 HST) dan hidrolika berbasis luas area (`120 L/menit`).
  - `pricing.js` — Kalkulator paket Beli Putus + Pasang (+40% markup retail BOM, 0% asumsi diskon OEM) + Langganan AI & SIM 4G Tahunan.
  - `scene3d.js` — Visualisasi 3D skala metrik 1:1 sawah padi dan jalur pipa irigasi.
  - `PROPOSAL_TANIJAGA.md` — Proposal bisnis & proyeksi P&L 3 tahun (UMK Solo Raya 2026).
  - `design-tokens.json` *(baru)* — Ekspor resmi W3C DTCG Design Tokens dari FigCraft.
  - `PHASE0_AUDIT_AND_PHASE1_SPEC.md` *(dokumen ini)* — Laporan Audit Phase 0 & Spesifikasi Phase 1.
- **Belum Tersedia di Repo:** Backend API server, database relasional (PostgreSQL), layanan autentikasi/OTP, aplikasi mobile native/cross-platform, Admin Web Dashboard, serta IoT telemetry/command gateway.

### 1.2 Status Integrasi FigCraft MCP
- **Status Koneksi:** Aktif dan terverifikasi secara live ke aplikasi desktop FigCraft (`ws://192.168.100.25:47900`) melalui `figcraft-cli.exe mcp` yang dikonfigurasi di `C:\Users\MDK\.gemini\config\mcp_config.json`.
- **Dokumen FigCraft Aktif:** `Mobile app` (`document id: 17`).
- **Halaman di Dokumen:**
  - `Screens` (`id: 1`) & `Components` (`id: 2`) — starter default bawaan dokumen (tidak diubah).
  - `TaniJaga — Components` (`id: 225`) — library komponen reusable (tab bar ramah petani + PRD Farmer & Owner bottom nav).
  - `TaniJaga — Mobile App` (`id: 226`) — 5 layar konsep senior-friendly sebelumnya (dipertahankan, audit `98/100`).
  - `TaniJaga v1.0 — PRD Flows` (`id: 847`) — **9 layar high-fidelity PRD v1.0 + 15 alur klik Prototype interaktif** (audit `98.0/100`, `high: 0`).
- **Catatan Penyimpanan:** Perubahan di FigCraft berada pada dokumen lokal terbuka — simpan file dengan menekan **`Ctrl+S`** di aplikasi FigCraft.

### 1.3 Fitur Eksisting yang Dipertahankan (Zero Regression)
Seluruh kemampuan website publik & simulator di `tani-jaga-web` dipertahankan 100% tanpa perubahan destruktif:
- Fokus penuh komoditas **Padi Sawah (Safe AWD 5 fase)** tanpa fitur hama atau skema sewa.
- Visualisasi 3D interaktif skala 1:1 dan simulasi hidrolika pipa cabang per luas petak.
- Tab Laporan dampak musim tanam dengan anonimisasi UU PDP dan ekspor CSV.
- Kalkulator biaya komersial terkunci (+40% markup dari harga retail, 0% diskon OEM):
  - **Beli Putus + Instalasi (Klaster 5 petak standar 20×100 m = 1,00 ha, paket Medium Rekomendasi):** `Rp18.990.000/klaster` (`Rp17.490.000` perangkat + `Rp1.500.000` instalasi; garansi 1 tahun).
  - **Langganan Tahunan AI + SIM 4G + Cloud:** `Rp3.900.000/klaster/tahun` (`Rp780.000/petak/tahun`; opsi prepay APBDes `Rp3.510.000/tahun`).
- Verifikasi regresi: `node test.js` dijalankan setelah penambahan file Phase 1 menghasilkan `ALL 72 ASSERTIONS PASSED`.

### 1.4 Gap Analysis terhadap PRD v1.0 (`TaniJaga_PRD_Mobile_Platform_v1.0.md`)

| Domain PRD | Status Saat Ini (`tani-jaga-web`) | Celah Menuju Produksi PRD v1.0 |
|---|---|---|
| **1. Design System & Prototype** | Sudah ada di FigCraft (`id: 847`, `225`) + `design-tokens.json` | Font `Plus Jakarta Sans` perlu di-install lokal / via Google Fonts di FigCraft & aplikasi mobile. |
| **2. Auth & Identity (PRD §6)** | Belum ada | Registrasi Nama + No HP/WA + Password + OTP 6 digit, verifikasi HP wajib, sesi JWT/refresh token, reset password, satu akun multi-workspace. |
| **3. Workspace & Undangan (PRD §7)** | Belum ada | Personal Workspace & Cluster Workspace, switcher workspace, tautan undangan unik dengan preview role/petak sebelum disetujui, status undangan & pencabutan. |
| **4. RBAC & Scoped Access (PRD §8)** | Belum ada | Enforcement sisi server per peran (`Owner`, `Operator`, `Farmer`, `Treasurer`) dan cakupan eksplisit per petak/zona; masking No HP anggota default + audit log perubahan role. |
| **5. Plot vs Irrigation Zone (PRD §9)** | Konsep zona baru di simulasi web | Relasi terpisah `Plot` (kepemilikan/petak) vs `IrrigationZone` (katup/jalur pipa) dengan mapping M:N atau 1:N + interlock keselamatan antar-zona. |
| **6. Device & Telemetri (PRD §10)** | Simulasi lokal (`engine.js`) | Device registry, provisioning pasca commissioning, pipeline ingest telemetri M2M, validasi kualitas data, deteksi `STALE`/`OFFLINE`, penyimpanan time-series. |
| **7. Command Lifecycle ACK (PRD §11)** | Toggle lokal di simulator | State machine penuh (`QUEUED` -> `SENT` -> `ACK_RECEIVED` -> `EXECUTING` -> `COMPLETED` / `FAILED` / `TIMEOUT`), idempotency key, durasi aman, bypass manual PVC 1", audit trail penuh. |
| **8. AI Recommendation Engine (PRD §11.5)** | Rule-based lokal di browser | Server-side AI Safe AWD engine berdasar telemetri real + prakiraan cuaca + fase HST, tingkat keyakinan, human-in-the-loop approval wajib. |
| **9. Public Lead -> Commissioning (PRD §5, §12)** | Kalkulator estimasi statis | Formulir konsultasi publik (tanpa akun), pipeline CRM (`Lead` -> `Survey` -> `Quotation` -> `Hardware Payment` -> `Installation` -> `Commissioning Pass`), aktivasi workspace otomatis pasca commissioning. |
| **10. Billing & Iuran Internal (PRD §12)** | Angka kalkulator saja | Pemisahan kontrak resmi Hardware (sekali bayar) vs Langganan Tahunan + entitlement gating + invoice/webhook pembayaran + catatan kontribusi iuran internal anggota terpisah dari invoice TaniJaga. |
| **11. Admin Web & Mobile App (PRD §14–16)** | Hanya static web simulator | Repo/workspace Mobile App (iOS/Android) dan Admin Internal Dashboard terpisah. |

### 1.5 Keputusan Terbuka PRD Bagian 22 (Wajib Dikonfirmasi Sebelum Phase 2 Coding)
Sesuai aturan Master Prompt, tidak ada asumsi diam-diam untuk stack dan vendor yang masih berstatus `TBD`:
1. **Framework Mobile App:** React Native (Expo) vs Flutter vs PWA/Capacitor?
2. **Stack Backend API & Database:** TypeScript (NestJS / Fastify / Next.js Route Handlers) + PostgreSQL (Supabase / Neon / self-hosted) vs stack lain?
3. **Provider OTP & Notifikasi WhatsApp/SMS:** Meta WhatsApp Cloud API / Fonnte / Twilio / mock dev-only untuk tahap MVP?
4. **Payment Gateway:** Midtrans vs Xendit vs transfer manual + verifikasi admin untuk MVP awal?
5. **Protokol Transport IoT Gateway:** MQTT over TLS (EMQX/HiveMQ/Mosquitto) vs HTTPS REST polling/webhook?

---

## 2. Phase 1 — Design Foundation & Manifest FigCraft

### 2.1 Official Brand Design Tokens (`design-tokens.json`)
Didefinisikan sebagai FigCraft Local Variables (28 variabel dalam 2 koleksi) dan diekspor dalam standar W3C DTCG ke `design-tokens.json`:
- **`TaniJaga Colors` (`VariableCollectionId:1`, 16 token):**
  - Brand: `Forest Green` (`#174C3C`), `Growth Green` (`#75A96B`), `Water Blue` (`#287CA5`), `Aqua Mist` (`#A8D9D4`)
  - Surface & Text: `Soft Ivory` (`#F5F4EB`), `Card` (`#FFFFFF`), `Deep Charcoal` (`#25352F`), `Secondary` (`#50635B`), `Border Default` (`#DCE2DC`)
  - Semantic Status: `Success Bg` (`#E8F1E7`), `Info Bg` (`#E6F3F2`), `Warning` (`#8A5300`), `Warning Bg` (`#FDF3DE`), `Critical` (`#B42318`), `Critical Bg` (`#FDECEB`), `Offline` (`#64746E`)
- **`TaniJaga Scale` (`VariableCollectionId:2`, 12 token):**
  - Spacing (`4px` grid): `xs` (4), `sm` (8), `md` (12), `lg` (16), `xl` (20), `2xl` (24)
  - Radius: `sm` (8), `md` (12), `lg` (16), `xl` (20), `phone` (36), `pill` (999)
- **`TaniJaga Typography` (tercatat di `design-tokens.json`):**
  - Heading: `Plus Jakarta Sans` (Bold) — catatan: di Windows lokal font ini belum terpasang; klik **Text > Missing fonts** di FigCraft untuk memuat dari Google Fonts.
  - Body/UI: `Inter` (Regular / SemiBold).

### 2.2 Component Library (`TaniJaga — Components`, Page `id: 225`)
- `PRD Nav · Farmer (Beranda)` (`id: 815`) — 5 tab navigasi peran Petani (`Beranda`, `Sawah`, `Irigasi`, `Notifikasi`, `Profil`).
- `PRD Nav · Owner (Lainnya)` (`id: 831`) — 5 tab navigasi peran Ketua Kluster/Owner (`Beranda`, `Petak`, `Irigasi`, `Anggota`, `Lainnya`).
- `Tab Bar TaniJaga (Ramah Petani)` (`id: 621`) — komponen versi ramah lansia (dipertahankan dari iterasi sebelumnya).

### 2.3 Layar High-Fidelity PRD v1.0 (`TaniJaga v1.0 — PRD Flows`, Page `id: 847`, `390×844`)

| # | Nama Layar di FigCraft | Node ID | Cakupan PRD v1.0 |
|---|---|---|---|
| 01 | `01 · Welcome & Konsultasi` | `848` | Entry point publik, identitas tenang agri-fintech, CTA Masuk, Daftar Akun, & Konsultasi Tanpa Akun. |
| 02 | `02 · Daftar Akun & OTP` | `874` | Input Nama, WhatsApp OTP, Email opsional, Sandi, info wajib OTP 6 digit, persetujuan syarat & privasi. |
| 03 | `03 · Pilih Workspace` | `910` | Pemisahan jelas Buat Kluster, Mulai Sawah Pribadi, Gabung lewat Undangan, & Lewati ke Konsultasi. |
| 04 | `04 · Beranda Petani (Dashboard)` | `941` | Header peran & petak/zona, Workspace Switcher, badge eksplisit `DATA SIMULASI`, 3 metrik inti (Tinggi Air/Tanah/Cuaca), kartu Rekomendasi AI human-in-the-loop. |
| 05 | `05 · Monitoring Sawah` | `1002` | Badge `SIMULASI`, tab `Air/Tanah/Cuaca/Pipa`, kurva tren vektor SVG tinggi air & kelembapan tanah, indikator kualitas data & baterai gateway. |
| 06 | `06 · Kontrol Irigasi (Command ACK)` | `1054` | Pemisahan eksplisit `Zona B · Katup Cabang 1"` vs `Sawah 2 (2.500 m²)`, status interlock, tracker Command Lifecycle (`Terkirim` -> `ACK Alat` -> `Selesai`), batas durasi aman, bypass manual PVC 1", riwayat audit zona. |
| 07 | `07 · Anggota Kluster (RBAC)` | `1098` | Daftar anggota lintas peran (`Owner`, `Operator`, `Petani`, `Bendahara`) dengan cakupan petak/zona eksplisit, tombol `+ Undang Anggota`, banner privasi masking No HP & audit log. |
| 08 | `08 · Paket, Tagihan & Iuran` | `1165` | Kartu langganan aktif `Cluster Smart · Tahunan (Rp3.900.000/thn)`, pemisahan kontrak resmi Hardware (`Rp18.990.000`) vs Langganan Tahunan, serta Catatan Kontribusi Internal Anggota proporsional luas m². |
| 09 | `09 · UI States Wajib (PRD 15.4)` | `1224` | Empat state wajib: Empty State (Menunggu Survei/Commissioning), Offline/Stale Data + panduan bypass fisik, Permission Denied (RBAC scope), dan Command Timeout + tombol Coba Ulang Aman berbasis idempotency key. |

### 2.4 Clickable Prototype (`TaniJaga v1.0 · End-to-End Mobile Flow`)
- **Titik Mulai:** `01 · Welcome & Konsultasi` (`id: 848`).
- **Jumlah Interaksi Terhubung:** 15 interaksi (`proto.interaction.add`) yang menghubungkan onboarding, pendaftaran OTP, pemilihan workspace, dashboard petani, monitoring sawah, kontrol irigasi ACK, manajemen anggota RBAC, paket & tagihan, serta preview UI states wajib.

### 2.5 Hasil Verifikasi Visual & Audit Kualitas
- **FigCraft `design.audit` (`scope: "page"`, `minSeverity: "medium"`):**
  - **Skor Akhir:** **`98.0 / 100`** (359 layer diperiksa).
  - **Temuan High:** **`0`** (5 temuan awal `layout.clipped` pada Layar `07` dan `08` telah diperbaiki).
  - **Temuan Medium:** **`1`** (hanya catatan non-fixable `type.sizes` untuk variasi 11 ukuran teks lintas micro-pill hingga hero; 2 temuan `spacing.off-grid` `gap: 10` sudah dinormalkan ke grid `4px` menjadi `gap: 12`).
  - **Temuan Low:** **`0`**.
- **Inspeksi Visual Screenshot:** Seluruh 9 layar dirender dan diverifikasi langsung secara visual — tidak ada teks terpotong, tidak ada tabrakan komponen, kontras terbaca jelas, tidak ada ilustrasi robot/AI-slop, dan label `SIMULASI` tampil eksplisit.

---

## 3. Kesiapan Phase 2 (Implementasi Teknis)
Setelah keputusan terbuka **PRD Bagian 22** (Section 1.5 di atas) dikonfirmasi oleh tim, eksekusi siap langsung berlanjut ke **Phase 2: Core Auth, Multi-Workspace Isolation, RBAC, & Database Schema** menggunakan `design-tokens.json` dan layar FigCraft `TaniJaga v1.0 — PRD Flows` (`id: 847`) sebagai kontrak desain tunggal.
