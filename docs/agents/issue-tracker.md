# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues on `Ben9boyz/nibify`.

Use **`gh api` (REST)** for every operation. In Claude Code cloud sessions GitHub GraphQL is refused, so `gh issue …` / `gh pr …` porcelain fails there; the REST calls below work both in the cloud and locally.

## Conventions

- **Create an issue**: `gh api repos/Ben9boyz/nibify/issues -f title="..." -f body="$(cat body.md)" -f 'labels[]=ready-for-agent'`. Write multi-line bodies to a file first. The response's `.number` is the issue number, `.id` its database id.
- **Read an issue**: `gh api repos/Ben9boyz/nibify/issues/<n> --jq '{number,title,state,body,labels:[.labels[].name]}'` and `gh api repos/Ben9boyz/nibify/issues/<n>/comments --jq '[.[].body]'`.
- **List issues**: `gh api 'repos/Ben9boyz/nibify/issues?state=open&per_page=100' --jq '[.[] | select(.pull_request|not) | {number,title,labels:[.labels[].name]}]'`, adding `&labels=<label>` to filter. (This endpoint also returns PRs; the `select` drops them.)
- **Comment on an issue**: `gh api repos/Ben9boyz/nibify/issues/<n>/comments -f body="..."`
- **Apply / remove labels**: `gh api repos/Ben9boyz/nibify/issues/<n>/labels -f 'labels[]=<label>'` / `gh api --method DELETE repos/Ben9boyz/nibify/issues/<n>/labels/<label>`. If a label doesn't exist yet, create it first: `gh api repos/Ben9boyz/nibify/labels -f name=<label> -f color=ededed`.
- **Close**: comment first, then `gh api --method PATCH repos/Ben9boyz/nibify/issues/<n> -f state=closed`.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues: read them with `gh api repos/Ben9boyz/nibify/pulls/<n>` (and `/files` for the diff), list open ones with `gh api 'repos/Ben9boyz/nibify/pulls?state=open'` keeping only `author_association` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR` or `NONE`, and comment / label / close through the issues endpoints above (a PR number works there too).

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: `gh api repos/Ben9boyz/nibify/issues/42` has a `pull_request` key when it is a PR.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read the issue and its comments (see above).

## Blocking edges

Use GitHub's **native issue dependencies**: `gh api --method POST repos/Ben9boyz/nibify/issues/<blocked>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/Ben9boyz/nibify/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). Also put a `Blocked by: #<n>, #<n>` line in the body's "Blocked by" section so it's readable anywhere. A ticket is unblocked when every blocker is closed (`issue_dependencies_summary.blocked_by` is 0).

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (`gh api --method POST repos/Ben9boyz/nibify/issues/<map>/sub_issues -F sub_issue_id=<child-db-id>`). Where sub-issues aren't available, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: as in "Blocking edges" above.
- **Frontier query**: list the map's open sub-issues (`gh api repos/Ben9boyz/nibify/issues/<map>/sub_issues`), drop any with an open blocker or an assignee; first in map order wins.
- **Claim**: `gh api repos/Ben9boyz/nibify/issues/<n>/assignees -f 'assignees[]=<login>'`, the session's first write.
- **Resolve**: comment the answer, close the issue, then append a context pointer (gist + link) to the map's Decisions-so-far.
