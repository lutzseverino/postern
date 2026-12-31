# Postern releases

The version lives in `package.json`. Pushing `v<version>` starts
`release.yml`. It validates on Node.js 24 and 26 and packs once on Node.js 24.

- npm receives `@lutzseverino/postern` with provenance. The trusted publisher
  names `release.yml` and the `npm` environment, which accepts only `v*`
  tags and has no required reviewer.
- The GitHub release `Postern <version>` uses the matching `CHANGELOG.md`
  section without its heading. Its assets are the same tarball and `SHA256SUMS`.

## Verify the publication

Check that both public installation jobs passed. They install from npm,
verify registry signatures and provenance, read the release and tag
anonymously, and run the standalone file. To repeat the check locally,
run `node scripts/public-smoke.mjs <version>`. To verify the downloaded
assets together, run `sha256sum --check SHA256SUMS` in their directory.

A retry compares npm integrity and GitHub asset digests with the original
bundle. It can finish a matching draft. A mismatch stops publication.
For an anonymous GitHub rate limit, wait until `retryAt` before retrying.
