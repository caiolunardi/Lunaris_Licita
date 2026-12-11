#!/usr/bin/env python3
"""Read-only discovery of potential R162 sources; never prints source or credentials."""
import argparse
import json
import os
import re
import subprocess
from pathlib import Path

SCOPES = ("web/src", "web/ui/worker", "web/integration", "web/tests", "migrations", "src", "lib", "app")
MARKERS = r"importacoes_externas|documento_identidades_externas|referencia_item_externa|adicionarContratacaoPncp|importarContratacaoPncp|importarDocumentosPncp|pncp.{0,20}import|import.{0,20}pncp"
PATH_HINT = re.compile(r"r162|pncp.*import|import.*pncp|documento_identidades_externas", re.I)
SHA = re.compile(r"^[0-9a-f]{40,64}$")

def scan(root):
    root = str(Path(root).resolve())
    env = dict(os.environ, GIT_OPTIONAL_LOCKS="0", GIT_TERMINAL_PROMPT="0")
    def git(*args, empty=False):
        r = subprocess.run(["git", "--no-optional-locks", "-C", root, *args], env=env,
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
        if r.returncode and not (empty and r.returncode == 1):
            raise RuntimeError("git command failed: " + args[0])
        return r.stdout.decode("utf-8", "replace")
    head = git("rev-parse", "--verify", "HEAD").strip()
    refs = git("for-each-ref", "--format=%(objectname)", "refs/heads", "refs/remotes", "refs/stash").splitlines()
    tips = sorted({head, *[r for r in refs if SHA.fullmatch(r)]})
    paths = git("ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *SCOPES).split("\0")
    worktree = git("grep", "-l", "-I", "-i", "-E", "--untracked", "--exclude-standard", MARKERS, "--", *SCOPES, empty=True).splitlines()
    matches = []
    for tip in tips:
        files = git("grep", "-l", "-I", "-i", "-E", MARKERS, tip, "--", *SCOPES, empty=True).splitlines()
        if files:
            matches.append({"sha": tip, "paths": sorted({p.partition(":")[2] for p in files})})
    history = git("log", "--all", "--reflog", "--regexp-ignore-case", "--extended-regexp",
                  "--grep=R162|importa.{0,20}PNCP|PNCP.{0,20}importa", "--format=%H",
                  "--max-count=100").splitlines()
    return {"head": head, "ref_tips_scanned": len(tips),
            "worktree_path_hints": sorted({p for p in paths if PATH_HINT.search(p)}),
            "worktree_marker_paths": sorted(set(worktree)),
            "ref_marker_matches": matches, "history_candidates": sorted(set(history)),
            "limitations": ["Candidate matches are not proof of an implemented importer.",
                            "Only this checkout and locally available refs/reflog messages are inspected.",
                            "Ignored files, other checkouts, cloud deployments and unreachable objects are not inspected.",
                            "No source contents, credentials or remote operations."]}

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("repository", nargs="?", default=".")
    args = parser.parse_args()
    print(json.dumps(scan(args.repository), ensure_ascii=False, indent=2))
