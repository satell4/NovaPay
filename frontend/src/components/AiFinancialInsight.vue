<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getAiInsight } from '../services/api'
import '../assets/styles/ai-financial-insight.css'

const route = useRoute()

const isPreviewMode = computed(() => route.meta.preview === true)

const insightData = ref(null)
const loading = ref(false)
const error = ref('')

const currentMetrics = computed(
  () => insightData.value?.metrics?.current ?? {},
)

const volumeChangeLabel = computed(() => {
  const value = insightData.value?.metrics?.volumeChangePercent

  if (value === null || value === undefined) {
    return 'Belum tersedia'
  }

  const formatted = Math.abs(Number(value)).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

  if (value > 0) return `+${formatted}%`
  if (value < 0) return `-${formatted}%`

  return '0%'
})

const volumeChangeClass = computed(() => {
  const value = insightData.value?.metrics?.volumeChangePercent

  if (value === null || value === undefined || value === 0) {
    return 'neutral'
  }

  return value > 0 ? 'positive' : 'negative'
})

const lastUpdated = computed(() => {
  if (!insightData.value?.generatedAt) return '-'

  const date = new Date(insightData.value.generatedAt)

  if (Number.isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date)
})

function formatCurrency(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
}

function formatPercent(value) {
  return `${Number(value ?? 0).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`
}

function getPreviewInsight() {
  const now = new Date()
  const day = 24 * 60 * 60 * 1000

  const currentStart = new Date(now.getTime() - 30 * day)
  const previousStart = new Date(now.getTime() - 60 * day)

  return {
    generatedAt: now.toISOString(),
    period: {
      current: {
        start: currentStart.toISOString(),
        end: now.toISOString(),
        label: '30 hari terakhir',
      },
      previous: {
        start: previousStart.toISOString(),
        end: currentStart.toISOString(),
        label: '30 hari sebelumnya',
      },
    },
    dataAvailable: true,
    metrics: {
      current: {
        totalTransactions: 42,
        successfulTransactions: 39,
        failedTransactions: 1,
        pendingTransactions: 2,
        successfulVolume: 14250000,
        failedVolume: 210000,
        pendingVolume: 750000,
        averageTransaction: 365385,
        successRate: 97.5,
      },
      previous: {
        totalTransactions: 36,
        successfulTransactions: 34,
        failedTransactions: 2,
        pendingTransactions: 0,
        successfulVolume: 12600000,
        failedVolume: 310000,
        pendingVolume: 0,
        averageTransaction: 370588,
        successRate: 94.4,
      },
      volumeChangePercent: 13.1,
    },
    insight:
      'Dalam 30 hari terakhir, merchant mencatat 42 transaksi dengan tingkat keberhasilan 97,5%. Volume transaksi berhasil meningkat 13,1% dibandingkan 30 hari sebelumnya.',
    recommendations: [
      'Pertahankan tingkat keberhasilan transaksi dengan memantau proses pembayaran.',
      'Periksa satu transaksi gagal untuk mengetahui penyebab kegagalannya.',
      'Pantau dua transaksi pending hingga statusnya selesai.',
    ],
    source: 'local',
  }
}

async function loadInsight() {
  loading.value = true
  error.value = ''

  try {
    insightData.value = isPreviewMode.value
      ? getPreviewInsight()
      : await getAiInsight()
  } catch (err) {
    error.value =
      err.message || 'Gagal memuat AI Financial Health Insight.'
  } finally {
    loading.value = false
  }
}

onMounted(loadInsight)
</script>

<template>
  <section
    class="section ai-insight-section"
    aria-labelledby="ai-insight-title"
  >
    <div class="ai-insight-heading">
      <h2 id="ai-insight-title" class="section-title">
        AI FINANCIAL HEALTH INSIGHT
      </h2>

      <button
        class="ai-insight-refresh"
        type="button"
        :disabled="loading"
        @click="loadInsight"
      >
        {{ loading ? 'Menganalisis...' : 'Analisis ulang' }}
      </button>
    </div>

    <div class="ai-insight-card" aria-live="polite">
      <div v-if="loading" class="ai-insight-state">
        <span class="ai-insight-loader"></span>
        <p>Sedang menganalisis data transaksi...</p>
      </div>

      <div v-else-if="error" class="ai-insight-error">
        <p>{{ error }}</p>

        <button type="button" @click="loadInsight">
          Coba lagi
        </button>
      </div>

      <template v-else-if="insightData">
        <div class="ai-insight-overview">
          <div class="ai-insight-overview-copy">
            <span class="ai-insight-eyebrow">
              RINGKASAN KEUANGAN MERCHANT
            </span>

            <p class="ai-insight-summary">
              {{ insightData.insight }}
            </p>
          </div>
        </div>

        <div
          v-if="!insightData.dataAvailable"
          class="ai-insight-no-data"
        >
          Data transaksi belum tersedia untuk periode analisis ini.
        </div>

        <div v-else class="ai-insight-metrics">
          <article class="ai-insight-metric">
            <span>Volume transaksi berhasil</span>
            <strong>
              {{ formatCurrency(currentMetrics.successfulVolume) }}
            </strong>
            <small>30 hari terakhir</small>
          </article>

          <article class="ai-insight-metric">
            <span>Tingkat keberhasilan</span>
            <strong>
              {{ formatPercent(currentMetrics.successRate) }}
            </strong>
            <small>
              {{ currentMetrics.successfulTransactions }} transaksi berhasil
            </small>
          </article>

          <article class="ai-insight-metric">
            <span>Total transaksi</span>
            <strong>
              {{ currentMetrics.totalTransactions ?? 0 }}
            </strong>
            <small>Semua status</small>
          </article>

          <article class="ai-insight-metric">
            <span>Perubahan volume</span>
            <strong :class="volumeChangeClass">
              {{ volumeChangeLabel }}
            </strong>
            <small>Dibandingkan periode sebelumnya</small>
          </article>
        </div>

        <div v-if="insightData.dataAvailable" class="ai-insight-status">
          <div>
            <span class="ai-status-dot success"></span>
            <span>
              Berhasil:
              {{ currentMetrics.successfulTransactions ?? 0 }}
            </span>
          </div>

          <div>
            <span class="ai-status-dot pending"></span>
            <span>
              Pending:
              {{ currentMetrics.pendingTransactions ?? 0 }}
            </span>
          </div>

          <div>
            <span class="ai-status-dot failed"></span>
            <span>
              Gagal:
              {{ currentMetrics.failedTransactions ?? 0 }}
            </span>
          </div>
        </div>

        <div class="ai-insight-recommendations">
          <div class="ai-insight-recommendation-heading">
            <h3>Rekomendasi AI</h3>
            <span>BERDASARKAN DATA TRANSAKSI</span>
          </div>

          <ul v-if="insightData.recommendations?.length">
            <li
              v-for="(recommendation, index) in insightData.recommendations"
              :key="index"
            >
              {{ recommendation }}
            </li>
          </ul>

          <p v-else class="ai-insight-no-recommendation">
            Belum ada rekomendasi tambahan.
          </p>
        </div>

        <div class="ai-insight-footer">
          <span>Periode analisis: 30 hari terakhir</span>
          <span>Diperbarui {{ lastUpdated }}</span>
        </div>
      </template>
    </div>
  </section>
</template>
