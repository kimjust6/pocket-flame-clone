const common = require(__hooks + '/lib/common.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the profile page.
 * Checks authentication and loads the user profile.
 * @type {import('pocketpages').PageDataLoaderFunc}
 * @returns {{ profile: import('../../../lib/pocketbase-types').UsersResponse }}
 */
module.exports = common.withAuth(function (context, user) {
    const profile = common.getUserProfile(user);
    const canonicalUrl = seo.getCanonicalUrl(context, '/profile');

    return {
        profile,
        formatDateTime: common.formatDateTime,
        canonicalUrl,
        metadata: seo.buildMetadata({
            title: 'Profile — Flame',
            robots: 'noindex, nofollow',
            canonicalUrl
        })
    };
});
