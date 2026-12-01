# EZgit — GitHub Integration

**Module:** GitHub module inside `apps/api` (the only place GitHub is contacted).
**Status:** Phase 2 implemented. Authorization model decided (§2.2); repository
ownership decided (§5). Tokens never reach the browser.

---

## 1. Goals

- Connect a learner's GitHub account with least privilege.
- Provision and manage public tutorial repositories (`tutorial-1`, …).
- Support repo lifecycle: create, list, rename/sequence, delete, reset.
- Never expose GitHub tokens to the browser; never store secrets in tutorial
  repositories.

## 2. Integration model

### 2.1 Authorization model comparison (Phase 2 requirement)

| Model                                                  | Token lifetime                                                           | Permission granularity                                                                                  | Repo provisioning                                                                                                          | Revocation UX                                                                | Ops complexity                                             | Verdict                                                                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **GitHub App + user authorization ("user-to-server")** | Short-lived, expiring tokens (auto refresh possible); revocable per user | Fine-grained, least privilege (e.g. only `administration:write` + `contents:write` on the user's repos) | Created repos are owned by the **user**; App can manage repos it is scoped to                                              | One click in user's GitHub settings; `installation.deleted` webhook optional | Highest (App registration, private key, optional webhooks) | **Chosen**                                                                                                                |
| GitHub App installation (org/user install)             | Short-lived installation tokens, minted on demand                        | Fine-grained                                                                                            | Repos created **under the installation** — ownership model changes (task §"materially changes ownership" ⇒ needs approval) | Uninstall removes everything at once                                         | High                                                       | Rejected for MVP: shifts repository ownership away from the user's personal account (ROADMAP #3 decided user-owned repos) |
| Classic OAuth App (web application flow)               | Non-expiring OAuth tokens until manually revoked                         | Coarse OAuth scopes (`public_repo` covers ALL public repos — excessive)                                 | User-owned ✓                                                                                                               | User must find Applications settings; no expiry safety                       | Low                                                        | Rejected: `public_repo` scope violates least privilege; long-lived tokens increase blast radius                           |
| PAT-based (user pastes a token)                        | Whatever the user chooses                                                | User-defined, usually over-broad                                                                        | User-owned ✓                                                                                                               | User regenerates manually                                                    | Lowest                                                     | Rejected: tokens handled in UI (violates "no access tokens exposed to frontend"); high user error rate                    |

### 2.2 Decision: GitHub App with user authorization

The GitHub **App user-authorization flow** (OAuth through the App) is the
implemented model:

1. The learner clicks **Connect GitHub** → `GET /api/v1/auth/github/start`
   redirects to GitHub's authorize endpoint with a validated `state`.
2. GitHub redirects back to
   `<API_PUBLIC_URL>/api/v1/auth/github/callback`; the API validates state
   (HMAC-signed double-submit cookie), exchanges the code, reads the GitHub
   profile, links/creates the EZgit user, seals the token (AES-256-GCM), and
   opens an EZgit session cookie.
3. **EZgit identity ≠ GitHub authorization** (enforced in code): the session
   identifies the EZgit `User` row; the `GitHubConnection` row authorizes
   repository operations and can expire or be revoked independently — the
   user stays signed in and sees a _Reconnect GitHub_ state instead.

Users without a GitHub account see an onboarding card explaining what GitHub
is, with a **Create a GitHub account** link (https://github.com) and the option
to continue without connecting (PRD J1). OAuth `scope` is left empty — GitHub
App permissions (not scopes) define the least-privilege set (§3).

## 3. Permissions (least privilege)

| Capability                           | Minimum permission                                                                 | Phase            |
| ------------------------------------ | ---------------------------------------------------------------------------------- | ---------------- |
| Read profile / email                 | `read:user`, `user:email`                                                          | 2                |
| Create tutorial repos                | Administration on user repos (App: `administration:write` scoped to created repos) | 2                |
| Read/write repo content (clone/push) | `contents:read/write` on tutorial repos                                            | 2/3              |
| List own repos                       | `administration:read` or user repo list                                            | 2                |
| Delete tutorial repo                 | `administration:write`                                                             | 2                |
| Webhooks                             | `metadata:read` + webhook secret                                                   | 2 (optional MVP) |

- Do **not** request organization-wide or unrelated repository access.
- Deleting requires suitable administration permission; if absent, guide the
  user to GitHub instead of failing silently (PRD J4).
- Review the permission set before Phase 2 implementation and after any
  feature that adds GitHub operations.

## 4. Token handling

| Rule           | Detail                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Storage        | Installation/OAuth tokens encrypted at rest (KMS/secret store in prod; env-sealed dev), never in plain DB columns, never in repo files |
| Lifetime       | Prefer short-lived installation tokens (≈1 h), minted on demand                                                                        |
| Scope          | Per-user, per-session for git operations; API-wide tokens only for provisioning                                                        |
| Browser        | **Never** — no token in cookies, localStorage, URLs, or API responses                                                                  |
| Worker         | Receives only short-lived, session-scoped credentials brokered by the API; never the App private key (docs/SECURITY.md)                |
| Logging        | Tokens redacted everywhere; `Authorization` headers and `x-access-token` URLs are scrubbed from logs                                   |
| Tutorial repos | **No secrets ever committed** — not in initial commits, not in fixtures, not in examples                                               |

## 5. Repository lifecycle

1. **Create** (`tutorial-N`): allocate sequence (docs/DATABASE.md §4) → create
   public repo via API → optional scaffold commit (license/readme per content
   plan) → persist `Project` row.
2. **List**: user's tutorial repos → project list (sidebar).
3. **Reset**: per [GIT-ENGINE.md](GIT-ENGINE.md) §8; destructive modes need
   explicit confirmation.
4. **Delete**: in-product when permission allows (soft-delete row +
   GitHub delete); otherwise link the user to GitHub settings with exact
   instructions. Deletion never renumbers remaining projects.

## 6. Rate limits & errors

- GitHub REST: 5,000 req/h authenticated (App installation tokens share the
  installation quota). Track `x-ratelimit-*` headers; degrade gracefully.
- Map failures to stable codes (`@ezgit/shared-types`):
  - 401/403 → `GITHUB_PERMISSION_DENIED` / `GITHUB_NOT_CONNECTED`
  - 429 or exhausted quota → `GITHUB_RATE_LIMITED` (retry-after surfaced)
  - 5xx/network → `GITHUB_UPSTREAM_ERROR`
- All GitHub calls: bounded retries with exponential backoff + jitter;
  idempotency keys for repo creation.

## 7. Webhooks (optional MVP)

- Events of interest: `installation.deleted` (revoke connection),
  `repository.deleted` (mark project `error`/`deleted`).
- Verify `X-Hub-Signature-256` with the webhook secret; reject unsigned.
- Webhook handling must be idempotent.

## 8. Decision record (was: open decisions)

1. **Authorization model — RESOLVED (Phase 2):** GitHub App with user
   authorization (§2.2). Installation-only model would move repository
   ownership to the installation and was rejected for MVP.
2. **Repository ownership — RESOLVED (Phase 2):** repositories are created
   PUBLIC under the authenticated user's personal GitHub account
   (`<user>/tutorial-N`), independent per project (ROADMAP #3).
3. **Name collisions — RESOLVED (Phase 2):** backend allocates
   `max(sequenceNo)+1` per workspace; if the name already exists on GitHub the
   number is consumed by a soft-deleted tombstone, the sequence advances, and
   the UI shows a `name_skipped` notice. Deleted numbers are NEVER reused
   (DATABASE.md §4).
4. **Auto-push vs. explicit sync — OPEN (deferred past Phase 3):** affects token usage with
   the execution engine.
5. **Webhooks — post-MVP (optional §7):** not required for the Phase 2 flows
   (reconnect is detected on API use; disconnect revokes the token directly).

## 9. Implemented API surface (Phase 2)

| Endpoint                                                      | Auth                                 | Behavior                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/auth/github/start`                               | public                               | Sets HMAC `state` cookie → redirects to GitHub authorize                                                                |
| `GET /api/v1/auth/github/callback`                            | public                               | Validates state + code, links/creates user, seals token, sets session cookie, redirects to `WEB_ORIGIN/?auth=connected` |
| `GET /api/v1/github/connection`                               | session                              | `GitHubConnectionInfo` (login, status, needsReconnect, settings URL) or `null`                                          |
| `DELETE /api/v1/github/connection`                            | session                              | Best-effort token revocation at GitHub + local removal; session survives                                                |
| `GET/POST /api/v1/projects`, `DELETE /api/v1/projects/:id`, … | session (+ GitHub token server-side) | Repository management (§5)                                                                                              |

Error mapping (implemented in `GitHubClient`, tested offline): 401/403 →
`GITHUB_PERMISSION_DENIED`, 403 + exhausted quota / 429 → `GITHUB_RATE_LIMITED`
(with `retryAfterSeconds`), 404 → `NOT_FOUND`, 422 name collision →
`PROJECT_NAME_COLLISION`, 5xx/network → `GITHUB_UPSTREAM_ERROR` (bounded
retries with backoff + jitter on idempotent requests only).

(Full decision list with owners: [ROADMAP.md](ROADMAP.md).)
