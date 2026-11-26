const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the register page.
 * Redirects to homepage if already authenticated.
 * @type {import('pocketpages').PageDataLoaderFunc}
 * @returns {Object} Page metadata
 */
module.exports = function (context) {
    if (context.request.auth) {
        context.response.redirect('/');
        return;
    }

    const canonicalUrl = seo.getCanonicalUrl(context, '/register');
    return {
        canonicalUrl,
        metadata: seo.buildMetadata({
            title: 'Create Account — Flame',
            description:
                'Create a Flame account to organize your self-hosted apps, categorized bookmarks, search engines, and tasks.',
            robots: 'noindex, follow',
            canonicalUrl
        })
    };
};
