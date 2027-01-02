<script setup>
import StatCard from '../components/StatCard.vue'
import DataState from '../components/DataState.vue'
import AiFinancialInsight from '../components/AiFinancialInsight.vue'
import { useDashboard } from '../composables/useDashboard'
import '../assets/styles/dashboard.css'

const {
  data,
  loading,
  error,
  load,
  withdrawals,
  withdrawalHistoryLoading,
  withdrawalHistoryError,
  loadWithdrawalHistory,
  formatCurrency,
  formatStat,
  formatDate,
  openWithdrawModal,
  closeWithdrawModal,
  showWithdrawModal,
  withdrawLoading,
  withdrawSuccess,
  withdrawalResult,
  getWithdrawalStatusLabel,
  getWithdrawalStatusClass,
  withdrawProvider,
  withdrawAmount,
  withdrawMethod,
  providerOptions,
  destinationName,
  destinationNumber,
  withdrawFee,
  maxWithdrawAmount,
  totalWithdrawal,
  withdrawError,
  submitWithdrawal,
  showCancelConfirmation,
  closeCancelConfirmation,
  selectedWithdrawal,
  cancelConfirmationError,
  withdrawCancelLoadingId,
  openCancelConfirmation,
  confirmCancelWithdrawal,
} = useDashboard()
</script>

<template>
  <DataState :loading="loading" :error="error" @retry="load">
    <div v-if="data" class="dashboard-content">
      <section class="section" aria-labelledby="account-title">
        <h1 id="account-title" class="section-title">
          RINGKASAN AKUN
        </h1>

        <article class="balance-card">
          <div class="balance-copy">
            <p class="card-kicker">Saldo Aktif</p>

            <p class="balance-caption">
              Saldo yang tersedia untuk ditarik
            </p>

            <p class="balance-amount">
              {{ formatCurrency(data.balance.amount) }}
            </p>
          </div>

          <div class="balance-actions">
            <button
              class="withdraw-button"
              type="button"
              @click="openWithdrawModal"
            >
              Tarik Dana
            </button>

            <p class="withdraw-fee">
              Biaya tarik {{ formatCurrency(data.balance.withdrawFee) }}
            </p>
          </div>
        </article>
      </section>

      <section
        class="section transactions-section"
        aria-labelledby="transactions-title"
      >
        <h2 id="transactions-title" class="section-title">
          RINGKASAN TRANSAKSI
        </h2>

        <div class="stats-grid">
          <StatCard
            v-for="stat in data.stats"
            :key="stat.title"
            :title="stat.title"
            :subtitle="stat.subtitle"
            :value="formatStat(stat)"
            :progress="stat.format === 'percent' ? Number(stat.value) : null"
          />
        </div>
      </section>

      <section
        class="section withdrawal-history-section"
        aria-labelledby="withdrawal-history-title"
      >
        <div class="withdrawal-history-heading">
          <h2 id="withdrawal-history-title" class="section-title">
            RIWAYAT PENARIKAN
          </h2>

          <button
            class="withdrawal-refresh-button"
            type="button"
            :disabled="withdrawalHistoryLoading"
            @click="loadWithdrawalHistory"
          >
            {{ withdrawalHistoryLoading ? 'Memuat...' : 'Muat ulang' }}
          </button>
        </div>

        <div
          v-if="withdrawalHistoryLoading"
          class="withdrawal-history-state"
          role="status"
        >
          Memuat riwayat penarikan...
        </div>

        <div
          v-else-if="withdrawalHistoryError"
          class="withdrawal-history-error"
          role="alert"
        >
          <p>{{ withdrawalHistoryError }}</p>
          <button type="button" @click="loadWithdrawalHistory">
            Coba lagi
          </button>
        </div>

        <div
          v-else-if="withdrawals.length === 0"
          class="withdrawal-history-state"
        >
          Belum ada pengajuan penarikan.
        </div>

        <div v-else class="withdrawal-history-list">
          <article
            v-for="withdrawal in withdrawals"
            :key="withdrawal.id"
            class="withdrawal-history-item"
          >
            <div class="withdrawal-history-main">
              <strong>{{ withdrawal.bankName }}</strong>
              <span>{{ withdrawal.accountHolder }}</span>
              <span>{{ formatDate(withdrawal.createdAt) }}</span>

              <span class="withdrawal-account-number">
                {{ withdrawal.accountNumber }}
              </span>
            </div>

            <div class="withdrawal-history-detail">
              <span
                class="withdrawal-status"
                :class="getWithdrawalStatusClass(withdrawal.status)"
              >
                {{ getWithdrawalStatusLabel(withdrawal.status) }}
              </span>

              <strong>
                {{ formatCurrency(withdrawal.amount) }}
              </strong>

              <span>
                Biaya {{ formatCurrency(withdrawal.adminFee) }}
              </span>

              <button
                v-if="withdrawal.status === 'PENDING'"
                class="withdrawal-cancel-button"
                type="button"
                @click="openCancelConfirmation(withdrawal)"
              >
                Batalkan
              </button>
            </div>
          </article>
        </div>
      </section>

      <AiFinancialInsight />

      <Teleport to="body">
        <div
          v-if="showWithdrawModal"
          class="withdraw-overlay"
          @click.self="closeWithdrawModal"
        >
          <section
            class="withdraw-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="withdraw-modal-title"
          >
            <div class="withdraw-modal-header">
              <h2 id="withdraw-modal-title">Tarik Dana</h2>

              <button
                class="withdraw-close"
                type="button"
                aria-label="Tutup"
                :disabled="withdrawLoading"
                @click="closeWithdrawModal"
              >
                ×
              </button>
            </div>

            <div v-if="withdrawSuccess" class="withdraw-success">
              <h3>Pengajuan Penarikan Berhasil</h3>

              <p>
                Pengajuan penarikan sebesar
                <strong>
                  {{ formatCurrency(withdrawalResult?.amount ?? withdrawAmount) }}
                </strong>
                melalui
                {{ withdrawalResult?.bankName ?? withdrawProvider }}
                telah berhasil dibuat.
              </p>

              <p
                v-if="withdrawalResult?.id"
                class="withdrawal-result-id"
              >
                ID Pengajuan: {{ withdrawalResult.id }}
              </p>

              <p v-if="withdrawalResult?.status">
                Status: {{ getWithdrawalStatusLabel(withdrawalResult.status) }}
              </p>

              <button
                class="withdraw-submit"
                type="button"
                @click="closeWithdrawModal"
              >
                Selesai
              </button>
            </div>

            <form
              v-else
              class="withdraw-form"
              @submit.prevent="submitWithdrawal"
            >
              <div class="withdraw-balance-info">
                <span>Saldo tersedia</span>
                <strong>{{ formatCurrency(data.balance.amount) }}</strong>
              </div>

              <div class="withdraw-field">
                <label for="withdraw-amount">Nominal penarikan</label>

                <input
                  id="withdraw-amount"
                  v-model="withdrawAmount"
                  type="number"
                  min="1"
                  :max="maxWithdrawAmount"
                  step="1"
                  placeholder="Masukkan nominal"
                  required
                />

                <small>
                  Maksimal {{ formatCurrency(maxWithdrawAmount) }}
                </small>
              </div>

              <div class="withdraw-field">
                <label for="withdraw-method">Jenis tujuan pencairan</label>

                <select
                  id="withdraw-method"
                  v-model="withdrawMethod"
                  required
                >
                  <option value="Bank">Rekening Bank</option>
                  <option value="E-Wallet">E-Wallet</option>
                </select>
              </div>

              <div class="withdraw-field">
                <label for="withdraw-provider">
                  Nama bank atau e-wallet
                </label>

                <select
                  id="withdraw-provider"
                  v-model="withdrawProvider"
                  required
                >
                  <option
                    v-for="provider in providerOptions"
                    :key="provider.value"
                    :value="provider.value"
                  >
                    {{ provider.label }}
                  </option>
                </select>
              </div>

              <div class="withdraw-field">
                <label for="destination-name">Nama penerima</label>

                <input
                  id="destination-name"
                  v-model="destinationName"
                  type="text"
                  minlength="2"
                  maxlength="100"
                  placeholder="Masukkan nama penerima"
                  required
                />
              </div>

              <div class="withdraw-field">
                <label for="destination-number">
                  {{ withdrawMethod === 'Bank' ? 'Nomor rekening' : 'Nomor e-wallet' }}
                </label>

                <input
                  id="destination-number"
                  v-model="destinationNumber"
                  type="text"
                  inputmode="numeric"
                  minlength="6"
                  maxlength="20"
                  pattern="[0-9]{6,20}"
                  placeholder="Masukkan nomor tujuan"
                  required
                />
              </div>

              <div class="withdraw-summary">
                <div>
                  <span>Nominal penarikan</span>
                  <strong>
                    {{ formatCurrency(Number(withdrawAmount || 0)) }}
                  </strong>
                </div>

                <div>
                  <span>Biaya penarikan</span>
                  <strong>{{ formatCurrency(withdrawFee) }}</strong>
                </div>

                <div class="withdraw-total">
                  <span>Total saldo digunakan</span>
                  <strong>{{ formatCurrency(totalWithdrawal) }}</strong>
                </div>
              </div>

              <p v-if="withdrawError" class="withdraw-error" role="alert">
                {{ withdrawError }}
              </p>

              <div class="withdraw-form-actions">
                <button
                  class="withdraw-cancel"
                  type="button"
                  :disabled="withdrawLoading"
                  @click="closeWithdrawModal"
                >
                  Batal
                </button>

                <button
                  class="withdraw-submit"
                  type="submit"
                  :disabled="withdrawLoading"
                >
                  {{
                    withdrawLoading
                      ? 'Memproses...'
                      : 'Ajukan Penarikan'
                  }}
                </button>
              </div>
            </form>
          </section>
        </div>

        <div
          v-if="showCancelConfirmation"
          class="cancel-confirm-overlay"
          @click.self="closeCancelConfirmation"
        >
          <section
            class="cancel-confirm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="cancel-confirm-title"
            aria-describedby="cancel-confirm-description"
          >
            <h2 id="cancel-confirm-title">
              Batalkan Penarikan?
            </h2>

            <p id="cancel-confirm-description">
              Apakah Anda yakin ingin membatalkan pengajuan penarikan ini?
              Pengajuan yang dibatalkan tidak dapat diproses kembali.
            </p>

            <div
              v-if="selectedWithdrawal"
              class="cancel-confirm-detail"
            >
              <div>
                <span>Tujuan pencairan</span>
                <strong>{{ selectedWithdrawal.bankName }}</strong>
              </div>

              <div>
                <span>Nominal penarikan</span>
                <strong>
                  {{ formatCurrency(selectedWithdrawal.amount) }}
                </strong>
              </div>

              <div>
                <span>Biaya admin</span>
                <strong>
                  {{ formatCurrency(selectedWithdrawal.adminFee) }}
                </strong>
              </div>
            </div>

            <p
              v-if="cancelConfirmationError"
              class="cancel-confirm-error"
              role="alert"
            >
              {{ cancelConfirmationError }}
            </p>

            <div class="cancel-confirm-actions">
              <button
                class="cancel-confirm-back"
                type="button"
                :disabled="Boolean(withdrawCancelLoadingId)"
                @click="closeCancelConfirmation"
              >
                Jangan Batalkan
              </button>

              <button
                class="cancel-confirm-submit"
                type="button"
                :disabled="Boolean(withdrawCancelLoadingId)"
                @click="confirmCancelWithdrawal"
              >
                {{
                  withdrawCancelLoadingId
                    ? 'Memproses...'
                    : 'Ya, Batalkan'
                }}
              </button>
            </div>
          </section>
        </div>
      </Teleport>
    </div>
  </DataState>
</template>
