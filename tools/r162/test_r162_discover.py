import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path
spec = importlib.util.spec_from_file_location("discover", Path(__file__).with_name("r162-discover.py"))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class DiscoveryTest(unittest.TestCase):
    def test_read_only_local_branch_and_untracked(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            def git(*args):
                return subprocess.check_output(["git", "-C", d, *args], text=True).strip()
            git("init", "-q")
            git("config", "user.name", "Synthetic")
            git("config", "user.email", "synthetic@invalid.test")
            (root / "README.md").write_text("baseline", encoding="utf-8")
            git("add", "README.md")
            git("commit", "-qm", "baseline")
            base = git("rev-parse", "HEAD")
            git("checkout", "-qb", "local-r162")
            p = root / "web/src/pncp/import.mjs"
            p.parent.mkdir(parents=True)
            p.write_text("export const importarContratacaoPncp = 1;", encoding="utf-8")
            git("add", ".")
            git("commit", "-qm", "R162 synthetic")
            candidate = git("rev-parse", "HEAD")
            git("checkout", "--detach", base)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text("const documento_identidades_externas = 1;", encoding="utf-8")
            before = git("status", "--porcelain")
            result = mod.scan(d)
            self.assertEqual(result["head"], base)
            self.assertIn(candidate, result["history_candidates"])
            self.assertIn("web/src/pncp/import.mjs", result["worktree_marker_paths"])
            self.assertTrue(any(x["sha"] == candidate for x in result["ref_marker_matches"]))
            self.assertEqual(git("status", "--porcelain"), before)
            self.assertEqual(git("rev-parse", "HEAD"), base)

if __name__ == "__main__":
    unittest.main()
