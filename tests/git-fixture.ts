import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { TestContext } from "node:test";

export function branchWithFiles(t: TestContext, files: string[]) {
  const repo = mkdtempSync(join(tmpdir(), "antfarm-git-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync("git", args, {
    cwd: repo,
    timeout: 10_000,
    env: {
      PATH: process.env.PATH, HOME: repo, GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Fixture", GIT_AUTHOR_EMAIL: "fixture@example.invalid",
      GIT_COMMITTER_NAME: "Fixture", GIT_COMMITTER_EMAIL: "fixture@example.invalid",
    },
  });
  git("init", "-q", "-b", "main");
  git("commit", "-q", "--allow-empty", "-m", "initial");
  const branch = "feature";
  git("checkout", "-q", "-b", branch);
  for (const file of files) {
    mkdirSync(dirname(join(repo, file)), { recursive: true });
    writeFileSync(join(repo, file), "test content");
  }
  git("add", "--", ...files);
  git("commit", "-q", "-m", "feature changes");
  return { repo, branch };
}
