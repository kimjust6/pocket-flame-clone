/**
 * @file HTTP request, auth guard, cookie, and formatting helpers for PocketPages hooks.
 * @module http-helpers
 */

/**
 * Format a date string or Date object to a human-readable format.
 * @param {string|Date|null} date - The date to format
 * @returns {string} Formatted date string (e.g., "Jan 01, 2024") or '-' if invalid
 */
function formatDateTime(date) {
    if (!date) return '-';
    const d = new Date(date);
    if (isNaN(d.getTime())) return '-';
    const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec'
    ];
    const month = months[d.getMonth()];
    const day = d.getDate().toString().padStart(2, '0');
    const year = d.getFullYear();
    return `${month} ${day}, ${year}`;
}

/**
 * Helper to get param from various context locations.
 * @param {object} context - The pb_hooks context object
 * @param {string} key - The parameter key
 * @returns {string|null} The parameter value or null
 */
function getParam(context, key) {
    if (context.params && context.params[key]) return context.params[key];
    if (context.query && context.query[key]) return context.query[key];
    if (typeof context.queryParam === 'function') return context.queryParam(key);
    return null;
}

/**
 * Helper to safely extract form data from a PocketBase context.
 * @param {object} context - The pb_hooks context object (request/response)
 * @returns {object} Simple key-value object of the form data
 */
function parseFormData(context) {
    const data = {};
    try {
        if (typeof context.formData === 'function') {
            return context.formData();
        }
        if (typeof context.body === 'function') {
            const body = context.body();
            if (body) return body;
        }
    } catch (e) {
        console.error('[http-helpers.js] Error parsing form data:', e);
    }
    return data;
}

/**
 * Initialize PocketBase client and get authenticated user.
 * @param {object} context - The pb_hooks context object
 * @returns {{client: any, user: any}}
 */
function init(context) {
    const request = context && context.request ? context.request : {};
    const user = request.auth || null;
    const client =
        typeof context?.pb === 'function' ? context.pb({ request }) : null;
    return { client, user };
}

/**
 * Wraps a PocketPages loader so unauthenticated requests redirect to /login.
 * @param {(context: any, user: any) => any} loaderFn
 * @returns {import('pocketpages').PageDataLoaderFunc}
 */
function withAuth(loaderFn) {
    return function (context) {
        const user =
            context && context.request ? context.request.auth : null;
        if (!user) {
            context.response.redirect('/login');
            return;
        }
        return loaderFn(context, user);
    };
}

/**
 * Builds a Set-Cookie header value for pb_auth.
 * @param {string} token
 * @param {object} record
 * @param {number} [maxAge=31536000]
 * @returns {string}
 */
function buildAuthCookieHeader(token, record, maxAge = 31536000) {
    const cookieVal = encodeURIComponent(
        JSON.stringify({
            token,
            record
        })
    );
    return `pb_auth=${cookieVal}; Path=/; SameSite=Lax; Max-Age=${maxAge}`;
}

/**
 * Builds a Set-Cookie header value that clears pb_auth.
 * @returns {string}
 */
function clearAuthCookieHeader() {
    return 'pb_auth=; Path=/; SameSite=Lax; Max-Age=0';
}

module.exports = {
    formatDateTime,
    getParam,
    parseFormData,
    init,
    withAuth,
    buildAuthCookieHeader,
    clearAuthCookieHeader
};
