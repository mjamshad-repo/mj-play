#!/usr/bin/env bash
#
# Applies the GitHub Flow settings to the repository.
#
# Idempotent: safe to re-run, and the single place these settings are recorded
# so they can be reviewed in a diff rather than remembered from a dashboard.
#
# Requires `gh auth login` first — authentication is yours, not a script's.

set -euo pipefail

REPO="${REPO:-mjamshad-repo/mj-play}"
BRANCH="main"

# Every check in ci.yml. A matrix job's context is "job (value)".
CHECKS=("verify" "build (web)" "build (static)" "e2e")

if ! gh auth status >/dev/null 2>&1; then
  echo "Not authenticated. Run: gh auth login" >&2
  exit 1
fi

echo "==> Repository"
gh repo view "$REPO" --json nameWithOwner,visibility,defaultBranchRef \
  --template '{{.nameWithOwner}} ({{.visibility}}), default branch {{.defaultBranchRef.name}}{{"\n"}}'

echo "==> Merge settings"
# Squash-only: the PR title becomes the commit on main, so history reads as one
# change per PR instead of a stream of work-in-progress commits.
gh api --method PATCH "repos/$REPO" \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -F delete_branch_on_merge=true \
  -F allow_auto_merge=true \
  --jq '"squash-only, auto-delete merged branches: \(.delete_branch_on_merge)"'

echo "==> Branch protection on $BRANCH"
# Note on approvals: required_approving_review_count is 0 because GitHub will
# not let you approve your own pull request. On a solo project a count of 1
# makes main unmergeable. Raise it the moment a second person joins.
#
# enforce_admins is false for the same reason — locking the only maintainer out
# of their own emergency fix is worse than the risk it prevents.
contexts=$(printf '%s\n' "${CHECKS[@]}" | python3 -c 'import json,sys; print(json.dumps([l.strip() for l in sys.stdin if l.strip()]))')

gh api --method PUT "repos/$REPO/branches/$BRANCH/protection" --input - <<JSON >/dev/null
{
  "required_status_checks": {
    "strict": true,
    "contexts": $contexts
  },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "dismiss_stale_reviews": true,
    "require_code_owner_reviews": false,
    "required_approving_review_count": 0
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_linear_history": true,
  "required_conversation_resolution": true
}
JSON
echo "    pull request required; direct pushes to $BRANCH blocked"
echo "    required checks: ${CHECKS[*]}"
echo "    force pushes and branch deletion blocked; linear history enforced"

# Branch tidying is opt-in. An earlier version of this script deleted every
# branch except main unconditionally, which would have closed an open pull
# request by deleting the branch out from under it.
if [[ "${TIDY_BRANCHES:-0}" == "1" ]]; then
  echo "==> Tidying stale branches (branches with open PRs are kept)"
  open_prs=$(gh pr list --repo "$REPO" --state open --json headRefName --jq '.[].headRefName' || true)
  for stale in $(gh api "repos/$REPO/branches" --jq '.[].name' | grep -v "^$BRANCH$" || true); do
    if grep -qx "$stale" <<<"$open_prs"; then
      echo "    keeping $stale (open pull request)"
      continue
    fi
    echo "    deleting $stale"
    gh api --method DELETE "repos/$REPO/git/refs/heads/$stale" >/dev/null
  done
else
  echo "==> Skipping branch tidying (set TIDY_BRANCHES=1 to enable)"
fi

echo
echo "Done. Verify with:"
echo "  gh api repos/$REPO/branches/$BRANCH/protection --jq '{checks: .required_status_checks.contexts, pr_required: (.required_pull_request_reviews != null)}'"
