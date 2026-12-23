const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client'

let scriptLoadPromise = null

export function loadGoogleIdentityScript() {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google)
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    let script = document.querySelector(`script[src="${GIS_SCRIPT_URL}"]`)

    const handleLoad = () => {
      if (window.google?.accounts?.oauth2) {
        resolve(window.google)
      } else {
        scriptLoadPromise = null
        reject(new Error('Layanan Google Sign-In tidak tersedia. Coba muat ulang halaman.'))
      }
    }

    const handleError = () => {
      scriptLoadPromise = null
      script?.remove()
      reject(new Error('Layanan Google Sign-In gagal dimuat. Periksa koneksi internetmu lalu coba lagi.'))
    }

    if (!script) {
      script = document.createElement('script')
      script.src = GIS_SCRIPT_URL
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    }

    script.addEventListener('load', handleLoad, { once: true })
    script.addEventListener('error', handleError, { once: true })
  })

  return scriptLoadPromise
}

export function mapGooglePopupError(errorType) {
  switch (errorType) {
    case 'popup_closed':
      return 'Login dengan Google dibatalkan. Silakan coba lagi.'
    case 'popup_failed_to_open':
      return 'Popup Google diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.'
    case 'access_denied':
      return 'Akses akun Google ditolak. Silakan setujui izin untuk melanjutkan.'
    default:
      return 'Gagal masuk dengan Google. Silakan coba lagi.'
  }
}

export function requestGoogleAccessToken(clientId) {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Layanan Google Sign-In belum siap. Silakan coba lagi.'))
      return
    }

    let settled = false
    const finish = (handler, payload) => {
      if (settled) return
      settled = true
      handler(payload)
    }

    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (tokenResponse) => {
        if (tokenResponse?.error) {
          finish(reject, new Error(mapGooglePopupError(tokenResponse.error)))
          return
        }
        if (!tokenResponse?.access_token) {
          finish(reject, new Error('Token akses Google tidak diterima. Silakan coba lagi.'))
          return
        }
        finish(resolve, tokenResponse.access_token)
      },
      error_callback: (error) => {
        finish(reject, new Error(mapGooglePopupError(error?.type)))
      },
    })

    tokenClient.requestAccessToken({ prompt: 'select_account' })
  })
}
