export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const MOCK_BASE_URL = '/data'

async function request(path) {
  const response = await fetch(`${MOCK_BASE_URL}/${path}`)

  if (!response.ok) {
    throw new Error('Gagal memuat data. Coba lagi nanti.')
  }

  return response.json()
}

async function requestDashboard() {
  const token = getToken()
  let response

  try {
    response = await fetch(`${API_BASE_URL}/dashboard/stats`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    })
  } catch {
    throw new Error('Tidak bisa terhubung ke server. Pastikan backend sudah berjalan.')
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error('Sesi login berakhir. Silakan login kembali.')
    }

    throw new Error('Gagal memuat statistik Dashboard dari server.')
  }

  return response.json()
}

export const getDashboard = async () => {
  const result = await requestDashboard()

  return {
    balance: {
      amount: Number(result.balance ?? 0),
      withdrawFee: Number(result.withdrawFee ?? 3500),
    },
    dataReady: result.dataReady ?? false,
    stats: [
      {
        title: 'Transaksi Hari Ini',
        subtitle: result.period?.today ?? 'Hari ini',
        value: Number(result.transactionsToday ?? 0),
        format: 'currency',
      },
      {
        title: 'Transaksi Bulan Ini',
        subtitle: result.period?.month ?? 'Bulan ini',
        value: Number(result.transactionsMonth ?? 0),
        format: 'currency',
      },
      {
        title: 'Transaksi Tahun Ini',
        subtitle: `Tahun ${result.period?.year ?? new Date().getFullYear()}`,
        value: Number(result.transactionsYear ?? 0),
        format: 'currency',
      },
      {
        title: 'Total Transaksi Pending',
        subtitle: 'Menunggu pembayaran',
        value: Number(result.pendingAmount ?? 0),
        format: 'currency',
      },
      {
        title: 'Volume My QRIS',
        subtitle: 'Bulan ini',
        value: Number(result.qrisVolume ?? 0),
        format: 'currency',
      },
      {
        title: 'Success Rate',
        subtitle: 'Transaksi berhasil',
        value: Number(result.successRate ?? 0),
        format: 'percent',
      },
    ],
  }
}

export async function getDashboardPreview() {
  return {
    balance: {
      amount: 15750000,
      withdrawFee: 3500,
    },
    dataReady: true,
    stats: [
      {
        title: 'Transaksi Hari Ini',
        subtitle: '2 Januari 2027',
        value: 825000,
        format: 'currency',
      },
      {
        title: 'Transaksi Bulan Ini',
        subtitle: 'Januari 2027',
        value: 14250000,
        format: 'currency',
      },
      {
        title: 'Transaksi Tahun Ini',
        subtitle: 'Tahun 2027',
        value: 14250000,
        format: 'currency',
      },
      {
        title: 'Total Transaksi Pending',
        subtitle: 'Menunggu pembayaran',
        value: 750000,
        format: 'currency',
      },
      {
        title: 'Volume My QRIS',
        subtitle: 'Bulan ini',
        value: 6150000,
        format: 'currency',
      },
      {
        title: 'Success Rate',
        subtitle: 'Transaksi berhasil',
        value: 96.4,
        format: 'percent',
      },
    ],
  }
}

export const getProducts = () => request('products.json')
export const getTransactions = () => request('transactions.json')
export const getUsers = () => request('users.json')
export const getFeatures = () => request('features.json')
export const getEndpoints = () => request('endpoints.json')

async function parseError(response) {
  let message = 'Terjadi kesalahan pada server. Coba lagi nanti.'

  try {
    const data = await response.json()

    if (Array.isArray(data?.message)) {
      message = data.message.join(', ')
    } else if (typeof data?.message === 'string') {
      message = data.message
    }
  } catch {
    message = 'Terjadi kesalahan pada server. Coba lagi nanti.'
  }

  return new Error(message)
}

async function apiRequest(path, { method = 'GET', body, token } = {}) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
  } catch {
    throw new Error('Tidak bisa terhubung ke server. Pastikan backend sudah berjalan.')
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Terlalu banyak permintaan. Coba lagi dalam satu menit.')
    }

    throw await parseError(response)
  }

  if (response.status === 204) {
    return null
  }

  return response.json()
}

export const getLandingStats = () => apiRequest('/public/landing-stats')

export const sendInquiry = (body) =>
  apiRequest('/inquiries', {
    method: 'POST',
    body,
  })

export const registerUser = (payload) =>
  apiRequest('/auth/register', {
    method: 'POST',
    body: payload,
  })

export const loginUser = (payload) =>
  apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
  })

export const getAuthProfile = (token = getToken()) =>
  apiRequest('/auth/profile', { token })

export const getUserProfile = (token = getToken()) =>
  apiRequest('/users/profile', { token })

export const updateUserProfile = (payload, token = getToken()) =>
  apiRequest('/users/profile', {
    method: 'PATCH',
    body: payload,
    token,
  })

export const changeUserPassword = (payload, token = getToken()) =>
  apiRequest('/users/password', {
    method: 'PATCH',
    body: payload,
    token,
  })

export const checkPasswordSecurity = (password) =>
  apiRequest('/auth/ai-security-check', {
    method: 'POST',
    body: { password },
  })

export const createWithdrawal = (payload, token = getToken()) =>
  apiRequest('/withdrawals', {
    method: 'POST',
    body: payload,
    token,
  })

export const getWithdrawals = (token = getToken()) =>
  apiRequest('/withdrawals', { token })

export const getWithdrawal = (id, token = getToken()) =>
  apiRequest(`/withdrawals/${encodeURIComponent(id)}`, { token })

export const cancelWithdrawal = (id, token = getToken()) =>
  apiRequest(`/withdrawals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  })

export const getToken = () => localStorage.getItem('token')

export function saveSession({ access_token, user }) {
  localStorage.setItem('token', access_token)
  localStorage.setItem('user', JSON.stringify(user))
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('user')) || null
  } catch {
    return null
  }
}

function isTokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))

    if (!payload.exp) {
      return false
    }

    return payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export function isLoggedIn() {
  const token = getToken()

  if (!token) {
    return false
  }

  if (isTokenExpired(token)) {
    clearSession()
    return false
  }

  return true
}

export function clearSession() {
  localStorage.removeItem('token')
  localStorage.removeItem('user')
}

export async function getAiInsight(token = getToken()) {
  return apiRequest('/dashboard/ai-insight', { token })
}