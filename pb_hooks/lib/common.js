/**
 * @file Common utility functions and constants for PocketBase hooks.
 * @module common
 */

const TABLES = {
    USERS: 'users'
};

const COLS = {
    ID: 'id',
    NAME: 'name',
    USERNAME: 'username',
    AVATAR: 'avatar',
    SHORTHAND: 'shortHand'
};

const DEFAULT_FLAME_SETTINGS = {
    id: 'defaultsettings',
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

/**
 * Load (and optionally create) a user's flame_settings record with defaults.
 * @param {any} user - Authenticated user record
 * @param {{ createIfMissing?: boolean }} [options]
 * @returns {object} Normalized flame_settings object
 */
function getUserFlameSettings(user, options = {}) {
    const defaults = { ...DEFAULT_FLAME_SETTINGS };
    if (!user) return defaults;

    try {
        const records = $app.findRecordsByFilter('flame_settings', 'user = {:user}', '', 1, 0, { user: user.id });
        let record = records && records.length ? records[0] : null;

        if (!record && options.createIfMissing) {
            const collection = $app.findCollectionByNameOrId('flame_settings');
            record = new Record(collection);
            record.set('user', user.id);
            record.set('color_primary', defaults.color_primary);
            record.set('color_accent', defaults.color_accent);
            record.set('color_background', defaults.color_background);
            record.set('color_primary_light', defaults.color_primary_light);
            record.set('color_accent_light', defaults.color_accent_light);
            record.set('color_background_light', defaults.color_background_light);
            record.set('weather_lat', defaults.weather_lat);
            record.set('weather_lon', defaults.weather_lon);
            record.set('weather_unit', defaults.weather_unit);
            record.set('search_engine', defaults.search_engine);
            record.set('google_auth_max_age', defaults.google_auth_max_age);
            record.set('hide_applications', defaults.hide_applications);
            record.set('hide_bookmarks', defaults.hide_bookmarks);
            $app.save(record);
        }

        if (record) {
            return {
                id: record.id,
                user: record.getString('user') || user.id,
                color_primary: record.getString('color_primary') || defaults.color_primary,
                color_accent: record.getString('color_accent') || defaults.color_accent,
                color_background: record.getString('color_background') || defaults.color_background,
                color_primary_light: record.getString('color_primary_light') || defaults.color_primary_light,
                color_accent_light: record.getString('color_accent_light') || defaults.color_accent_light,
                color_background_light: record.getString('color_background_light') || defaults.color_background_light,
                weather_lat: record.getString('weather_lat') || defaults.weather_lat,
                weather_lon: record.getString('weather_lon') || defaults.weather_lon,
                weather_unit: record.getString('weather_unit') || defaults.weather_unit,
                search_engine: record.getString('search_engine') || defaults.search_engine,
                google_auth_max_age: record.getInt('google_auth_max_age') || defaults.google_auth_max_age,
                hide_applications: record.getBool('hide_applications'),
                hide_bookmarks: record.getBool('hide_bookmarks')
            };
        }
    } catch (e) {
        console.error('[common.js] Failed to load flame_settings:', e);
    }

    return defaults;
}

/**
 * Fetch startpage dashboard data (settings, applications, categories, bookmarksByCategory) for a user.
 * @param {any} user - Authenticated user record
 * @param {object} [existingSettings] - Optional preloaded settings from middleware
 * @returns {object} Startpage data payload
 */
function getStartpageData(user, existingSettings = null) {
    const userFilter = 'user = {:user}';
    const filterParams = { user: user.id };
    const settings =
        existingSettings && existingSettings.id && existingSettings.id !== 'defaultsettings'
            ? existingSettings
            : getUserFlameSettings(user, { createIfMissing: true });

    let applications = [];
    try {
        const appRecords = $app.findRecordsByFilter('applications', userFilter, 'order, name', 200, 0, filterParams);
        applications = appRecords.map(app => ({
            id: app.id,
            name: app.getString('name'),
            url: app.getString('url'),
            icon: app.getString('icon'),
            description: app.getString('description'),
            order: app.getInt('order'),
            hidden: app.getBool('hidden')
        }));
    } catch (e) {
        console.error('Failed to fetch applications:', e);
    }

    let categories = [];
    let bookmarksByCategory = [];
    try {
        const catRecords = $app.findRecordsByFilter('bookmark_categories', userFilter, 'order, name', 100, 0, filterParams);
        categories = catRecords.map(cat => ({
            id: cat.id,
            name: cat.getString('name'),
            order: cat.getInt('order'),
            hidden: cat.getBool('hidden')
        }));

        let bookmarks = [];
        try {
            bookmarks = $app.findRecordsByFilter('bookmarks', userFilter, 'order, name', 1000, 0, filterParams);
        } catch (err) {
            console.error('Failed to fetch bookmarks for user:', err);
        }

        bookmarksByCategory = categories.map(cat => {
            const catBookmarks = (bookmarks || []).filter(b => b.getString('category') === cat.id);
            return {
                id: cat.id,
                name: cat.name,
                order: cat.order,
                hidden: cat.hidden,
                bookmarks: catBookmarks.map(b => ({
                    id: b.id,
                    name: b.getString('name'),
                    url: b.getString('url'),
                    icon: b.getString('icon'),
                    order: b.getInt('order'),
                    hidden: b.getBool('hidden')
                }))
            };
        });
    } catch (e) {
        console.error('Failed to fetch bookmarks:', e);
    }

    return {
        isHome: true,
        settings,
        applications,
        categories,
        bookmarksByCategory
    };
}

module.exports = {
    TABLES,
    COLS,
    DEFAULT_FLAME_SETTINGS,
    getUserFlameSettings,
    getStartpageData,

    /**
     * Format a date string or Date object to a human-readable format.
     * @param {string|Date|null} date - The date to format
     * @returns {string} Formatted date string (e.g., "Jan 01, 2024") or '-' if invalid
     */
    formatDateTime: function (date) {
        if (!date) return '-'
        const d = new Date(date)
        if (isNaN(d.getTime())) return '-'
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
        const month = months[d.getMonth()]
        const day = d.getDate().toString().padStart(2, '0')
        const year = d.getFullYear()
        return `${month} ${day}, ${year}`
    },

    /**
     * Helper to get param from various context locations
     * @param {object} context - The pb_hooks context object
     * @param {string} key - The parameter key
     * @returns {string|null} The parameter value or null
     */
    getParam: function (context, key) {
        if (context.params && context.params[key]) return context.params[key]
        if (context.query && context.query[key]) return context.query[key]
        if (typeof context.queryParam === 'function') return context.queryParam(key)
        return null
    },

    /**
     * Helper to safely extract form data from a PocketBase context.
     * @param {object} context - The pb_hooks context object (request/response)
     * @returns {object} Simple key-value object of the form data
     */
    parseFormData: function (context) {
        let data = {}
        try {
            if (typeof context.formData === 'function') {
                return context.formData()
            }
            if (typeof context.body === 'function') {
                const body = context.body()
                if (body) return body
            }
        } catch (e) {
            console.error('[common.js] Error parsing form data:', e)
        }
        return data
    },

    /**
     * Initialize PocketBase client and get authenticated user.
     * @param {object} context - The pb_hooks context object
     * @returns {{client: any, user: any}} Object containing the initialized client and user model (or null)
     */
    init: function (context) {
        const request = context && context.request ? context.request : {}
        const user = request.auth || null
        const client = typeof context?.pb === 'function' ? context.pb({ request }) : null
        return { client, user }
    }
}
