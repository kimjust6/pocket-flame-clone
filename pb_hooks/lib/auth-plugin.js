/**
 * @file Custom PocketPages authentication plugin factory.
 * @module auth-plugin
 */

const { TABLES } = require(__hooks + '/lib/constants.js');
const httpHelpers = require(__hooks + '/lib/http-helpers.js');

/**
 * Safely parses a JSON string.
 * @param {string} value - The JSON string to parse.
 * @returns {any} The parsed value or the original value if parsing fails.
 */
const safeParseJson = (value) => {
    if (!value) return value;
    try {
        return JSON.parse(value);
    } catch {
        try {
            return JSON.parse(decodeURIComponent(value));
        } catch {
            return value;
        }
    }
};

/**
 * Converts a GoJA object to a plain JS object.
 * @param {any} value - The value to convert.
 * @returns {any} The plain object.
 */
const toPlainObject = (value) => {
    if (typeof value === 'object' && value !== null) {
        return JSON.parse(JSON.stringify(value));
    }
    return value;
};

/**
 * Reads the user's configured google_auth_max_age, falling back to 1 year.
 * @param {string} userId
 * @returns {number}
 */
function getUserMaxAge(userId) {
    let maxAge = 31536000;
    try {
        const settingsRecords = $app.findRecordsByFilter(
            TABLES.FLAME_SETTINGS,
            'user = {:user}',
            '',
            1,
            0,
            { user: userId }
        );
        if (settingsRecords && settingsRecords.length > 0) {
            const userMaxAge = settingsRecords[0].getInt(
                'google_auth_max_age'
            );
            if (userMaxAge > 0) maxAge = userMaxAge;
        }
    } catch (_) {}
    return maxAge;
}

/**
 * Factory for the custom authentication plugin.
 * @param {import('pocketpages').PluginConfig} config - The plugin configuration.
 * @returns {import('pocketpages').Plugin} The auth plugin instance.
 */
module.exports = function authPlugin(config) {
    const { globalApi } = config;
    const { dbg } = globalApi;

    globalApi.createUser = (email, password, options) => {
        if (!email.trim()) throw new Error('Email is required');
        if (!password.trim()) throw new Error('Password is required');
        const pb = globalApi.pb();
        const user = pb.collection(options?.collection ?? TABLES.USERS).create({
            email,
            password,
            passwordConfirm: password
        });
        dbg(`created user: ${user.id}`);
        if (
            options?.sendVerificationEmail === undefined ||
            options.sendVerificationEmail
        ) {
            globalApi.requestVerification(email, options);
        }
        return user;
    };

    globalApi.createAnonymousUser = (options) => {
        const email = `anonymous-${$security.randomStringWithAlphabet(10, '123456789')}@example.com`;
        return {
            email,
            ...globalApi.createPasswordlessUser(email, {
                ...options,
                sendVerificationEmail: false
            })
        };
    };

    globalApi.createPasswordlessUser = (email, options) => {
        const password = $security.randomStringWithAlphabet(40, '123456789');
        dbg(`created passwordless user: ${email}:${password}`);
        return {
            password,
            user: globalApi.createUser(email, password, options)
        };
    };

    globalApi.requestVerification = (email, options) => {
        const pb = globalApi.pb();
        pb.collection(options?.collection ?? TABLES.USERS).requestVerification(
            email
        );
    };

    globalApi.confirmVerification = (token, options) => {
        const pb = globalApi.pb();
        pb.collection(options?.collection ?? TABLES.USERS).confirmVerification(
            token
        );
    };

    globalApi.requestOTP = (email, options) => {
        const pb = globalApi.pb();
        try {
            globalApi.createPasswordlessUser(email, {
                sendVerificationEmail: false,
                ...options
            });
        } catch (e) {}
        return pb.collection(options?.collection ?? TABLES.USERS).requestOTP(email);
    };

    return {
        name: 'auth',

        onRequest: ({ request, response }) => {
            const { auth } = request;
            if (auth) {
                dbg(
                    `skipping cookie auth because auth record already set: ${auth.id}`
                );
                return;
            }

            const cookieRecordAuth = safeParseJson(request.cookies('pb_auth'));
            if (typeof cookieRecordAuth !== 'object') {
                dbg(`invalid auth cookie found in cookie: ${cookieRecordAuth}`);
                response.cookie('pb_auth', '');
                return;
            }

            if (cookieRecordAuth?.token) {
                try {
                    const validAuthRecord = $app.findAuthRecordByToken(
                        cookieRecordAuth.token
                    );
                    if (!validAuthRecord) {
                        dbg(
                            `invalid auth token found in cookie: ${cookieRecordAuth.token}`
                        );
                        response.cookie('pb_auth', '');
                        return;
                    }
                    $apis.enrichRecord(request.event, validAuthRecord);
                    request.auth = validAuthRecord;
                    request.authToken = cookieRecordAuth.token;

                    try {
                        const claims = $security.parseUnverifiedJWT(
                            cookieRecordAuth.token
                        );
                        const exp =
                            claims && claims.exp ? Number(claims.exp) : 0;
                        const now = Math.floor(Date.now() / 1000);
                        if (exp && exp - now < 30 * 86400) {
                            const newToken = validAuthRecord.newAuthToken();
                            const maxAge = getUserMaxAge(validAuthRecord.id);
                            response.header(
                                'Set-Cookie',
                                httpHelpers.buildAuthCookieHeader(
                                    newToken,
                                    toPlainObject(validAuthRecord),
                                    maxAge
                                )
                            );
                            request.authToken = newToken;
                        }
                    } catch (refreshErr) {
                        dbg(`error auto-refreshing auth token: ${refreshErr}`);
                    }
                } catch (e) {
                    dbg(`error fetching auth record: ${e}`);
                }
            }
        },

        onExtendContextApi: ({ api }) => {
            const pb = () => api.pb();

            api.registerWithPassword = (email, password, options) => {
                api.createUser(email, password, options);
                return api.signInWithPassword(email, password, options);
            };

            api.signInWithPassword = (email, password, options) => {
                const authData = pb()
                    .collection(options?.collection ?? TABLES.USERS)
                    .authWithPassword(email, password);
                api.signIn(authData);
                return authData;
            };

            api.signInAnonymously = (options) => {
                const { email, password } = api.createAnonymousUser();
                return api.signInWithPassword(email, password, options);
            };

            api.signInWithOTP = (otpId, password, options) => {
                const authData = pb()
                    .collection(options?.collection ?? TABLES.USERS)
                    .authWithOTP(otpId, password.toString());
                api.signIn(authData);
                return authData;
            };

            api.requestOAuth2Login = (providerName, options) => {
                const methods = pb()
                    .collection(options?.collection ?? TABLES.USERS)
                    .listAuthMethods();
                const { providers } = methods.oauth2;
                const provider = providers.find((p) => p.name === providerName);
                if (!provider) {
                    throw new Error(`Provider ${providerName} not found`);
                }

                let appURL = $app.settings().meta.appURL;
                if (
                    appURL &&
                    !appURL.startsWith('http://') &&
                    !appURL.startsWith('https://')
                ) {
                    appURL = 'https://' + appURL;
                }
                const redirectUrl = `${appURL}${options?.redirectPath ?? '/auth/oauth/confirm'}`;
                const authUrl = provider.authURL + redirectUrl;

                api.response.cookie(options?.cookieName ?? 'pp_oauth_state', {
                    name: provider.name,
                    state: provider.state,
                    codeChallenge: provider.codeChallenge,
                    codeVerifier: provider.codeVerifier,
                    redirectUrl
                });

                if (options?.autoRedirect ?? true) {
                    api.response.redirect(authUrl);
                }
                return authUrl;
            };

            api.signInWithOAuth2 = (
                state,
                code,
                options,
                _storedProviderInfo
            ) => {
                const storedProvider =
                    _storedProviderInfo ??
                    api.request.cookies(
                        options?.cookieName ?? 'pp_oauth_state'
                    );
                if (!storedProvider) {
                    throw new Error('No stored provider info found');
                }
                if (storedProvider.state !== state) {
                    throw new Error("State parameters don't match.");
                }

                const authData = pb()
                    .collection(options?.collection ?? TABLES.USERS)
                    .authWithOAuth2Code(
                        storedProvider.name,
                        code,
                        storedProvider.codeVerifier,
                        storedProvider.redirectUrl,
                        { emailVisibility: false }
                    );
                api.signIn(authData);
                return authData;
            };

            api.signOut = () => {
                api.response.header(
                    'Set-Cookie',
                    httpHelpers.clearAuthCookieHeader()
                );
            };

            api.signIn = (authData) => {
                const { record, token } = authData;
                if (!record) throw new Error('No auth record found');
                dbg(
                    `signing in with token and saving to pb_auth cookie: ${record.id} ${token}`
                );

                const maxAge = getUserMaxAge(record.id);
                api.response.header(
                    'Set-Cookie',
                    httpHelpers.buildAuthCookieHeader(
                        token,
                        toPlainObject(record),
                        maxAge
                    )
                );
            };
        }
    };
};
