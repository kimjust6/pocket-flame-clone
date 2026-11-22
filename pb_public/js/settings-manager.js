/**
 * Alpine.js component for the Settings Manager page.
 */
window.settingsManager = function settingsManager() {
    const initialData = JSON.parse(document.getElementById('settings-dashboard-data')?.textContent || '{}');
    const defaultSettings = {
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
        hide_bookmarks: false
    };
    const settings = Object.assign({}, defaultSettings, initialData.settings || {});

    return window.withToastHelpers({
        activeTab: 'general',
        settings: settings,
        applications: initialData.applications || [],
        categories: initialData.categories || [],
        bookmarks: initialData.bookmarks || [],
        userId: initialData.userId || '',

        resetDarkThemeDefaults() {
            this.settings.color_primary = '#d9d9d9';
            this.settings.color_accent = '#50fbc2';
            this.settings.color_background = '#282525';
            this.showToast('Dark theme colors reset to default', 'info', 2000);
        },

        resetLightThemeDefaults() {
            this.settings.color_primary_light = '#0F172A';
            this.settings.color_accent_light = '#EAB308';
            this.settings.color_background_light = '#F8FAFC';
            this.showToast('Light theme colors reset to default', 'info', 2000);
        },

        resetAllThemeDefaults() {
            this.settings.color_primary = '#d9d9d9';
            this.settings.color_accent = '#50fbc2';
            this.settings.color_background = '#282525';
            this.settings.color_primary_light = '#0F172A';
            this.settings.color_accent_light = '#EAB308';
            this.settings.color_background_light = '#F8FAFC';
            this.showToast('All theme colors reset to default', 'info', 2000);
        },

        appForm: { id: '', name: '', url: '', icon: '', description: '', order: 0, hidden: false },
        categoryForm: { id: '', name: '', order: 0, hidden: false },
        bookmarkForm: { id: '', name: '', url: '', icon: '', category: '', order: 0, hidden: false },

        appModalOpen: false,
        categoryModalOpen: false,
        bookmarkModalOpen: false,

        sortState: {
            apps: { key: 'order', dir: 'asc' },
            categories: { key: 'order', dir: 'asc' },
            bookmarks: { key: 'order', dir: 'asc' }
        },

        dragState: {
            table: '',
            sourceId: '',
            overId: '',
            saving: false,
            didReorder: false,
            dropHandled: false
        },

        transparentDragImage: null,
        pb: null,

        init() {
            this.pb = new PocketBase(window.location.origin);
            this.pb.authStore.loadFromCookie(document.cookie);

            const urlParams = new URLSearchParams(window.location.search);
            const tab = urlParams.get('tab');
            if (tab && ['general', 'apps', 'categories', 'bookmarks'].includes(tab)) {
                this.activeTab = tab;
            }
        },

        setActiveTab(tab) {
            if (!['general', 'apps', 'categories', 'bookmarks'].includes(tab)) return;
            this.activeTab = tab;
            const url = new URL(window.location.href);
            url.searchParams.set('tab', tab);
            window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
        },

        sanitizeIcon(markup, fallback = '') {
            return typeof window.sanitizeIconHtml === 'function'
                ? window.sanitizeIconHtml(markup, fallback)
                : fallback;
        },

        async saveSettings() {
            try {
                const payload = { ...this.settings, user: this.userId };
                if (this.settings.id && this.settings.id !== 'defaultsettings') {
                    await this.pb.collection('flame_settings').update(this.settings.id, payload);
                } else {
                    const existing = await this.pb.collection('flame_settings').getList(1, 1, {
                        filter: this.pb.filter('user = {:user}', { user: this.userId })
                    });
                    if (existing.items && existing.items.length > 0) {
                        const updated = await this.pb.collection('flame_settings').update(existing.items[0].id, payload);
                        this.settings.id = updated.id;
                    } else {
                        const created = await this.pb.collection('flame_settings').create(payload);
                        this.settings.id = created.id;
                    }
                }
                if (this.pb.authStore.token && this.settings.google_auth_max_age) {
                    const token = this.pb.authStore.token;
                    document.cookie =
                        'pb_auth=' +
                        encodeURIComponent(JSON.stringify({ token })) +
                        '; Path=/; SameSite=Lax; Max-Age=' +
                        this.settings.google_auth_max_age;
                }
                this.showToast('Settings updated successfully!', 'success', 1000);
                setTimeout(() => {
                    window.location.href = '/';
                }, 400);
            } catch (e) {
                console.error(e);
                this.showToast('Failed to update settings: ' + e.message, 'error');
            }
        },

        sortBy(table, key) {
            const state = this.sortState[table];
            if (!state) return;
            if (state.key === key) {
                state.dir = state.dir === 'asc' ? 'desc' : 'asc';
                return;
            }
            state.key = key;
            state.dir = 'asc';
        },

        sortIndicator(table, key) {
            const state = this.sortState[table];
            if (!state || state.key !== key) return '';
            return state.dir === 'asc' ? '↑' : '↓';
        },

        toSortableValue(value) {
            if (value === null || value === undefined) return '';
            if (typeof value === 'number') return value;
            return String(value).toLowerCase();
        },

        compareBy(valueA, valueB, direction) {
            const a = this.toSortableValue(valueA);
            const b = this.toSortableValue(valueB);
            let result = 0;

            if (typeof a === 'number' && typeof b === 'number') {
                result = a - b;
            } else {
                result = String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
            }

            return direction === 'desc' ? -result : result;
        },

        sortedApplications() {
            const { key, dir } = this.sortState.apps;
            return [...this.applications].sort((a, b) => this.compareBy(a[key], b[key], dir));
        },

        sortedCategories() {
            const { key, dir } = this.sortState.categories;
            return [...this.categories].sort((a, b) => this.compareBy(a[key], b[key], dir));
        },

        bookmarkCategoryName(bookmark) {
            return this.categories.find(c => c.id === bookmark.category)?.name || 'Unknown';
        },

        sortedBookmarks() {
            const { key, dir } = this.sortState.bookmarks;
            return [...this.bookmarks].sort((a, b) => {
                const aValue = key === 'categoryName' ? this.bookmarkCategoryName(a) : a[key];
                const bValue = key === 'categoryName' ? this.bookmarkCategoryName(b) : b[key];
                return this.compareBy(aValue, bValue, dir);
            });
        },

        isOrderDragEnabled(table) {
            const state = this.sortState[table];
            return !!state && state.key === 'order' && !this.dragState.saving;
        },

        dragRowClasses(table, rowId) {
            if (!this.isOrderDragEnabled(table)) return '';
            if (this.dragState.table === table && this.dragState.sourceId === rowId) {
                return 'cursor-grabbing opacity-60';
            }
            if (this.dragState.table === table && this.dragState.overId === rowId) {
                return 'cursor-move bg-[color:var(--color-accent)]/10';
            }
            return 'cursor-move';
        },

        onRowDragStart(table, rowId, event) {
            if (!this.isOrderDragEnabled(table)) return;
            this.dragState.table = table;
            this.dragState.sourceId = rowId;
            this.dragState.overId = rowId;
            this.dragState.didReorder = false;
            this.dragState.dropHandled = false;
            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', rowId);
                event.dataTransfer.setDragImage(this.getTransparentDragImage(), 0, 0);
            }
        },

        getTransparentDragImage() {
            if (this.transparentDragImage) return this.transparentDragImage;
            const img = new Image();
            img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
            this.transparentDragImage = img;
            return this.transparentDragImage;
        },

        onRowDragOver(table, rowId, event) {
            if (!this.isOrderDragEnabled(table)) return;
            if (this.dragState.table !== table) return;
            event.preventDefault();
            if (this.dragState.overId === rowId) {
                if (event.dataTransfer) {
                    event.dataTransfer.dropEffect = 'move';
                }
                return;
            }

            if (this.dragState.sourceId && this.dragState.sourceId !== rowId) {
                this.applyReorder(table, this.dragState.sourceId, rowId);
                this.dragState.didReorder = true;
            }
            this.dragState.overId = rowId;
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'move';
            }
        },

        async onRowDrop(table, rowId, event) {
            if (!this.isOrderDragEnabled(table)) return;
            if (this.dragState.table !== table || !this.dragState.sourceId) return;
            event.preventDefault();
            this.dragState.dropHandled = true;
            this.dragState.overId = rowId;

            if (this.dragState.didReorder) {
                await this.persistTableOrder(table);
            }

            this.onRowDragEnd();
        },

        async onRowDragEnd() {
            if (this.dragState.didReorder && !this.dragState.dropHandled && this.dragState.table) {
                await this.persistTableOrder(this.dragState.table);
            }

            this.dragState.table = '';
            this.dragState.sourceId = '';
            this.dragState.overId = '';
            this.dragState.didReorder = false;
            this.dragState.dropHandled = false;
        },

        getTableItems(table) {
            if (table === 'apps') return this.applications;
            if (table === 'categories') return this.categories;
            if (table === 'bookmarks') return this.bookmarks;
            return [];
        },

        setTableItems(table, items) {
            if (table === 'apps') this.applications = items;
            if (table === 'categories') this.categories = items;
            if (table === 'bookmarks') this.bookmarks = items;
        },

        getSortedItems(table) {
            if (table === 'apps') return this.sortedApplications();
            if (table === 'categories') return this.sortedCategories();
            if (table === 'bookmarks') return this.sortedBookmarks();
            return [];
        },

        applyReorder(table, sourceId, targetId) {
            const ordered = [...this.getSortedItems(table)];
            const sourceIndex = ordered.findIndex(item => item.id === sourceId);
            const targetIndex = ordered.findIndex(item => item.id === targetId);
            if (sourceIndex === -1 || targetIndex === -1) return;

            const [moved] = ordered.splice(sourceIndex, 1);
            ordered.splice(targetIndex, 0, moved);

            const direction = this.sortState[table]?.dir || 'asc';
            const total = ordered.length;
            ordered.forEach((item, index) => {
                item.order = direction === 'desc' ? total - index : index + 1;
            });

            this.setTableItems(table, ordered);
        },

        collectionForTable(table) {
            if (table === 'apps') return 'applications';
            if (table === 'categories') return 'bookmark_categories';
            if (table === 'bookmarks') return 'bookmarks';
            return '';
        },

        isUserScopedTable(table) {
            return table === 'apps' || table === 'categories' || table === 'bookmarks';
        },

        canReorderItem(table, item) {
            if (!this.isUserScopedTable(table)) return true;
            return !!item.user && item.user === this.userId;
        },

        buildOrderPayload(table, item, order) {
            if (table === 'apps') {
                return {
                    user: this.userId,
                    name: item.name,
                    url: item.url,
                    icon: item.icon || '',
                    description: item.description || '',
                    order,
                    hidden: !!item.hidden
                };
            }

            if (table === 'bookmarks') {
                return {
                    user: this.userId,
                    name: item.name,
                    url: item.url,
                    icon: item.icon || '',
                    category: item.category,
                    order,
                    hidden: !!item.hidden
                };
            }

            if (table === 'categories') {
                return {
                    user: this.userId,
                    name: item.name,
                    order,
                    hidden: !!item.hidden
                };
            }

            return { order };
        },

        async persistTableOrder(table) {
            const collection = this.collectionForTable(table);
            if (!collection) return;

            this.dragState.saving = true;
            try {
                const allItems = this.getTableItems(table);
                const updatableItems = allItems.filter(item => this.canReorderItem(table, item));
                const skippedCount = allItems.length - updatableItems.length;

                if (updatableItems.length === 0) {
                    this.showToast('None of these rows can be reordered by the current user.', 'warning');
                    return;
                }

                const tempBase = Date.now();

                for (let i = 0; i < updatableItems.length; i++) {
                    const item = updatableItems[i];
                    const tempOrder = tempBase + i;
                    await this.pb.collection(collection).update(item.id, this.buildOrderPayload(table, item, tempOrder));
                }

                for (const item of updatableItems) {
                    await this.pb.collection(collection).update(item.id, this.buildOrderPayload(table, item, item.order));
                }

                if (skippedCount > 0) {
                    this.showToast(`Saved reorder for owned rows only. Skipped ${skippedCount} row(s) that are not owned by this user.`, 'warning', 5000);
                }
            } catch (e) {
                this.showToast('Failed to save new row order: ' + e.message, 'error');
            } finally {
                this.dragState.saving = false;
            }
        },

        async toggleItemHidden(collection, itemsKey, item, label) {
            const nextHidden = !item.hidden;
            try {
                const updated = await this.pb.collection(collection).update(item.id, {
                    hidden: nextHidden
                });
                const list = this[itemsKey];
                const idx = list.findIndex(x => x.id === item.id);
                if (idx !== -1) {
                    list.splice(idx, 1, { ...list[idx], hidden: !!updated.hidden });
                }
                this.showToast(`${label} ${nextHidden ? 'hidden' : 'shown'}.`, 'success', 2000);
            } catch (e) {
                this.showToast(`Failed to update ${label.toLowerCase()}: ` + e.message, 'error');
            }
        },

        toggleAppHidden(app) {
            return this.toggleItemHidden('applications', 'applications', app, 'Application');
        },

        toggleCategoryHidden(cat) {
            return this.toggleItemHidden('bookmark_categories', 'categories', cat, 'Category');
        },

        toggleBookmarkHidden(bookmark) {
            return this.toggleItemHidden('bookmarks', 'bookmarks', bookmark, 'Bookmark');
        },

        openAppModal(app = null) {
            if (app) {
                this.appForm = { ...app, hidden: !!app.hidden };
            } else {
                this.appForm = { id: '', user: this.userId, name: '', url: '', icon: '', description: '', order: this.applications.length + 1, hidden: false };
            }
            this.appModalOpen = true;
        },

        async saveApp() {
            try {
                if (!this.appForm.name || !this.appForm.url) {
                    this.showToast('Name and URL are required.', 'warning');
                    return;
                }
                const safeUrl = typeof window.normalizeSafeUrl === 'function'
                    ? window.normalizeSafeUrl(this.appForm.url)
                    : this.appForm.url.trim();
                if (!safeUrl) {
                    this.showToast('Please enter a valid http:// or https:// URL.', 'warning');
                    return;
                }
                this.appForm.url = safeUrl;
                if (this.appForm.id) {
                    const updated = await this.pb.collection('applications').update(this.appForm.id, { ...this.appForm, user: this.userId });
                    const idx = this.applications.findIndex(a => a.id === this.appForm.id);
                    if (idx !== -1) {
                        this.applications.splice(idx, 1, {
                            id: updated.id,
                            user: updated.user || this.userId,
                            name: updated.name,
                            url: updated.url,
                            icon: updated.icon || '',
                            description: updated.description || '',
                            order: updated.order,
                            hidden: !!updated.hidden
                        });
                    }
                    this.showToast('Application updated successfully!', 'success');
                } else {
                    const created = await this.pb.collection('applications').create({ ...this.appForm, user: this.userId });
                    this.applications.push({
                        id: created.id,
                        user: created.user || this.userId,
                        name: created.name,
                        url: created.url,
                        icon: created.icon || '',
                        description: created.description || '',
                        order: created.order,
                        hidden: !!created.hidden
                    });
                    this.showToast('Application added successfully!', 'success');
                }
                this.appModalOpen = false;
            } catch (e) {
                this.showToast('Failed to save application: ' + e.message, 'error');
            }
        },

        async deleteApp(id) {
            if (confirm('Are you sure you want to delete this application card?')) {
                try {
                    await this.pb.collection('applications').delete(id);
                    this.applications = this.applications.filter(a => a.id !== id);
                    this.showToast('Application deleted successfully!', 'success');
                } catch (e) {
                    this.showToast('Failed to delete application card: ' + e.message, 'error');
                }
            }
        },

        openCategoryModal(cat = null) {
            if (cat) {
                this.categoryForm = { ...cat, hidden: !!cat.hidden };
            } else {
                this.categoryForm = { id: '', user: this.userId, name: '', order: this.categories.length + 1, hidden: false };
            }
            this.categoryModalOpen = true;
        },

        async saveCategory() {
            try {
                if (!this.categoryForm.name) {
                    this.showToast('Category name is required.', 'warning');
                    return;
                }
                if (this.categoryForm.id) {
                    const updated = await this.pb.collection('bookmark_categories').update(this.categoryForm.id, { ...this.categoryForm, user: this.userId });
                    const idx = this.categories.findIndex(c => c.id === this.categoryForm.id);
                    if (idx !== -1) {
                        this.categories.splice(idx, 1, {
                            id: updated.id,
                            user: updated.user || this.userId,
                            name: updated.name,
                            order: updated.order,
                            hidden: !!updated.hidden
                        });
                    }
                    this.showToast('Category updated successfully!', 'success');
                } else {
                    const created = await this.pb.collection('bookmark_categories').create({ ...this.categoryForm, user: this.userId });
                    this.categories.push({
                        id: created.id,
                        user: created.user || this.userId,
                        name: created.name,
                        order: created.order,
                        hidden: !!created.hidden
                    });
                    this.showToast('Category added successfully!', 'success');
                }
                this.categoryModalOpen = false;
            } catch (e) {
                this.showToast('Failed to save category: ' + e.message, 'error');
            }
        },

        async deleteCategory(id) {
            if (confirm('Are you sure you want to delete this category? Doing so will permanently delete all bookmarks in this category.')) {
                try {
                    await this.pb.collection('bookmark_categories').delete(id);
                    this.categories = this.categories.filter(c => c.id !== id);
                    this.bookmarks = this.bookmarks.filter(b => b.category !== id);
                    this.showToast('Category deleted successfully!', 'success');
                } catch (e) {
                    this.showToast('Failed to delete category: ' + e.message, 'error');
                }
            }
        },

        openBookmarkModal(b = null) {
            if (b) {
                this.bookmarkForm = { ...b, hidden: !!b.hidden };
            } else {
                this.bookmarkForm = {
                    id: '',
                    name: '',
                    url: '',
                    icon: '',
                    category: this.categories.length > 0 ? this.categories[0].id : '',
                    order: this.bookmarks.length + 1,
                    hidden: false
                };
            }
            this.bookmarkModalOpen = true;
        },

        async saveBookmark() {
            try {
                if (!this.bookmarkForm.name || !this.bookmarkForm.url) {
                    this.showToast('Name and URL are required.', 'warning');
                    return;
                }
                const safeUrl = typeof window.normalizeSafeUrl === 'function'
                    ? window.normalizeSafeUrl(this.bookmarkForm.url)
                    : this.bookmarkForm.url.trim();
                if (!safeUrl) {
                    this.showToast('Please enter a valid http:// or https:// URL.', 'warning');
                    return;
                }
                this.bookmarkForm.url = safeUrl;
                if (!this.bookmarkForm.category) {
                    this.showToast('Please create a bookmark category first.', 'warning');
                    return;
                }
                if (this.bookmarkForm.id) {
                    const updated = await this.pb.collection('bookmarks').update(this.bookmarkForm.id, { ...this.bookmarkForm, user: this.userId });
                    const idx = this.bookmarks.findIndex(b => b.id === this.bookmarkForm.id);
                    if (idx !== -1) {
                        this.bookmarks.splice(idx, 1, {
                            id: updated.id,
                            user: updated.user || this.userId,
                            name: updated.name,
                            url: updated.url,
                            icon: updated.icon || '',
                            category: updated.category,
                            order: updated.order,
                            hidden: !!updated.hidden
                        });
                    }
                    this.showToast('Bookmark updated successfully!', 'success');
                } else {
                    const created = await this.pb.collection('bookmarks').create({ ...this.bookmarkForm, user: this.userId });
                    this.bookmarks.push({
                        id: created.id,
                        user: created.user || this.userId,
                        name: created.name,
                        url: created.url,
                        icon: created.icon || '',
                        category: created.category,
                        order: created.order,
                        hidden: !!created.hidden
                    });
                    this.showToast('Bookmark added successfully!', 'success');
                }
                this.bookmarkModalOpen = false;
            } catch (e) {
                this.showToast('Failed to save bookmark link: ' + e.message, 'error');
            }
        },

        async deleteBookmark(id) {
            if (confirm('Are you sure you want to delete this bookmark link?')) {
                try {
                    await this.pb.collection('bookmarks').delete(id);
                    this.bookmarks = this.bookmarks.filter(b => b.id !== id);
                    this.showToast('Bookmark deleted successfully!', 'success');
                } catch (e) {
                    this.showToast('Failed to delete bookmark link: ' + e.message, 'error');
                }
            }
        }
    });
};
