const common = require(__hooks + '/lib/common.js');

/**
 * Loader for the Settings page.
 * @type {import('pocketpages').PageDataLoaderFunc}
 */
module.exports = function (context) {
    try {
        const user = context.request.auth
        if (!user) {
            context.response.redirect('/login')
            return
        }
        const userFilter = "user = {:user}"
        const filterParams = { user: user.id }
        const existingSettings = context.locals ? context.locals.settings : null;
        const settings =
            existingSettings && existingSettings.id && existingSettings.id !== 'defaultsettings'
                ? existingSettings
                : common.getUserFlameSettings(user, { createIfMissing: true });

        let applications = [];
        try {
            const appRecords = $app.findRecordsByFilter("applications", userFilter, "order, name", 200, 0, filterParams);
            applications = appRecords.map(app => ({
                id: app.id,
                user: app.getString("user"),
                name: app.getString("name"),
                url: app.getString("url"),
                icon: app.getString("icon"),
                description: app.getString("description"),
                order: app.getInt("order"),
                hidden: app.getBool("hidden")
            }));
        } catch (e) { }

        let categories = [];
        try {
            const catRecords = $app.findRecordsByFilter("bookmark_categories", userFilter, "order, name", 100, 0, filterParams);
            categories = catRecords.map(cat => ({
                id: cat.id,
                user: cat.getString("user"),
                name: cat.getString("name"),
                order: cat.getInt("order"),
                hidden: cat.getBool("hidden")
            }));
        } catch (e) { }

        let bookmarks = [];
        try {
            const bRecords = $app.findRecordsByFilter("bookmarks", userFilter, "order, name", 1000, 0, filterParams);
            bookmarks = (bRecords || []).map(b => ({
                id: b.id,
                user: b.getString("user"),
                name: b.getString("name"),
                url: b.getString("url"),
                icon: b.getString("icon"),
                category: b.getString("category"),
                order: b.getInt("order"),
                hidden: b.getBool("hidden")
            }));
        } catch (e) { }

        return {
            isHome: false,
            settings,
            applications,
            categories,
            bookmarks
        };
    } catch (e) {
        console.error("Failed in settings loader:", e);
        return {
            isHome: false,
            settings: {},
            applications: [],
            categories: [],
            bookmarks: []
        };
    }
}
