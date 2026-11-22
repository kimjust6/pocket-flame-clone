const common = require(__hooks + '/lib/common.js');

/**
 * Loader for the homepage startpage dashboard.
 * Fetches applications, categories, bookmarks, and user settings.
 * @type {import('pocketpages').PageDataLoaderFunc}
 */
module.exports = function (context) {
    try {
        const user = context.request.auth;
        if (!user) {
            context.response.redirect('/login');
            return;
        }

        const existingSettings = context.locals ? context.locals.settings : null;
        const data = common.getStartpageData(user, existingSettings);
        if (context.locals) {
            context.locals.settings = data.settings;
        }
        return data;
    } catch (e) {
        console.error('Failed to load startpage data:', e);
        return {
            isHome: true,
            settings: {},
            applications: [],
            categories: [],
            bookmarksByCategory: []
        };
    }
};
