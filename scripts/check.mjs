import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const require = createRequire(import.meta.url)
const ejs = require('pocketbase-ejs')

function collectFiles(dir, extensions, files = []) {
    for (const entry of readdirSync(dir)) {
        if (entry === 'vendor' || entry === 'node_modules') continue
        const fullPath = join(dir, entry)
        const stat = statSync(fullPath)
        if (stat.isDirectory()) {
            collectFiles(fullPath, extensions, files)
        } else if (extensions.some((ext) => entry.endsWith(ext))) {
            files.push(fullPath)
        }
    }
    return files
}

const targets = [
    ...collectFiles('scripts', ['.js', '.mjs']),
    ...collectFiles('pb_public/js', ['.js', '.mjs']),
    ...collectFiles('pb_migrations', ['.js', '.mjs']),
    ...collectFiles('pb_hooks/pages', ['.js', '.mjs']),
    'pb_hooks/lib/common.js',
]

console.log(`Checking syntax of ${targets.length} JS/MJS files...`)
for (const file of targets) {
    const res = spawnSync(process.execPath, ['--check', file], {
        stdio: 'inherit',
    })
    if (res.status !== 0) {
        process.exit(res.status ?? 1)
    }
}

const ejsFiles = collectFiles('pb_hooks/pages', ['.ejs'])
console.log(`Compiling ${ejsFiles.length} EJS templates...`)
for (const file of ejsFiles) {
    try {
        ejs.compile(readFileSync(file, 'utf8'), { filename: file })
    } catch (err) {
        console.error(`EJS compile error in ${file}:`, err?.message || err)
        process.exit(1)
    }
}

console.log('Syncing SEO files...')
const seoRes = spawnSync(process.execPath, ['scripts/generate-seo-files.mjs'], {
    stdio: 'inherit',
})
if (seoRes.status !== 0) {
    process.exit(seoRes.status ?? 1)
}

console.log('Running unit tests...')
const testRes = spawnSync(
    process.execPath,
    ['--test', 'scripts/unit.test.mjs'],
    { stdio: 'inherit' }
)
if (testRes.status !== 0) {
    process.exit(testRes.status ?? 1)
}

console.log('Building Tailwind CSS...')
const cssRes = spawnSync(
    'npx',
    [
        'tailwindcss',
        '-i',
        './pb_hooks/pages/app.tailwind.css',
        '-o',
        './pb_hooks/pages/app.css',
    ],
    { stdio: 'inherit' }
)
if (cssRes.status !== 0) {
    process.exit(cssRes.status ?? 1)
}

console.log('All checks passed.')
