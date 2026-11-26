/**
 * Completes the OAuth2 login flow after provider redirect,
 * hydrates pb_auth cookie with the user's configured maxAge, and redirects home.
 */
;(async function completeOAuth() {
    const statusEl = document.getElementById('oauth-status')
    const retryEl = document.getElementById('oauth-retry')

    const setError = (message) => {
        if (statusEl) statusEl.textContent = message
        if (retryEl) retryEl.classList.remove('hidden')
    }

    try {
        const params = new URLSearchParams(window.location.search)
        const state = params.get('state')
        const code = params.get('code')

        if (!state || !code) {
            throw new Error('Missing OAuth response parameters.')
        }

        const stored = JSON.parse(
            localStorage.getItem('pp_oauth_state') || 'null'
        )
        if (!stored) {
            throw new Error('Missing stored OAuth state.')
        }
        if (stored.state !== state) {
            throw new Error('OAuth state mismatch. Please try again.')
        }

        const res = await fetch('/api/collections/users/auth-with-oauth2', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                provider: stored.name,
                code,
                codeVerifier: stored.codeVerifier,
                redirectURL: stored.redirectURL,
                createData: { emailVisibility: false },
            }),
        })

        let json = null
        try {
            json = await res.json()
        } catch (e) {
            json = null
        }
        if (!res.ok) {
            throw new Error(
                (json && json.message) ||
                    'OAuth authentication failed. Please try again.'
            )
        }

        const token = json && json.token
        if (!token) {
            throw new Error('Invalid OAuth response from server.')
        }

        const userId = json && json.record && json.record.id
        let maxAge = 31536000
        if (userId) {
            try {
                const settingsRes = await fetch(
                    `/api/collections/flame_settings/records?filter=(user='${userId}')&perPage=1`,
                    {
                        headers: { Authorization: token },
                        credentials: 'include',
                    }
                )
                if (settingsRes.ok) {
                    const settingsJson = await settingsRes.json()
                    const record =
                        settingsJson &&
                        settingsJson.items &&
                        settingsJson.items[0]
                    if (record && record.google_auth_max_age) {
                        const parsed = parseInt(record.google_auth_max_age, 10)
                        if (!isNaN(parsed) && parsed > 0) {
                            maxAge = parsed
                        }
                    }
                }
            } catch (_) {
                // Silently fall back to default
            }
        }

        document.cookie =
            'pb_auth=' +
            encodeURIComponent(JSON.stringify({ token })) +
            '; Path=/; SameSite=Lax; Max-Age=' +
            maxAge

        localStorage.removeItem('pp_oauth_state')
        window.location.replace('/')
    } catch (err) {
        setError(
            err && err.message
                ? err.message
                : 'Authentication failed. Please try again.'
        )
    }
})()
