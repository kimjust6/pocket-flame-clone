const common = require(__hooks + '/lib/common.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the root route (/).
 * Shows the public landing page when unauthenticated, or the personal startpage dashboard when logged in.
 * @type {import('pocketpages').PageDataLoaderFunc}
 */
module.exports = function (context) {
    const canonicalUrl = seo.getCanonicalUrl(context, '/');
    const user =
        context.request && context.request.auth ? context.request.auth : null;

    if (!user) {
        const settings =
            (context.locals && context.locals.settings) ||
            common.getUserFlameSettings(null);
        return {
            isHome: false,
            settings,
            canonicalUrl,
            metadata: seo.buildMetadata({
                canonicalUrl,
                robots: 'index, follow',
                themeColor: settings.color_background || '#282525'
            }),
            jsonLd: seo.buildWebAppJsonLd(canonicalUrl)
        };
    }

    try {
        const userSettings = common.getUserFlameSettings(user, {
            createIfMissing: true
        });
        const data = common.getStartpageData(user, userSettings);
        if (context.locals) {
            context.locals.settings = data.settings;
        }
        return {
            ...data,
            canonicalUrl,
            metadata: seo.buildMetadata({
                title: 'Flame Homepage',
                robots: 'noindex, nofollow',
                canonicalUrl,
                themeColor:
                    (data.settings && data.settings.color_background) ||
                    '#282525'
            })
        };
    } catch (e) {
        console.error('Failed to load startpage data:', e);
        return {
            isHome: true,
            settings: {},
            applications: [],
            categories: [],
            bookmarksByCategory: [],
            canonicalUrl
        };
    }
};
