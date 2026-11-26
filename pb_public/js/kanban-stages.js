/**
 * Stage customization and starter task seeding mixin for Kanban Board.
 */
;(function (global) {
    'use strict'

    function slugify(name) {
        return (
            name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '_')
                .replace(/^_+|_+$/g, '') || 'stage_' + Date.now()
        )
    }

    global.withKanbanStages = function withKanbanStages(target) {
        return Object.assign(target, {
            openStagesModal() {
                this.stagesForm = JSON.parse(JSON.stringify(this.sortedStages))
                this.newStageName = ''
                this.stagesModalOpen = true
            },

            closeStagesModal() {
                this.stagesModalOpen = false
                this.newStageName = ''
            },

            addNewStage() {
                if (!this.newStageName.trim()) return
                const name = this.newStageName.trim()
                const key = slugify(name)
                const colorOptions = [
                    'primary',
                    'warning',
                    'info',
                    'success',
                    'secondary',
                    'accent',
                    'error',
                ]
                const color =
                    colorOptions[this.stagesForm.length % colorOptions.length]

                this.stagesForm.push({
                    id: '',
                    name: name,
                    key: key,
                    color: color,
                    order: this.stagesForm.length,
                })
                this.newStageName = ''
            },

            deleteStage(index) {
                if (this.stagesForm.length <= 1) {
                    this.showToast('At least one stage is required', 'warning')
                    return
                }
                const stageToDelete = this.stagesForm[index]
                const affectedTasks = this.getCardsByStatus(stageToDelete.key)
                if (affectedTasks.length > 0) {
                    if (
                        !confirm(
                            `This stage contains ${affectedTasks.length} task(s). They will be moved to the first stage. Continue?`
                        )
                    ) {
                        return
                    }
                }
                this.stagesForm.splice(index, 1)
                this.stagesForm.forEach((s, idx) => (s.order = idx))
            },

            moveStageOrder(index, direction) {
                const targetIdx = index + direction
                if (targetIdx < 0 || targetIdx >= this.stagesForm.length) {
                    return
                }
                const temp = this.stagesForm[index]
                this.stagesForm[index] = this.stagesForm[targetIdx]
                this.stagesForm[targetIdx] = temp
                this.stagesForm.forEach((s, idx) => (s.order = idx))
            },

            resetToDefaultStages() {
                if (
                    !confirm(
                        'Reset stages to default (To Do, In Progress, In Review, Done)?'
                    )
                ) {
                    return
                }
                const fallback = this.defaultStages || []
                this.stagesForm = JSON.parse(JSON.stringify(fallback))
            },

            async saveAllStages() {
                this.savingStages = true
                try {
                    this.stagesForm.forEach((s, idx) => (s.order = idx))

                    const existingStageIds = this.stages
                        .filter((s) => s.id && !s.id.startsWith('default_'))
                        .map((s) => s.id)
                    const keptStageIds = this.stagesForm
                        .filter((s) => s.id)
                        .map((s) => s.id)
                    const deletedIds = existingStageIds.filter(
                        (id) => !keptStageIds.includes(id)
                    )

                    for (const id of deletedIds) {
                        try {
                            this.markLocalAction('delete', id)
                            await this.pb.collection('kanban_stages').delete(id)
                            this.broadcastLocal(
                                'STAGE_SOCKET_EVENT',
                                'delete',
                                { id }
                            )
                        } catch (e) {}
                    }

                    const remainingKeys = this.stagesForm.map((s) => s.key)
                    const firstKey = remainingKeys[0] || 'todo'
                    for (const t of this.todos) {
                        if (!remainingKeys.includes(t.status)) {
                            t.status = firstKey
                            try {
                                this.markLocalAction('update', t.id)
                                await this.pb.collection('todos').update(t.id, {
                                    status: firstKey,
                                    user: this.userId,
                                })
                                this.broadcastLocal(
                                    'TODO_SOCKET_EVENT',
                                    'update',
                                    t
                                )
                            } catch (e) {}
                        }
                    }

                    const savedStages = []
                    for (const st of this.stagesForm) {
                        const payload = {
                            name: st.name.trim(),
                            key: st.key,
                            color: st.color || 'primary',
                            order: st.order,
                            user: this.userId,
                        }

                        if (st.id && !st.id.startsWith('default_')) {
                            this.markLocalAction('update', st.id)
                            const updated = await this.pb
                                .collection('kanban_stages')
                                .update(st.id, payload)
                            savedStages.push(updated)
                            this.broadcastLocal(
                                'STAGE_SOCKET_EVENT',
                                'update',
                                updated
                            )
                        } else {
                            const created = await this.pb
                                .collection('kanban_stages')
                                .create(payload)
                            this.markLocalAction('create', created.id)
                            savedStages.push(created)
                            this.broadcastLocal(
                                'STAGE_SOCKET_EVENT',
                                'create',
                                created
                            )
                        }
                    }

                    this.stages = savedStages
                    this.closeStagesModal()
                    this.showToast('Stages saved and synced!', 'success', 2000)
                } catch (err) {
                    console.error('Failed to save stages:', err)
                    this.showToast(
                        'Error saving stages: ' + (err.message || 'Error'),
                        'error'
                    )
                } finally {
                    this.savingStages = false
                }
            },

            async seedStarterTasks() {
                this.seeding = true
                const sampleTasks = [
                    {
                        title: 'Explore Flame Dashboard & Bookmarks',
                        description:
                            'Organize applications, custom categories, and bookmark URLs for quick startpage access.',
                        status: 'done',
                        priority: 'low',
                        tags: 'setup, flame',
                        order: 0,
                        subtasks: [
                            {
                                id: 'st_1',
                                title: 'Check dashboard categories grid',
                                completed: true,
                            },
                            {
                                id: 'st_2',
                                title: 'Customize colors in Settings manager',
                                completed: true,
                            },
                        ],
                    },
                    {
                        title: 'Test Live Sockets & Subtasks',
                        description:
                            'Open a second browser tab or window. Toggle subtasks or drag cards to watch both boards update live instantaneously!',
                        status: 'in_progress',
                        priority: 'urgent',
                        tags: 'realtime, sockets',
                        order: 0,
                        subtasks: [
                            {
                                id: 'st_3',
                                title: 'Open this page in another browser window',
                                completed: false,
                            },
                            {
                                id: 'st_4',
                                title: 'Toggle a subtask checkbox to test live socket update',
                                completed: false,
                            },
                            {
                                id: 'st_5',
                                title: 'Drag card across custom stages',
                                completed: false,
                            },
                        ],
                    },
                    {
                        title: 'Configure Weather & Theme Settings',
                        description:
                            'Adjust accent colors, light/dark modes, and weather coordinates in the Settings manager.',
                        status: 'in_progress',
                        priority: 'medium',
                        tags: 'theme, settings',
                        order: 1,
                        subtasks: [
                            {
                                id: 'st_6',
                                title: 'Set latitude and longitude in settings',
                                completed: false,
                            },
                            {
                                id: 'st_7',
                                title: 'Pick temperature unit (Celsius or Fahrenheit)',
                                completed: true,
                            },
                        ],
                    },
                    {
                        title: 'Connect Immich Photo Slideshow',
                        description:
                            'Add your Immich server URL, API key, and album ID in settings for custom background slideshows.',
                        status: 'review',
                        priority: 'medium',
                        tags: 'immich, integrations',
                        order: 0,
                        subtasks: [
                            {
                                id: 'st_8',
                                title: 'Obtain API key from Immich web UI',
                                completed: false,
                            },
                            {
                                id: 'st_9',
                                title: 'Verify album ID permissions',
                                completed: false,
                            },
                        ],
                    },
                    {
                        title: 'Set up Automated Backup Schedule',
                        description:
                            'Export and backup PocketBase SQLite database pb_data periodically.',
                        status: 'todo',
                        priority: 'high',
                        tags: 'devops, backup',
                        order: 0,
                        subtasks: [
                            {
                                id: 'st_10',
                                title: 'Create backup cron script',
                                completed: false,
                            },
                            {
                                id: 'st_11',
                                title: 'Verify SQLite snapshot integrity',
                                completed: false,
                            },
                        ],
                    },
                ]

                const normalize =
                    typeof this.normalizeSubtasks === 'function'
                        ? this.normalizeSubtasks
                        : (val) => (Array.isArray(val) ? val : [])

                try {
                    for (const t of sampleTasks) {
                        const created = await this.pb
                            .collection('todos')
                            .create({
                                ...t,
                                user: this.userId,
                            })
                        this.markLocalAction('create', created.id)
                        const cleanCreated = {
                            ...created,
                            subtasks: normalize(created.subtasks || t.subtasks),
                        }
                        this.todos.push(cleanCreated)
                        this.broadcastLocal(
                            'TODO_SOCKET_EVENT',
                            'create',
                            cleanCreated
                        )
                    }
                    this.showToast(
                        'Loaded starter tasks with subtasks!',
                        'success',
                        2500
                    )
                } catch (err) {
                    console.error('Error seeding tasks:', err)
                    this.showToast(
                        'Failed to seed tasks: ' + err.message,
                        'error'
                    )
                } finally {
                    this.seeding = false
                }
            },
        })
    }
})(window)
