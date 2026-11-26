/**
 * Shared client-side helpers for sanitizing SVG/icon HTML and validating link URLs.
 */
;(function (global) {
    const FORBIDDEN_TAGS = new Set([
        'SCRIPT',
        'IFRAME',
        'OBJECT',
        'EMBED',
        'FOREIGNOBJECT',
        'STYLE',
        'LINK',
        'META',
        'BASE',
    ])

    global.sanitizeIconHtml = function sanitizeIconHtml(
        markup,
        fallbackHtml = ''
    ) {
        if (!markup || typeof markup !== 'string') return fallbackHtml
        const trimmed = markup.trim()
        if (!trimmed) return fallbackHtml

        try {
            const doc = new DOMParser().parseFromString(trimmed, 'text/html')
            const walk = (node) => {
                const children = Array.from(node.children || [])
                for (const child of children) {
                    if (FORBIDDEN_TAGS.has(child.tagName.toUpperCase())) {
                        child.remove()
                        continue
                    }
                    for (const attr of Array.from(child.attributes || [])) {
                        const name = attr.name.toLowerCase()
                        const val = (attr.value || '').trim().toLowerCase()
                        if (name.startsWith('on')) {
                            child.removeAttribute(attr.name)
                        } else if (
                            (name === 'href' ||
                                name === 'src' ||
                                name === 'xlink:href' ||
                                name === 'formaction' ||
                                name === 'action') &&
                            (val.startsWith('javascript:') ||
                                val.startsWith('data:') ||
                                val.startsWith('vbscript:'))
                        ) {
                            child.removeAttribute(attr.name)
                        } else if (
                            name === 'style' &&
                            (val.includes('expression(') ||
                                val.includes('javascript:') ||
                                val.includes('url('))
                        ) {
                            child.removeAttribute(attr.name)
                        }
                    }
                    walk(child)
                }
            }
            walk(doc.body)
            return doc.body.innerHTML || fallbackHtml
        } catch {
            return fallbackHtml
        }
    }

    global.normalizeSafeUrl = function normalizeSafeUrl(rawUrl) {
        if (!rawUrl || typeof rawUrl !== 'string') return null
        const trimmed = rawUrl.trim()
        if (!trimmed) return null

        const lower = trimmed.toLowerCase()
        if (
            lower.startsWith('javascript:') ||
            lower.startsWith('data:') ||
            lower.startsWith('vbscript:')
        ) {
            return null
        }

        const candidate =
            trimmed.startsWith('/') || /^https?:\/\//i.test(trimmed)
                ? trimmed
                : `https://${trimmed}`

        try {
            const parsed = new URL(
                candidate,
                global.location ? global.location.origin : 'http://localhost'
            )
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                return null
            }
            return trimmed.startsWith('/') ? trimmed : parsed.href
        } catch {
            return null
        }
    }

    global.safeHref = function safeHref(rawUrl) {
        return global.normalizeSafeUrl(rawUrl) || '#'
    }

    global.validateAndNormalizeUrl = function validateAndNormalizeUrl(
        name,
        rawUrl,
        onWarning
    ) {
        if (!name || !rawUrl) {
            if (typeof onWarning === 'function')
                onWarning('Name and URL are required.')
            return null
        }
        const safeUrl = global.normalizeSafeUrl(rawUrl)
        if (!safeUrl) {
            if (typeof onWarning === 'function')
                onWarning('Please enter a valid http:// or https:// URL.')
            return null
        }
        return safeUrl
    }
})(window)
