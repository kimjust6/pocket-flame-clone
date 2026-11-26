const flameRepo = require(__hooks + '/lib/flame-repository.js');
const httpHelpers = require(__hooks + '/lib/http-helpers.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the Settings page.
 * @type {import('pocketpages').PageDataLoaderFunc}
 */
module.exports = httpHelpers.withAuth(function (context, user) {
    const canonicalUrl = seo.getCanonicalUrl(context, '/settings');
    const metadata = seo.buildMetadata({
        title: 'Settings — Flame',
        robots: 'noindex, nofollow',
        canonicalUrl
    });

    try {
        const existingSettings = context.locals ? context.locals.settings : null;
        const settings = flameRepo.getUserFlameSettings(user, {
            createIfMissing: true,
            existingSettings
        });

        return {
            isHome: false,
            settings,
            defaultSettings: flameRepo.DEFAULT_FLAME_SETTINGS,
            applications: flameRepo.getUserApplications(user.id),
            categories: flameRepo.getUserBookmarkCategories(user.id),
            bookmarks: flameRepo.getUserBookmarks(user.id),
            canonicalUrl,
            metadata
        };
    } catch (e) {
        console.error('Failed in settings loader:', e);
        return {
            isHome: false,
            settings: {},
            defaultSettings: flameRepo.DEFAULT_FLAME_SETTINGS,
            applications: [],
            categories: [],
            bookmarks: [],
            canonicalUrl,
            metadata
        };
    }
});
