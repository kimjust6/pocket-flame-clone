const common = require(__hooks + '/lib/common.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the profile edit page.
 * Checks authentication, loads profile, and handles profile update submissions (including avatar upload).
 * @type {import('pocketpages').PageDataLoaderFunc}
 * @returns {{ profile: import('../../../../lib/pocketbase-types').UsersResponse }}
 */
module.exports = common.withAuth(function (context, user) {
    let profile = common.getUserProfile(user);

    if (context.request.method === 'POST') {
        try {
            const formData = context.request.formData();
            const eventRequest =
                context.request.event && context.request.event.request;
            profile = common.updateUserProfile(user, formData, eventRequest);

            context.response.redirect('/profile');
            return { profile };
        } catch (err) {
            console.error('Profile update error:', err);
        }
    }

    const canonicalUrl = seo.getCanonicalUrl(context, '/profile/edit');

    return {
        profile,
        canonicalUrl,
        metadata: seo.buildMetadata({
            title: 'Edit Profile — Flame',
            robots: 'noindex, nofollow',
            canonicalUrl
        })
    };
});
