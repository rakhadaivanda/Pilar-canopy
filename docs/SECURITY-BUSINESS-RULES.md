# Business Rules Keamanan Website (Pilar Canopy)

## 1. Ruang Lingkup
Dokumen ini mengatur aturan keamanan untuk website publik Pilar Canopy dan endpoint backend (`/api/*`) yang berjalan pada server produksi.

## 2. Akses & Autentikasi
- Login admin hanya menggunakan kredensial statis dari environment server (`ADMIN_USERNAME`, `ADMIN_PASSWORD`).
- `ADMIN_PASSWORD` wajib di-set di environment produksi. Sistem tidak boleh memiliki password fallback/default hardcoded.
- Kredensial tidak boleh disimpan di source code, frontend bundle, atau repository publik.
- Sesi login disimpan dalam cookie `httpOnly` bertanda tangan HMAC (bukan token yang bisa dibaca JavaScript).
- Masa berlaku sesi dibatasi (maks. 12 jam). Logout harus menghapus sesi.
- Akses fitur internal (mis. pembuatan SSO ticket ERP) wajib memvalidasi sesi aktif.

## 3. Manajemen Secret & Konfigurasi
- Secret wajib diisi melalui `.env`/environment VPS: `SESSION_SECRET`, `SSO_SHARED_SECRET`, `ERP_SSO_URL`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`.
- `SESSION_SECRET` dan `SSO_SHARED_SECRET` harus bernilai acak panjang dan berbeda antar environment.
- File `.env`, key, credential, dan data sensitif tidak boleh di-commit ke Git.
- Perubahan secret dilakukan melalui akses server terbatas; setelah perubahan, proses backend direstart dengan `--update-env`.

## 4. Perlindungan Endpoint API
- Endpoint hanya menerima method yang diperlukan; method lain ditolak.
- Input request wajib divalidasi tipe/formatnya sebelum diproses.
- Batas ukuran body request dijaga kecil (default 1 MB) untuk mengurangi risiko abuse/DoS.
- Pesan error ke klien harus generik (tanpa stack trace/detail internal).
- Endpoint autentikasi harus dilindungi rate limiting / brute-force protection di level aplikasi atau reverse proxy (Nginx/WAF).

## 5. SSO ERP
- SSO ticket hanya dapat dibuat oleh user yang sudah terautentikasi.
- Ticket berumur pendek (maks. 2 menit), berisi nonce, dan ditandatangani dengan `SSO_SHARED_SECRET`.
- ERP wajib memverifikasi signature, masa berlaku (`exp`), dan penggunaan ticket sesuai kebijakan (single-use/anti-replay di sisi ERP).
- `ERP_SSO_URL` harus menunjuk ke domain ERP resmi (HTTPS).

## 6. Transport & Cookie
- Produksi wajib menggunakan HTTPS.
- Cookie sesi: `httpOnly`, `sameSite=lax`, `secure` aktif di production.
- Header keamanan direkomendasikan di Nginx (HSTS, X-Content-Type-Options, X-Frame-Options/Frame-Ancestors, Referrer-Policy).

## 7. Data, Upload, dan Konten
- Konten website yang tampil ke publik harus berasal dari sumber tepercaya (data statis repo atau proses terkontrol).
- Folder upload/static hanya untuk aset publik; dilarang menyimpan file sensitif/credential.
- Jika fitur upload diaktifkan kembali: wajib whitelist MIME/ekstensi, batasi ukuran, randomisasi nama file, dan scan/validasi konten.

## 8. Dependency & Deployment
- Dependency diperbarui secara berkala; jalankan audit keamanan (`npm audit`) sebelum rilis.
- Kerentanan high/critical harus ditinjau dan ditindaklanjuti sebelum deploy produksi.
- Deploy hanya dari branch terpercaya melalui CI/CD; akses VPS dibatasi (least privilege).
- Log server dipantau untuk percobaan login gagal berulang, error anomali, dan trafik abuse.

## 9. Respons Insiden
- Jika terjadi kebocoran secret/kredensial: putar (rotate) secret segera, invalidasi sesi, audit log, dan lakukan patch.
- Jika ditemukan endpoint tidak terpakai/berisiko: nonaktifkan atau hapus dari kode dan dokumentasi.
- Setiap perubahan keamanan dicatat pada changelog/commit dengan ringkasan dampak.
