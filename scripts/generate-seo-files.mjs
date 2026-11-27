import { writeFileSync } from 'node:fs'

const rawBaseUrl = process.env.SITE_URL || 'https://link.jkim.win'
const baseUrl = rawBaseUrl.replace(/\/+$/, '')

const robotsTxt = `User-agent: *
Allow: /
Disallow: /settings
Disallow: /profile
Disallow: /kanban
Disallow: /auth/
Disallow: /api/

Sitemap: ${baseUrl}/sitemap.xml
`

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <url>
        <loc>${baseUrl}/</loc>
        <changefreq>weekly</changefreq>
        <priority>1.0</priority>
    </url>
</urlset>
`

writeFileSync('pb_public/robots.txt', robotsTxt, 'utf8')
writeFileSync('pb_public/sitemap.xml', sitemapXml, 'utf8')
console.log(`Synced robots.txt and sitemap.xml for ${baseUrl}`)
