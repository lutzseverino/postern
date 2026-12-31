import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

export function releaseNotes(tag: string, version: string, changelog: string) {
  assert.match(
    version,
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/,
    "Expected version major.minor.patch",
  );
  assert.equal(tag, `v${version}`, "The tag must match package.json");

  const heading = `## ${version}`;
  const sections = changelog
    .replaceAll("\r\n", "\n")
    .split(/^(?=## )/m)
    .filter((text) => text.split("\n", 1)[0] === heading);
  assert.equal(
    sections.length,
    1,
    `Expected one ${heading} section in CHANGELOG.md`,
  );
  const notes = sections[0]!
    .slice(heading.length)
    .replace(/^\n+/, "")
    .trimEnd();
  assert.ok(notes, `Empty ${heading} section in CHANGELOG.md`);
  return notes;
}

export async function npmPublishRequired(response: Response, tarball: Buffer) {
  if (response.status === 404) return true;
  assert.equal(
    response.status,
    200,
    `npm lookup failed with HTTP ${response.status}`,
  );
  const { dist } = (await response.json()) as { dist?: { integrity?: string } };
  const integrity =
    "sha512-" + createHash("sha512").update(tarball).digest("base64");
  assert.equal(
    dist?.integrity,
    integrity,
    "Published npm integrity differs from the packed tarball",
  );
  return false;
}

type Release = {
  tag_name: string;
  name: string;
  body: string;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; digest: string }[];
};

export function publishGitHub(
  gh: (args: string[]) => string,
  version: string,
  notes: string,
  files: Map<string, Buffer>,
) {
  const tag = `v${version}`;
  const title = `Postern ${version}`;
  // The by-tag endpoint misses drafts left by an interrupted asset upload.
  const pages: Release[][] = JSON.parse(
    gh([
      "api",
      "repos/{owner}/{repo}/releases?per_page=100",
      "--paginate",
      "--slurp",
    ]),
  );
  const release = pages.flat().find((item) => item.tag_name === tag);
  if (!release) {
    gh([
      "release",
      "create",
      tag,
      "--verify-tag",
      "--title",
      title,
      "--notes",
      notes,
      ...files.keys(),
    ]);
    return;
  }

  assert.equal(release.name, title, "GitHub release title differs");
  assert.equal(
    release.body.replaceAll("\r\n", "\n"),
    notes,
    "GitHub release notes differ",
  );
  assert.equal(release.prerelease, false, "GitHub release is a prerelease");
  const missing = new Set(files.keys());
  for (const { name, digest } of release.assets) {
    const bytes = files.get(name);
    assert.ok(
      bytes && missing.delete(name),
      `Unexpected release asset ${name}`,
    );
    const expected =
      "sha256:" + createHash("sha256").update(bytes).digest("hex");
    assert.equal(digest, expected, `GitHub release asset ${name} differs`);
  }
  if (!release.draft) {
    assert.equal(missing.size, 0, "Published release is missing assets");
    return;
  }

  if (missing.size) gh(["release", "upload", tag, ...missing]);
  gh(["release", "edit", tag, "--draft=false", "--verify-tag"]);
}

if (import.meta.main) {
  const { name, version } = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8"),
  );
  const changelog = readFileSync(
    new URL("../CHANGELOG.md", import.meta.url),
    "utf8",
  );
  const notes = releaseNotes(process.env.RELEASE_TAG ?? "", version, changelog);
  const command = process.argv[2];
  if (command === "check") process.exit(0);

  const packed = readdirSync(".").filter((file) => file.endsWith(".tgz"));
  assert.equal(packed.length, 1, "Expected one packed tarball");
  const tarball = packed[0]!;
  execFileSync("sha256sum", ["--check", "SHA256SUMS"], { stdio: "inherit" });
  const bytes = readFileSync(tarball);

  if (command === "npm") {
    const registry = "https://registry.npmjs.org";
    const response = await fetch(
      `${registry}/${name.replace("/", "%2f")}/${version}`,
    );
    if (await npmPublishRequired(response, bytes)) {
      execFileSync(
        "npm",
        [
          "publish",
          `./${tarball}`,
          "--ignore-scripts",
          "--access",
          "public",
          "--provenance",
          `--registry=${registry}`,
        ],
        { stdio: "inherit" },
      );
    } else {
      console.log(`${name}@${version} already matches the packed tarball`);
    }
  } else {
    assert.equal(command, "github");
    publishGitHub(
      (args) => execFileSync("gh", args, { encoding: "utf8" }),
      version,
      notes,
      new Map([
        [tarball, bytes],
        ["SHA256SUMS", readFileSync("SHA256SUMS")],
      ]),
    );
  }
}
