# Heroes — Project Management Dashboard

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

Template frontend untuk dashboard manajemen proyek. Demo bisa langsung dicoba tanpa akun, API key, atau server backend.

**[Buka demo di GitHub Pages](https://laluarifta.github.io/-Heroes-SaaS-Project-Management-Dashboard/)**

## Preview

![Dashboard Heroes menampilkan daftar proyek, kalender, dan papan tugas](docs/images/dashboard-preview.png)

## Fitur

- Kelola proyek dengan pencarian, filter, pengurutan, dan pelacakan progres.
- Atur tugas di papan Kanban dengan drag-and-drop.
- Lihat jadwal proyek dan buat acara di kalender.
- Jelajahi analitik, direktori tim, dan pengaturan tampilan.

Demo dimulai dengan data contoh. Perubahan disimpan di `localStorage` browser, tidak dikirim ke server dan tidak dibagikan antarperangkat. Gunakan **Reset Data Default** untuk memulihkan data awal. Font dan foto avatar contoh dimuat dari Google Fonts dan Unsplash.

## Jalankan secara lokal

Butuh **Node.js 22+** dan **Python 3** untuk menjalankan server statis lokal.

```sh
npm ci
npm run check
npm run build
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Buka <http://localhost:8080>. Folder `dist/` adalah hasil build yang siap di-host; tidak perlu di-commit.

## Struktur proyek

```text
frontend/
├── index.html                # Kerangka dashboard
└── assets/
    ├── css/dashboard.css     # Gaya dan variabel tema
    └── js/
        ├── dashboard.js      # Tampilan dan interaksi
        └── demo-data.js      # Data awal yang dapat diganti
scripts/build.mjs             # Menyiapkan aset statis untuk publikasi
docs/images/                  # Screenshot untuk README
.github/workflows/pages.yml   # Build dan deploy GitHub Pages
```

Untuk menyesuaikan template, ubah data awal di `frontend/assets/js/demo-data.js`, warna tema di `frontend/assets/css/dashboard.css`, dan nama workspace di `frontend/index.html`. Jalankan kembali `npm run build` setelah perubahan.

## Publikasikan salinan template

1. Buat salinan repository ini dan pastikan branch utamanya `main`.
2. Di **Settings → Pages → Build and deployment**, pilih **GitHub Actions** sebagai sumber.
3. Push perubahan ke `main` atau jalankan workflow **Deploy dashboard to GitHub Pages** dari tab **Actions**. GitHub menampilkan URL publik setelah deployment berhasil.
