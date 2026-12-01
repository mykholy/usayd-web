import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parent / "pr_review.py"


class ReviewTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)
        self.git("init", "-q")
        self.git("config", "user.name", "Local test")
        self.git("config", "user.email", "test@example.invalid")
        self.write("README.md", "Initial\n")
        self.base = self.commit()

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.root, text=True).strip()

    def write(self, path, content):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")

    def commit(self):
        self.git("add", ".")
        self.git("commit", "-qm", "fixture")
        return self.git("rev-parse", "HEAD")

    def run_review(self, head, base=None):
        env = dict(os.environ, BASE_SHA=self.base if base is None else base,
                   HEAD_SHA=head, USAYD_REVIEW_OUT=str(self.root / "result.json"))
        env.pop("GITHUB_STEP_SUMMARY", None)
        result = subprocess.run([sys.executable, str(SCRIPT)], cwd=self.root, env=env,
                                capture_output=True, text=True)
        data = json.loads((self.root / "result.json").read_text())
        return result.returncode, data

    def test_clean_exact_head(self):
        self.write("src/app/page.tsx", "export default function Page(){return null;}\n")
        head = self.commit()
        # Uncommitted debug statement must not be confused with the reviewed head.
        self.write("src/app/page.tsx", "debugger;\n")
        code, data = self.run_review(head)
        self.assertEqual((code, data["status"], data["mode"]), (0, "PASS", "local-deterministic"))

    def test_secret_in_lockfile(self):
        self.write("pnpm-lock.yaml", "credential: " + "gh" + "p_" + "x" * 36 + "\n")
        code, data = self.run_review(self.commit())
        self.assertEqual((code, data["status"]), (1, "BLOCK"))
        self.assertEqual(data["findings"][0]["severity"], "P0")

    def test_secret_in_header_like_added_line(self):
        self.write("README.md", "++ " + "gh" + "p_" + "x" * 36 + "\n")
        code, data = self.run_review(self.commit())
        self.assertEqual((code, data["status"]), (1, "BLOCK"))

    def test_credential_cleanup(self):
        self.write(".env.local", "EXAMPLE=1")
        self.base = self.commit()
        (self.root / ".env.local").unlink()
        code, data = self.run_review(self.commit())
        self.assertEqual((code, data["status"]), (0, "PASS"))

    def test_debug_tsx(self):
        self.write("src/app/page.tsx", "debugger;\n")
        code, data = self.run_review(self.commit())
        self.assertEqual(code, 1)
        self.assertEqual(data["findings"][0]["severity"], "P1")

    def test_invalid_json(self):
        self.write("package.json", "{invalid")
        code, data = self.run_review(self.commit())
        self.assertEqual(code, 1)
        self.assertEqual(data["findings"][0]["message"], "Invalid JSON")

    def test_env_file(self):
        self.write(".env.local", "EXAMPLE=1")
        code, data = self.run_review(self.commit())
        self.assertEqual(code, 1)
        self.assertEqual(data["findings"][0]["severity"], "P0")

    def test_missing_ref_fails_closed(self):
        code, data = self.run_review(self.base, base="")
        self.assertEqual((code, data["status"]), (1, "BLOCK"))

    def test_empty_diff_fails_closed(self):
        code, data = self.run_review(self.base)
        self.assertEqual((code, data["status"]), (1, "BLOCK"))

    def test_deleted_file(self):
        (self.root / "README.md").unlink()
        code, data = self.run_review(self.commit())
        self.assertEqual((code, data["status"]), (0, "PASS"))


if __name__ == "__main__":
    unittest.main()
