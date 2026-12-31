import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  npmPublishRequired,
  publishGitHub,
  releaseNotes,
} from "../scripts/release.ts";

describe("release notes", () => {
  const notes = "- Added a feature.\n\n### Migration\n\n    run this";
  const changelog = `# Changelog

## 0.4.0

${notes}

## 0.3.0

- Earlier release.
`;

  it("keeps the selected section's Markdown without its heading or adjacent notes", () => {
    assert.equal(releaseNotes("v0.4.0", "0.4.0", changelog), notes);
    assert.equal(
      releaseNotes("v0.3.0", "0.3.0", changelog),
      "- Earlier release.",
    );
  });

  it("rejects a different tag or a version outside plain major.minor.patch", () => {
    assert.throws(() => releaseNotes("v0.4.1", "0.4.0", changelog), /tag/);
    for (const version of ["01.2.3", "1.2", "1.2.3-rc.1", "1.2.3+build"]) {
      assert.throws(
        () => releaseNotes(`v${version}`, version, `## ${version}\nNotes`),
        /version/,
      );
    }
  });

  it("requires one exact, non-empty version section", () => {
    for (const text of [
      "## 0.4.0 - today\nNotes",
      "## 0.4.0\n  \n## 0.3.0\nOld notes",
      changelog + "## 0.4.0\nMore notes",
    ]) {
      assert.throws(() => releaseNotes("v0.4.0", "0.4.0", text), /CHANGELOG/);
    }
  });
});

describe("npm publication", () => {
  const tarball = Buffer.from("tarball");

  it("publishes only when the exact version is absent", async () => {
    assert.equal(
      await npmPublishRequired(new Response(null, { status: 404 }), tarball),
      true,
    );
    await assert.rejects(
      npmPublishRequired(new Response(null, { status: 503 }), tarball),
      /503/,
    );
  });

  it("skips a byte-identical version and stops on different or missing integrity", async () => {
    const integrity =
      "sha512-WBQM9fuLkpBn60cFcU9GUnOBEyhwVxbOpyle0gD/abK/W01QtcFtEsDGj3RZYWrpP2UxasHjQ2plCE6FrzLYdg==";
    const version = Response.json({ dist: { integrity } });
    assert.equal(await npmPublishRequired(version, tarball), false);
    for (const dist of [{ integrity: "sha512-other" }, {}]) {
      await assert.rejects(
        npmPublishRequired(Response.json({ dist }), tarball),
        /integrity/,
      );
    }
  });
});

describe("GitHub publication", () => {
  const files = new Map([
    ["postern.tgz", Buffer.from("tarball")],
    ["SHA256SUMS", Buffer.from("checksums")],
  ]);
  const tarball = {
    name: "postern.tgz",
    digest:
      "sha256:db4b4d0d1cb480bf9aeea253771c00febe627f236765fa37d6a5614f079a3aa0",
  };
  const sums = {
    name: "SHA256SUMS",
    digest:
      "sha256:d3beb16ca27a9fc332b55f526e1c8da6db0b2f58d50c9d27d59e15e23a4e35a8",
  };
  const release = {
    tag_name: "v0.4.0",
    name: "Postern 0.4.0",
    body: "- Notes",
    draft: false,
    prerelease: false,
    assets: [sums, tarball],
  };

  function publish(existing?: typeof release) {
    const writes: string[][] = [];
    function gh(args: string[]) {
      if (args[0] === "api")
        return JSON.stringify([
          [{ ...release, tag_name: "v0.3.0" }],
          existing ? [existing] : [],
        ]);
      writes.push(args);
      return "";
    }
    publishGitHub(gh, "0.4.0", release.body, files);
    return writes;
  }

  it("creates an ordinary release with the exact notes and both assets on the pushed tag", () => {
    assert.deepEqual(publish(), [
      [
        "release",
        "create",
        "v0.4.0",
        "--verify-tag",
        "--title",
        "Postern 0.4.0",
        "--notes",
        "- Notes",
        "postern.tgz",
        "SHA256SUMS",
      ],
    ]);
  });

  it("leaves an identical published release alone", () => {
    assert.deepEqual(publish(release), []);
  });

  it("rejects changed metadata, missing files or different bytes", () => {
    for (const change of [
      { name: "Other" },
      { body: "Other" },
      { prerelease: true },
      { assets: [tarball] },
      { assets: [sums, { ...tarball, digest: "sha256:other" }] },
      { assets: [tarball, { ...sums, digest: "sha256:other" }] },
    ]) {
      assert.throws(() => publish({ ...release, ...change }), /release/);
    }
  });

  it("resumes a matching draft without replacing an uploaded file", () => {
    assert.deepEqual(publish({ ...release, draft: true, assets: [tarball] }), [
      ["release", "upload", "v0.4.0", "SHA256SUMS"],
      ["release", "edit", "v0.4.0", "--draft=false", "--verify-tag"],
    ]);
  });
});
