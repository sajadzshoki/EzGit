# EZgit — GitHub Integration

**Module:** GitHub module inside `apps/api` (the only place GitHub is contacted).
**Status:** Phase 0 model — implementation in Phase 2. Authorization model and
repository ownership are **open decisions** (ROADMAP.md).

---

## 1. Goals

- Connect a learner's GitHub account with least privilege.
- Provision and manage public tutorial repositories (`tutorial-1`, …).
- Support repo lifecycle: create, list, rename/sequence, delete, reset.
- Never expose GitHub tokens to the browser; never store secrets in tutorial
  repositories.

## 2. Integration model — GitHub App (preferred)

A GitHub App is the preferred direction (handoff §4.1) because it offers
fine-grained repository permissions and short-lived installation tokens.
Subject to permission-flow validation in Phase 2; alternatives (classic OAuth
App, PAT-based) are fallbacks if validation fails.

### Authorization flows (draft)

1. **User authorization (OAuth via the App):** identify the GitHub account and
   request user-level permissions (email read, user read).
2. **Installation (if App model):** install on the user's account with scoped
   repository access to tutorial repositories only.
3. Keep **EZgit session identity conceptually separate** from GitHub
   authorization: connecting GitHub links accounts; it does not define the
   EZgit session.

Users without a GitHub account: short in-product guide + account-creation link

- return instructions (PRD J1).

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

## 8. Open decisions

1. GitHub App installation vs. user-to-server OAuth vs. combination.
2. Repos created under the user's personal account (assumed) — confirm.
3. Name-collision policy when `tutorial-N` exists or was deleted upstream.
4. Auto-push vs. explicit sync for terminal work (affects token usage).
5. Webhooks in MVP or post-MVP.

(Full list with owners: [ROADMAP.md](ROADMAP.md).)
