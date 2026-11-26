const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the login page.
 * Redirects to homepage if already authenticated.
 * @type {import('pocketpages').PageDataLoaderFunc}
 * @returns {Object} Page metadata
 */
module.exports = function (context) {
    if (context.request.auth) {
        context.response.redirect('/');
        return;
    }

    const canonicalUrl = seo.getCanonicalUrl(context, '/login');
    return {
        canonicalUrl,
        metadata: seo.buildMetadata({
            title: 'Sign In — Flame',
            description:
                'Sign in to Flame to access your self-hosted startpage, applications, categorized bookmarks, and Kanban board.',
            robots: 'noindex, follow',
            canonicalUrl
        })
    };
};
