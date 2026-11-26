/**
 * @file PocketBase data-access and mapping repository for Kanban todos and stages.
 * @module kanban-repository
 */

const { TABLES } = require(__hooks + '/lib/constants.js');

const DEFAULT_STAGES = [
    {
        id: 'default_todo',
        name: 'To Do',
        key: 'todo',
        color: 'primary',
        order: 0
    },
    {
        id: 'default_in_progress',
        name: 'In Progress',
        key: 'in_progress',
        color: 'warning',
        order: 1
    },
    {
        id: 'default_review',
        name: 'In Review',
        key: 'review',
        color: 'info',
        order: 2
    },
    {
        id: 'default_done',
        name: 'Done',
        key: 'done',
        color: 'success',
        order: 3
    }
];

/**
 * Safely parses and normalizes a todo record's subtasks JSON string.
 * @param {any} record
 * @returns {Array<{id: string, title: string, completed: boolean}>}
 */
function extractSubtasks(record) {
    try {
        const raw = record.getString('subtasks');
        if (!raw || typeof raw !== 'string' || !raw.trim()) {
            return [];
        }
        let parsed = JSON.parse(raw);
        if (typeof parsed === 'string') {
            try {
                parsed = JSON.parse(parsed);
            } catch (_) {}
        }
        if (!Array.isArray(parsed)) {
            return [];
        }
        return parsed
            .filter(
                (item) =>
                    item &&
                    typeof item === 'object' &&
                    typeof item.title === 'string' &&
                    item.title.trim() !== ''
            )
            .map((item, idx) => ({
                id: String(item.id || 'st_' + (idx + 1)),
                title: String(item.title).trim(),
                completed: Boolean(item.completed)
            }));
    } catch (e) {
        return [];
    }
}

/**
 * Fetches and maps a user's Kanban todo records.
 * @param {string} userId
 * @returns {Array<object>}
 */
function getUserTodos(userId) {
    try {
        const records = $app.findRecordsByFilter(
            TABLES.TODOS,
            'user = {:user}',
            'order, created',
            500,
            0,
            { user: userId }
        );
        return (records || []).map((r) => ({
            id: r.id,
            title: r.getString('title'),
            description: r.getString('description'),
            status: r.getString('status') || 'todo',
            priority: r.getString('priority') || 'medium',
            order: r.getInt('order') || 0,
            due_date: r.getString('due_date'),
            tags: r.getString('tags'),
            subtasks: extractSubtasks(r),
            user: r.getString('user'),
            created: r.getString('created'),
            updated: r.getString('updated')
        }));
    } catch (e) {
        console.error('[kanban-repository.js] Failed to fetch todos:', e);
        return [];
    }
}

/**
 * Fetches and maps a user's custom Kanban stages, falling back to DEFAULT_STAGES.
 * @param {string} userId
 * @returns {Array<object>}
 */
function getUserKanbanStages(userId) {
    try {
        const stageRecords = $app.findRecordsByFilter(
            TABLES.KANBAN_STAGES,
            'user = {:user}',
            'order, created',
            100,
            0,
            { user: userId }
        );
        const stages = (stageRecords || []).map((s) => ({
            id: s.id,
            name: s.getString('name'),
            key: s.getString('key'),
            color: s.getString('color') || 'primary',
            order: s.getInt('order') || 0,
            user: s.getString('user')
        }));
        return stages.length > 0 ? stages : DEFAULT_STAGES;
    } catch (e) {
        console.error('[kanban-repository.js] Failed to fetch stages:', e);
        return DEFAULT_STAGES;
    }
}

module.exports = {
    DEFAULT_STAGES,
    extractSubtasks,
    getUserTodos,
    getUserKanbanStages
};
