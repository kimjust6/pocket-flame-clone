const common = require(__hooks + '/lib/common.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Middleware function for authenticated navbarlayout pages.
 * @param {import('pocketpages').MiddlewareContext} context - The middleware context.
 * @returns {Object} The metadata and data object.
 */
module.exports = function (context) {
    const user =
        context.request && context.request.auth ? context.request.auth : null;

    if (!user) {
        context.response.redirect('/login');
        return;
    }

    const settings = common.getUserFlameSettings(user, {
        createIfMissing: true
    });

    if (context.locals) {
        context.locals.settings = settings;
    }

    const canonicalUrl = seo.getCanonicalUrl(context);

    return {
        settings,
        canonicalUrl,
        metadata: seo.buildMetadata({
            title: 'Flame Homepage',
            robots: 'noindex, nofollow',
            canonicalUrl,
            themeColor: settings.color_background || '#282525'
        })
    };
};
