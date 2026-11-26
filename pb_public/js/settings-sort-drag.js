/**
 * Sorting and drag-and-drop row reordering mixin for Settings Manager.
 */
;(function (global) {
    const TABLE_CONFIG = {
        apps: {
            itemsKey: 'applications',
            collection: 'applications',
            userScoped: true,
            sorter: 'sortedApplications',
            buildPayload: (userId, item, order) => ({
                user: userId,
                name: item.name,
                url: item.url,
                icon: item.icon || '',
                description: item.description || '',
                order,
                hidden: !!item.hidden,
            }),
        },
        categories: {
            itemsKey: 'categories',
            collection: 'bookmark_categories',
            userScoped: true,
            sorter: 'sortedCategories',
            buildPayload: (userId, item, order) => ({
                user: userId,
                name: item.name,
                order,
                hidden: !!item.hidden,
            }),
        },
        bookmarks: {
            itemsKey: 'bookmarks',
            collection: 'bookmarks',
            userScoped: true,
            sorter: 'sortedBookmarks',
            buildPayload: (userId, item, order) => ({
                user: userId,
                name: item.name,
                url: item.url,
                icon: item.icon || '',
                category: item.category,
                order,
                hidden: !!item.hidden,
            }),
        },
    }

    global.withSettingsSortAndDrag = function withSettingsSortAndDrag(target) {
        return Object.assign(target, {
            sortBy(table, key) {
                const state = this.sortState[table]
                if (!state) return
                if (state.key === key) {
                    state.dir = state.dir === 'asc' ? 'desc' : 'asc'
                    return
                }
                state.key = key
                state.dir = 'asc'
            },

            sortIndicator(table, key) {
                const state = this.sortState[table]
                if (!state || state.key !== key) return ''
                return state.dir === 'asc' ? '↑' : '↓'
            },

            toSortableValue(value) {
                if (value === null || value === undefined) return ''
                if (typeof value === 'number') return value
                return String(value).toLowerCase()
            },

            compareBy(valueA, valueB, direction) {
                const a = this.toSortableValue(valueA)
                const b = this.toSortableValue(valueB)
                let result = 0

                if (typeof a === 'number' && typeof b === 'number') {
                    result = a - b
                } else {
                    result = String(a).localeCompare(String(b), undefined, {
                        numeric: true,
                        sensitivity: 'base',
                    })
                }

                return direction === 'desc' ? -result : result
            },

            sortedApplications() {
                const { key, dir } = this.sortState.apps
                return [...this.applications].sort((a, b) =>
                    this.compareBy(a[key], b[key], dir)
                )
            },

            sortedCategories() {
                const { key, dir } = this.sortState.categories
                return [...this.categories].sort((a, b) =>
                    this.compareBy(a[key], b[key], dir)
                )
            },

            bookmarkCategoryName(bookmark) {
                return (
                    this.categories.find((c) => c.id === bookmark.category)
                        ?.name || 'Unknown'
                )
            },

            sortedBookmarks() {
                const { key, dir } = this.sortState.bookmarks
                return [...this.bookmarks].sort((a, b) => {
                    const aValue =
                        key === 'categoryName'
                            ? this.bookmarkCategoryName(a)
                            : a[key]
                    const bValue =
                        key === 'categoryName'
                            ? this.bookmarkCategoryName(b)
                            : b[key]
                    return this.compareBy(aValue, bValue, dir)
                })
            },

            isOrderDragEnabled(table) {
                const state = this.sortState[table]
                return (
                    !!state && state.key === 'order' && !this.dragState.saving
                )
            },

            dragRowClasses(table, rowId) {
                if (!this.isOrderDragEnabled(table)) return ''
                if (
                    this.dragState.table === table &&
                    this.dragState.sourceId === rowId
                ) {
                    return 'cursor-grabbing opacity-60'
                }
                if (
                    this.dragState.table === table &&
                    this.dragState.overId === rowId
                ) {
                    return 'cursor-move bg-[color:var(--color-accent)]/10'
                }
                return 'cursor-move'
            },

            onRowDragStart(table, rowId, event) {
                if (!this.isOrderDragEnabled(table)) return
                this.dragState.table = table
                this.dragState.sourceId = rowId
                this.dragState.overId = rowId
                this.dragState.didReorder = false
                this.dragState.dropHandled = false
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', rowId)
                    event.dataTransfer.setDragImage(
                        this.getTransparentDragImage(),
                        0,
                        0
                    )
                }
            },

            getTransparentDragImage() {
                if (this.transparentDragImage) return this.transparentDragImage
                const img = new Image()
                img.src =
                    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
                this.transparentDragImage = img
                return this.transparentDragImage
            },

            onRowDragOver(table, rowId, event) {
                if (!this.isOrderDragEnabled(table)) return
                if (this.dragState.table !== table) return
                event.preventDefault()
                if (this.dragState.overId === rowId) {
                    if (event.dataTransfer) {
                        event.dataTransfer.dropEffect = 'move'
                    }
                    return
                }

                if (
                    this.dragState.sourceId &&
                    this.dragState.sourceId !== rowId
                ) {
                    this.applyReorder(table, this.dragState.sourceId, rowId)
                    this.dragState.didReorder = true
                }
                this.dragState.overId = rowId
                if (event.dataTransfer) {
                    event.dataTransfer.dropEffect = 'move'
                }
            },

            async onRowDrop(table, rowId, event) {
                if (!this.isOrderDragEnabled(table)) return
                if (
                    this.dragState.table !== table ||
                    !this.dragState.sourceId
                ) {
                    return
                }
                event.preventDefault()
                this.dragState.dropHandled = true
                this.dragState.overId = rowId

                if (this.dragState.didReorder) {
                    await this.persistTableOrder(table)
                }

                this.onRowDragEnd()
            },

            async onRowDragEnd() {
                if (
                    this.dragState.didReorder &&
                    !this.dragState.dropHandled &&
                    this.dragState.table
                ) {
                    await this.persistTableOrder(this.dragState.table)
                }

                this.dragState.table = ''
                this.dragState.sourceId = ''
                this.dragState.overId = ''
                this.dragState.didReorder = false
                this.dragState.dropHandled = false
            },

            getTableItems(table) {
                const cfg = TABLE_CONFIG[table]
                return cfg ? this[cfg.itemsKey] : []
            },

            setTableItems(table, items) {
                const cfg = TABLE_CONFIG[table]
                if (cfg) this[cfg.itemsKey] = items
            },

            getSortedItems(table) {
                const cfg = TABLE_CONFIG[table]
                return cfg && typeof this[cfg.sorter] === 'function'
                    ? this[cfg.sorter]()
                    : []
            },

            applyReorder(table, sourceId, targetId) {
                const ordered = [...this.getSortedItems(table)]
                const sourceIndex = ordered.findIndex(
                    (item) => item.id === sourceId
                )
                const targetIndex = ordered.findIndex(
                    (item) => item.id === targetId
                )
                if (sourceIndex === -1 || targetIndex === -1) return

                const [moved] = ordered.splice(sourceIndex, 1)
                ordered.splice(targetIndex, 0, moved)

                const direction = this.sortState[table]?.dir || 'asc'
                const total = ordered.length
                ordered.forEach((item, index) => {
                    item.order =
                        direction === 'desc' ? total - index : index + 1
                })

                this.setTableItems(table, ordered)
            },

            collectionForTable(table) {
                return TABLE_CONFIG[table]?.collection || ''
            },

            isUserScopedTable(table) {
                return !!TABLE_CONFIG[table]?.userScoped
            },

            canReorderItem(table, item) {
                if (!this.isUserScopedTable(table)) return true
                return !!item.user && item.user === this.userId
            },

            buildOrderPayload(table, item, order) {
                const cfg = TABLE_CONFIG[table]
                return cfg
                    ? cfg.buildPayload(this.userId, item, order)
                    : { order }
            },

            async persistTableOrder(table) {
                const collection = this.collectionForTable(table)
                if (!collection) return

                this.dragState.saving = true
                try {
                    const allItems = this.getTableItems(table)
                    const updatableItems = allItems.filter((item) =>
                        this.canReorderItem(table, item)
                    )
                    const skippedCount = allItems.length - updatableItems.length

                    if (updatableItems.length === 0) {
                        this.showToast(
                            'None of these rows can be reordered by the current user.',
                            'warning'
                        )
                        return
                    }

                    const tempBase = Date.now()

                    for (let i = 0; i < updatableItems.length; i++) {
                        const item = updatableItems[i]
                        const tempOrder = tempBase + i
                        await this.pb
                            .collection(collection)
                            .update(
                                item.id,
                                this.buildOrderPayload(table, item, tempOrder)
                            )
                    }

                    for (const item of updatableItems) {
                        await this.pb
                            .collection(collection)
                            .update(
                                item.id,
                                this.buildOrderPayload(table, item, item.order)
                            )
                    }

                    if (skippedCount > 0) {
                        this.showToast(
                            `Saved reorder for owned rows only. Skipped ${skippedCount} row(s) that are not owned by this user.`,
                            'warning',
                            5000
                        )
                    }
                } catch (e) {
                    this.showToast(
                        'Failed to save new row order: ' + e.message,
                        'error'
                    )
                } finally {
                    this.dragState.saving = false
                }
            },
        })
    }
})(window)
