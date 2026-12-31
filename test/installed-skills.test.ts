// The lint and format ignores: installed skill files stay out of both tools,
// through `.agents/skills/` and through the `.claude/skills/` links to it.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { getFileInfo } from "prettier";

const root = fileURLToPath(new URL("../", import.meta.url));

// Lists files under a repository path, following links to directories.
function filesUnder(path: string): string[] {
  return readdirSync(join(root, path)).flatMap((name) => {
    const child = `${path}/${name}`;
    return statSync(join(root, child)).isDirectory()
      ? filesUnder(child)
      : [child];
  });
}

for (const directory of [".agents/skills", ".claude/skills"]) {
  describe(`installed skill files under ${directory}`, () => {
    const files = filesUnder(directory);

    it("are ignored by Prettier", async () => {
      assert.ok(files.length > 0);
      const formatted: string[] = [];
      for (const file of files) {
        const { ignored } = await getFileInfo(join(root, file), {
          ignorePath: join(root, ".prettierignore"),
        });
        if (!ignored) formatted.push(file);
      }
      assert.deepEqual(formatted, []);
    });

    it("are not selected by oxlint", () => {
      const selected = execFileSync(
        process.execPath,
        [join(root, "node_modules/oxlint/bin/oxlint"), "--debug=files", "."],
        { cwd: root, encoding: "utf8" },
      )
        .split(/\r?\n/)
        .map((file) => file.replaceAll("\\", "/").replace(/^\.\//, ""));
      assert.ok(selected.includes("src/index.ts"));
      assert.deepEqual(
        selected.filter((file) => file.startsWith(`${directory}/`)),
        [],
      );
    });
  });
}
