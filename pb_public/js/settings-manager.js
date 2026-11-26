/**
 * Alpine.js component for the Settings Manager page.
 */
window.settingsManager = function settingsManager() {
    const initialData = JSON.parse(
        document.getElementById('settings-dashboard-data')?.textContent || '{}'
    )
    const defaultSettings = Object.assign(
        {
            color_primary: '#d9d9d9',
            color_accent: '#50fbc2',
            color_background: '#282525',
            color_primary_light: '#0F172A',
            color_accent_light: '#EAB308',
            color_background_light: '#F8FAFC',
            weather_lat: '43.6532',
            weather_lon: '-79.3832',
            weather_unit: 'celsius',
            search_engine: 'https://www.google.com/search?q=',
            google_auth_max_age: 31536000,
            hide_applications: false,
            hide_bookmarks: false,
        },
        initialData.defaultSettings || {}
    )
    const settings = Object.assign(
        {},
        defaultSettings,
        initialData.settings || {}
    )

    const wrapSortDrag = window.withSettingsSortAndDrag || ((obj) => obj)

    return window.withToastHelpers(
        wrapSortDrag({
            activeTab: 'general',
            settings: settings,
            applications: initialData.applications || [],
            categories: initialData.categories || [],
            bookmarks: initialData.bookmarks || [],
            userId: initialData.userId || '',

            applyThemeDefaults(keys, message) {
                for (const key of keys) {
                    this.settings[key] = defaultSettings[key]
                }
                this.showToast(message, 'info', 2000)
            },

            resetDarkThemeDefaults() {
                this.applyThemeDefaults(
                    ['color_primary', 'color_accent', 'color_background'],
                    'Dark theme colors reset to default'
                )
            },

            resetLightThemeDefaults() {
                this.applyThemeDefaults(
                    [
                        'color_primary_light',
                        'color_accent_light',
                        'color_background_light',
                    ],
                    'Light theme colors reset to default'
                )
            },

            resetAllThemeDefaults() {
                this.applyThemeDefaults(
                    [
                        'color_primary',
                        'color_accent',
                        'color_background',
                        'color_primary_light',
                        'color_accent_light',
                        'color_background_light',
                    ],
                    'All theme colors reset to default'
                )
            },

            appForm: {
                id: '',
                name: '',
                url: '',
                icon: '',
                description: '',
                order: 0,
                hidden: false,
            },
            categoryForm: { id: '', name: '', order: 0, hidden: false },
            bookmarkForm: {
                id: '',
                name: '',
                url: '',
                icon: '',
                category: '',
                order: 0,
                hidden: false,
            },

            appModalOpen: false,
            categoryModalOpen: false,
            bookmarkModalOpen: false,

            sortState: {
                apps: { key: 'order', dir: 'asc' },
                categories: { key: 'order', dir: 'asc' },
                bookmarks: { key: 'order', dir: 'asc' },
            },

            dragState: {
                table: '',
                sourceId: '',
                overId: '',
                saving: false,
                didReorder: false,
                dropHandled: false,
            },

            transparentDragImage: null,
            pb: null,

            init() {
                this.pb =
                    typeof window.createPocketBaseClient === 'function'
                        ? window.createPocketBaseClient()
                        : new PocketBase(window.location.origin)
                if (typeof window.createPocketBaseClient !== 'function') {
                    this.pb.authStore.loadFromCookie(document.cookie)
                }

                const urlParams = new URLSearchParams(window.location.search)
                const tab = urlParams.get('tab')
                if (
                    tab &&
                    ['general', 'apps', 'categories', 'bookmarks'].includes(tab)
                ) {
                    this.activeTab = tab
                }
            },

            setActiveTab(tab) {
                if (
                    !['general', 'apps', 'categories', 'bookmarks'].includes(
                        tab
                    )
                )
                    return
                this.activeTab = tab
                const url = new URL(window.location.href)
                url.searchParams.set('tab', tab)
                window.history.replaceState(
                    {},
                    '',
                    `${url.pathname}?${url.searchParams.toString()}`
                )
            },

            sanitizeIcon(markup, fallback = '') {
                return typeof window.sanitizeIconHtml === 'function'
                    ? window.sanitizeIconHtml(markup, fallback)
                    : fallback
            },

            async saveSettings() {
                try {
                    const payload = { ...this.settings, user: this.userId }
                    if (
                        this.settings.id &&
                        this.settings.id !== 'defaultsettings'
                    ) {
                        await this.pb
                            .collection('flame_settings')
                            .update(this.settings.id, payload)
                    } else {
                        const existing = await this.pb
                            .collection('flame_settings')
                            .getList(1, 1, {
                                filter: this.pb.filter('user = {:user}', {
                                    user: this.userId,
                                }),
                            })
                        if (existing.items && existing.items.length > 0) {
                            const updated = await this.pb
                                .collection('flame_settings')
                                .update(existing.items[0].id, payload)
                            this.settings.id = updated.id
                        } else {
                            const created = await this.pb
                                .collection('flame_settings')
                                .create(payload)
                            this.settings.id = created.id
                        }
                    }
                    if (
                        this.pb.authStore.token &&
                        this.settings.google_auth_max_age
                    ) {
                        const token = this.pb.authStore.token
                        document.cookie =
                            'pb_auth=' +
                            encodeURIComponent(JSON.stringify({ token })) +
                            '; Path=/; SameSite=Lax; Max-Age=' +
                            this.settings.google_auth_max_age
                    }
                    this.showToast(
                        'Settings updated successfully!',
                        'success',
                        1000
                    )
                    setTimeout(() => {
                        window.location.href = '/'
                    }, 400)
                } catch (e) {
                    console.error(e)
                    this.showToast(
                        'Failed to update settings: ' + e.message,
                        'error'
                    )
                }
            },

            async toggleItemHidden(collection, itemsKey, item, label) {
                const nextHidden = !item.hidden
                try {
                    const updated = await this.pb
                        .collection(collection)
                        .update(item.id, {
                            hidden: nextHidden,
                        })
                    const list = this[itemsKey]
                    const idx = list.findIndex((x) => x.id === item.id)
                    if (idx !== -1) {
                        list.splice(idx, 1, {
                            ...list[idx],
                            hidden: !!updated.hidden,
                        })
                    }
                    this.showToast(
                        `${label} ${nextHidden ? 'hidden' : 'shown'}.`,
                        'success',
                        2000
                    )
                } catch (e) {
                    this.showToast(
                        `Failed to update ${label.toLowerCase()}: ` + e.message,
                        'error'
                    )
                }
            },

            toggleAppHidden(app) {
                return this.toggleItemHidden(
                    'applications',
                    'applications',
                    app,
                    'Application'
                )
            },

            toggleCategoryHidden(cat) {
                return this.toggleItemHidden(
                    'bookmark_categories',
                    'categories',
                    cat,
                    'Category'
                )
            },

            toggleBookmarkHidden(bookmark) {
                return this.toggleItemHidden(
                    'bookmarks',
                    'bookmarks',
                    bookmark,
                    'Bookmark'
                )
            },

            openAppModal(app = null) {
                if (app) {
                    this.appForm = { ...app, hidden: !!app.hidden }
                } else {
                    this.appForm = {
                        id: '',
                        user: this.userId,
                        name: '',
                        url: '',
                        icon: '',
                        description: '',
                        order: this.applications.length + 1,
                        hidden: false,
                    }
                }
                this.appModalOpen = true
            },

            validateAndNormalizeUrl(name, rawUrl) {
                if (typeof window.validateAndNormalizeUrl === 'function') {
                    return window.validateAndNormalizeUrl(name, rawUrl, (msg) =>
                        this.showToast(msg, 'warning')
                    )
                }
                if (!name || !rawUrl) {
                    this.showToast('Name and URL are required.', 'warning')
                    return null
                }
                return rawUrl.trim() || null
            },

            async deleteResource(
                collection,
                itemsKey,
                id,
                confirmMessage,
                successMessage,
                errorPrefix,
                onAfterDelete
            ) {
                if (!confirm(confirmMessage)) return
                try {
                    await this.pb.collection(collection).delete(id)
                    this[itemsKey] = this[itemsKey].filter(
                        (item) => item.id !== id
                    )
                    if (typeof onAfterDelete === 'function') onAfterDelete(id)
                    this.showToast(successMessage, 'success')
                } catch (e) {
                    this.showToast(errorPrefix + e.message, 'error')
                }
            },

            async upsertResource({
                collection,
                itemsKey,
                form,
                modalKey,
                mapRecord,
                updatedMsg,
                createdMsg,
                errorPrefix,
            }) {
                try {
                    const payload = { ...form, user: this.userId }
                    if (form.id) {
                        const updated = await this.pb
                            .collection(collection)
                            .update(form.id, payload)
                        const idx = this[itemsKey].findIndex(
                            (item) => item.id === form.id
                        )
                        if (idx !== -1) {
                            this[itemsKey].splice(idx, 1, mapRecord(updated))
                        }
                        this.showToast(updatedMsg, 'success')
                    } else {
                        const created = await this.pb
                            .collection(collection)
                            .create(payload)
                        this[itemsKey].push(mapRecord(created))
                        this.showToast(createdMsg, 'success')
                    }
                    this[modalKey] = false
                } catch (e) {
                    this.showToast(errorPrefix + e.message, 'error')
                }
            },

            async saveApp() {
                const safeUrl = this.validateAndNormalizeUrl(
                    this.appForm.name,
                    this.appForm.url
                )
                if (!safeUrl) return
                this.appForm.url = safeUrl
                await this.upsertResource({
                    collection: 'applications',
                    itemsKey: 'applications',
                    form: this.appForm,
                    modalKey: 'appModalOpen',
                    mapRecord: (r) => ({
                        id: r.id,
                        user: r.user || this.userId,
                        name: r.name,
                        url: r.url,
                        icon: r.icon || '',
                        description: r.description || '',
                        order: r.order,
                        hidden: !!r.hidden,
                    }),
                    updatedMsg: 'Application updated successfully!',
                    createdMsg: 'Application added successfully!',
                    errorPrefix: 'Failed to save application: ',
                })
            },

            deleteApp(id) {
                return this.deleteResource(
                    'applications',
                    'applications',
                    id,
                    'Are you sure you want to delete this application card?',
                    'Application deleted successfully!',
                    'Failed to delete application card: '
                )
            },

            openCategoryModal(cat = null) {
                if (cat) {
                    this.categoryForm = { ...cat, hidden: !!cat.hidden }
                } else {
                    this.categoryForm = {
                        id: '',
                        user: this.userId,
                        name: '',
                        order: this.categories.length + 1,
                        hidden: false,
                    }
                }
                this.categoryModalOpen = true
            },

            async saveCategory() {
                if (!this.categoryForm.name) {
                    this.showToast('Category name is required.', 'warning')
                    return
                }
                await this.upsertResource({
                    collection: 'bookmark_categories',
                    itemsKey: 'categories',
                    form: this.categoryForm,
                    modalKey: 'categoryModalOpen',
                    mapRecord: (r) => ({
                        id: r.id,
                        user: r.user || this.userId,
                        name: r.name,
                        order: r.order,
                        hidden: !!r.hidden,
                    }),
                    updatedMsg: 'Category updated successfully!',
                    createdMsg: 'Category added successfully!',
                    errorPrefix: 'Failed to save category: ',
                })
            },

            deleteCategory(id) {
                return this.deleteResource(
                    'bookmark_categories',
                    'categories',
                    id,
                    'Are you sure you want to delete this category? Doing so will permanently delete all bookmarks in this category.',
                    'Category deleted successfully!',
                    'Failed to delete category: ',
                    (deletedId) => {
                        this.bookmarks = this.bookmarks.filter(
                            (b) => b.category !== deletedId
                        )
                    }
                )
            },

            openBookmarkModal(b = null) {
                if (b) {
                    this.bookmarkForm = { ...b, hidden: !!b.hidden }
                } else {
                    this.bookmarkForm = {
                        id: '',
                        name: '',
                        url: '',
                        icon: '',
                        category:
                            this.categories.length > 0
                                ? this.categories[0].id
                                : '',
                        order: this.bookmarks.length + 1,
                        hidden: false,
                    }
                }
                this.bookmarkModalOpen = true
            },

            async saveBookmark() {
                const safeUrl = this.validateAndNormalizeUrl(
                    this.bookmarkForm.name,
                    this.bookmarkForm.url
                )
                if (!safeUrl) return
                this.bookmarkForm.url = safeUrl
                if (!this.bookmarkForm.category) {
                    this.showToast(
                        'Please create a bookmark category first.',
                        'warning'
                    )
                    return
                }
                await this.upsertResource({
                    collection: 'bookmarks',
                    itemsKey: 'bookmarks',
                    form: this.bookmarkForm,
                    modalKey: 'bookmarkModalOpen',
                    mapRecord: (r) => ({
                        id: r.id,
                        user: r.user || this.userId,
                        name: r.name,
                        url: r.url,
                        icon: r.icon || '',
                        category: r.category,
                        order: r.order,
                        hidden: !!r.hidden,
                    }),
                    updatedMsg: 'Bookmark updated successfully!',
                    createdMsg: 'Bookmark added successfully!',
                    errorPrefix: 'Failed to save bookmark link: ',
                })
            },

            deleteBookmark(id) {
                return this.deleteResource(
                    'bookmarks',
                    'bookmarks',
                    id,
                    'Are you sure you want to delete this bookmark link?',
                    'Bookmark deleted successfully!',
                    'Failed to delete bookmark link: '
                )
            },
        })
    )
}
