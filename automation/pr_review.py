#!/usr/bin/env python3
"""Local-only, fail-closed deterministic quality review. No external model or secrets.

This is advisory static analysis, not a human approval or proof of build/test
execution. Required CI and the independent human approval gate remain separate.
"""
import json
import os
from pathlib import Path
import re
import subprocess
import sys

OUTPUT = Path(os.environ.get("USAYD_REVIEW_OUT", "review_output.json"))
SHA = re.compile(r"^[0-9a-f]{40}$")
SECRET_PATTERNS = (
    r"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED |)PRIVATE KEY-----",
    r"(?i)(?:api_key|secret_key|password|aws_secret_access_key)\s*[:=]\s*[\"'][A-Za-z0-9_+/=-]{18,}",
    r"\bgh[pousr]_[a-zA-Z0-9]{30,}\b",
    r"\bgithub_pat_[A-Za-z0-9_]{35,}\b",
    r"\bsk-[A-Za-z0-9_-]{25,}\b",
    r"\bAIza[0-9A-Za-z_-]{35}\b",
)
CREDENTIAL_PATH = re.compile(
    r"(^|/)(?:id_rsa|id_ed25519|\.env(?:\.[^/]+)?|[^/]+\.(?:pem|key|p12|pfx))$", re.I
)
DEBUG = re.compile(r"\b(?:debugger\s*;|console\.(?:log|debug)\s*\()")
GENERATED = {"pnpm-lock.yaml"}
CODE_SUFFIXES = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"}


def git(*args):
    return subprocess.check_output(["git", *args], stderr=subprocess.PIPE, timeout=30)


def finding(severity, path, message, fix):
    return dict(severity=severity, file=path, message=message, suggested_fix=fix)


def secret(text):
    return any(re.search(pattern, text) for pattern in SECRET_PATTERNS)


def review(base, head):
    if not (SHA.fullmatch(base) and SHA.fullmatch(head)):
        raise ValueError("Missing or invalid exact commit references")
    for ref in (base, head):
        if git("rev-parse", "--verify", ref + "^{commit}").decode().strip() != ref:
            raise ValueError("Commit reference mismatch")
    # Match pull-request semantics; use the actual common ancestor and exact head.
    ancestor = git("merge-base", base, head).decode().strip()
    names = git("diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", ancestor, head)
    files = [p.decode("utf-8") for p in names.split(b"\0") if p]
    if not files:
        raise ValueError("Empty PR diff")
    reviewable = [f for f in files if f not in GENERATED]
    limit = 80 if "package.json" in files else 35
    if len(reviewable) > limit or len(files) > 100:
        raise ValueError("Too many changed files; split the PR")
    diff = git("diff", "--no-ext-diff", "--no-renames", "--unified=0", ancestor, head, "--")
    if len(diff) > 2_000_000:
        raise ValueError("Diff exceeds absolute review limit")
    bounded = git("diff", "--no-ext-diff", "--no-renames", ancestor, head, "--", ".", ":!pnpm-lock.yaml")
    if len(bounded) > (250_000 if "package.json" in files else 65_000):
        raise ValueError("Reviewable diff exceeds limit; split the PR")
    added_lines = []
    in_hunk = False
    for line in diff.decode("utf-8").splitlines():
        if line.startswith("diff --git "):
            in_hunk = False
        elif line.startswith("@@ "):
            in_hunk = True
        elif in_hunk and line.startswith("+"):
            added_lines.append(line[1:])
    added = "\n".join(added_lines)
    findings = []
    if secret(added):
        findings.append(finding("P0", "diff", "Potential credential in added lines",
                                "Remove and rotate exposed credentials; use secret storage"))
    for path in files:
        # Check exact commit content, not the runner's working tree.
        if git("ls-tree", "-z", head, "--", path) == b"":
            continue  # deletion is permitted for credential cleanup
        if CREDENTIAL_PATH.search(path) and not path.endswith(".env.example"):
            findings.append(finding("P0", path, "Credential-like file changed",
                                    "Remove credential files; use an example without values"))
        if path.endswith(".json"):
            try:
                json.loads(git("show", head + ":" + path).decode("utf-8"))
            except (ValueError, UnicodeError):
                findings.append(finding("P0", path, "Invalid JSON", "Correct JSON syntax"))
        parts = Path(path).parts
        if (Path(path).suffix in CODE_SUFFIXES and parts and parts[0] == "src"
                and not any(part in {"__tests__", "__fixtures__"} for part in parts)
                and not re.search(r"\.(test|spec)\.", path)):
            content = git("show", head + ":" + path).decode("utf-8")
            if DEBUG.search(content):
                findings.append(finding("P1", path, "Production debug statement",
                                        "Remove debug output or use approved logging"))
    return files, findings


def emit(status, files, findings, error=""):
    payload = dict(status=status, findings=findings, error=error, changed_files=files,
                   mode="local-deterministic", governance_note=(
                       "Local static evidence only; never human approval. "
                       "Required CI and independent approval rules still apply."))
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as stream:
            stream.write(f"\n### Local PR code quality review\n- Status: **{status}**\n"
                         f"- Findings: {len(findings)}\n- {payload['governance_note']}\n")
    print(json.dumps(payload, ensure_ascii=False))
    return 0 if status == "PASS" else 1


def main():
    try:
        files, findings = review(os.environ.get("BASE_SHA", ""), os.environ.get("HEAD_SHA", ""))
        return emit("BLOCK" if findings else "PASS", files, findings)
    except (ValueError, OSError, UnicodeError, subprocess.SubprocessError) as exc:
        return emit("BLOCK", [], [], "Review unavailable: " + type(exc).__name__)


if __name__ == "__main__":
    sys.exit(main())
