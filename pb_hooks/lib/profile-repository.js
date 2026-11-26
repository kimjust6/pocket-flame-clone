/**
 * @file PocketBase data-access and update repository for user profiles.
 * @module profile-repository
 */

const { TABLES } = require(__hooks + '/lib/constants.js');

/**
 * Fetches a fresh user profile record, shimming POJO fallbacks if needed.
 * @param {any} user - Authenticated user record
 * @returns {any}
 */
function getUserProfile(user) {
    let profile = user;
    try {
        profile = $app.findRecordById(TABLES.USERS, user.id);
    } catch (e) {
        console.error(
            '[profile-repository.js] Failed to fetch fresh profile:',
            e
        );
    }

    if (profile && typeof profile.getString !== 'function') {
        const p = profile;
        profile = {
            ...p,
            getString: (key) => p[key] || '',
            collection: () => ({
                id: p.collectionId || p.collectionName || TABLES.USERS
            }),
            email: () => p.email || user?.email || ''
        };
    }

    return profile;
}

/**
 * Updates a user's profile fields and optional multipart avatar upload.
 * @param {any} user
 * @param {object} formData
 * @param {any} [eventRequest]
 * @returns {any}
 */
function updateUserProfile(user, formData, eventRequest) {
    const record = $app.findRecordById(TABLES.USERS, user.id);

    if (formData.name) record.set('name', formData.name);
    if (formData.bio) record.set('bio', formData.bio);
    if (formData.shortHand) record.set('shortHand', formData.shortHand);

    try {
        let avatar = null;
        if (eventRequest && typeof eventRequest.formFile === 'function') {
            try {
                const userFile = eventRequest.formFile('avatar');
                if (userFile && Array.isArray(userFile)) {
                    const header = userFile[1];
                    if (
                        typeof $filesystem !== 'undefined' &&
                        $filesystem.fileFromMultipart
                    ) {
                        avatar = $filesystem.fileFromMultipart(header);
                    }
                }
            } catch (_) {
                // Ignore when no avatar file is provided in the multipart form
            }
        }

        if (avatar && avatar.size > 0) {
            record.set('avatar', avatar);
        }
    } catch (e) {
        console.error('[profile-repository.js] Avatar processing error:', e);
    }

    $app.save(record);
    return record;
}

module.exports = {
    getUserProfile,
    updateUserProfile
};
