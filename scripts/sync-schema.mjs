import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import PocketBase from 'pocketbase'

const PHIO_MOTHERSHIP_URL =
    process.env.PHIO_MOTHERSHIP_URL ||
    'https://pockethost-central.pockethost.io'

function getPhioConfigPath() {
    if (process.env.PHIO_HOME) {
        return join(process.env.PHIO_HOME, 'config.json')
    }
    const xdgConfigHome =
        process.env.XDG_CONFIG_HOME || join(homedir(), '.config')
    return join(xdgConfigHome, 'phio-nodejs', 'config.json')
}

function getInstanceName() {
    if (process.env.PHIO_INSTANCE_NAME) {
        return process.env.PHIO_INSTANCE_NAME
    }
    const phioConfigPath = resolve(process.cwd(), '.phioconfig')
    if (existsSync(phioConfigPath)) {
        const cfg = JSON.parse(readFileSync(phioConfigPath, 'utf8'))
        if (cfg?.instanceName) return cfg.instanceName
    }
    return 'blinks'
}

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms))
}

/**
 * Restarts the PocketHost instance if currently running and pings /api/health
 * so PocketBase boots with the newly deployed pb_migrations/ and updates prod's DB schema.
 * Uses the existing phio login session without requiring extra env vars.
 */
export async function syncProdSchema() {
    const phioConfigPath = getPhioConfigPath()
    if (!existsSync(phioConfigPath)) {
        throw new Error(
            `phio config not found at ${phioConfigPath}. Run 'npx phio login' first.`
        )
    }

    const phioConfig = JSON.parse(readFileSync(phioConfigPath, 'utf8'))
    if (!phioConfig?.pb_auth) {
        throw new Error("phio is not logged in. Run 'npx phio login' first.")
    }

    const pb = new PocketBase(PHIO_MOTHERSHIP_URL)
    pb.authStore.loadFromCookie(phioConfig.pb_auth)
    if (!pb.authStore.isValid) {
        throw new Error(
            "phio session expired. Run 'npx phio login' to refresh it."
        )
    }

    const instanceName = getInstanceName()
    const instance = await pb
        .collection('instances')
        .getFirstListItem(
            `id='${instanceName}' || subdomain='${instanceName}' || cname='${instanceName}'`
        )

    try {
        if (instance.status !== 'idle') {
            console.log(
                `\nRestarting prod instance '${instance.subdomain}' to apply pb_migrations...`
            )
            await pb
                .collection('instances')
                .update(instance.id, { power: false })
            await sleep(1500)
            await pb
                .collection('instances')
                .update(instance.id, { power: true })
        } else {
            console.log(
                `\nWaking prod instance '${instance.subdomain}' to apply pb_migrations...`
            )
            if (!instance.power) {
                await pb
                    .collection('instances')
                    .update(instance.id, { power: true })
            }
        }
    } catch (err) {
        console.warn(
            `Skipping remote instance restart (${err?.message || err}). Restart from PocketHost dashboard if new pb_migrations were added.`
        )
    }

    const host = instance.cname || `${instance.subdomain}.pockethost.io`
    const healthUrl = `https://${host}/api/health`
    const res = await fetch(healthUrl)
    if (!res.ok) {
        throw new Error(
            `Health check failed at ${healthUrl} (HTTP ${res.status})`
        )
    }
    console.log(
        `Prod schema migrations applied (${healthUrl} -> HTTP ${res.status}).`
    )
}

if (import.meta.url === `file://${process.argv[1]}`) {
    syncProdSchema().catch((err) => {
        console.error('Schema sync failed:', err?.message || err)
        process.exit(1)
    })
}
