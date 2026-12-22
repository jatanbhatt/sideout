# Publishing Sideout

GitHub holds the shared code. The [live Site](https://sideout.jadekid512.chatgpt.site/) has its own source checkout, secrets, account permissions and video storage. This repository has no production deployment credentials. GitHub collaborators can edit code without gaining access to the owner account.

## Web release

The initial GitHub tag `sites-v12` corresponds to the published web source at Sites commit `6c9b9f8753b046c906438ca5fae7bcd579dc69be`, except for the private configuration and timing data. Use the last successfully published GitHub tag as the next base.

1. Select the reviewed commit on `main`. Run the tests, typecheck and production build described in the README.
2. In the Site owner's Codex session, open the **existing** Sideout Site through Sites and use its current, clean source checkout. Check for independent edits since the previous release. Reconcile any conflicting changes before publishing.
3. From this repo, preview the change against the Sites checkout. Replace the path and base tag as appropriate.

```sh
python3 tools/prepare-release.py /path/to/sideout-sites-checkout --base sites-v12 --revision HEAD
```

4. Review the summary. Repeat the command with `--apply` to apply the web diff locally. The script skips the Mac helper, checks the patch, and refuses direct changes to the hosted manifest or private timings. Merge intentional changes to those files separately, retaining live data. Never copy the placeholder binding over the hosted one.
5. Inspect the resulting diff in the Sites checkout. Use the Sites build, save and deploy flow for the existing Site. Preserve the audience, storage binding and secrets. No GitHub push automatically publishes. Review changes involving access, data or storage separately.
6. Verify signed-out access to the builder, locked match data, team playback and owner controls. After verification, tag the exact GitHub commit with the new Sites version and push that tag. Record any differences made during publication.

### Prompt for the owner

> Use the Sites skill to prepare a release of the existing Sideout Site from the reviewed main commit in jatanbhatt/sideout. Read DEPLOYMENT.md. Compare the current Sites source with the last published GitHub tag. Apply only reviewed web changes, keeping the original project binding, match timings, secrets, access rules and stored videos. Run checks and show me the preview and diff before publishing. After I approve, publish to the existing URL, verify viewer and owner access and tag the released GitHub commit.

## Mac changes and rollback

Changes in `companion/` ship by updating the Mac checkout and restarting the helper when no jobs are active. Keep the private data folders in place. The original Mac installation is separate from this checkout. Review differences in its local paths before updating it.

For a bad web release, restore the last working Sites version and revert the corresponding GitHub change in a new pull request. Version rollback covers code only. Back up data separately before migrations.
