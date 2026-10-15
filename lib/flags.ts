/**
 * Ship gates for pages whose CONTENT is not ready, as opposed to whose code is
 * not ready.
 *
 * `/team` carries a founding story and a full profile for each co-founder, and
 * every line of that copy is still bracketed placeholder. They are real, named
 * people, so publishing invented credentials for them is not an option: the
 * page is finished code waiting on facts.
 *
 * Two things gate it, because unlinking alone still leaves the URL public:
 *   1. this flag hides the homepage link (components/sections/About.tsx)
 *   2. `.vercelignore` keeps the route out of the deployment entirely
 *
 * To ship it: fill in `role`, `bio` and `focus` per founder plus
 * FOUNDING_STORY in app/team/page.tsx, set CONTENT_IS_PLACEHOLDER there to
 * false and delete DraftNotice, flip this to true, and drop the `app/team`
 * line from `.vercelignore`.
 */
export const TEAM_PAGE_LIVE = false;

/**
 * The founders teaser at the foot of the homepage About plate (names, roles
 * and the "Meet the team" link). Taken down on 2026-10-08 at the user's
 * request; flip back to true to restore it.
 */
export const FOUNDERS_LIVE = false;
