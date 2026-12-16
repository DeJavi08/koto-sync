
<div align="center">

  <img src="public/icon.svg" alt="KotoSync Logo" width="110" height="110" />

  <h1>KotoSync</h1>

  <p>
    <strong>Local-first music library &amp; Apple Music-style synchronized karaoke player</strong><br />
    FLAC metadata extraction, multi-layer LRC lyrics, and dynamic aspect-ratio TV opening video morphing.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/PWA-Offline_Ready-F43F5E?style=for-the-badge&logo=pwa&logoColor=white" alt="PWA Ready" />
  </p>

  <p>
    <a href="#-live-demo">Demo</a> •
    <a href="#-sample-media-pack">Sample Media</a> •
    <a href="#-fitur-utama">Fitur Utama</a> •
    <a href="#-instalasi--menjalankan-lokal">Instalasi</a> •
    <a href="#-struktur-folder--configyml">Konfigurasi YAML</a> •
    <a href="#-format-lirik-lrc">Format LRC</a>
  </p>

</div>

---

## 🎬 Live Demo

Tonton pratinjau langsung transisi morphing rasio aspek video TV Opening (`1:1` Cover Art ↔ `4:3` / `16:9` Video) serta sinkronisasi lirik multi-lapisan di **KotoSync**:

https://github.com/user-attachments/assets/c921c848-b86e-4c87-8d83-16d47a34f78a

---

## 📦 Sample Media Pack

Ingin langsung mencoba KotoSync persis seperti yang ditampilkan pada video demo di atas? Unduh paket media contoh yang berisi koleksi lengkap **Full Lagu Opening + Video TV Opening *Naruto* & *Naruto Shippuden*** beserta konfigurasi siap pakai:

- **Download via MediaFire**: [Naruto_Opening_-_Media_Files.zip](https://www.mediafire.com/file/wbnfwevjc66z6fn/Naruto_Opening_-_Media_Files.zip/file)
- **Cara Penggunaan**: Ekstrak file `.zip`, buka aplikasi **KotoSync**, lalu pilih folder hasil ekstraksi melalui tombol pemilihan folder lokal.

---

## ✨ Fitur Utama

- **100% Local-First (File System Access API)**
  Memindai folder musik lokal secara langsung tanpa perlu mengunggah file ke server mana pun. Mendukung struktur folder datar (*flat*), terpisah per tipe media, maupun bersarang (*nested*), serta menyimpan izin akses folder secara persisten di **IndexedDB**.
- **Ekstraksi Metadata Lossless & Cover Art Otomatis**
  Membaca tag metadata audio (FLAC, MP3, OGG, WAV, M4A) menggunakan `music-metadata`, termasuk judul, artis, durasi, sampul album tertanam (*embedded artwork*), serta tag `LYRICS` internal.
- **Dynamic Aspect-Ratio TV Opening Video Morphing (`MediaStage`)**
  Menjadikan trek audio utama sebagai *master clock* dengan mesin sinkronisasi 3-tingkat (*drift catch-up* adaptif ramah codec AV1/long-GOP) yang secara mulus mengubah ukuran bingkai pemutar dari sampul album `1:1` menjadi rasio asli video anime (`4:3` atau `16:9`) tepat saat segmen opening dimulai.
- **Karaoke Multi-Lapisan & Per-Suku Kata (*Word-Timed LRC*)**
  Menampilkan hingga 3 lapisan lirik secara bersamaan dengan *toggle* cepat dan *zero-reflow GPU highlight*:
  - **Original**: Skrip asli (Kanji/Kana/Hangul/dll.)
  - **Romanized**: Transliterasi (`[x-romanized]`) sebagai fokus utama karaoke
  - **Translated**: Terjemahan bahasa (`[x-translated]`)
- **Real-Time Sync Editor Drawer**
  Sesuaikan waktu `audio_start`, `audio_end`, dan `video_start` secara langsung sambil memutar lagu, lalu simpan perubahan ke IndexedDB atau tulis langsung kembali ke file `config.yml` di folder lokal.
- **Tampilan Adaptif Desktop & Mobile + Manajemen Playlist JSON**
  - **Desktop**: Tata letak *sidebar* & hero koleksi bergaya **Spotify**.
  - **Mobile**: Navigasi kategori cepat & *mini-player* bawah bergaya **Poweramp**.
  - Mendukung pembuatan *playlist* kustom, *bulk-add* berdasarkan seri anime, serta **Export / Import JSON** portabel.
- **Progressive Web App (PWA)**
  Dapat diinstal sebagai aplikasi mandiri di desktop maupun ponsel dan berjalan sepenuhnya secara **offline**.

---

## 🛠️ Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| **Framework & UI** | React 19, TypeScript 7, Tailwind CSS v4, Lucide Icons, Motion |
| **Build & Bundler** | Vite 8, `vite-plugin-pwa` (Workbox) |
| **Audio & Parsing** | `music-metadata`, `js-yaml`, Custom Multi-Layer LRC Parser |
| **Penyimpanan Lokal** | File System Access API, IndexedDB |

---

## 🚀 Instalasi & Menjalankan Lokal

Pastikan kamu sudah memasang **Bun** atau **Node.js** (v20+).

```bash
# 1. Clone repositori
git clone [https://github.com/DeJavi08/koto-sync.git](https://github.com/DeJavi08/koto-sync.git)
cd koto-sync

# 2. Install dependencies
bun install
# atau menggunakan npm:
# npm install

# 3. Jalankan server pengembangan (port 3000)
bun run dev
# atau:
# npm run dev

```

Untuk membuat *production build*:

```bash
bun run build
bun run preview

```

---

## 📁 Struktur Folder & `config.yml`

Kamu dapat menata folder media lokal secara bebas, lalu menambahkan satu file `config.yml` opsional di folder utama untuk menghubungkan lagu dengan video TV Opening dan metadata anime:

```text
MyAnimeMusic/
├── config.yml
├── audio/
│   ├── 01. ROCKS.flac
│   └── 02. Totsugeki Rock.flac
├── video/
│   ├── Naruto_OP1.mp4
│   └── Naruto_Shippuden_OP11.mp4
└── lyrics/
    ├── 01. ROCKS.lrc
    └── 02. Totsugeki Rock.lrc

```

Contoh isi `config.yml`:

```yaml
- id: naruto-op-01
  anime: Naruto
  sequence: OP 1
  media:
    audio: audio/01. ROCKS.flac
    video: video/Naruto_OP1.mp4
    lrc: lyrics/01. ROCKS.lrc
  sync:
    - audio_start: 0.0
      audio_end: 89.5
      video_start: 0.0

```

> **Tip:** File audio yang belum terdaftar di `config.yml` akan tetap otomatis terdeteksi dan dapat diputar sebagai trek *Audio Only* lengkap dengan metadata FLAC-nya.

---

## 📝 Format Lirik LRC

KotoSync mendukung format standar `.lrc` maupun ekstensi 3-lapisan dan *word-level timestamps*:

```lrc
[ti:ROCKS]
[ar:HOUND DOG]
[00:12.40]Come on! 遥か彼方へ
[x-romanized:12400:Come on! Haruka kanata e]
[x-translated:12400:Ayo! Menuju tempat yang jauh di sana]

```

---

## 📂 Arsitektur Proyek

```text
DeJavi08/koto-sync/
├── public/
│   ├── icon.svg               # Logo utama KotoSync
│   └── demo_koto-sync.mp4     # Video demo aplikasi
├── src/
│   ├── components/
│   │   ├── KaraokePlayer.tsx      # Pemutar layar penuh split-screen & mesin sinkronisasi 60fps
│   │   ├── MediaStage.tsx         # Morphing dinamis 1:1 cover art ↔ rasio video asli
│   │   ├── LibraryView.tsx        # Tampilan pustaka Spotify (Desktop) & Poweramp (Mobile)
│   │   ├── MiniPlayerBar.tsx      # Bar kontrol pemutar persisten
│   │   ├── SyncEditorDrawer.tsx   # Editor waktu sinkronisasi real-time & penulis config.yml
│   │   ├── PlaylistModals.tsx     # Manajemen playlist & ekspor/impor JSON
│   │   ├── PWAControls.tsx        # Indikator offline & tombol instalasi PWA
│   │   └── UserGuide.tsx          # Panduan interaktif pengguna
│   ├── hooks/
│   │   └── usePWA.ts
│   ├── utils/
│   │   ├── flacLoader.ts          # Ekstraksi metadata & artwork FLAC
│   │   ├── libraryScanner.ts      # Pemindai rekursif File System Access API
│   │   ├── parseLrc.ts            # Parser lirik multi-layer & word-timed
│   │   └── storage.ts             # Persistensi IndexedDB & ekspor JSON
│   └── App.tsx
└── index.html

```

---

## 👨‍💻 Author

**DeJavi08**

* GitHub: [@DeJavi08](https://github.com/DeJavi08)
* Repositori: [koto-sync](https://github.com/DeJavi08/koto-sync)

---
