import { spawnSync } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

function collectJsFiles(dir, files = []) {
    for (const entry of readdirSync(dir)) {
        if (entry === 'vendor' || entry === 'node_modules') continue
        const fullPath = join(dir, entry)
        const stat = statSync(fullPath)
        if (stat.isDirectory()) {
            collectJsFiles(fullPath, files)
        } else if (entry.endsWith('.js') || entry.endsWith('.mjs')) {
            files.push(fullPath)
        }
    }
    return files
}

const targets = [
    ...collectJsFiles('scripts'),
    ...collectJsFiles('pb_public/js'),
    ...collectJsFiles('pb_migrations'),
    ...collectJsFiles('pb_hooks/pages'),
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

console.log("Running unit tests...");
const testRes = spawnSync(process.execPath, ["--test", "scripts/unit.test.mjs"], { stdio: "inherit" });
if (testRes.status !== 0) {
    process.exit(testRes.status ?? 1);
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
