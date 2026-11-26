/**
 * PocketPages Configuration
 */

const HOOKS_DIR = typeof __hooks !== 'undefined' ? __hooks : '.';
const jsSdkPlugin = require(
    HOOKS_DIR + '/lib/pocketpages-plugin-js-sdk.local.pb.js'
);
const authPlugin = require(HOOKS_DIR + '/lib/auth-plugin.js');

module.exports = {
    plugins: [jsSdkPlugin, authPlugin],
    debug: false
};
