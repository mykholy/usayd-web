# Web review policy — local only

The owner explicitly requested local review without external AI on 2026-12-01.
The `independent-ai-review` job is deterministic static analysis, not an AI
service, despite retaining its existing job identifier for compatibility.
No external API, model key, external-diff authorization variable, or write
permission is used by this workflow. Its results are available in the job
summary and logs. Only PASS exits zero; tests cover negative cases and exact
commit selection. The separate Web CI and Automated Quality Gate V2 must pass. On 2026-12-01 the owner authorized automated engineering review and merge without a routine human-review prerequisite. The former human-approval-gate job ID is retained for compatibility, but the job is explicitly automated. Native protected merge is requested by a separate trusted workflow only after exact-head/base CI, local-review and scope evidence. No admin bypass, fabricated approval or specialist release signoff. Legal, academic, content, financial and deployment decisions remain separate; reserved paths fail closed. Any repository ruleset requiring actual human approval still requires owner-side configuration changes.

`BASE_SHA=<base commit> HEAD_SHA=<head commit> python automation/pr_review.py`
runs the same local checks. Run `python -m unittest discover -s automation -p test_pr_review.py`
for the local reviewer tests. Lockfiles remain scanned for credentials, but do
not count toward the ordinary reviewable diff limit; frozen installation in Web
CI validates their dependency resolution. Static pattern checks are conservative
and do not replace actual security testing. Rollback: revert the review-policy
changes via a reviewed PR.

Third-party GitHub Apps installed outside this workflow are controlled separately
by repository/organization administrators; this policy does not change app
installation permissions.

The unattended merge workflow does not merge changes to its own control plane, dependency locks or tests. The delivery agent verifies those exact diffs and real CI explicitly, then requests a normal protected merge without a routine human reviewer. This prevents self-modifying checks from granting themselves merge authority.
