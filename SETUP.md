# Profile README setup

The generator refreshes the dashboard for [`mrte6h`](https://github.com/mrte6h). It uses Node.js 22 or later and has no npm dependencies. Python 3 runs the file validator.

## Publish and enable updates

1. Put these files on the default branch of the public `mrte6h/mrte6h` repository. GitHub displays the root README on the profile. [GitHub profile README requirements](https://docs.github.com/en/account-and-profile/how-tos/profile-customization/managing-your-profile-readme)
2. Enable GitHub Actions for the repository. The workflow declares `contents: write` for its refresh job and uses GitHub's built-in `GITHUB_TOKEN`. Your repository and branch rules must allow this job to push to the default branch. [GitHub Actions token permissions](https://docs.github.com/en/actions/tutorials/authenticate-with-github_token)
3. In **Actions → Refresh profile README**, select the default branch and run with **Generate and validate without publishing** enabled. Check the logs for REST, GraphQL, validation, and permission messages. Run again with the option disabled to publish changed files.
4. Open the profile on desktop and mobile to confirm image delivery, animation playback, and project links.

The schedule runs at 03:17 UTC on Mondays, Wednesdays, and Fridays. GitHub runs scheduled workflows from the default branch and may delay or disable scheduled jobs during periods of inactivity. The workflow serializes refreshes, skips publishing when the generated files match, and uses a regular push so a concurrent branch change fails safely. [GitHub workflow scheduling](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)

## Credentials

- **`GITHUB_TOKEN`** is provided automatically in Actions. It is used for REST, GraphQL, and publishing.
- **`PROFILE_GRAPHQL_TOKEN`** is an optional repository Actions secret for GraphQL reads. Add it under **Settings → Secrets and variables → Actions** if the built-in token cannot read the calendar or pins. Use a token that can read public profile data, such as a classic personal access token with no extra scopes. Use public-only access for this public dashboard. The workflow only uses this secret for GraphQL.
- Locally, set `GITHUB_TOKEN` or `GH_TOKEN` in the shell environment. With GitHub CLI already signed in, supply its token without printing it. An unauthenticated run can fetch public REST data within GitHub's lower rate limit. [GitHub GraphQL authentication](https://docs.github.com/en/graphql/guides/forming-calls-with-graphql)

## Generate and verify locally

```sh
GITHUB_TOKEN="$(gh auth token)" node scripts/generate.mjs
node scripts/generate.mjs --offline
python3 scripts/validate.py
node --check scripts/generate.mjs
node --check scripts/github.mjs
```

Use a Markdown editor's README preview to check the layout locally. For playback, use a preview that renders the relative SVGs as HTML images in a browser. Check at desktop and phone widths, and enable the operating system's reduced-motion setting to verify the static fallback. GitHub applies its own Markdown sanitization, relative URL handling, image serving, and content widths. Confirm the published view after the first workflow run. [GitHub relative images](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#images), [SVG image behavior](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image)

## Data and assets

- The hero displays the name from your GitHub profile. If the profile has no name or an offline run has no saved GitHub data, the hero uses your GitHub username. To edit the subtitle, change `CONFIG.role` in `scripts/generate.mjs` and regenerate the README.
- `scripts/generate.mjs` is the source for the README layout, editorial profile copy, and SVG artwork. `scripts/avatar.json` and `scripts/icons.json` are the original pixel portrait and icon inputs.
- `scripts/github.mjs` fetches public account and paginated repository data from REST and fetches the contribution calendar, annual totals, and pins from GraphQL. The first live run writes `data/github.json` for repeatable offline rendering. The repository listing and account counts come from REST. Language bytes and stars cover public, non-fork projects other than the profile repository. Branch commit counts cover the default branches of up to five recently pushed projects. GraphQL supplies contribution counts and personally attributed commit contributions for GitHub's rolling calendar. The chart shows up to five calendar years, with the current year to date.
- Featured cards follow GitHub pin order when public pinned repositories are available. The fallback selects up to six public, non-fork projects by stars and most recent push. Pinned repositories owned by another account use `assets/projects/<owner>/<repository>.svg`. Previous project art may remain available after it stops appearing on the README.
- A REST failure in the account, repository listing, or language fetch stops the refresh before files are written. An unavailable GraphQL calendar uses the last snapshot and its original dates when one exists. Missing branch commit counts show as unavailable. A GitHub rate limit with a long reset window ends the affected fetch, and the next scheduled or manual run can retry.
- The supplied checkout contains the original artwork and its historical figures. Offline rendering uses that artwork until a live run produces the first snapshot. Every original SVG uses embedded CSS animations and static SVG shapes, including the hero typing, contribution reveal, technology highlights, project badges, focus pulses, divider, and contact arrows. The animations respect reduced motion. The files require no SMIL, JavaScript, external artwork, or GIFs.
