# v7.0.0 release checklist (historical)

> **Historical record:** this is the checklist used for the `v7.0.0` cut on
> 2026-12-14. It is kept for provenance, not as current GA status. Current
> publication state lives in [PUBLISHING.md](PUBLISHING.md),
> [ROADMAP.yaml](ROADMAP.yaml), and [CHANGELOG.md](../CHANGELOG.md); `7.0.1` is
> the GA-hardening patch in preparation.

> **Release status at the time (2026-12-14):** v7.0.0 is live on npm (`latest`), the GitHub release and assets exist, and the `v7` action tag points at the release commit. The Marketplace listing and social preview are the two owner-UI steps left; no browser session was available to click them. The workflow hardening below is post-release and does not change the published package.

Everything in the repository is implemented. The unchecked items below need
the owner: a commit/push, npm credentials, GitHub release settings, or a
`GITHUB_TOKEN` for the field study. They are ordered so each step only starts
after the previous proof exists.

## 1. Commit and certify

```bash
git add -A
git commit -m "feat: v7 product reset"

npm ci
npm run build
npm run certify:fast
npm run check-fixture-quad
npm run test:coverage:ci
```

`certify:fast` includes `gate-set:check`, `gate:precision`, `action:smoke`,
`conformity`, the contract suite and the script-path gates. The last two only
pass on a committed tree; that is why this is step 1.

## 2. Version and tag

```bash
npm version 7.0.0 --no-git-tag-version
# update action.yml version default to 7.0.0
npm run docs:regen && git diff --exit-code
git commit -am "release: 7.0.0"
git tag v7.0.0
git push origin main --tags
```

The `action-tags.yml` workflow moves the `v7` major tag only after a stable
`v7.x.y` tag exists. Do not put `@v7` in a live example before this succeeds.

## 3. Publish npm

```bash
npm publish --provenance --access public
npm view mjolnir-qa@7.0.0 version
```

## 4. Verify the published artifact

```bash
npx mjolnir-qa@7.0.0 --demo --gate error   # expected exit 1, 3 gate findings
npx mjolnir-qa@7.0.0 --version
```

## 5. Marketplace and discovery

- Publish the Action from the `v7.0.0` release page (owner click).
- Paste the listing text from `docs/DISTRIBUTION-KIT.md`.
- Set the repository description, topics and social preview from
  `docs/DISCOVERY.md`.
- Replace the `@v6`/`@v6.1.0` examples in the kit with `@v7`/`@v7.0.0` and
  commit.

## 6. Field study

```bash
GITHUB_TOKEN=... npm run field-study --repos 300
```

Spot-check at least 20% of a random finding sample, then commit the generated
`docs/FIELD-STUDY.md` and publish post 04 with the real aggregate table.

## 7. Outreach

Use `docs/content/outreach.md` for the ten personalized approaches. Record only
permissioned adopters in `ADOPTERS.md` and in the adoption form.

## 8. Content

The drafts in `docs/content/` are ready. Publish post 01, 02 and 03, then cross-
post to the channels listed in `docs/content/README.md`. Post 04 waits for step 6.

## 9. Day-45 review

Apply the roadmap kill criterion: fewer than 10 external repositories, fewer
than 100 weekly downloads, and no inbound false-positive issue means stop
feature work and pivot to benchmark, content and consulting. If any gate rule
exceeds 10% field FP, demote it before expanding the gate.
