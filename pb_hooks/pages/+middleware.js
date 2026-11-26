const common = require(__hooks + '/lib/common.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Root middleware function to provide user flame settings, SEO metadata, and global data.
 * @param {import('pocketpages').MiddlewareContext} context - The middleware context.
 * @returns {Object} The middleware data object.
 */
module.exports = function (context) {
    const user =
        context.request && context.request.auth ? context.request.auth : null;
    const settings = common.getUserFlameSettings(user);
    const canonicalUrl = seo.getCanonicalUrl(context);

    if (context.locals) {
        context.locals.settings = settings;
    }

    return {
        settings,
        canonicalUrl,
        metadata: seo.buildMetadata({
            canonicalUrl,
            themeColor: settings.color_background || '#282525'
        })
    };
};
