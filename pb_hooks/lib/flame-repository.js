/**
 * @file PocketBase data-access and mapping repository for Flame collections.
 * @module flame-repository
 */

const { TABLES } = require(__hooks + '/lib/constants.js');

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

    const existing = options.existingSettings;
    if (existing && existing.id && existing.id !== 'defaultsettings') {
        return existing;
    }

    try {
        const records = $app.findRecordsByFilter(
            TABLES.FLAME_SETTINGS,
            'user = {:user}',
            '',
            1,
            0,
            { user: user.id }
        );
        let record = records && records.length ? records[0] : null;

        if (!record && options.createIfMissing) {
            const collection = $app.findCollectionByNameOrId(
                TABLES.FLAME_SETTINGS
            );
            record = new Record(collection);
            record.set('user', user.id);
            for (const [key, value] of Object.entries(DEFAULT_FLAME_SETTINGS)) {
                if (key !== 'id') {
                    record.set(key, value);
                }
            }
            $app.save(record);
        }

        if (record) {
            return {
                id: record.id,
                user: record.getString('user') || user.id,
                color_primary:
                    record.getString('color_primary') || defaults.color_primary,
                color_accent:
                    record.getString('color_accent') || defaults.color_accent,
                color_background:
                    record.getString('color_background') ||
                    defaults.color_background,
                color_primary_light:
                    record.getString('color_primary_light') ||
                    defaults.color_primary_light,
                color_accent_light:
                    record.getString('color_accent_light') ||
                    defaults.color_accent_light,
                color_background_light:
                    record.getString('color_background_light') ||
                    defaults.color_background_light,
                weather_lat:
                    record.getString('weather_lat') || defaults.weather_lat,
                weather_lon:
                    record.getString('weather_lon') || defaults.weather_lon,
                weather_unit:
                    record.getString('weather_unit') || defaults.weather_unit,
                search_engine:
                    record.getString('search_engine') || defaults.search_engine,
                google_auth_max_age:
                    record.getInt('google_auth_max_age') ||
                    defaults.google_auth_max_age,
                hide_applications: record.getBool('hide_applications'),
                hide_bookmarks: record.getBool('hide_bookmarks')
            };
        }
    } catch (e) {
        console.error('[flame-repository.js] Failed to load flame_settings:', e);
    }

    return defaults;
}

/**
 * Fetch and map a user's applications ordered by sort order and name.
 * @param {string} userId
 * @returns {Array<object>}
 */
function getUserApplications(userId) {
    try {
        const records = $app.findRecordsByFilter(
            TABLES.APPLICATIONS,
            'user = {:user}',
            'order, name',
            200,
            0,
            { user: userId }
        );
        return (records || []).map((app) => ({
            id: app.id,
            user: app.getString('user'),
            name: app.getString('name'),
            url: app.getString('url'),
            icon: app.getString('icon'),
            description: app.getString('description'),
            order: app.getInt('order'),
            hidden: app.getBool('hidden')
        }));
    } catch (e) {
        console.error('[flame-repository.js] Failed to fetch applications:', e);
        return [];
    }
}

/**
 * Fetch and map a user's bookmark categories ordered by sort order and name.
 * @param {string} userId
 * @returns {Array<object>}
 */
function getUserBookmarkCategories(userId) {
    try {
        const records = $app.findRecordsByFilter(
            TABLES.BOOKMARK_CATEGORIES,
            'user = {:user}',
            'order, name',
            100,
            0,
            { user: userId }
        );
        return (records || []).map((cat) => ({
            id: cat.id,
            user: cat.getString('user'),
            name: cat.getString('name'),
            order: cat.getInt('order'),
            hidden: cat.getBool('hidden')
        }));
    } catch (e) {
        console.error(
            '[flame-repository.js] Failed to fetch bookmark categories:',
            e
        );
        return [];
    }
}

/**
 * Fetch and map a user's bookmarks ordered by sort order and name.
 * @param {string} userId
 * @returns {Array<object>}
 */
function getUserBookmarks(userId) {
    try {
        const records = $app.findRecordsByFilter(
            TABLES.BOOKMARKS,
            'user = {:user}',
            'order, name',
            1000,
            0,
            { user: userId }
        );
        return (records || []).map((b) => ({
            id: b.id,
            user: b.getString('user'),
            name: b.getString('name'),
            url: b.getString('url'),
            icon: b.getString('icon'),
            category: b.getString('category'),
            order: b.getInt('order'),
            hidden: b.getBool('hidden')
        }));
    } catch (e) {
        console.error('[flame-repository.js] Failed to fetch bookmarks:', e);
        return [];
    }
}

/**
 * Fetch startpage dashboard data (settings, applications, categories, bookmarksByCategory) for a user.
 * @param {any} user - Authenticated user record
 * @param {object} [existingSettings] - Optional preloaded settings from middleware
 * @returns {object} Startpage data payload
 */
function getStartpageData(user, existingSettings = null) {
    const settings = getUserFlameSettings(user, {
        createIfMissing: true,
        existingSettings
    });

    const applications = getUserApplications(user.id);
    const categories = getUserBookmarkCategories(user.id);
    const bookmarks = getUserBookmarks(user.id);

    const bookmarksByCategory = categories.map((cat) => ({
        ...cat,
        bookmarks: bookmarks.filter((b) => b.category === cat.id)
    }));

    return {
        isHome: true,
        settings,
        applications,
        categories,
        bookmarksByCategory
    };
}

module.exports = {
    DEFAULT_FLAME_SETTINGS,
    getUserFlameSettings,
    getUserApplications,
    getUserBookmarkCategories,
    getUserBookmarks,
    getStartpageData
};
