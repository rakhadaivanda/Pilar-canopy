# Deploy & Konfigurasi Server (VPS)

Panduan operasional server produksi `https://canopy.rezekibarokahjaya.net`.

## Arsitektur Singkat

| Bagian | Lokasi / Proses |
| --- | --- |
| Source code di VPS | `/var/www/dashboard-canopy` |
| Hasil build frontend | `/var/www/dashboard-canopy/dist` |
| Backend Express | `server/index.js`, dijalankan PM2 dengan nama `canopy-auth` |
| Port backend | `3001` |
| Web server | Nginx |
| Sitemap | `public/sitemap.xml` -> disalin ke `dist/sitemap.xml` saat build |
| Robots | `public/robots.txt` -> disalin ke `dist/robots.txt` saat build |

Nginx menyajikan file statis dari folder `dist`, lalu meneruskan `/api/` ke backend Express di `127.0.0.1:3001`.

## Prasyarat Server

- Git, Node.js 18+ (disarankan Node.js 20 LTS), npm
- PM2
- Nginx
- Akses SSH ke VPS
- File `.env` produksi berisi `SESSION_SECRET`, `SSO_SHARED_SECRET`, `ERP_SSO_URL`, `ADMIN_USERNAME`, dan `ADMIN_PASSWORD`

Jangan commit file `.env` atau file kredensial apa pun ke GitHub.

## Alur Deploy Otomatis

Push ke branch `main` menjalankan `.github/workflows/deploy.yml`. Workflow tersebut:

1. Masuk ke `/var/www/dashboard-canopy`
2. Menjalankan `git pull origin main`
3. Install dependency backend dan frontend
4. Menjalankan `npm run build`
5. Memverifikasi `dist/sitemap.xml` dan `dist/robots.txt` ada dan sitemap berisi `<urlset`
6. Restart atau start PM2 `canopy-auth`
7. Mengatur permission folder untuk Nginx

Workflow **tidak** mengubah konfigurasi Nginx. Konfigurasi Nginx dilakukan manual sekali saat setup atau saat ada perubahan routing.

## Checklist Deploy Manual

### 1. Masuk ke VPS dan folder project

```bash
ssh user@vps
cd /var/www/dashboard-canopy
```

### 2. Ambil kode terbaru

```bash
git pull origin main
```

### 3. Install dependency dan build

```bash
npm install
npm run build
```

### 4. Pastikan file SEO ikut ter-build

```bash
ls -l dist/sitemap.xml dist/robots.txt
head -n 3 dist/sitemap.xml
```

### 5. Restart backend

```bash
pm2 restart canopy-auth --update-env
pm2 status
```

Jika proses belum ada:

```bash
pm2 start server/index.js --name canopy-auth --update-env
```

### 6. Atur permission

```bash
sudo chown -R www-data:www-data /var/www/dashboard-canopy
sudo chmod -R 755 /var/www/dashboard-canopy
```

## Konfigurasi Nginx

Snippet tersedia di `deploy/nginx-canopy.conf`. Pastikan:

- `root` mengarah ke `/var/www/dashboard-canopy/dist`
- `/sitemap.xml` dan `/robots.txt` di-serve sebagai file statis dengan MIME type benar
- `/api/` di-proxy ke `http://127.0.0.1:3001`
- SPA fallback memakai `try_files $uri $uri/ /index.html;`

Test dan reload:

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## Verifikasi Setelah Deploy

```bash
curl -I https://canopy.rezekibarokahjaya.net/sitemap.xml
curl -s https://canopy.rezekibarokahjaya.net/sitemap.xml | head -n 3
curl -I https://canopy.rezekibarokahjaya.net/robots.txt
curl -s http://127.0.0.1:3001/api/news | head -c 120
```

## Troubleshooting

- Sitemap mengembalikan HTML: cek `dist/sitemap.xml`, `root` Nginx, dan `sudo nginx -T`.
- Backend error: `pm2 logs canopy-auth`.
- Login gagal setelah deploy: pastikan `ADMIN_PASSWORD`, `SESSION_SECRET`, dan `SSO_SHARED_SECRET` ada di `.env` VPS lalu restart PM2 dengan `--update-env`.
