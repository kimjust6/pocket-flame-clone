/**
 * Flame To Do Board - Client Application Module
 * Handles state management, drag-and-drop, customizable stages,
 * subtask checklists, and real-time socket synchronization.
 */
;(function (global) {
    'use strict'

    /**
     * Parse raw initial JSON payload safely.
     * @param {string} elementId - ID of JSON script tag
     * @returns {object}
     */
    function loadInitialPayload(elementId) {
        const raw = document.getElementById(elementId)?.textContent || '{}'
        try {
            return JSON.parse(raw)
        } catch (e) {
            console.error('Failed to parse initial kanban payload:', e)
            return {}
        }
    }

    /**
     * Generates a unique client-side identifier for subtasks.
     * @returns {string}
     */
    function generateSubtaskId() {
        return (
            'st_' +
            Date.now() +
            '_' +
            Math.random().toString(36).substring(2, 6)
        )
    }

    /**
     * Normalizes and cleans subtasks to ensure an array of valid subtask objects.
     * Prevents stray byte numbers, strings, or malformed objects from corrupting counts.
     * @param {any} raw
     * @returns {Array<{id: string, title: string, completed: boolean}>}
     */
    function normalizeSubtasks(raw) {
        if (!raw) return []
        let list = raw
        if (typeof list === 'string') {
            try {
                list = JSON.parse(list)
            } catch (e) {
                return []
            }
        }
        if (typeof list === 'string') {
            try {
                list = JSON.parse(list)
            } catch (e) {
                return []
            }
        }
        if (!Array.isArray(list)) return []

        return list
            .filter(
                (item) =>
                    item &&
                    typeof item === 'object' &&
                    typeof item.title === 'string' &&
                    item.title.trim() !== ''
            )
            .map((item, idx) => ({
                id: String(item.id || 'st_' + Date.now() + '_' + idx),
                title: String(item.title).trim(),
                completed: Boolean(item.completed),
            }))
    }

    /**
     * Converts stage title to slug key.
     * @param {string} name
     * @returns {string}
     */
    function slugify(name) {
        return (
            name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_+|_+$/g, '') || 'stage_' + Date.now()
        )
    }

    /**
     * Main Alpine.js Kanban Component Factory
     */
    function kanbanApp() {
        const initial = loadInitialPayload('kanban-initial-data')
        const initialTodos = (
            Array.isArray(initial.todos) ? initial.todos : []
        ).map((t) => ({
            ...t,
            subtasks: normalizeSubtasks(t.subtasks),
        }))

        const defaultStages =
            Array.isArray(initial.defaultStages) &&
            initial.defaultStages.length > 0
                ? initial.defaultStages
                : [
                      {
                          id: 'default_todo',
                          name: 'To Do',
                          key: 'todo',
                          color: 'primary',
                          order: 0,
                      },
                  ]

        const baseComponent = {
            // Data Collections
            todos: initialTodos,
            defaultStages,
            stages:
                Array.isArray(initial.stages) && initial.stages.length > 0
                    ? initial.stages
                    : JSON.parse(JSON.stringify(defaultStages)),
            userId: initial.user?.id || '',
            userEmail: initial.user?.email || '',

            // Real-time Sockets State
            pb: null,
            socketStatus: 'connecting', // 'connected' | 'connecting' | 'disconnected'
            socketStatusText: 'Connecting Sockets...',
            lastSocketActivity: '',
            broadcastChannel: null,

            // Filter & Search State
            searchQuery: '',
            filterPriority: 'all',

            // Drag and Drop State
            draggedTaskId: null,
            dragOverColumn: null,

            // Task Modal State
            modalOpen: false,
            saving: false,
            seeding: false,
            newSubtaskTitle: '',
            taskForm: {
                id: '',
                title: '',
                description: '',
                status: 'todo',
                priority: 'medium',
                due_date: '',
                tags: '',
                subtasks: [],
            },

            // Stages Modal State
            stagesModalOpen: false,
            savingStages: false,
            newStageName: '',
            // Internal Local Actions Tracking (prevents duplicate self-notifications)
            _localActionTimestamps: {},

            markLocalAction(action, id) {
                if (!id) return
                if (!this._localActionTimestamps)
                    this._localActionTimestamps = {}
                this._localActionTimestamps[`${action}:${id}`] = Date.now()
            },

            isLocalAction(action, id) {
                if (!id || !this._localActionTimestamps) return false
                const timestamp = this._localActionTimestamps[`${action}:${id}`]
                if (timestamp && Date.now() - timestamp < 6000) {
                    return true
                }
                return false
            },

            // --- COMPUTED PROPERTIES ---

            get sortedStages() {
                return [...this.stages].sort(
                    (a, b) => (a.order || 0) - (b.order || 0)
                )
            },

            get completedStage() {
                if (!this.sortedStages || !this.sortedStages.length) {
                    return { key: 'done', name: 'Completed' }
                }
                const found = this.sortedStages.find((s) => {
                    const k = (s.key || '').toLowerCase()
                    const n = (s.name || '').toLowerCase()
                    return (
                        k === 'done' ||
                        k.includes('done') ||
                        k.includes('complete') ||
                        k.includes('finish') ||
                        n.includes('done') ||
                        n.includes('complete') ||
                        n.includes('finish')
                    )
                })
                return found || this.sortedStages[this.sortedStages.length - 1]
            },

            get completedStageKey() {
                return this.completedStage?.key || 'done'
            },

            get completedStageName() {
                return this.completedStage?.name || 'Completed'
            },

            get inProgressStage() {
                if (!this.sortedStages || !this.sortedStages.length) {
                    return { key: 'in_progress', name: 'In Progress' }
                }
                const found = this.sortedStages.find((s) => {
                    const k = (s.key || '').toLowerCase()
                    const n = (s.name || '').toLowerCase()
                    return (
                        k === 'in_progress' ||
                        k.includes('progress') ||
                        k.includes('doing') ||
                        n.includes('progress') ||
                        n.includes('doing')
                    )
                })
                if (found) return found
                return this.sortedStages.length > 2
                    ? this.sortedStages[1]
                    : this.sortedStages[0]
            },

            get inProgressStageKey() {
                return this.inProgressStage?.key || 'in_progress'
            },

            get inProgressStageName() {
                return this.inProgressStage?.name || 'In Progress'
            },

            get initialStage() {
                if (!this.sortedStages || !this.sortedStages.length) {
                    return { key: 'todo', name: 'To Do' }
                }
                return this.sortedStages[0]
            },

            get initialStageKey() {
                return this.initialStage?.key || 'todo'
            },

            get totalSubtasksCount() {
                return this.todos.reduce(
                    (acc, t) =>
                        acc +
                        (Array.isArray(t.subtasks) ? t.subtasks.length : 0),
                    0
                )
            },

            get completedSubtasksCount() {
                return this.todos.reduce((acc, t) => {
                    if (!t.subtasks || !Array.isArray(t.subtasks)) return acc
                    return (
                        acc + t.subtasks.filter((s) => s && s.completed).length
                    )
                }, 0)
            },

            get urgentCount() {
                const now = new Date()
                return this.todos.filter((t) => {
                    if (t.status === this.completedStageKey) return false
                    if (t.priority === 'urgent') return true
                    if (t.due_date && new Date(t.due_date) < now) return true
                    return false
                }).length
            },

            // --- INITIALIZATION ---

            async init() {
                await this.initPocketBaseRealtime()
                this.initBroadcastChannel()
            },

            normalizeSubtasks,

            // --- FILTERING & CARD RETRIEVAL ---

            getCardsByStatus(status) {
                const fallback = this.initialStageKey || 'todo'
                return this.todos.filter(
                    (t) => (t.status || fallback) === status
                )
            },

            getFilteredCards(status) {
                return this.getCardsByStatus(status)
                    .filter((task) => {
                        if (
                            this.filterPriority !== 'all' &&
                            (task.priority || 'medium') !== this.filterPriority
                        ) {
                            return false
                        }
                        if (this.searchQuery.trim()) {
                            const q = this.searchQuery.toLowerCase()
                            const titleMatch = (task.title || '')
                                .toLowerCase()
                                .includes(q)
                            const descMatch = (task.description || '')
                                .toLowerCase()
                                .includes(q)
                            const tagsMatch = (task.tags || '')
                                .toLowerCase()
                                .includes(q)
                            const subtasksMatch = (task.subtasks || []).some(
                                (s) => (s.title || '').toLowerCase().includes(q)
                            )
                            if (
                                !titleMatch &&
                                !descMatch &&
                                !tagsMatch &&
                                !subtasksMatch
                            )
                                return false
                        }
                        return true
                    })
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
            },

            // --- SUBTASKS LOGIC ---

            countCompletedSubtasks(task) {
                if (!task || !task.subtasks || !Array.isArray(task.subtasks))
                    return 0
                return task.subtasks.filter((s) => s && s.completed).length
            },

            async toggleCardSubtask(task, subtaskId) {
                if (!task.subtasks || !Array.isArray(task.subtasks)) return
                const sub = task.subtasks.find((s) => s.id === subtaskId)
                if (!sub) return

                const prevCompleted = sub.completed

                sub.completed = !sub.completed
                task.subtasks = normalizeSubtasks(task.subtasks)

                this.markLocalAction('update', task.id)
                this.broadcastLocal('TODO_SOCKET_EVENT', 'update', task)

                try {
                    if (this.pb) {
                        const payload = {
                            subtasks: task.subtasks,
                            user: this.userId,
                        }
                        await this.pb
                            .collection('todos')
                            .update(task.id, payload)
                    }
                } catch (err) {
                    console.error('Failed to update subtask:', err)
                    sub.completed = prevCompleted
                    this.showToast('Failed to update subtask', 'error')
                }
            },

            addSubtaskToForm() {
                if (!this.newSubtaskTitle.trim()) return
                if (!Array.isArray(this.taskForm.subtasks)) {
                    this.taskForm.subtasks = []
                }
                this.taskForm.subtasks.push({
                    id: generateSubtaskId(),
                    title: this.newSubtaskTitle.trim(),
                    completed: false,
                })
                this.newSubtaskTitle = ''
            },

            removeSubtaskFromForm(index) {
                if (Array.isArray(this.taskForm.subtasks)) {
                    this.taskForm.subtasks.splice(index, 1)
                }
            },

            // --- DRAG AND DROP ---

            onDragStart(event, task) {
                this.draggedTaskId = task.id
                event.dataTransfer.effectAllowed = 'move'
                event.dataTransfer.setData('text/plain', task.id)
            },

            onDragEnd() {
                this.draggedTaskId = null
                this.dragOverColumn = null
            },

            onDragOverCol(colKey) {
                this.dragOverColumn = colKey
            },

            onDragLeaveCol(colKey) {
                if (this.dragOverColumn === colKey) {
                    this.dragOverColumn = null
                }
            },

            async onDropCol(colKey) {
                const taskId = this.draggedTaskId
                this.dragOverColumn = null
                this.draggedTaskId = null

                if (!taskId) return
                const task = this.todos.find((t) => t.id === taskId)
                if (!task || task.status === colKey) return

                await this.changeTaskStatus(task, colKey)
            },

            async changeTaskStatus(task, newStatus) {
                const prevStatus = task.status
                task.status = newStatus
                task.subtasks = normalizeSubtasks(task.subtasks)

                let subtasksChanged = false
                // When moving to completed stage, mark all subtasks as completed
                if (
                    newStatus === this.completedStageKey &&
                    task.subtasks.length > 0
                ) {
                    task.subtasks.forEach((s) => {
                        if (!s.completed) {
                            s.completed = true
                            subtasksChanged = true
                        }
                    })
                } else if (
                    prevStatus === this.completedStageKey &&
                    newStatus === this.initialStageKey &&
                    task.subtasks.length > 0
                ) {
                    // When moving back to initial stage (To Do), mark subtasks as incomplete
                    task.subtasks.forEach((s) => {
                        if (s.completed) {
                            s.completed = false
                            subtasksChanged = true
                        }
                    })
                }

                this.markLocalAction('update', task.id)
                this.broadcastLocal('TODO_SOCKET_EVENT', 'update', task)

                try {
                    if (this.pb) {
                        const payload = {
                            status: newStatus,
                            user: this.userId,
                        }
                        if (subtasksChanged) {
                            payload.subtasks = task.subtasks
                        }
                        await this.pb
                            .collection('todos')
                            .update(task.id, payload)
                    }
                } catch (err) {
                    console.error('Failed to update task status:', err)
                    task.status = prevStatus
                    this.showToast(
                        'Failed to move task: ' + (err.message || 'Error'),
                        'error'
                    )
                }
            },

            canMoveLeft(status) {
                const sortedKeys = this.sortedStages.map((s) => s.key)
                return sortedKeys.indexOf(status) > 0
            },

            canMoveRight(status) {
                const sortedKeys = this.sortedStages.map((s) => s.key)
                const idx = sortedKeys.indexOf(status)
                return idx >= 0 && idx < sortedKeys.length - 1
            },

            async moveTaskStep(task, direction) {
                const sortedKeys = this.sortedStages.map((s) => s.key)
                const currentIndex = sortedKeys.indexOf(
                    task.status || sortedKeys[0] || 'todo'
                )
                const nextIndex = currentIndex + direction
                if (nextIndex >= 0 && nextIndex < sortedKeys.length) {
                    await this.changeTaskStatus(task, sortedKeys[nextIndex])
                }
            },

            // --- TASK MODAL & CRUD ---

            openTaskModal(task = null, defaultCol = null) {
                const fallbackCol = this.stages.length
                    ? this.stages[0].key
                    : 'todo'
                if (task) {
                    this.taskForm = {
                        id: task.id,
                        title: task.title || '',
                        description: task.description || '',
                        status: task.status || fallbackCol,
                        priority: task.priority || 'medium',
                        due_date: task.due_date || '',
                        tags: task.tags || '',
                        subtasks: normalizeSubtasks(task.subtasks),
                    }
                } else {
                    this.taskForm = {
                        id: '',
                        title: '',
                        description: '',
                        status: defaultCol || fallbackCol,
                        priority: 'medium',
                        due_date: '',
                        tags: '',
                        subtasks: [],
                    }
                }
                this.newSubtaskTitle = ''
                this.modalOpen = true
            },

            closeTaskModal() {
                this.modalOpen = false
                this.newSubtaskTitle = ''
                this.taskForm = {
                    id: '',
                    title: '',
                    description: '',
                    status: 'todo',
                    priority: 'medium',
                    due_date: '',
                    tags: '',
                    subtasks: [],
                }
            },

            async saveTask() {
                if (!this.taskForm.title.trim()) {
                    this.showToast('Please enter a task title', 'warning')
                    return
                }

                this.saving = true
                const cleanSubtasks = normalizeSubtasks(this.taskForm.subtasks)
                const payload = {
                    title: this.taskForm.title.trim(),
                    description: this.taskForm.description || '',
                    status:
                        this.taskForm.status || this.stages[0]?.key || 'todo',
                    priority: this.taskForm.priority || 'medium',
                    due_date: this.taskForm.due_date || '',
                    tags: this.taskForm.tags || '',
                    subtasks: cleanSubtasks,
                    user: this.userId,
                }

                try {
                    if (this.taskForm.id) {
                        this.markLocalAction('update', this.taskForm.id)
                        const updated = await this.pb
                            .collection('todos')
                            .update(this.taskForm.id, payload)
                        const cleanUpdated = {
                            ...updated,
                            subtasks: normalizeSubtasks(
                                updated.subtasks || cleanSubtasks
                            ),
                        }
                        const idx = this.todos.findIndex(
                            (t) => t.id === this.taskForm.id
                        )
                        if (idx !== -1) {
                            this.todos.splice(idx, 1, {
                                ...this.todos[idx],
                                ...cleanUpdated,
                            })
                        }
                        this.broadcastLocal(
                            'TODO_SOCKET_EVENT',
                            'update',
                            cleanUpdated
                        )
                        this.showToast('Task updated', 'success', 2000)
                    } else {
                        payload.order = this.getCardsByStatus(
                            payload.status
                        ).length
                        const created = await this.pb
                            .collection('todos')
                            .create(payload)
                        this.markLocalAction('create', created.id)
                        const cleanCreated = {
                            ...created,
                            subtasks: normalizeSubtasks(
                                created.subtasks || cleanSubtasks
                            ),
                        }
                        this.todos.push(cleanCreated)
                        this.broadcastLocal(
                            'TODO_SOCKET_EVENT',
                            'create',
                            cleanCreated
                        )
                        this.showToast('Task created', 'success', 2000)
                    }
                    this.closeTaskModal()
                } catch (err) {
                    console.error('Failed to save task:', err)
                    this.showToast(
                        'Error saving task: ' +
                            (err.message || 'Unknown error'),
                        'error'
                    )
                } finally {
                    this.saving = false
                }
            },

            async deleteTask(taskId) {
                if (!confirm('Are you sure you want to delete this task?'))
                    return

                try {
                    this.markLocalAction('delete', taskId)
                    await this.pb.collection('todos').delete(taskId)
                    this.todos = this.todos.filter((t) => t.id !== taskId)
                    this.broadcastLocal('TODO_SOCKET_EVENT', 'delete', {
                        id: taskId,
                    })
                    this.closeTaskModal()
                    this.showToast('Task deleted', 'info', 2000)
                } catch (err) {
                    console.error('Failed to delete task:', err)
                    this.showToast(
                        'Failed to delete task: ' + (err.message || 'Error'),
                        'error'
                    )
                }
            },

            async clearCompletedTasks() {
                const doneTasks = this.getCardsByStatus(this.completedStageKey)
                if (!doneTasks.length) return
                if (
                    !confirm(`Clear all ${doneTasks.length} completed task(s)?`)
                )
                    return

                try {
                    for (const task of doneTasks) {
                        this.markLocalAction('delete', task.id)
                        await this.pb.collection('todos').delete(task.id)
                        this.broadcastLocal('TODO_SOCKET_EVENT', 'delete', {
                            id: task.id,
                        })
                    }
                    this.todos = this.todos.filter(
                        (t) => t.status !== this.completedStageKey
                    )
                    this.showToast(
                        `Cleared ${doneTasks.length} completed tasks`,
                        'success',
                        2000
                    )
                } catch (err) {
                    console.error('Failed to clear completed tasks:', err)
                    this.showToast(
                        'Error clearing tasks: ' + err.message,
                        'error'
                    )
                }
            },

            showToast() {},
            removeToast() {},
            toastAlertClass() {
                return ''
            },
        }

        const wrapHelpers = global.withKanbanHelpers || ((obj) => obj)
        const wrapSync = global.withKanbanSync || ((obj) => obj)
        const wrapStages = global.withKanbanStages || ((obj) => obj)
        return wrapStages(wrapSync(wrapHelpers(baseComponent)))
    }

    global.kanbanApp = kanbanApp
})(window)
