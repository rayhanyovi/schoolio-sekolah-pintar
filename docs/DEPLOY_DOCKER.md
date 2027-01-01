# Deploy self-host dengan Docker

`docker-compose.prod.yml` menjalankan semuanya: PostgreSQL 16, migrasi Prisma, dan aplikasi.
Database tidak dibuka ke luar; datanya ada di volume `schoolio_db_data`.

1. Buat `.env` di folder project (`chmod 600 .env`):

   | Variabel | Isi |
   |---|---|
   | `POSTGRES_PASSWORD` | acak, `openssl rand -hex 24` (hex, karena masuk ke URL) |
   | `SESSION_SECRET`, `CRON_SECRET` | acak, `openssl rand -hex 32` |
   | `DEFAULT_USER_PASSWORD` | password awal akun yang dibuat admin |
   | `APP_BASE_URL` | alamat aplikasi, dipakai di email reset password |
   | `APP_BIND`, `APP_PORT` | default `127.0.0.1` dan `3000`; `0.0.0.0` agar bisa diakses langsung |
   | `CSRF_COOKIE_SECURE` | `false` bila dibuka lewat HTTP; berlaku juga untuk cookie login |
   | `NEXT_PUBLIC_DEMO_MODE_ENABLED` | `false` untuk sekolah sungguhan; ditanam saat build |

2. Jalankan, juga setiap kali ada versi baru:

   ```bash
   docker compose -f docker-compose.prod.yml up -d --build
   ```

`POSTGRES_PASSWORD` hanya berlaku saat volume pertama kali dibuat. Mengubahnya di `.env`
saja setelah itu membuat aplikasi gagal terhubung.

Backup:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > backup.sql.gz
```
