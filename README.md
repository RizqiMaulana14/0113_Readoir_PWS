# Readoir REST API (`0113_Readoir_PWS`)

Backend REST API untuk aplikasi **Readoir** (*Personal Digital Library, Reading Tracker, Reading Journal & Book Reviews*) menggunakan **Node.js**, **Express.js**, **PostgreSQL (Supabase)**, **Sequelize ORM**, **JWT (Access & Refresh Token)**, dan **Swagger UI / OpenAPI 3.0.3**.

---

## Teknologi
- **Runtime & Framework:** Node.js, Express.js
- **Database & ORM:** PostgreSQL, Sequelize ORM (`pg`, `pg-hstore`)
- **Keamanan & Autentikasi:** `bcrypt`, `jsonwebtoken` (Access Token & Refresh Token), Role-based Authorization (`user`)
- **Dokumentasi API:** Swagger UI (`/api-docs`) & OpenAPI 3.0.3 (`/openapi.json`)
- **Deployment:** Vercel + Supabase

---

## Menjalankan di Lokal
1. Install dependencies:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env`, lalu isi konfigurasi PostgreSQL (`POSTGRES_URL` atau `DB_*`) dan `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`.
3. Jalankan server:
   ```bash
   npm run dev
   ```
4. Buka dokumentasi Swagger UI di `http://localhost:3000/api-docs` dan OpenAPI JSON di `http://localhost:3000/openapi.json`.
5. Jalankan smoke test:
   ```bash
   npm test
   ```

---

## Entitas Database (7 Tabel Berelasi)
1. `users` (`id_user`, `nama`, `email`, `password`, `role`)
2. `books` (`id_book`, `judul`, `penulis`, `penerbit`, `tahun_terbit`, `jumlah_halaman`, `bahasa`, `status_baca`, `cover_url`, `tanggal_selesai`, `halaman_terakhir`, `id_user`)
3. `categories` (`id_category`, `nama_kategori`, `id_user`)
4. `book_categories` (Many-to-Many `books` <-> `categories`)
5. `reading_sessions` (`id_session`, `tanggal_membaca`, `halaman_awal`, `halaman_akhir`, `jumlah_halaman_dibaca`, `durasi_menit`, `id_book`)
6. `journal_entries` (`id_journal`, `judul_jurnal`, `isi_catatan`, `kutipan`, `halaman_kutipan`, `file_path`, `tanggal_dibuat`, `id_book`)
7. `reviews` (One-to-One `books` <-> `reviews`: `id_review`, `rating`, `ulasan`, `tanggal_ulasan`, `id_book`)

---

## Fitur & Endpoint (`/api`)
- **Authentication & Authorization (`/api/auth`):**
  - `POST /api/auth/register` — registrasi user baru (role default `user`)
  - `POST /api/auth/login` — login dan mendapatkan `accessToken` + `refreshToken`
  - `POST /api/auth/refresh` — memperbarui token dengan `refreshToken`
  - `POST /api/auth/logout` — logout terautentikasi
  - `GET /api/auth/me` — profil user yang sedang login
- **1. Category Management (`/api/categories`)** — CRUDS (`?search=...`)
- **2. Digital Library / Books (`/api/books`)** — CRUDS (`?search=...&status=...`) + `/search-external?q=...`
- **3. Reading Sessions (`/api/reading-sessions`)** — CRUDS (`?search=...&id_book=...`)
- **4. Journal Entries (`/api/journals`)** — CRUDS (`?search=...&id_book=...`)
- **5. Book Reviews (`/api/reviews`)** — CRUDS (`?search=...&rating=...`)

---

## Deployment Vercel
- Pastikan environment variables di Vercel sudah diisi (`POSTGRES_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `NODE_ENV=production`).
- `index.js` mengekspor `module.exports = app` dan memasang `/api-docs` sebelum middleware database.

---

## Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **Readoir REST API (`0113_Readoir_PWS`)** berdasarkan riwayat *git commit*:

### 📅 Minggu 1 (16 Desember – 22 Desember 2026)
- **Inisiasi Proyek & Konfigurasi Awal** ( `339fd41` , `0a45764` , `ebab2af` ) : Inisialisasi repositori proyek backend PWS, instalasi dependensi utama (`express`, `sequelize`, `pg`, `bcrypt`, `jsonwebtoken`, `dotenv`, `cors`), serta penambahan `.gitignore` dan `.sequelizerc`.
- **Konfigurasi Koneksi Database Sequelize** ( `57b4f77` ) : Pengaturan `config/config.js`, `config/db.js`, dan `models/index.js` untuk mendukung koneksi PostgreSQL Cloud (SSL) maupun lokal melalui Sequelize ORM.
- **Perancangan & Implementasi 7 Model Sequelize** ( `3c45a4e` , `970b373` , `cd913b8` , `ee36107` , `22fcb7e` , `b672fb7` , `586bc29` ) : Pembuatan seluruh model dan relasi antar entitas, meliputi `User` (dengan field `role`), `Book`, `Category`, `BookCategory` (*Many-to-Many*), `ReadingSession`, `JournalEntry`, serta `Review` (*One-to-One*).
- **Utilitas Keamanan JWT & Validasi Data** ( `1799ba6` , `a65daa7` ) : Implementasi helper `utils/jwt.js` untuk pembuatan serta verifikasi *Access Token* dan *Refresh Token*, serta fungsi helper `utils/validation.js` untuk *parsing* dan validasi input data.