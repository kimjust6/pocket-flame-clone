/**
 * Shared PocketBase browser client factory.
 * Centralizes SDK instantiation and auth cookie hydration.
 */
;(function (global) {
    global.createPocketBaseClient = function createPocketBaseClient() {
        const pb = new PocketBase(window.location.origin)
        pb.authStore.loadFromCookie(document.cookie)
        return pb
    }
})(window)
