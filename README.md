# Readoir REST API (`0113_Readoir_PWS`)

Backend layanan REST API untuk aplikasi **Readoir** (*Personal Digital Library, Reading Tracker, Reading Journal, Book Reviews & AI Reading Assistant*) yang dibangun menggunakan **Node.js**, **Express.js**, **Sequelize ORM**, **PostgreSQL Cloud**, **Swagger / OpenAPI 3.0.3**, serta **Google Gemini AI** untuk Proyek Akhir mata kuliah **Pengembangan Web Service (PWS)**.

---

## 1. Teknologi & Tautan Layanan
- **Runtime & Framework**: Node.js & Express.js
- **Database & ORM**: PostgreSQL Cloud dengan **Sequelize ORM** (`sequelize`, `pg`, `pg-hstore`)
- **Autentikasi & Keamanan**: `jsonwebtoken` (JWT Access Token & Refresh Token), `bcrypt`, Role-based Authorization (`user`), `cors`, `dotenv`
- **AI Reading Assistant**: Google Gemini API (`gemini-2.5-flash`) berbasis konteks koleksi buku pengguna dengan *guardrails* ketat dan antarmuka web (`/chat`)
- **Dokumentasi API**: Swagger UI (`/api-docs`) & OpenAPI 3.0.3 (`/openapi.json`)
- **Live API (Vercel)**: https://0113-readoir-pws.vercel.app/
- **Swagger UI (Online)**: https://0113-readoir-pws.vercel.app/api-docs
- **AI Chatbot UI (Online)**: https://0113-readoir-pws.vercel.app/chat
- **Repositori GitHub**: [`0113_Readoir_PWS`](https://github.com/RizqiMaulana14/0113_Readoir_PWS)

---

## 2. Struktur Proyek
```text
├── index.js
├── package.json
├── .env.example
├── .sequelizerc
├── config/
│   ├── config.js
│   └── db.js
├── models/
│   ├── index.js
│   ├── user.js
│   ├── book.js
│   ├── category.js
│   ├── bookCategory.js
│   ├── readingSession.js
│   ├── journalEntry.js
│   └── review.js
├── controller/
│   ├── authController.js
│   ├── categoryController.js
│   ├── bookController.js
│   ├── readingSessionController.js
│   ├── journalController.js
│   ├── reviewController.js
│   └── chatbotController.js
├── middleware/
│   ├── authMiddleware.js
│   ├── roleMiddleware.js
│   └── errorMiddleware.js
├── routes/
│   └── api.js
├── utils/
│   ├── jwt.js
│   └── validation.js
├── public/
│   └── chat/
│       ├── index.html
│       ├── style.css
│       └── app.js
├── docs/
│   ├── swagger.js
│   ├── openapi.json
│   └── images/
│       ├── erd.png
│       └── use-case.png
└── tests/
    └── swagger.test.js
```

---

## 3. Cara Menjalankan Lokal & Deployment
1. Salin file `.env.example` menjadi `.env` lalu sesuaikan nilainya:
   - `POSTGRES_URL` (connection string PostgreSQL Cloud) atau konfigurasi lokal `DB_USER`, `DB_PASS`, `DB_DATABASE`, `DB_HOST`, `DB_PORT`, `DB_DIALECT`
   - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`
   - `GEMINI_API_KEY` & `GEMINI_MODEL` (`gemini-2.5-flash`)
   - `GOOGLE_BOOKS_API_KEY` *(opsional)*
2. Install dependencies dan jalankan server:
   ```bash
   npm install
   npm run dev
   ```
   *(Tabel pada database PostgreSQL akan otomatis disinkronkan melalui `sequelize.sync({ alter: true })` saat inisialisasi.)*
3. Akses layanan lokal:
   - Health Check: `GET http://localhost:3000/api/health`
   - Swagger UI: `http://localhost:3000/api-docs`
   - OpenAPI JSON: `http://localhost:3000/openapi.json`
   - Tampilan Web AI Chatbot: `http://localhost:3000/chat`
4. Jalankan pengujian otomatis (*smoke test*):
   ```bash
   npm test
   ```
5. **Deployment Vercel**: Pastikan seluruh *Environment Variables* (`NODE_ENV=production`, `POSTGRES_URL`, `JWT_*`, `GEMINI_*`) sudah diisi pada dashboard Vercel. `index.js` mengekspor `module.exports = app` dan memasang `/api-docs` serta `/chat` sebelum middleware koneksi database.

---

## 4. Daftar Endpoint
### Health Check, Dokumentasi & Antarmuka Web
- `GET /` — informasi status server dan daftar tautan utama (`/api-docs`, `/openapi.json`, `/chat`)
- `GET /api/health` — cek status server dan koneksi database (`sequelize.authenticate()`)
- `GET /api-docs` — dokumentasi interaktif Swagger UI
- `GET /openapi.json` — spesifikasi OpenAPI 3.0.3 (32 operasi & 33 schema)
- `GET /chat` — halaman antarmuka web **Asisten Baca Readoir**

### Authentication (`/api/auth`)
- `POST /api/auth/register` — registrasi akun baru (`nama`, `email`, `password`; role default `user`)
- `POST /api/auth/login` — login dan mendapatkan `accessToken` + `refreshToken`
- `POST /api/auth/refresh` — memperbarui `accessToken` dan `refreshToken` menggunakan `refreshToken`
- `POST /api/auth/logout` — logout terautentikasi *(Protected, Role: `user`)*
- `GET /api/auth/me` — mengambil profil user yang sedang login *(Protected, Role: `user`)*

### Category Management (`/api/categories`) *(Protected, Role: `user`)*
- `GET /api/categories?search=...` — daftar kategori milik user beserta jumlah buku + pencarian nama kategori
- `GET /api/categories/:id` — detail kategori beserta daftar buku di dalamnya
- `POST /api/categories` — tambah kategori baru (validasi duplikasi per user)
- `PUT /api/categories/:id` — ubah nama kategori
- `DELETE /api/categories/:id` — hapus kategori tanpa menghapus buku terkait

### Digital Library (`/api/books`) *(Protected, Role: `user`)*
- `GET /api/books/search-external?q=...` — pencarian metadata buku via Google Books API
- `GET /api/books?search=...&status=...` — daftar buku milik user + filter status baca (`Want to Read`, `Currently Reading`, `Completed`, `DNF`) & pencarian judul/penulis
- `GET /api/books/:id` — detail buku lengkap beserta kategori, persentase progres, dan ulasan
- `POST /api/books` — tambah buku baru beserta relasi kategori (`category_ids`)
- `PUT /api/books/:id` — ubah informasi/status buku & sinkronisasi kategori
- `DELETE /api/books/:id` — hapus buku beserta cascade ke data turunannya

### Reading Tracker (`/api/reading-sessions`) *(Protected, Role: `user`)*
- `GET /api/reading-sessions?search=...&id_book=...` — daftar riwayat membaca + filter `id_book` & pencarian judul buku, penulis, atau tanggal membaca
- `GET /api/reading-sessions/:id` — detail sesi membaca beserta buku terkait
- `POST /api/reading-sessions` — catat sesi membaca baru + validasi kronologi tanggal berbasis urutan halaman & hitung ulang otomatis `halaman_terakhir`, `status_baca`, dan `tanggal_selesai` pada buku secara transaksional
- `PUT /api/reading-sessions/:id` — ubah data sesi membaca + validasi kronologi tanggal berbasis urutan halaman & hitung ulang progres buku secara transaksional
- `DELETE /api/reading-sessions/:id` — hapus sesi membaca + hitung ulang progres buku secara transaksional

### Reading Journal (`/api/journals`) *(Protected, Role: `user`)*
- `GET /api/journals?search=...&id_book=...` — daftar catatan jurnal membaca + filter `id_book` & pencarian judul, isi catatan, atau kutipan
- `GET /api/journals/:id` — detail catatan jurnal beserta buku terkait
- `POST /api/journals` — tambah catatan jurnal baru (judul, isi catatan, kutipan, halaman kutipan, tanggal)
- `PUT /api/journals/:id` — ubah catatan jurnal
- `DELETE /api/journals/:id` — hapus catatan jurnal

### Rating & Review (`/api/reviews`) *(Protected, Role: `user`)*
- `GET /api/reviews?search=...&rating=...` — daftar rating & ulasan + filter skor `rating` (1–10) & pencarian judul buku atau isi ulasan
- `GET /api/reviews/:id` — detail rating & ulasan beserta buku terkait
- `POST /api/reviews` — tambah rating (1–10) & ulasan (*One-to-One* per buku)
- `PUT /api/reviews/:id` — ubah skor rating & ulasan
- `DELETE /api/reviews/:id` — hapus ulasan buku

### AI Reading Assistant (`/api/chatbot`) *(Protected, Role: `user`)*
- `POST /api/chatbot` — kirim pertanyaan ke **Asisten Baca Readoir** (Google Gemini AI) dengan konteks koleksi buku, kategori, dan rating milik user, mendukung riwayat percakapan (`history`), *guardrails* domain literasi, anti *prompt injection*, dan output *plain text*

---

## 5. Diagram Perancangan

### Entity Relationship Diagram (ERD)
![ERD Readoir PWS](docs/images/erd.png)

### Use Case Diagram
![Use Case Readoir PWS](docs/images/use-case.png)

---

## 6. Progress Mingguan (Weekly Progress)

Berikut adalah linimasa pengembangan backend **Readoir REST API (`0113_Readoir_PWS`)** berdasarkan riwayat *git commit*:

### 📅 Minggu 1 (16 Desember – 22 Desember 2026)
- **Inisiasi Proyek & Konfigurasi Awal** (`339fd41`, `0a45764`, `ebab2af`) : Inisialisasi repositori proyek backend PWS, instalasi dependensi utama (`express`, `sequelize`, `pg`, `bcrypt`, `jsonwebtoken`, `dotenv`, `cors`), serta penambahan `.gitignore` dan `.sequelizerc`.
- **Konfigurasi Koneksi Database Sequelize** (`57b4f77`) : Pengaturan `config/config.js`, `config/db.js`, dan `models/index.js` untuk mendukung koneksi PostgreSQL Cloud (SSL) maupun lokal melalui Sequelize ORM.
- **Perancangan & Implementasi 7 Model Sequelize** (`3c45a4e`, `970b373`, `cd913b8`, `ee36107`, `22fcb7e`, `b672fb7`, `586bc29`) : Pembuatan seluruh model dan relasi antar entitas, meliputi `User` (dengan field `role`), `Book`, `Category`, `BookCategory` (*Many-to-Many*), `ReadingSession`, `JournalEntry`, serta `Review` (*One-to-One*).
- **Utilitas Keamanan JWT & Validasi Data** (`1799ba6`, `a65daa7`, `e598bc5`) : Implementasi helper `utils/jwt.js` untuk pembuatan serta verifikasi *Access Token* dan *Refresh Token*, fungsi helper `utils/validation.js` untuk *parsing* dan validasi input data, serta pembaruan dokumentasi progres minggu pertama.

### 📅 Minggu 2 (23 Desember – 29 Desember 2026)
- **Middleware Keamanan, Role Authorization & Modul Auth** (`bd9e734`, `f2322d7`) : Implementasi `authMiddleware.js`, `roleMiddleware.js` (`authorizeRoles("user")`), `errorMiddleware.js`, serta endpoint autentikasi pada `authController.js` (`register`, `login`, `refresh`, `logout`, `me`).
- **Implementasi 5 Fitur CRUDS & Routing API** (`3666f06`, `335650f`, `76b43eb`, `2e29aae`, `57cb42e`, `76295a3`, `9aa3894`, `3f41aae`, `098be1c`) : Pengembangan lengkap 5 modul CRUDS menggunakan Sequelize (`categories`, `books` + proxy Google Books API, `reading-sessions` dengan sinkronisasi progres otomatis, `journals`, dan `reviews`) beserta pendaftaran seluruh endpoint pada `routes/api.js`.
- **Entry Point Vercel & Fitur Asisten Baca AI** (`25eb7f1`, `b40f67f`, `3a20a8a`, `4e1d8d5`) : Penyusunan `index.js` siap deployment Vercel dengan inisialisasi database otomatis, pengembangan `chatbotController.js` berbasis Gemini AI yang *context-aware* terhadap koleksi buku pengguna (lengkap dengan *guardrails* domain, anti *prompt injection*, dan output *plain text*), pembuatan halaman tampilan web `/chat` (`docs/chat.js`), serta integrasi route `POST /api/chatbot`.
- **Dokumentasi Swagger / OpenAPI 3.0.3 & Pengujian Otomatis** (`d677643`, `efb43ef`, `5614070`) : Pembuatan route handler Swagger UI (`docs/swagger.js`), spesifikasi OpenAPI 3.0.3 (`docs/openapi.json`) untuk seluruh 32 operasi beserta 33 schema entitas dan autentikasi Bearer Token, serta smoke test otomatis (`tests/swagger.test.js`) untuk memverifikasi Swagger, OpenAPI, JWT, otorisasi role, dan halaman `/chat`.
- **Diagram Perancangan & Pembaruan Dokumentasi** (`b5acfb8`, `98fbb35`, `c7755d9`) : Penambahan diagram **ERD** dan **Use Case** pada `docs/images/`, pembaruan struktur `README.md`, serta pencantuman tautan layanan live Vercel dan Swagger UI.
- **Penyempurnaan Validasi Input, Keamanan Error Handling & Konsistensi Data** (`104fad2`, `c310c2b`, `700a6d6`, `8adf80b`, `1234866`, `a623d7b`, `3c22331`, `ed3b589`, `17866c3`) : Penyempurnaan helper validasi tanggal kalender/URL/karakter, perbaikan penanganan HTTP `409 Conflict` serta penyembunyian detail error `500`, penyempurnaan validasi batas password (`bcrypt`) & duplikasi `LOWER(nama_kategori)`, cek integritas halaman lintas tabel pada pembaruan buku, hitung ulang progres buku secara transaksional (`recalculateBookProgress`) pada `POST`/`PUT`/`DELETE` sesi membaca, penyempurnaan validasi konsistensi kutipan jurnal, serta perluasan pencarian ulasan berdasarkan judul buku.
- **Pemisahan Aset Statis Antarmuka Chatbot (`/chat`)** (`1b04b83`, `2c7db3c`, `364318d`) : Memisahkan antarmuka web chatbot dari `docs/chat.js` menjadi file statis terpisah di `public/chat/` (`index.html`, `style.css`, `app.js`), menyajikannya via `express.static` di `index.js` sebelum middleware database agar tetap kompatibel dengan Vercel dan `GET /`, serta menambahkan verifikasi aset statis pada `tests/swagger.test.js`.
- **Perbaikan Referensi OpenAPI, Penanganan Request Body & Zona Waktu WIB** (`f52accf`, `84e4c4e`, `63defa6`) : Memperbaiki 178 referensi `$ref` skema pada `docs/openapi.json`, menyempurnakan penanganan body kosong, JSON tidak valid, dan zona waktu WIB, serta memperketat pengujian `$ref` OpenAPI dan validasi request body pada `tests/swagger.test.js`.
- **Validasi Kronologi Tanggal Sesi Membaca & Unit Test** (`c078c10`, `221217a`) : Menambahkan `checkSessionChronology` dan `validateSessionChronology` pada `readingSessionController.js` untuk menjaga konsistensi kronologi tanggal berbasis urutan halaman pada `POST` dan `PUT /api/reading-sessions` (dengan tetap memperbolehkan banyak sesi di tanggal yang sama), disertai unit test pada `tests/swagger.test.js`.
