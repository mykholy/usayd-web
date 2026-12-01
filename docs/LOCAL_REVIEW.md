# Web review policy — local only

The owner explicitly requested local review without external AI on 2026-12-01.
The `independent-ai-review` job is deterministic static analysis, not an AI
service, despite retaining its existing job identifier for compatibility.
No external API, model key, external-diff authorization variable, or write
permission is used by this workflow. Its results are available in the job
summary and logs. Only PASS exits zero; tests cover negative cases and exact
commit selection. The separate Web CI and Human Approval Gate remain unchanged
and must pass as required. Do not treat local checks as a human review or
independent security signoff. No automatic merge is initiated by this review job.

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
