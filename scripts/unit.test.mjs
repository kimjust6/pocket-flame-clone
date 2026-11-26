import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'

const require = createRequire(import.meta.url)

const seo = require('../pb_hooks/lib/seo.js')
const httpHelpers = require('../pb_hooks/lib/http-helpers.js')

// Load browser IIFE helpers in a minimal window shim
globalThis.window = globalThis
require('../pb_public/js/sanitize-helpers.js')

test('seo.getCanonicalUrl normalizes root and subpaths', () => {
    assert.equal(seo.getCanonicalUrl(null, '/'), 'https://link.jkim.win/')
    assert.equal(
        seo.getCanonicalUrl(null, '/login/'),
        'https://link.jkim.win/login'
    )
    assert.equal(
        seo.getCanonicalUrl({ request: { url: { pathname: '/register' } } }),
        'https://link.jkim.win/register'
    )
})

test('seo.buildMetadata includes required SEO, Open Graph, and Twitter tags', () => {
    const tags = seo.buildMetadata({
        title: 'Test Title',
        robots: 'index, follow',
        canonicalUrl: 'https://link.jkim.win/',
    })
    const byName = Object.fromEntries(tags.map((t) => [t.name, t.content]))
    assert.equal(byName.title, 'Test Title')
    assert.equal(byName.robots, 'index, follow')
    assert.equal(byName['og:title'], 'Test Title')
    assert.equal(byName['twitter:title'], 'Test Title')
})

test('httpHelpers.formatDateTime formats valid dates and rejects invalid ones', () => {
    assert.equal(httpHelpers.formatDateTime(null), '-')
    assert.equal(httpHelpers.formatDateTime('not-a-date'), '-')
    assert.match(
        httpHelpers.formatDateTime('2026-06-15T12:00:00Z'),
        /Jun \d{2}, 2026/
    )
})

test('httpHelpers.withAuth redirects unauthenticated requests and passes user through', () => {
    let redirectedTo = null
    const handler = httpHelpers.withAuth((_ctx, user) => ({ id: user.id }))

    handler({
        request: { auth: null },
        response: { redirect: (path) => (redirectedTo = path) },
    })
    assert.equal(redirectedTo, '/login')

    const result = handler({
        request: { auth: { id: 'u123' } },
        response: { redirect: () => {} },
    })
    assert.deepEqual(result, { id: 'u123' })
})

test('httpHelpers cookie builders format and clear pb_auth', () => {
    const setCookie = httpHelpers.buildAuthCookieHeader(
        'tok',
        { id: 'u1' },
        3600
    )
    assert.match(setCookie, /^pb_auth=.*Path=\/; SameSite=Lax; Max-Age=3600$/)
    assert.equal(
        httpHelpers.clearAuthCookieHeader(),
        'pb_auth=; Path=/; SameSite=Lax; Max-Age=0'
    )
})

test('sanitize-helpers blocks unsafe URL schemes and normalizes valid URLs', () => {
    assert.equal(globalThis.normalizeSafeUrl('javascript:alert(1)'), null)
    assert.equal(globalThis.normalizeSafeUrl('data:text/html,hi'), null)
    assert.equal(globalThis.normalizeSafeUrl('vbscript:msgbox'), null)
    assert.equal(
        globalThis.normalizeSafeUrl('example.com/app'),
        'https://example.com/app'
    )
    assert.equal(globalThis.normalizeSafeUrl('/settings'), '/settings')
    assert.equal(globalThis.safeHref('javascript:alert(1)'), '#')

    const warnings = []
    assert.equal(
        globalThis.validateAndNormalizeUrl('', 'https://a.com', (m) =>
            warnings.push(m)
        ),
        null
    )
    assert.equal(warnings.length, 1)
    assert.equal(
        globalThis.validateAndNormalizeUrl('App', 'https://a.com', (m) =>
            warnings.push(m)
        ),
        'https://a.com/'
    )
})
