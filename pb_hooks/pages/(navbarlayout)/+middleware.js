const common = require(__hooks + '/lib/common.js')

const BASE_URL = (typeof $os !== 'undefined' && $os.getenv('SITE_URL')) || 'https://link.jkim.win';

/**
 * Middleware function to provide site metadata and global data.
 * @param {import('pocketpages').MiddlewareContext} context - The middleware context.
 * @returns {Object} The metadata and data object.
 */
module.exports = function (context) {
    const user = context.request && context.request.auth ? context.request.auth : null

    if (!user) {
        context.response.redirect('/login')
        return
    }

    const settings = common.getUserFlameSettings(user, { createIfMissing: true });

    if (context.locals) {
        context.locals.settings = settings;
    }

    return {
        settings,
        metadata: [
            // Basic metadata
            {
                name: 'title',
                content: 'Flame Homepage',
            },
            {
                name: 'description',
                content: "Your self-hosted startpage and bookmarks manager.",
            },
            { name: 'url', content: BASE_URL },
            { name: 'theme-color', content: settings.color_background || '#282525' },

            // Open Graph metadata
            {
                name: 'og:title',
                content: 'Flame Homepage',
            },
            { name: 'og:type', content: 'website' },
            { name: 'og:url', content: BASE_URL },
            {
                name: 'og:image',
                content: `${BASE_URL}/og-image.webp`,
            },
            {
                name: 'og:image:secure_url',
                content: `${BASE_URL}/og-image.webp`,
            },
            { name: 'og:image:type', content: 'image/webp' },
            { name: 'og:image:alt', content: 'Flame Homepage' },
            { name: 'og:image:width', content: '637' },
            { name: 'og:image:height', content: '425' },
            {
                name: 'og:description',
                content: "Your self-hosted startpage and bookmarks manager.",
            },
            { name: 'og:site_name', content: 'Flame Homepage' },
            { name: 'og:locale', content: 'en_US' },

            // Twitter Card metadata
            { name: 'twitter:card', content: 'summary_large_image' },
            { name: 'twitter:site', content: '@MatchaLatteTea' },
            { name: 'twitter:creator', content: '@MatchaLatteTea' },
            {
                name: 'twitter:title',
                content: 'Flame Homepage',
            },
            {
                name: 'twitter:description',
                content: "Your self-hosted homepage and bookmarks manager.",
            },
            {
                name: 'twitter:image',
                content: `${BASE_URL}/og-image.webp`,
            },
            { name: 'twitter:image:alt', content: 'Flame Homepage' },
        ],
    }
}
