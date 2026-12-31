# Backend NovaPay — Autentikasi & Pengguna

Modul `auth/` dan `users/` untuk NovaPay, dibuat dengan NestJS, Prisma, dan PostgreSQL.

## Menjalankan

```sh
cd backend
npm install

# Siapkan konfigurasi
cp .env.example .env        # Windows: copy .env.example .env
# isi DATABASE_URL dan JWT_SECRET di dalam .env

npx prisma generate
npx prisma migrate deploy

npm run start:dev
```

Backend berjalan di `http://localhost:3000`.

Membuat nilai `JWT_SECRET` yang acak:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Endpoint

| Method | Path | Keterangan |
| ------ | ---- | ---------- |
| POST | `/auth/register` | Daftar akun baru |
| POST | `/auth/login` | Masuk, mengembalikan `access_token` |

## Catatan

- Password disimpan sebagai hash bcrypt (cost 10), tidak pernah dalam bentuk asli.
- Respons tidak pernah menyertakan kolom `password`.
- Login memakai pesan error yang sama untuk email salah dan password salah, supaya tidak membocorkan email mana yang terdaftar.
- Validasi masukan memakai `class-validator` lewat `ValidationPipe` global dengan `whitelist` dan `forbidNonWhitelisted`.
