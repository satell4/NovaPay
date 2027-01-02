import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  getDashboard,
  getDashboardPreview,
  createWithdrawal,
  getWithdrawals,
  cancelWithdrawal,
} from '../services/api'
import { useFetch } from './useFetch'

export function useDashboard() {
  const route = useRoute()
  const isPreviewMode = computed(() => route.meta.preview === true)

  const loadDashboardData = () =>
    isPreviewMode.value ? getDashboardPreview() : getDashboard()

  const { data, loading, error, load } = useFetch(loadDashboardData)

  const showWithdrawModal = ref(false)
  const withdrawAmount = ref('')
  const withdrawMethod = ref('Bank')
  const withdrawProvider = ref('BCA')
  const destinationName = ref('')
  const destinationNumber = ref('')
  const withdrawError = ref('')
  const withdrawSuccess = ref(false)
  const withdrawLoading = ref(false)
  const withdrawalResult = ref(null)

  const withdrawals = ref([])
  const withdrawalHistoryLoading = ref(false)
  const withdrawalHistoryError = ref('')
  const withdrawCancelLoadingId = ref('')

  const showCancelConfirmation = ref(false)
  const selectedWithdrawal = ref(null)
  const cancelConfirmationError = ref('')

  const providerOptions = computed(() =>
    withdrawMethod.value === 'E-Wallet'
      ? [
          { value: 'DANA', label: 'DANA' },
          { value: 'GoPay', label: 'GoPay' },
          { value: 'OVO', label: 'OVO' },
          { value: 'ShopeePay', label: 'ShopeePay' },
          { value: 'LinkAja', label: 'LinkAja' },
        ]
      : [
          { value: 'BCA', label: 'BCA' },
          { value: 'BNI', label: 'BNI' },
          { value: 'BRI', label: 'BRI' },
          { value: 'Mandiri', label: 'Mandiri' },
          { value: 'BSI', label: 'BSI' },
          { value: 'CIMB Niaga', label: 'CIMB Niaga' },
        ],
  )

  watch(withdrawMethod, (method) => {
    withdrawProvider.value = method === 'Bank' ? 'BCA' : 'DANA'
  })

  watch(isPreviewMode, async () => {
    withdrawals.value = []
    await load()
    await loadWithdrawalHistory()
  })

  const formatCurrency = (value) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(Number(value) || 0)

  const formatStat = (stat) => {
    if (stat.format === 'currency') {
      return formatCurrency(stat.value)
    }

    if (stat.format === 'percent') {
      return `${Number(stat.value).toLocaleString('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`
    }

    return String(stat.value ?? 'Belum tersedia')
  }

  const formatDate = (value) => {
    if (!value) return '-'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return '-'

    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(date)
  }

  const withdrawFee = computed(() =>
    Number(data.value?.balance?.withdrawFee ?? 3500),
  )

  const balanceAmount = computed(() =>
    Number(data.value?.balance?.amount ?? 0),
  )

  const maxWithdrawAmount = computed(() =>
    Math.max(0, balanceAmount.value - withdrawFee.value),
  )

  const totalWithdrawal = computed(() =>
    Number(withdrawAmount.value || 0) + withdrawFee.value,
  )

  const getWithdrawalStatusLabel = (status) => {
    const labels = {
      PENDING: 'Menunggu proses',
      APPROVED: 'Disetujui',
      PROCESSING: 'Sedang diproses',
      COMPLETED: 'Selesai',
      SUCCESS: 'Berhasil',
      FAILED: 'Gagal',
      CANCELLED: 'Dibatalkan',
    }

    return labels[status] || status || 'Tidak diketahui'
  }

  const getWithdrawalStatusClass = (status) => {
    const classes = {
      PENDING: 'status-pending',
      APPROVED: 'status-processing',
      PROCESSING: 'status-processing',
      COMPLETED: 'status-success',
      SUCCESS: 'status-success',
      FAILED: 'status-failed',
      CANCELLED: 'status-cancelled',
    }

    return classes[status] || 'status-pending'
  }

  const getInitialWithdrawals = () => [
    {
      id: 'WD-001',
      amount: 250000,
      adminFee: 3500,
      totalAmount: 253500,
      bankName: 'BCA',
      accountNumber: '1234567890',
      accountHolder: 'Merchant',
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ]

  async function loadWithdrawalHistory() {
    withdrawalHistoryError.value = ''

    if (isPreviewMode.value) {
      if (withdrawals.value.length === 0) {
        withdrawals.value = getInitialWithdrawals()
      }
      return
    }

    withdrawalHistoryLoading.value = true

    try {
      const result = await getWithdrawals()
      withdrawals.value = Array.isArray(result) ? result : []
    } catch (err) {
      withdrawalHistoryError.value =
        err.message || 'Gagal memuat riwayat penarikan.'
    } finally {
      withdrawalHistoryLoading.value = false
    }
  }

  onMounted(loadWithdrawalHistory)

  function openWithdrawModal() {
    withdrawAmount.value = ''
    withdrawMethod.value = 'Bank'
    withdrawProvider.value = 'BCA'
    destinationName.value = ''
    destinationNumber.value = ''
    withdrawError.value = ''
    withdrawSuccess.value = false
    withdrawalResult.value = null
    showWithdrawModal.value = true
  }

  function closeWithdrawModal() {
    if (withdrawLoading.value) return
    showWithdrawModal.value = false
  }

  async function submitWithdrawal() {
    const amount = Number(withdrawAmount.value)
    withdrawError.value = ''

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      withdrawError.value =
        'Masukkan nominal penarikan berupa bilangan bulat yang valid.'
      return
    }

    if (amount + withdrawFee.value > balanceAmount.value) {
      withdrawError.value =
        'Saldo tidak mencukupi untuk nominal dan biaya penarikan.'
      return
    }

    if (!withdrawProvider.value) {
      withdrawError.value = 'Pilih bank atau penyedia e-wallet.'
      return
    }

    if (destinationName.value.trim().length < 2) {
      withdrawError.value = 'Nama penerima minimal 2 karakter.'
      return
    }

    if (!/^[0-9]{6,20}$/.test(destinationNumber.value.trim())) {
      withdrawError.value =
        'Nomor rekening atau e-wallet harus terdiri dari 6 sampai 20 angka.'
      return
    }

    withdrawLoading.value = true

    const payload = {
      amount,
      bankName: withdrawProvider.value,
      accountNumber: destinationNumber.value.trim(),
      accountHolder: destinationName.value.trim(),
    }

    try {
      if (isPreviewMode.value) {
        const now = new Date().toISOString()

        const withdrawal = {
          id: `WD-${Date.now()}`,
          ...payload,
          adminFee: withdrawFee.value,
          totalAmount: amount + withdrawFee.value,
          status: 'PENDING',
          createdAt: now,
          updatedAt: now,
        }

        data.value.balance.amount =
          balanceAmount.value - withdrawal.totalAmount

        withdrawals.value.unshift(withdrawal)
        withdrawalResult.value = withdrawal
        withdrawSuccess.value = true
        return
      }

      const result = await createWithdrawal(payload)

      withdrawalResult.value = result
      withdrawSuccess.value = true

      await Promise.all([
        load(),
        loadWithdrawalHistory(),
      ])
    } catch (err) {
      withdrawError.value =
        err.message || 'Pengajuan penarikan gagal. Silakan coba lagi.'
    } finally {
      withdrawLoading.value = false
    }
  }

  function openCancelConfirmation(withdrawal) {
    if (withdrawal.status !== 'PENDING') return

    selectedWithdrawal.value = withdrawal
    cancelConfirmationError.value = ''
    showCancelConfirmation.value = true
  }

  function closeCancelConfirmation() {
    if (withdrawCancelLoadingId.value) return

    showCancelConfirmation.value = false
    selectedWithdrawal.value = null
    cancelConfirmationError.value = ''
  }

  async function confirmCancelWithdrawal() {
    const selected = selectedWithdrawal.value

    if (!selected || selected.status !== 'PENDING') {
      closeCancelConfirmation()
      return
    }

    withdrawCancelLoadingId.value = selected.id
    cancelConfirmationError.value = ''

    try {
      if (isPreviewMode.value) {
        selected.status = 'CANCELLED'

        data.value.balance.amount =
          balanceAmount.value + Number(selected.totalAmount || 0)
      } else {
        await cancelWithdrawal(selected.id)

        await Promise.all([
          load(),
          loadWithdrawalHistory(),
        ])
      }

      showCancelConfirmation.value = false
      selectedWithdrawal.value = null
    } catch (err) {
      cancelConfirmationError.value =
        err.message || 'Pengajuan penarikan gagal dibatalkan.'
    } finally {
      withdrawCancelLoadingId.value = ''
    }
  }

  return {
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
    getWithdrawalStatusClass,
    showCancelConfirmation,
    closeCancelConfirmation,
    selectedWithdrawal,
    cancelConfirmationError,
    withdrawCancelLoadingId,
    openCancelConfirmation,
    confirmCancelWithdrawal,
  }
}
