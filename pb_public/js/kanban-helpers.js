/**
 * Pure presentation, badge, and date formatting helpers for Kanban Board.
 */
;(function (global) {
    'use strict'

    const STAGE_COLOR_MAP = {
        primary: {
            dot: 'bg-primary',
            badge: 'badge-primary badge-outline',
            card: 'border-primary/30 bg-primary/5',
            text: 'text-primary',
            subtext: 'text-primary/60',
        },
        warning: {
            dot: 'bg-warning',
            badge: 'badge-warning badge-outline',
            card: 'border-warning/30 bg-warning/5',
            text: 'text-warning',
            subtext: 'text-warning/60',
        },
        info: {
            dot: 'bg-info',
            badge: 'badge-info badge-outline',
            card: 'border-info/30 bg-info/5',
            text: 'text-info',
            subtext: 'text-info/60',
        },
        success: {
            dot: 'bg-success',
            badge: 'badge-success badge-outline',
            card: 'border-success/30 bg-success/5',
            text: 'text-success',
            subtext: 'text-success/60',
        },
        secondary: {
            dot: 'bg-secondary',
            badge: 'badge-secondary badge-outline',
            card: 'border-secondary/30 bg-secondary/5',
            text: 'text-secondary',
            subtext: 'text-secondary/60',
        },
        accent: {
            dot: 'bg-accent',
            badge: 'badge-accent badge-outline',
            card: 'border-accent/30 bg-accent/5',
            text: 'text-accent',
            subtext: 'text-accent/60',
        },
        error: {
            dot: 'bg-error',
            badge: 'badge-error badge-outline',
            card: 'border-error/30 bg-error/5',
            text: 'text-error',
            subtext: 'text-error/60',
        },
    }

    const PRIORITY_MAP = {
        urgent: {
            label: '🔥 Urgent',
            badge: 'bg-error/15 text-error border border-error/30',
        },
        high: {
            label: '⚠️ High',
            badge: 'bg-warning/15 text-warning border border-warning/30',
        },
        medium: {
            label: '🔷 Medium',
            badge: 'bg-info/15 text-info border border-info/30',
        },
        low: {
            label: '🟢 Low',
            badge: 'bg-success/15 text-success border border-success/30',
        },
    }

    global.withKanbanHelpers = function withKanbanHelpers(target) {
        return Object.assign(target, {
            parseTags(tagsStr) {
                if (!tagsStr) return []
                return tagsStr
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
            },

            priorityLabel(priority) {
                return PRIORITY_MAP[priority]?.label || 'Medium'
            },

            priorityBadgeClass(priority) {
                return (
                    PRIORITY_MAP[priority]?.badge || PRIORITY_MAP.medium.badge
                )
            },

            colorDotClass(color) {
                return (
                    STAGE_COLOR_MAP[color]?.dot || STAGE_COLOR_MAP.primary.dot
                )
            },

            badgeColorClass(color) {
                return (
                    STAGE_COLOR_MAP[color]?.badge ||
                    STAGE_COLOR_MAP.primary.badge
                )
            },

            stageCardClass(color) {
                return (
                    STAGE_COLOR_MAP[color]?.card || STAGE_COLOR_MAP.primary.card
                )
            },

            stageTextClass(color) {
                return (
                    STAGE_COLOR_MAP[color]?.text || STAGE_COLOR_MAP.primary.text
                )
            },

            stageSubtextClass(color) {
                return (
                    STAGE_COLOR_MAP[color]?.subtext ||
                    STAGE_COLOR_MAP.primary.subtext
                )
            },

            formatDate(dateStr) {
                if (!dateStr) return ''
                try {
                    const d = new Date(dateStr + 'T00:00:00')
                    return d.toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                    })
                } catch (e) {
                    return dateStr
                }
            },

            isOverdue(dateStr) {
                if (!dateStr) return false
                try {
                    const due = new Date(dateStr + 'T23:59:59')
                    return due < new Date()
                } catch (e) {
                    return false
                }
            },
        })
    }
})(window)
