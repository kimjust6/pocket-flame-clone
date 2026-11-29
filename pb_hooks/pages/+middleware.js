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

    if (context.response && typeof context.response.header === 'function') {
        context.response.header('X-Content-Type-Options', 'nosniff');
        context.response.header('X-Frame-Options', 'SAMEORIGIN');
        context.response.header(
            'Referrer-Policy',
            'strict-origin-when-cross-origin'
        );
        context.response.header(
            'Permissions-Policy',
            'camera=(), microphone=(), geolocation=()'
        );
        context.response.header(
            'Content-Security-Policy',
            "default-src 'self' https:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https: http:; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https: wss:;"
        );
        const host =
            (context.request &&
                context.request.url &&
                context.request.url.hostname) ||
            '';
        if (
            canonicalUrl.startsWith('https://') &&
            host !== 'localhost' &&
            host !== '127.0.0.1'
        ) {
            context.response.header(
                'Strict-Transport-Security',
                'max-age=31536000; includeSubDomains'
            );
        }
    }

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
