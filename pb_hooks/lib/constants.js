/**
 * @file Centralized PocketBase collection and column constants.
 * @module constants
 */

const TABLES = {
    USERS: 'users',
    FLAME_SETTINGS: 'flame_settings',
    APPLICATIONS: 'applications',
    BOOKMARK_CATEGORIES: 'bookmark_categories',
    BOOKMARKS: 'bookmarks',
    TODOS: 'todos',
    KANBAN_STAGES: 'kanban_stages'
};

const COLS = {
    ID: 'id',
    NAME: 'name',
    USERNAME: 'username',
    AVATAR: 'avatar',
    SHORTHAND: 'shortHand'
};

module.exports = {
    TABLES,
    COLS
};
