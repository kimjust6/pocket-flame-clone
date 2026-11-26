/**
 * @file Centralized SEO metadata and structured data helpers.
 * @module seo
 */

const DEFAULT_BASE_URL = 'https://link.jkim.win';

/**
 * Returns the normalized base URL without a trailing slash.
 * @returns {string}
 */
function getBaseUrl() {
    const raw =
        (typeof $os !== 'undefined' && $os.getenv('SITE_URL')) ||
        DEFAULT_BASE_URL;
    return String(raw).replace(/\/+$/, '');
}

/**
 * Resolves the canonical URL for the current request.
 * @param {any} context - PocketPages request context
 * @param {string} [overridePath] - Optional explicit path
 * @returns {string}
 */
function getCanonicalUrl(context, overridePath) {
    const baseUrl = getBaseUrl();
    let pathname = overridePath;

    if (!pathname && context && context.request && context.request.url) {
        pathname = context.request.url.pathname || '/';
    }

    if (!pathname || pathname === '/') {
        return `${baseUrl}/`;
    }

    const cleanPath = String(pathname).split('?')[0].replace(/\/+$/, '');
    return `${baseUrl}${cleanPath.startsWith('/') ? cleanPath : '/' + cleanPath}`;
}

/**
 * Builds the metadata tag array for head.ejs.
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {string} [options.description]
 * @param {string} [options.keywords]
 * @param {string} [options.robots]
 * @param {string} [options.themeColor]
 * @param {string} [options.canonicalUrl]
 * @param {string} [options.ogType]
 * @returns {Array<{name: string, content: string}>}
 */
function buildMetadata(options = {}) {
    const baseUrl = getBaseUrl();
    const title =
        options.title || 'Flame — Self-Hosted Startpage & Bookmark Manager';
    const description =
        options.description ||
        'Organize your self-hosted applications, categorized bookmarks, search engines, local weather, and Kanban tasks in one fast, customizable startpage.';
    const keywords =
        options.keywords ||
        'startpage, bookmark manager, self-hosted dashboard, application launcher, kanban board, personal homepage, flame';
    const robots = options.robots || 'index, follow';
    const themeColor = options.themeColor || '#282525';
    const canonicalUrl = options.canonicalUrl || `${baseUrl}/`;
    const ogType = options.ogType || 'website';
    const ogImage = `${baseUrl}/og-image.webp`;

    return [
        // Basic metadata
        { name: 'title', content: title },
        { name: 'description', content: description },
        { name: 'keywords', content: keywords },
        { name: 'author', content: 'Flame' },
        { name: 'robots', content: robots },
        { name: 'url', content: canonicalUrl },
        { name: 'theme-color', content: themeColor },

        // Open Graph metadata
        { name: 'og:title', content: title },
        { name: 'og:type', content: ogType },
        { name: 'og:url', content: canonicalUrl },
        { name: 'og:image', content: ogImage },
        { name: 'og:image:secure_url', content: ogImage },
        { name: 'og:image:type', content: 'image/webp' },
        { name: 'og:image:alt', content: title },
        { name: 'og:image:width', content: '637' },
        { name: 'og:image:height', content: '425' },
        { name: 'og:description', content: description },
        { name: 'og:site_name', content: 'Flame' },
        { name: 'og:locale', content: 'en_US' },

        // Twitter Card metadata
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:site', content: '@MatchaLatteTea' },
        { name: 'twitter:creator', content: '@MatchaLatteTea' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: ogImage },
        { name: 'twitter:image:alt', content: title }
    ];
}

/**
 * Builds JSON-LD structured data for the public Flame homepage.
 * @param {string} canonicalUrl
 * @returns {Object}
 */
function buildWebAppJsonLd(canonicalUrl) {
    return {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Flame',
        url: canonicalUrl || `${getBaseUrl()}/`,
        applicationCategory: 'ProductivityApplication',
        operatingSystem: 'Any',
        description:
            'A self-hosted startpage, application launcher, bookmark manager, and Kanban task hub.',
        offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'USD'
        }
    };
}

module.exports = {
    getBaseUrl,
    getCanonicalUrl,
    buildMetadata,
    buildWebAppJsonLd
};
