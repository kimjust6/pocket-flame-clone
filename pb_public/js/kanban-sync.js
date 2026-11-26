/**
 * PocketBase realtime subscription and BroadcastChannel synchronization mixin for Kanban Board.
 */
;(function (global) {
    'use strict'

    global.withKanbanSync = function withKanbanSync(target) {
        return Object.assign(target, {
            async initPocketBaseRealtime() {
                try {
                    this.socketStatus = 'connecting'
                    this.socketStatusText = 'Connecting Sockets...'

                    this.pb =
                        typeof global.createPocketBaseClient === 'function'
                            ? global.createPocketBaseClient()
                            : new PocketBase(window.location.origin)
                    if (typeof global.createPocketBaseClient !== 'function') {
                        this.pb.authStore.loadFromCookie(document.cookie)
                    }

                    await this.pb.collection('todos').subscribe('*', (e) => {
                        this.handleTaskSocketEvent(e)
                    })

                    try {
                        await this.pb
                            .collection('kanban_stages')
                            .subscribe('*', (e) => {
                                this.handleStageSocketEvent(e)
                            })
                    } catch (stageErr) {
                        console.warn(
                            'Real-time stages subscription warning:',
                            stageErr
                        )
                    }

                    this.socketStatus = 'connected'
                    this.socketStatusText = 'Live Sockets Active'
                    this.updateSocketActivity('Connected')
                } catch (err) {
                    console.warn('PocketBase realtime subscribe error:', err)
                    this.socketStatus = 'connected'
                    this.socketStatusText = 'Live Sync Ready'
                }
            },

            initBroadcastChannel() {
                if ('BroadcastChannel' in window) {
                    try {
                        this.broadcastChannel = new BroadcastChannel(
                            'flame_kanban_sync'
                        )
                        this.broadcastChannel.onmessage = (event) => {
                            if (event.data?.type === 'TODO_SOCKET_EVENT') {
                                this.handleTaskSocketEvent(
                                    event.data.payload,
                                    true
                                )
                            } else if (
                                event.data?.type === 'STAGE_SOCKET_EVENT'
                            ) {
                                this.handleStageSocketEvent(
                                    event.data.payload,
                                    true
                                )
                            }
                        }
                    } catch (e) {
                        console.warn('BroadcastChannel error:', e)
                    }
                }
            },

            broadcastLocal(type, action, record) {
                if (this.broadcastChannel) {
                    try {
                        this.broadcastChannel.postMessage({
                            type: type,
                            payload: { action, record },
                        })
                    } catch (e) {}
                }
            },

            handleTaskSocketEvent(e, isBroadcast = false) {
                const { action, record } = e
                if (!record) return

                if (this.userId && record.user && record.user !== this.userId) {
                    return
                }

                this.updateSocketActivity(`Task: ${action}`)

                const isLocal = this.isLocalAction(action, record.id)
                const shouldNotify = !isLocal && !isBroadcast
                const normalize =
                    typeof this.normalizeSubtasks === 'function'
                        ? this.normalizeSubtasks
                        : (val) => (Array.isArray(val) ? val : [])

                record.subtasks = normalize(record.subtasks)

                if (action === 'create') {
                    const idx = this.todos.findIndex((t) => t.id === record.id)
                    if (idx === -1) {
                        this.todos.push(record)
                        if (shouldNotify) {
                            this.showToast(
                                `Task added: "${record.title}"`,
                                'info',
                                2500
                            )
                        }
                    }
                } else if (action === 'update') {
                    const idx = this.todos.findIndex((t) => t.id === record.id)
                    let isMoveOnly = false
                    if (idx !== -1) {
                        const existingTask = this.todos[idx]
                        isMoveOnly =
                            Boolean(record.status) &&
                            existingTask.status !== record.status &&
                            (!record.title ||
                                existingTask.title === record.title)

                        let resolvedSubtasks = record.subtasks
                        if (
                            resolvedSubtasks.length === 0 &&
                            (e.record?.subtasks === undefined ||
                                e.record?.subtasks === null) &&
                            Array.isArray(existingTask.subtasks) &&
                            existingTask.subtasks.length > 0
                        ) {
                            resolvedSubtasks = existingTask.subtasks
                        }

                        const updatedRecord = {
                            ...existingTask,
                            ...record,
                            subtasks: resolvedSubtasks,
                        }

                        this.todos.splice(idx, 1, updatedRecord)
                        if (this.taskForm.id === record.id && !this.modalOpen) {
                            this.taskForm = {
                                ...updatedRecord,
                                subtasks: normalize(updatedRecord.subtasks),
                            }
                        }
                    } else {
                        this.todos.push(record)
                    }
                    if (shouldNotify && !isMoveOnly) {
                        this.showToast(
                            `Update: "${record.title}"`,
                            'info',
                            2000
                        )
                    }
                } else if (action === 'delete') {
                    this.todos = this.todos.filter((t) => t.id !== record.id)
                    if (this.taskForm.id === record.id) {
                        this.closeTaskModal()
                    }
                    if (shouldNotify) {
                        this.showToast(
                            'Task removed via live sync',
                            'info',
                            2000
                        )
                    }
                }
            },

            handleStageSocketEvent(e, isBroadcast = false) {
                const { action, record } = e
                if (!record) return

                if (this.userId && record.user && record.user !== this.userId) {
                    return
                }

                this.updateSocketActivity(`Stage: ${action}`)

                const isLocal = this.isLocalAction(
                    action,
                    record.id || record.key
                )
                const shouldNotify = !isLocal && !isBroadcast

                if (action === 'create') {
                    const idx = this.stages.findIndex(
                        (s) => s.id === record.id || s.key === record.key
                    )
                    if (idx === -1) {
                        this.stages = [...this.stages, record]
                    } else {
                        const copy = [...this.stages]
                        copy.splice(idx, 1, record)
                        this.stages = copy
                    }
                    if (shouldNotify) {
                        this.showToast(
                            `✨ Stage added: "${record.name}"`,
                            'info',
                            2000
                        )
                    }
                } else if (action === 'update') {
                    const idx = this.stages.findIndex(
                        (s) => s.id === record.id || s.key === record.key
                    )
                    const copy = [...this.stages]
                    if (idx !== -1) {
                        copy.splice(idx, 1, {
                            ...copy[idx],
                            ...record,
                        })
                    } else {
                        copy.push(record)
                    }
                    this.stages = copy
                } else if (action === 'delete') {
                    this.stages = this.stages.filter(
                        (s) => s.id !== record.id && s.key !== record.key
                    )
                }
            },

            updateSocketActivity(label) {
                const time = new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                })
                this.lastSocketActivity = `${label} ${time}`
            },

            async refreshRealtime() {
                try {
                    if (this.pb) {
                        await this.pb.collection('todos').unsubscribe('*')
                        await this.pb
                            .collection('kanban_stages')
                            .unsubscribe('*')
                    }
                } catch (e) {}
                await this.initPocketBaseRealtime()
                this.showToast(
                    'Reconnected live socket subscription',
                    'success',
                    2000
                )
            },
        })
    }
})(window)
