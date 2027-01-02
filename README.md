# NovaPay

Aplikasi pembayaran NovaPay. Frontend memakai Vue 3, Vue Router, dan Vite;
backend memakai NestJS dengan Prisma dan PostgreSQL.

## Menjalankan project

Frontend dan backend punya dependency sendiri-sendiri, jadi dijalankan
di dua terminal terpisah.

```sh
# Terminal 1 - backend (http://localhost:3000)
cd backend
npm install
npm run start:dev
```

```sh
# Terminal 2 - frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```

Backend butuh file `backend/.env` berisi `DATABASE_URL` dan `JWT_SECRET`.

## Struktur folder

```
backend/                Backend NestJS
frontend/src/
├── assets/
│   └── styles/          CSS bersama (global, form auth, dashboard)
├── components/          Komponen kecil yang dipakai ulang
├── router/index.js      Daftar halaman (route)
├── views/               Satu file per halaman
├── services/api.js      Pemanggilan backend dan mock data
├── App.vue
└── main.js
```

## Halaman

| Route           | File                         |
| --------------- | ---------------------------- |
| `/`             | `views/LandingView.vue`      |
| `/login`        | `views/LoginView.vue`        |
| `/register`     | `views/RegisterView.vue`     |
| `/dashboard`    | `views/DashboardView.vue`    |
| `/transactions` | `views/TransactionHistoryView.vue` |
| `/api-docs`     | `views/ApiDocumentationView.vue`   |
| `/kasir-cepat`  | `views/KasirCepatView.vue`   |

Halaman baru dibuat di `frontend/src/views/` dengan nama berakhiran `View`, lalu didaftarkan di `frontend/src/router/index.js`.
