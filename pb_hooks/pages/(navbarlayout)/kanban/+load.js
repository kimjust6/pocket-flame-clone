const httpHelpers = require(__hooks + '/lib/http-helpers.js');
const kanbanRepo = require(__hooks + '/lib/kanban-repository.js');
const seo = require(__hooks + '/lib/seo.js');

/**
 * Loader for the To Do page.
 * Checks authentication and loads todos and stages for the current user.
 * @type {import('pocketpages').PageDataLoaderFunc}
 */
module.exports = httpHelpers.withAuth(function (context, user) {
    const canonicalUrl = seo.getCanonicalUrl(context, '/kanban');
    const metadata = seo.buildMetadata({
        title: 'To Do Board — Flame',
        robots: 'noindex, nofollow',
        canonicalUrl
    });

    try {
        return {
            todos: kanbanRepo.getUserTodos(user.id),
            stages: kanbanRepo.getUserKanbanStages(user.id),
            defaultStages: kanbanRepo.DEFAULT_STAGES,
            canonicalUrl,
            metadata,
            user: {
                id: user.id,
                email:
                    typeof user.email === 'function'
                        ? user.email()
                        : user.email || ''
            }
        };
    } catch (e) {
        console.error('Failed to load page data:', e);
        return {
            todos: [],
            stages: kanbanRepo.DEFAULT_STAGES,
            canonicalUrl,
            metadata,
            user: null
        };
    }
});
