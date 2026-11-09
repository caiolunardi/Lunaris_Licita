import { spawnSync } from "node:child_process";

const sha = process.argv[2];
if (!/^[0-9a-f]{40}$/i.test(sha ?? "")) {
  console.error("Uso: node tools/promote-public-lab.mjs <SHA público completo com CI verde>");
  process.exit(2);
}

function git(args, input) {
  const result = spawnSync("git", args, {
    encoding: "utf8",
    input,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error("git " + args.join(" ") + " falhou: " + (result.stderr || result.stdout || "").trim());
  }
  return result.stdout ?? "";
}

function normalizedRemote(name) {
  return git(["remote", "get-url", name]).trim()
    .replace(/^git@github\.com:/i, "https://github.com/")
    .replace(/\.git$/i, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

try {
  const branch = git(["branch", "--show-current"]).trim();
  if (!branch.startsWith("promote/public-lab-")) {
    throw new Error("Execute em uma branch promote/public-lab-* criada a partir de integration.");
  }
  if (git(["status", "--porcelain=v1"]).trim()) {
    throw new Error("A árvore de trabalho precisa estar limpa antes da promoção.");
  }
  if (normalizedRemote("origin") !== "https://github.com/caiolunardi/lunaris_licita") {
    throw new Error("origin não aponta para o repositório privado Lunaris_Licita.");
  }
  if (normalizedRemote("public-lab") !== "https://github.com/caiolunardi/lunaris_licita_public") {
    throw new Error("public-lab não aponta para Lunaris_Licita_Public.");
  }

  const ancestry = spawnSync("git", ["merge-base", "--is-ancestor", "origin/integration", "HEAD"], { windowsHide: true });
  if (ancestry.error) throw ancestry.error;
  if (ancestry.status !== 0) throw new Error("A branch atual não descende de origin/integration; promoção recusada.");

  const publicAncestry = spawnSync("git", ["merge-base", "--is-ancestor", sha, "public-lab/main"], { windowsHide: true });
  if (publicAncestry.error) throw publicAncestry.error;
  if (publicAncestry.status !== 0) throw new Error("O SHA informado não está integrado em public-lab/main; promoção recusada.");

  const allowed = [
    "web/ui/src", "web/ui/worker", "web/ui/tests",
    "web/src", "web/integration", "web/tests",
    "migrations", "tests",
  ];
  const changed = git(["diff", "--name-status", "HEAD", sha, "--", ...allowed])
    .split(/\r?\n/).filter(Boolean);
  const deletions = changed.filter(line => /^D\s/.test(line));
  if (deletions.length) {
    throw new Error("Há deleções no SHA público. Revise-as e aplique-as manualmente; nenhuma deleção foi promovida.\n" + deletions.join("\n"));
  }

  const paths = git(["ls-tree", "-r", "-z", "--name-only", sha, "--", ...allowed])
    .split("\0").filter(Boolean);
  if (!paths.length) throw new Error("Nenhum arquivo permitido foi encontrado no SHA informado.");

  const input = Buffer.from(paths.join("\0") + "\0", "utf8");
  git(["restore", "--source=" + sha, "--staged", "--worktree", "--pathspec-from-file=-", "--pathspec-file-nul"], input);

  const staged = git(["diff", "--cached", "--name-status"]).trim();
  console.log("PROMOTION_STAGED_NO_COMMIT");
  console.log("Source SHA: " + sha);
  console.log("Files in allowlist snapshot: " + paths.length);
  console.log("Staged changes:");
  console.log(staged || "(no content changes in allowlist)");
  console.log("\nReview with: git diff --cached --check; git diff --cached --stat; git diff --cached");
  console.log("This script does not commit, push, merge or deploy.");
} catch (error) {
  console.error("PROMOTION_REFUSED: " + error.message);
  process.exit(1);
}
