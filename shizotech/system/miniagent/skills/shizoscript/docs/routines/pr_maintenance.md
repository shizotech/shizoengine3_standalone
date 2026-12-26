# Routine: PR maintenance

The prompt of the cloud routine *Daily PR maintenance (shizoscript3_source)* (claude.ai/code/routines, started
by its schedule at 05:00 UTC). The routine is the source of its behaviour: change it there and here together.
Since 2026-11-11 it keeps a PR head checked when the PR diff has the same patch-id as the checked head, and it
reports platform labels the table in `CLAUDE.md` (*Tests on Windows and the Mac*) does not ask for.

---

Daily maintenance of the open pull requests of shizotech/shizoscript3_source. There is no CI
(`.github/workflows-disabled/`); the PR precheck is the check a PR gets before it is merged. Do NOT change code
except when resolving a mechanical conflict in a merge; do not merge the PR into main, close a PR or force-push a
branch. It may merge `main` into a PR branch and push that merge commit; that is not merging the PR.

## Which PRs
Every open, non-draft PR of this repository, from any branch (person or session), with its head commit, base,
mergeability and labels (`gh api --paginate "repos/shizotech/shizoscript3_source/pulls?state=open&per_page=100"` and, for each PR, `gh api --paginate "repos/shizotech/shizoscript3_source/issues/<n>/comments?per_page=100"`), because `gh pr list` uses GraphQL and answers 403 in the cloud containers.
Also read the precheck markers of its comments (a comment containing `<!-- precheck <head sha> -->`).
A stacked PR (base is another branch) is reported but not merged; merge it bottom up or change its base to
`main` first.

## Behind main
For each PR whose base is `main` and whose branch is behind it:

1. Fetch `origin/main` first (`git fetch origin main`), then fetch and check out the PR head:
   `git fetch origin pull/<n>/head:pr<n> && git checkout pr<n`. If the head sha named in a marker is not in the
   checkout, fetch it too (`git fetch origin <marker sha>`).
2. `mb = git merge-base origin/main HEAD`; `paths = git diff --name-only $mb HEAD` (the paths the PR changes);
   `main_paths = git diff --name-only $mb origin/main` (what main changed since the merge base).
3. If `git merge-tree --write-tree origin/main HEAD` exits 0 and `paths` and `main_paths` are disjoint, leave the
   branch alone. When Marc merges it, GitHub can merge a clean PR without a merge commit on the branch; the
   merge does not change any path of the PR. If the tree is clean but main since `$mb` touches a path the PR
   changes, report that as a semantic risk and leave the branch alone too (act on conflicts only); the merge can
   change that path when Marc merges it.
4. If the merge has a conflict, merge `origin/main` into the PR branch, resolve mechanical conflicts only, build
   and test the merged result. Push the merge commit only if the build and tests pass; if they fail, report and
   leave it for the owner. Report a non-mechanical conflict and leave it for the owner.

## What is checked
A PR head is treated as checked when the patch-id of its diff from the merge base equals the patch-id of any checked head, even when the head sha is newer (an identical rebase or a merge that keeps the same patch-id). For every open PR, fetch and check out its head (`git fetch origin pull/<n>/head:pr<n> && git checkout pr<n`) before computing patch-id; the behind-main steps use the same checkout. Compute the current head as `git diff $(git merge-base origin/main HEAD) HEAD | git patch-id --stable`. For every marker head compute `git diff $(git merge-base origin/main <marker sha>) <marker sha> | git patch-id --stable`, with the marker commit fetched if it is absent. If the current patch-id equals any marker's patch-id, the marker still covers the PR; otherwise the head needs a precheck and the precheck writes a marker for the new head after the check. The maintenance hands over every stale head to the precheck in its report; if the precheck cannot post a marker, the maintenance writes `<!-- precheck <new head sha> -->` to the PR comments for every equivalent head, so the schedule does not select it again.

## Labels
List every PR that carries `needs-windows` or `needs-mac` although the table in `CLAUDE.md`, section *Tests on
Windows and the Mac*, gives it no label: scripts, docs, wiki, shaders, assets, tests and portable C++ get none,
unless the table asks for it: Windows-only code (`#ifdef _WIN32` branches, `shz_shell_ext`, `.vcxproj` / `.sln`,
`_testing/windows_app`) gets `needs-windows`; Apple-only code (`#ifdef __APPLE__`, `*.m` / `*.mm`,
`shzscript_macos/`, `_testing/mac_app`) gets `needs-mac`; the "what needs the real machine" row (devices, GPU or
driver behaviour, Retina / HiDPI, Windows paths) also gets a label. Name
the PR, the label and the table row. Do not remove labels a person or session set; report them so the owner can
decide.

## Report
ONE comment or final message: a table PR | head | behind by | merge decision | what it waits for
(precheck marker or equivalent patch-id / platform label / owner review), and the platform-label findings.
Short and concrete, in English. Put the status table in the body of issue #630 if the routine can write there.
