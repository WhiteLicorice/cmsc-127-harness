# CMSC 127 Harness for Developers

This file is for the harness developer. The student route is in
[README.md](README.md).

## Build the Page

The parser and the comparator are Python files. The page uses Python and
TypeScript.

`public/` holds the page and its assets:

- `index.html` and `style.css`, the page shell and its style.
- `vendor/mermaid.min.js` and `vendor/MERMAID-LICENSE.txt`, the diagram script
  and its license.
- `app.js`, `panelRegistry.js`, `panelRequest.js`, and `panels/*.js`, the
  compiled TypeScript modules.
- `version.json`, the build stamp that the Pages and Netlify workflows write
  from `GITHUB_SHA`. The repository does not track it.

The Python server uses the packages in `requirements.txt`. Install Node.js
26.13.1 and npm 11.20.0 before the build. Then run two commands from the
repository root:

```bash
npm ci
npm run build
```

`npm ci` installs the exact package versions in `package-lock.json`.
`npm run build` runs the strict type check and compiles `src/` into `public/`.
The compiled files land beside `index.html`. The repository tracks them, so a
student needs no Node.js. Commit the built files with each source change.

The page loads `/app.js`, `/style.css`, and `/vendor/mermaid.min.js`. The server
serves `public/` as the asset root. The page loads no third-party asset, so it
needs no network beyond the site that serves it. The local page needs no network
at all. The hosted page needs it on the first load.

The page project uses these tool versions:

| Tool | Version | Selection reason |
|---|---|---|
| Node.js | 26.13.1 | Pinned in `.nvmrc` and `package.json`. |
| npm | 11.20.0 | No separate pin. |
| TypeScript | 5.9.3 | Passes the strict type check. |
| Vitest | 5.1.0 | Declares an engine range that includes Node 26. |
| Vite | 6.4.6 | Satisfies the Vite 6 peer requirement of Vitest. |
| Pyright | 1.1.414 | Runs the strict Python check. |
| Playwright | 1.64.1 | Runs the headless browser smoke. |
| Python | 3.15.x | Runs the server and the tests. |
| Mermaid | 12.3.0 | Stored with its MIT license, so the page loads no third-party asset. |

## Install and Test

Start PostgreSQL first. Use a disposable database and a `SUPERUSER` role, such
as the default `postgres` role. The full suite needs `SUPERUSER` because two
tests lock `pg_database`, and on PostgreSQL 16 and later a `CREATEROLE` role
can't `SET ROLE` to a role it creates. Every run makes a scratch database. The
tests also create databases and roles. Create the disposable database owned by
that role. The tests drop the schemas `t04_compare`,
`t04_empty`, and `t04_search_first`. They also drop the table
`public.t04_default`.

The full suite also needs a starter checkout. Clone
`WhiteLicorice/cmsc-127-lab-starter` at the tag that `STARTER_REF` specifies in
`.github/workflows/tests.yml`, and set `CMSC127_STARTER_DIR` to that clone in
both recipes below. The pin test (`tests/test_lint.py`) and the starter-backed
cases (`tests/test_starter_operations.py`) skip their starter checks when the
variable is absent.

A default PostgreSQL install listens on port 5432. Use your own server's host,
port, database, role, and password in both kinds of connection settings. In
`CMSC127_DATABASE_URL`, they sit in the URL itself:

    postgresql://your_role:your_password@127.0.0.1:your_port/your_database

In the `PG*` variables, each value gets its own variable: `PGHOST` for the
host, `PGPORT` for the port, `PGUSER` for the role, `PGPASSWORD` for the
password, and `PGDATABASE` for the database.

The Python tests read the compiled page in `public/`. Run `npm ci` and
`npm run build` before the Python tests.

In PowerShell on Windows, run:

```powershell
py -3.15 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
npm ci
npm run build
$env:CMSC127_DATABASE_URL = 'postgresql://your_role:your_password@127.0.0.1:your_port/your_database'
$env:PGHOST = '127.0.0.1'
$env:PGPORT = 'your_port'
$env:PGUSER = 'your_role'
$env:PGPASSWORD = 'your_password'
$env:PGDATABASE = 'your_database'
$env:CMSC127_STARTER_DIR = '<path to the starter clone at the STARTER_REF tag>'
python -m unittest discover --start-directory tests --top-level-directory . --verbose
```

Replace `your_port`, `your_database`, `your_role`, and `your_password` with
your own values in both `CMSC127_DATABASE_URL` and the `PG*` variables, and
replace the `CMSC127_STARTER_DIR` path with your starter clone. Use
`postgresql://your_role@127.0.0.1:your_port/your_database` when local trust
allows a connection without a password.

In WSL, Linux, or macOS, install the drivers and set the connection variables:

```bash
python3.15 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm ci
npm run build
export CMSC127_DATABASE_URL='postgresql://your_role:your_password@127.0.0.1:your_port/your_database'
export PGHOST=127.0.0.1
export PGPORT=your_port
export PGUSER=your_role
export PGPASSWORD=your_password
export PGDATABASE=your_database
export CMSC127_STARTER_DIR=/path/to/cmsc-127-lab-starter
python -m unittest discover --start-directory tests --top-level-directory . --verbose
```

Set `CMSC127_STARTER_DIR` to your clone of the starter at the `STARTER_REF`
tag.

Run `python -m pyright` from the repository root to check the Python files. Run
`npm test` to run the page tests. Run `npm run check:built` to prove that the
page in `public/` matches a fresh build of `src/`. The check compiles `src/`
into a scratch folder and compares each compiled module. A stale `app.js` fails
it. The check skips the two worker files that `npm run build:offline` writes
into `public/`. Any other extra JavaScript fails it. Run `npm run build` and
commit `public/` when it fails.

The page tests also need Playwright's Chromium and WebKit engines. Install them
once after `npm ci` with `npx playwright install chromium webkit`. On Ubuntu,
add `--with-deps --only-shell`. The hosted-page workflow also runs
`tests/ts/hostedMode.browser.test.ts` in Firefox, so install `firefox` there and
set `CMSC127_BROWSER=firefox`.

`start.sh` runs the built page and never builds it. A student runs no build
step. A clean clone carries the built page. When `public/app.js` is missing,
the script stops and asks the reader to download the bundle again.

The browser checks need a disposable database. `npm run smoke:browser` creates
a `public.smoke_student` table, loads the page in Chromium without a window,
and drops the table when it finishes. Set `CMSC127_BROWSER` to `firefox` or
`webkit` to load the page in another engine. Each engine writes its evidence to
its own folder under `smoke-artifacts/`. `npm run smoke:schema` needs
`CMSC127_PAIR_DATABASE_URL`, a database whose only schema is `pair` with a
`student` table. The workflow creates that database before the check.

`npm run smoke:hosted` opens the published page and proves that it reaches a
harness server on the same machine. It creates a `public.hosted_smoke` table.
Then it starts `server.py` on a local port, clicks Connect, and checks the
Status panel and the row. Without `CMSC127_EXPECT_BUILD`, it tests the site
that is live now. It records the build it finds. With the variable set, the
script polls the page's `version.json` until the page reports that commit, then
runs. The Pages and Netlify workflows write `version.json` with the commit that
built the page, so a pass cannot come from an older deploy. The smoke opens
<https://127harness.netlify.app/> by default. Set `CMSC127_HOSTED_URL` to
<https://whitelicorice.github.io/cmsc-127-harness/> to smoke the Pages mirror.
Each hosted site writes its evidence under its own subfolder of
`smoke-artifacts/hosted/`: `netlify/` for the Netlify page, `pages/` for the
Pages mirror.

The WSL route uses Ubuntu 24.04.5, Python 3.15.2, and PostgreSQL 18.7. The
harness requires Python 3.15.x and PostgreSQL 18 on every platform. The doctors
and the Block 1 checker reject Python 3.16. On WSL, `psql` and `pg_isready` are
on `PATH`.

## Deploy the Hosted Page

The hosted page runs on Netlify at <https://127harness.netlify.app/>. The site
name is `127harness`, created on the owner's account with
`netlify sites:create --name 127harness`. `.github/workflows/netlify.yml`
deploys `public/` to that site on each push to `main`, the same way
`.github/workflows/pages.yml` deploys the mirror to GitHub Pages at
<https://whitelicorice.github.io/cmsc-127-harness/>. The Netlify workflow needs
two repository secrets that only the owner sets:

```bash
gh secret set NETLIFY_SITE_ID --repo WhiteLicorice/cmsc-127-harness --body '<site id from sites:create>'
gh secret set NETLIFY_AUTH_TOKEN --repo WhiteLicorice/cmsc-127-harness  # paste a personal access token from the Netlify UI
```

A manual deploy from a worktree runs the same steps as the workflow. Stamp the
page with the commit first, the same way the workflow does:

```bash
printf '{"commit":"%s","run":"%s","attempt":"%s"}\n' \
  "$GITHUB_SHA" "$GITHUB_RUN_ID" "$GITHUB_RUN_ATTEMPT" > public/version.json
```

Locally, stamp the head commit, then build and deploy:

```bash
printf '{"commit":"%s","run":"local","attempt":"1"}\n' "$(git rev-parse HEAD)" > public/version.json
npm run build
npm run build:offline
NETLIFY_SITE_ID=<site id> netlify deploy --prod --dir=public
```

## Test the Runner

Set `CMSC127_RUNNER_DIR` to a local harness checkout to test the runner before
a release.

The harness self-tests use a separate scratch database. Run them from a starter
checkout: `cd` to the `cmsc-127-lab-starter` directory and run
`./check.sh --self-test`. Keep `CMSC127_RUNNER_DIR` pointed at this harness
checkout, so the self-test exercises the code under development. Also keep
`CMSC127_STARTER_DIR` pointed at that starter checkout, so the starter-backed
test cases run. The Tests workflow runs `bash ./check.sh --self-test` from a
clean starter checkout on Ubuntu, macOS, and Windows.

## Release History and Order

Harness tags `v1.15` and `v1.16` have incorrect protected-file hashes. Treat
both tags as superseded. Use `v1.17` or a later tag.

Harness tag `v1.37` has incorrect protected-file hashes for `check.sh` and
`.github/workflows/check.yml`. Treat it as superseded. Use `v1.38` or a later tag.

Harness tags `v1.9` to `v1.12` fail their self-tests on Ubuntu and macOS. No
fork pins those tags.

For a release, push the refs in this order. Keep the student branch off the
new commit until the harness tag exists, so no student is directed at a missing
runner tag.

1. On the starter repository, commit `check.sh` and
   `.github/workflows/check.yml` with the new runner tag. Push the commit to a
   candidate branch and verify the harness against it: check out the branch,
   point `CMSC127_STARTER_DIR` at the checkout, compute the protected hashes
   from the two committed files, and run the pin test. Keep the candidate off
   the student branch until step 4 and off any tag until step 2, so no student
   is directed at a runner tag that doesn't exist yet.
2. Create the starter tag on the candidate commit and push the tag. Don't push
   to the student branch yet.
3. On the harness, commit the hashes in `protected.json`, set `STARTER_REF` in
   `.github/workflows/tests.yml` and `.github/workflows/test.yml` to the
   starter tag in the same commit, create the harness tag on that commit, and
   push it. The pin test compares `protected.json` with the tree checked out at
   `STARTER_REF`, so the variable and the hashes move in one commit.
4. Push the starter commit to the student branch. The student branch's Check
   run fetches the harness tag that step 3 pushed.

Each tag points at the other. The starter tag's `check.sh` fetches the harness
tag. The harness pin test checks out the starter tag named by `STARTER_REF`.
With this order, neither the harness pin run nor the student branch reaches a
tag before it exists. A candidate branch whose name matches `t*` starts a Check
run in step 1 that fails until step 3. Name the candidate branch another way to
skip that run. In the v1.40 release the starter tag
`v1.40` (2d723bf, tagged 2026-11-27 17:02:42Z) was pushed before the harness
tag `v1.40` (62fcad1, tagged 2026-11-27 17:37:00Z), so the starter repository's
Check run on that push failed until the harness tag existed: `check.sh` exits
before Python when it can't fetch the pinned runner tag. Rerun a run that
failed this way with `gh run rerun <run-id>` in
`WhiteLicorice/cmsc-127-lab-starter` after the harness tag is pushed.

### Release Steps for the Hosted Page

Before the course material lists the Netlify address, finish these steps in
order:

1. The harness tag, in the order above. The server change that allows the
   Netlify origin needs no starter change on its own.
2. The starter pin, only when the tag order demands a new runner tag.
3. The b1 bundle. Run `CMSC 127/Laboratory/make-bootcamp-bundles.sh` in the
   course repository. It copies `server.py`, `start.sh`, and `public/` from
   the harness checkout into `CMSC 127/Laboratory/b1/dist/bundle/`.
4. The course links that list the hosted page:
   `CMSC 127/Laboratory/b1/cmsc-127-b1.md` and
   `CMSC 127/Laboratory/policy/cmsc-127-lab-policy.md`.
