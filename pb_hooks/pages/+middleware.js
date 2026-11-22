const common = require(__hooks + '/lib/common.js');

/**
 * Root middleware function to provide user flame settings and global data.
 * @param {import('pocketpages').MiddlewareContext} context - The middleware context.
 * @returns {Object} The middleware data object.
 */
module.exports = function (context) {
    const user = context.request && context.request.auth ? context.request.auth : null;
    const settings = common.getUserFlameSettings(user);

    if (context.locals) {
        context.locals.settings = settings;
    }

    return {
        settings
    };
};
