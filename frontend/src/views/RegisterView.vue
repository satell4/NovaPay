<script setup>
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AuthLayout from '../components/AuthLayout.vue'
import { checkPasswordSecurity, registerUser } from '../services/api'

const router = useRouter()

const form = reactive({
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
})

const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')

const passwordMismatch = computed(
  () => form.confirmPassword !== '' && form.password !== form.confirmPassword,
)

/* ---------- Pemeriksa keamanan password (POST /auth/ai-security-check) ---------- */

const strength = ref(null)
const strengthLoading = ref(false)
const strengthError = ref('')

const LEVEL_LABEL = {
  lemah: 'Lemah',
  sedang: 'Sedang',
  kuat: 'Kuat',
}

let debounceId = null
let requestId = 0

// Tunggu pengguna berhenti mengetik dulu supaya tidak memanggil API tiap huruf.
watch(
  () => form.password,
  (password) => {
    clearTimeout(debounceId)
    strengthError.value = ''

    if (password.length < 4) {
      requestId += 1
      strength.value = null
      strengthLoading.value = false
      return
    }

    strengthLoading.value = true
    debounceId = setTimeout(() => runSecurityCheck(password), 600)
  },
)

async function runSecurityCheck(password) {
  const current = (requestId += 1)

  try {
    const data = await checkPasswordSecurity(password)
    if (current !== requestId) return // balasan basi, pengguna sudah mengetik lagi
    strength.value = data
  } catch (error) {
    if (current !== requestId) return
    strength.value = null
    strengthError.value = error.message
  } finally {
    if (current === requestId) strengthLoading.value = false
  }
}

onBeforeUnmount(() => clearTimeout(debounceId))

/* ------------------------------------------------------------------------------ */

async function handleSubmit() {
  if (passwordMismatch.value) return

  loading.value = true
  errorMessage.value = ''

  try {
    // POST /auth/register ke backend NestJS
    await registerUser({
      name: form.name,
      email: form.email,
      password: form.password,
    })

    successMessage.value = 'Akun berhasil dibuat! Mengarahkan ke halaman masuk...'
    setTimeout(() => router.push('/login'), 1500)
  } catch (error) {
    errorMessage.value = error.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <AuthLayout title="Daftar" subtitle="Buat akun NovaPay kamu.">
    <form class="form" @submit.prevent="handleSubmit">
      <p v-if="errorMessage" class="alert alert-error" role="alert">
        {{ errorMessage }}
      </p>
      <p v-if="successMessage" class="alert alert-success" role="status">
        {{ successMessage }}
      </p>

      <div class="field">
        <label for="name">Nama lengkap</label>
        <input
          id="name"
          v-model="form.name"
          type="text"
          placeholder="Nama kamu"
          autocomplete="name"
          required
        />
      </div>

      <div class="field">
        <label for="email">Email</label>
        <input
          id="email"
          v-model="form.email"
          type="email"
          placeholder="nama@email.com"
          autocomplete="email"
          required
        />
      </div>

      <div class="field">
        <label for="password">Password</label>
        <input
          id="password"
          v-model="form.password"
          type="password"
          placeholder="Minimal 8 karakter"
          autocomplete="new-password"
          minlength="8"
          required
        />

        <p v-if="strengthLoading" class="strength-loading">Memeriksa keamanan password...</p>

        <p v-else-if="strengthError" class="error">
          Gagal memeriksa password: {{ strengthError }}
        </p>

        <div v-else-if="strength" class="strength" aria-live="polite">
          <div class="strength-head">
            <div
              class="strength-bar"
              role="progressbar"
              :aria-valuenow="strength.score"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`Kekuatan password ${strength.score} dari 100`"
            >
              <span :class="['strength-fill', `is-${strength.level}`]" :style="{ width: `${strength.score}%` }" />
            </div>
            <span :class="['strength-level', `is-${strength.level}`]">
              {{ LEVEL_LABEL[strength.level] ?? strength.level }} &middot; {{ strength.score }}/100
            </span>
          </div>

          <ul v-if="strength.issues.length" class="strength-issues">
            <li v-for="issue in strength.issues" :key="issue">{{ issue }}</li>
          </ul>

          <p class="strength-advice">{{ strength.advice }}</p>

          <p class="strength-source">
            {{
              strength.source === 'ai'
                ? 'Saran dari AI. Isi password tidak pernah dikirim ke AI, hanya ciri-cirinya.'
                : 'AI sedang tidak tersedia, saran ini dihitung di server NovaPay.'
            }}
          </p>
        </div>
      </div>

      <div class="field">
        <label for="confirmPassword">Konfirmasi password</label>
        <input
          id="confirmPassword"
          v-model="form.confirmPassword"
          type="password"
          placeholder="Ulangi password"
          autocomplete="new-password"
          :class="{ invalid: passwordMismatch }"
          :aria-invalid="passwordMismatch"
          aria-describedby="confirm-error"
          required
        />
        <span v-if="passwordMismatch" id="confirm-error" class="error">
          Password tidak sama
        </span>
      </div>

      <button type="submit" class="btn-primary" :disabled="loading || successMessage !== ''">
        {{ loading ? 'Memproses...' : 'Daftar' }}
      </button>

      <p class="switch">
        Sudah punya akun?
        <RouterLink to="/login">Masuk</RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>

<style scoped>
@import '../assets/styles/auth-form.css';

.strength-loading {
  margin: 0;
  font-size: 13px;
  color: var(--muted);
}

.strength {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: #f9fafb;
}

.strength-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.strength-bar {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: #e5e7eb;
  overflow: hidden;
}

.strength-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}

.strength-fill.is-lemah {
  background: #ef4444;
}

.strength-fill.is-sedang {
  background: #f59e0b;
}

.strength-fill.is-kuat {
  background: #10b981;
}

.strength-level {
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.strength-level.is-lemah {
  color: #b91c1c;
}

.strength-level.is-sedang {
  color: #b45309;
}

.strength-level.is-kuat {
  color: #047857;
}

.strength-issues {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  color: var(--muted);
}

.strength-advice {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  color: var(--text);
}

.strength-source {
  margin: 0;
  font-size: 12px;
  color: #9ca3af;
}
</style>
