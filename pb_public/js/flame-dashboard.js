/**
 * Alpine.js component for the Flame startpage dashboard.
 */
window.flameDashboard = function flameDashboard() {
    const dataEl =
        document.getElementById('flame-dashboard-data') ||
        document.getElementById('home-dashboard-data')
    const initialData = JSON.parse(dataEl?.textContent || '{}')
    const wrapToast = window.withToastHelpers || ((obj) => obj)

    return wrapToast({
        searchQuery: '',
        apps: initialData.apps || [],
        categories: initialData.categories || [],
        bookmarksByCategory: initialData.bookmarksByCategory || [],
        hideApplications: !!initialData.hideApplications,
        hideBookmarks: !!initialData.hideBookmarks,
        userId: initialData.userId || '',
        lat: initialData.lat || '43.6532',
        lon: initialData.lon || '-79.3832',
        unit: initialData.unit || 'celsius',
        searchEngine:
            initialData.searchEngine || 'https://www.google.com/search?q=',
        weatherTemp: '',
        weatherIcon: '',
        currentTime: '',
        currentDate: '',
        greeting: '',

        appModalOpen: false,
        categoryModalOpen: false,
        bookmarkModalOpen: false,
        appForm: { name: '', url: '', icon: '', description: '', order: 0 },
        categoryForm: { name: '', order: 0 },
        bookmarkForm: { name: '', url: '', icon: '', category: '', order: 0 },

        pb: null,

        init() {
            this.pb =
                typeof window.createPocketBaseClient === 'function'
                    ? window.createPocketBaseClient()
                    : new PocketBase(window.location.origin)
            if (typeof window.createPocketBaseClient !== 'function') {
                this.pb.authStore.loadFromCookie(document.cookie)
            }

            this.updateDateTime()
            setInterval(() => this.updateDateTime(), 60000)

            this.fetchWeather()
            setInterval(() => this.fetchWeather(), 15 * 60 * 1000)
        },

        notify(message, type = 'info') {
            if (typeof this.showToast === 'function') {
                this.showToast(message, type)
            } else if (type === 'error' || type === 'warning') {
                alert(message)
            }
        },

        updateDateTime() {
            const now = new Date()
            const days = [
                'Sunday',
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday',
                'Saturday',
            ]
            const months = [
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
            ]

            this.currentDate = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`

            const hour = now.getHours()
            if (hour < 12) {
                this.greeting = 'Good morning!'
            } else if (hour < 17) {
                this.greeting = 'Good afternoon!'
            } else {
                this.greeting = 'Good evening!'
            }
        },

        async fetchWeather() {
            if (!this.lat || !this.lon) return
            try {
                const res = await fetch(
                    `https://api.open-meteo.com/v1/forecast?latitude=${this.lat}&longitude=${this.lon}&current_weather=true`
                )
                const data = await res.json()
                if (data && data.current_weather) {
                    const temp = Math.round(data.current_weather.temperature)
                    const code = data.current_weather.weathercode
                    this.weatherTemp = `${temp}°${this.unit === 'fahrenheit' ? 'F' : 'C'}`
                    this.weatherIcon = this.getWeatherIcon(code)
                }
            } catch (e) {
                console.error('Weather widget fetch failed:', e)
            }
        },

        getWeatherIcon(code) {
            if (code === 0) return '☀️'
            if (code >= 1 && code <= 3) return '🌤️'
            if (code === 45 || code === 48) return '🌫️'
            if (code >= 51 && code <= 55) return '🌧️'
            if (code >= 61 && code <= 65) return '🌧️'
            if (code >= 71 && code <= 75) return '❄️'
            if (code === 77) return '❄️'
            if (code >= 80 && code <= 82) return '🌧️'
            if (code === 85 || code === 86) return '❄️'
            if (code === 95) return '⛈️'
            if (code === 96 || code === 99) return '⛈️'
            return '☁️'
        },

        sanitizeIcon(markup, fallback = '') {
            return typeof window.sanitizeIconHtml === 'function'
                ? window.sanitizeIconHtml(markup, fallback)
                : fallback
        },

        safeUrl(rawUrl) {
            return typeof window.safeHref === 'function'
                ? window.safeHref(rawUrl)
                : rawUrl || '#'
        },

        handleSearchEnter() {
            if (this.searchQuery.trim()) {
                const query = this.searchQuery.trim()
                const qLower = query.toLowerCase()

                const matchedApp = this.apps.find(
                    (a) => !a.hidden && a.name.toLowerCase() === qLower
                )
                if (matchedApp) {
                    window.open(this.safeUrl(matchedApp.url), '_blank')
                } else {
                    window.open(
                        `${this.searchEngine}${encodeURIComponent(query)}`,
                        '_blank'
                    )
                }
                this.searchQuery = ''
            }
        },

        filterApps() {
            const visibleApps = (this.apps || []).filter((a) => !a.hidden)
            if (!this.searchQuery) return visibleApps
            const q = this.searchQuery.toLowerCase()
            return visibleApps.filter(
                (a) =>
                    a.name.toLowerCase().includes(q) ||
                    a.url.toLowerCase().includes(q) ||
                    (a.description && a.description.toLowerCase().includes(q))
            )
        },

        hasBookmarks() {
            return (this.bookmarksByCategory || []).some(
                (cat) =>
                    !cat.hidden && (cat.bookmarks || []).some((b) => !b.hidden)
            )
        },

        filterBookmarks() {
            const q = (this.searchQuery || '').trim().toLowerCase()
            const visibleCategories = (this.bookmarksByCategory || [])
                .filter((cat) => !cat.hidden)
                .map((cat) => {
                    const allBookmarks = cat.bookmarks || []
                    const visibleBookmarks = allBookmarks.filter(
                        (b) => !b.hidden
                    )
                    return {
                        ...cat,
                        bookmarks: visibleBookmarks,
                        allHidden:
                            allBookmarks.length > 0 &&
                            visibleBookmarks.length === 0,
                    }
                })
                .filter((cat) => !cat.allHidden)

            if (!q) {
                return visibleCategories
            }

            return visibleCategories
                .map((cat) => {
                    const catNameMatches = (cat.name || '')
                        .toLowerCase()
                        .includes(q)
                    const filtered = cat.bookmarks.filter(
                        (b) =>
                            (b.name && b.name.toLowerCase().includes(q)) ||
                            (b.url && b.url.toLowerCase().includes(q))
                    )
                    return {
                        id: cat.id,
                        name: cat.name,
                        order: cat.order,
                        bookmarks: catNameMatches ? cat.bookmarks : filtered,
                        matches: catNameMatches || filtered.length > 0,
                    }
                })
                .filter((cat) => cat.matches)
        },

        validateAndNormalizeUrl(name, rawUrl) {
            if (typeof window.validateAndNormalizeUrl === 'function') {
                return window.validateAndNormalizeUrl(name, rawUrl, (msg) =>
                    this.notify(msg, 'warning')
                )
            }
            if (!name || !rawUrl) {
                this.notify('Name and URL are required.', 'warning')
                return null
            }
            return rawUrl.trim() || null
        },

        openAppModal() {
            this.appForm = {
                name: '',
                url: '',
                icon: '',
                description: '',
                order: this.apps.length + 1,
            }
            this.appModalOpen = true
        },

        async saveApp() {
            try {
                const safeUrl = this.validateAndNormalizeUrl(
                    this.appForm.name,
                    this.appForm.url
                )
                if (!safeUrl) return
                this.appForm.url = safeUrl
                const created = await this.pb
                    .collection('applications')
                    .create({ ...this.appForm, user: this.userId })
                this.apps.push({
                    id: created.id,
                    user: created.user || this.userId,
                    name: created.name,
                    url: created.url,
                    icon: created.icon || '',
                    description: created.description || '',
                    order: created.order,
                    hidden: !!created.hidden,
                })
                this.appModalOpen = false
                this.notify('Application added successfully!', 'success')
            } catch (e) {
                this.notify('Failed to add application: ' + e.message, 'error')
            }
        },

        openCategoryModal() {
            this.categoryForm = { name: '', order: this.categories.length + 1 }
            this.categoryModalOpen = true
        },

        async saveCategory() {
            try {
                if (!this.categoryForm.name) {
                    this.notify('Category name is required.', 'warning')
                    return
                }
                const created = await this.pb
                    .collection('bookmark_categories')
                    .create({ ...this.categoryForm, user: this.userId })
                const newCat = {
                    id: created.id,
                    user: created.user || this.userId,
                    name: created.name,
                    order: created.order,
                }
                this.categories.push(newCat)
                this.bookmarksByCategory.push({
                    ...newCat,
                    bookmarks: [],
                })
                this.categoryModalOpen = false
                this.notify('Category added successfully!', 'success')
            } catch (e) {
                this.notify('Failed to add category: ' + e.message, 'error')
            }
        },

        openBookmarkModal(categoryId = null) {
            let selectedCat = categoryId
            if (!selectedCat && this.categories.length > 0) {
                selectedCat = this.categories[0].id
            }
            this.bookmarkForm = {
                name: '',
                url: '',
                icon: '',
                category: selectedCat || '',
                order: 10,
            }
            this.bookmarkModalOpen = true
        },

        async saveBookmark() {
            try {
                const safeUrl = this.validateAndNormalizeUrl(
                    this.bookmarkForm.name,
                    this.bookmarkForm.url
                )
                if (!safeUrl) return
                this.bookmarkForm.url = safeUrl
                if (!this.bookmarkForm.category) {
                    this.notify(
                        'Please select or create a category first.',
                        'warning'
                    )
                    return
                }
                const created = await this.pb
                    .collection('bookmarks')
                    .create({ ...this.bookmarkForm, user: this.userId })
                const newBookmark = {
                    id: created.id,
                    user: created.user || this.userId,
                    name: created.name,
                    url: created.url,
                    icon: created.icon || '',
                    category: created.category,
                    order: created.order,
                    hidden: !!created.hidden,
                }
                const cat = this.bookmarksByCategory.find(
                    (c) => c.id === created.category
                )
                if (cat) {
                    if (!cat.bookmarks) cat.bookmarks = []
                    cat.bookmarks.push(newBookmark)
                }
                this.bookmarkModalOpen = false
                this.notify('Bookmark link added successfully!', 'success')
            } catch (e) {
                this.notify(
                    'Failed to add bookmark link: ' + e.message,
                    'error'
                )
            }
        },
    })
}
