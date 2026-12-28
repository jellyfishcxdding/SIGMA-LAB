# SIGMA-LAB

SIGMA-LAB adalah aplikasi web untuk memperkenalkan Sigma Lab, menampilkan portofolio dan project, serta menerima pengajuan project. Aplikasi terdiri dari frontend React, REST API Express.js, dan database MySQL.

## Fitur

- Halaman publik: landing page, beranda, tentang, portofolio, dan daftar project.
- Pengajuan project melalui form yang terhubung ke API.
- Registrasi dan login dengan email/password atau Google.
- Verifikasi email, lupa password, reset password, dan logout.
- Sesi login menggunakan cookie `HttpOnly`, pembatasan percobaan login, dan validasi input.
- API admin untuk mengelola project, portofolio, dan status pengajuan.

## Teknologi

- **Frontend:** React 19, Vite
- **Backend:** Node.js, Express 5
- **Database:** MySQL
- **Deploy:** Docker Compose, Nginx, Caddy

## Menjalankan secara lokal

Persiapkan Node.js 22.12 atau lebih baru dan MySQL 8.4. Buat database `sigma_db`, lalu terapkan schema awal dari `server/database/sigma.sql`. Untuk database yang sudah ada, gunakan migrasi yang sesuai di `server/database/migrations`.

Salin file contoh konfigurasi:

```powershell
Copy-Item .env.example .env
Copy-Item server\.env.example server\.env
```

Atur `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, dan `JWT_SECRET` di `server/.env`. Untuk konfigurasi lokal, `CLIENT_URL` harus sesuai origin frontend, biasanya `http://localhost:5173`. SMTP diperlukan agar verifikasi email dan reset password dapat mengirim email. Login Google bersifat opsional; jika digunakan, isi client ID yang sama pada konfigurasi frontend dan backend.

Pasang dependency dan jalankan frontend serta API di terminal terpisah:

```powershell
npm ci
npm run dev
```

```powershell
cd server
npm ci
npm run dev
```

Frontend berjalan di `http://localhost:5173` dan API di `http://localhost:5000`.

## Ringkasan API

| Endpoint | Kegunaan |
|---|---|
| `GET /api/health` | Memeriksa status API |
| `GET /api/projects` | Melihat daftar project |
| `GET /api/portfolios` | Melihat daftar portofolio |
| `POST /api/project-requests` | Mengirim pengajuan project |
| `/api/auth/*` | Registrasi, login, sesi, verifikasi, dan pemulihan akun |
| `/api/admin/*` | Pengelolaan project, portofolio, dan pengajuan; perlu sesi admin |

## Pengujian dan build

Jalankan test backend dari folder `server`:

```powershell
npm test
```

Build frontend dan jalankan linter dari folder utama:

```powershell
npm run build
npm run lint
```

## Docker

Panduan menjalankan lokal dan deploy dengan HTTPS tersedia di [DOCKER.md](./DOCKER.md). Panduan tersebut mencakup konfigurasi environment, inisialisasi database, dan penggunaan Docker Compose.
