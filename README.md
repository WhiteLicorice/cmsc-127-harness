# CMSC 127 Harness

The harness is a local toolchain for PostgreSQL work. A local toolchain is a
set of programs that runs on your own computer.

## Quick Start

The page shows your PostgreSQL database. It talks to the harness server on your
computer. That server reads the database. On Windows, the steps use Git Bash,
the shell that comes with Git for Windows. On macOS and Linux, use your
Terminal instead.

### Get the Folder

Check Git before you clone. Run `git --version` in Git Bash on Windows, or in
your Terminal on macOS and Linux. The reply starts with `git version`.

If the command is missing, install Git for your platform:

- On Windows, run
  `winget install --id Git.Git --exact --source winget --accept-package-agreements --accept-source-agreements`
  in PowerShell. The installer also adds Git Bash. You can also use the
  installer from <https://git-scm.com/downloads>. Close and reopen Git Bash,
  then check `git --version` there again.
- On macOS, run `xcode-select --install` and click Install in the dialog. Apple
  ships Git in the Xcode Command Line Tools. Check `git --version` again.
- On Linux, run `sudo apt install -y git`. Check `git --version` again.

Then run `git clone https://github.com/WhiteLicorice/cmsc-127-harness.git`, then
`cd cmsc-127-harness`. Run every later step in that folder. On Windows, type the
commands in Git Bash.

### Before You Start

Each line gives one requirement, why the page needs it, and how to check it.
Skip a line when the check passes. A failed check states its repair on the same
line.

- Git, which clones the folder. Check it with `git --version` in Git Bash on
  Windows, or in your Terminal on macOS and Linux. If the command is missing,
  use the install route for your platform under "Get the Folder".
- PostgreSQL 18, the database server that holds your tables. The harness server
  reads it every second. Check it with `pg_isready -h 127.0.0.1`. If your server
  uses another port, add `-p` and that number. The reply is
  `accepting connections`. If the reply is anything else, the server isn't
  answering on that port. Start your PostgreSQL server, then run the check
  again. Use that port in the database URL, the address of your database, in
  step 4. If the command is missing,
  add the PostgreSQL `bin`
  folder to `PATH`, the list of folders your shell searches for commands. The
  database doctor reads the server version and fails when the server is not
  version 18.
- Python 3.15.x, which runs the harness server. The doctors and the Block 1
  checker accept the 3.15 series and reject a later series, such as 3.16. On
  macOS and Linux, check it with `python3.15 --version`, the command that
  Block 1 installs. On Windows, check it with `py -3.15 --version`, which
  selects an installed 3.15. The reply starts with `Python 3.15`. If the command
  is missing or the reply shows another version, install Python 3.15 from
  <https://www.python.org/downloads/>. Step 1 uses `python3.15` or `py -3.15`
  to create the environment. After step 2 activates it, `python` runs the
  environment's interpreter, the Python program inside `.venv`. Check with
  `python -c 'import sys; print(sys.executable)'`. The printed path must
  contain `.venv`. If it prints a system path, the environment isn't active.
  Rerun the activation command from step 2.

### Steps

Run all five steps in one window: the same Git Bash window on Windows, the same
Terminal on macOS and Linux. A new window doesn't inherit the activated
environment or the database URL from step 4.

1. Create the Python environment. On macOS and Linux, run
   `python3.15 -m venv .venv`. On Windows, run `py -3.15 -m venv .venv`. Skip
   this step when the folder already holds `.venv`.
2. Activate it. Run `source .venv/Scripts/activate`. On macOS and Linux, run
   `source .venv/bin/activate`.
3. Install the Python packages into the environment. Run
   `python -m pip install -r requirements.txt`. The file holds the driver, the
   Python library that lets Python talk to PostgreSQL.
4. Set the database URL, the address of your database. Run
   `export CMSC127_DATABASE_URL='postgresql://your_user:your_password@127.0.0.1:5432/your_database'`.
   The URL has the form `postgresql://role:password@host:port/database`.
   Replace `your_user`, `your_password`, `5432`, and `your_database` with your
   PostgreSQL role, its password, your server's port, and your database. Use
   the port your `pg_isready` check used. The password is the one
   you set for the role when you installed PostgreSQL.
   If the password contains URL punctuation, percent-encode it before putting
   it in the URL. For example, write `@` as `%40`.
5. Start the harness server. Run `bash start.sh`. The script prints the hosted
   and local addresses and opens the hosted page in your default browser. Each
   printed line starts with a label, such as `Hosted harness page:`. Copy the
   address after the label, not the whole line. The hosted page is
   the preferred route. Open the full hosted address that the script prints,
   including the `?port=...` part when it prints one. Use Chrome or Edge, or
   Firefox 151 or later. On the hosted page, click `Connect` in the Status
   panel. If the browser asks for permission to connect to your computer, allow
   it. The page is ready when the Status panel lists the harness server and the
   database.
   If your browser is Safari, or the hosted page doesn't load, open the local
   address that the script prints instead. The local page polls on its own and
   has no `Connect` control. Open the Status panel and check that it lists the
   harness server and the database.

## The Details

The harness has a web page that shows your database while you work. It also
compares your entity-relationship diagram (ERD) with the live schema, shows the
last result from `bash check.sh`, and reports a missing tool.

### The Harness Page

The page shows a PostgreSQL database while you work. Keep it open beside your
terminal.

#### Start the Harness Server

The Quick Start sets up and starts the harness server. This section covers what
the script does.

The folder holds the built page, so `start.sh` doesn't build it. If
`public/app.js` is missing, the script prints `The page files are missing from
this bundle. Download the bundle again and unzip the whole folder.` and stops
with a nonzero status.

The script starts the harness server, prints the hosted and local addresses,
and opens the hosted page in the default browser. Each printed line starts
with a label, such as `Local harness page:`. Copy the address after the
label, not the whole line. The hosted page loads from the full address the
script prints. Harness server v1.41 and later print
<https://127harness.netlify.app/> with a `?port=` query string
when the server uses another port. A server from an earlier release prints
the mirror address <https://whitelicorice.github.io/cmsc-127-harness/>
instead. The mirror is the hosted page for that server. The same page
also runs at the mirror address. Use the mirror when the script prints its
address. The local address is usually
`http://127.0.0.1:55440/`. Open the local address in the three cases
under "The Local Page" below. Press Ctrl+C in the terminal to stop the harness
server. A file from a
zip archive may have no executable bit. Run the script through `bash` in that
case.

The harness server binds to `127.0.0.1`, the loopback address. It accepts
connections from this computer only.

The Schema panel shows the ERD from the `README.md` in the folder where you
started the harness server. The Checks panel shows the last result from
`.cmsc127/last-run.json` in that folder.

#### Open the Page

The hosted page is the preferred route. Open the full address that the launcher
prints, with its query string. Each printed line starts with a label. The
address ends the line after the label. Copy the address after the label, not
the whole line. For harness server v1.41 and later, the base address is
<https://127harness.netlify.app/>. A server on another port
adds `?port=` and its port, for example
<https://127harness.netlify.app/?port=55441>. The GitHub Pages mirror serves
the same page at <https://whitelicorice.github.io/cmsc-127-harness/>, and a
server from a release before v1.41 prints that address.

A page fix reaches you with no new bundle. Your browser downloads the new page
in the background. The new page loads after the browser saves and activates
the new build. Until then, the page may still show the older version. The
harness server still runs on your computer and reads your own database.

Start the harness server first, as the previous section describes. Then open
the printed address in Chrome or Edge, or in Firefox 151 or later. Safari
doesn't support the hosted page. Use the local page for Safari, listed under
"The Local Page" below.

On the hosted page, click `Connect` in the Status panel. If the browser asks
for permission to connect to your computer, allow it. Only the hosted page has
a `Connect` control.

The hosted page talks to the harness server at `http://127.0.0.1:55440`, or at
the port in the `?port=` part of the printed address.

The page works offline after the Status panel shows "Saved for offline use."
Check for it before you go offline.

Your saved theme, the offline copy, and the browser permission to connect to
your computer each belong to one address. If you move from the mirror to
<https://127harness.netlify.app/>, or back, set them again on the new address.

#### The Local Page

Open the address that the harness server prints in three cases:

- The browser is Safari, which does not support the hosted page.
- The harness server is older than the page needs: v1.41 on
  <https://127harness.netlify.app/>, v1.33 on the mirror.
- The machine is offline before the hosted page saves its copy.

Each printed line starts with a label. The local address ends its line after
the label. Copy the address after the label, not the whole line. The local
page polls on its own and has no `Connect` control.
Open the Status panel and check that it lists the harness server and the
database. The local page sends its requests to the server that served it.

The hosted page states its own rule. The Netlify page requires harness server
v1.41 or later. On the mirror, the rule is v1.33 or later. A harness server the
page can read, but that has no supported version, shows `This harness server is
too old for the hosted page. Use the local page that the server prints.` A
harness server the page cannot read shows the connection message, which gives
the rule for the page you opened and the local address. A server older than
that rule takes that path. A stopped harness server takes it too.

#### The Seven Panels

The page has seven panels. Use the tabs at the top of the page to switch
panels. A schema is a named group of tables. The schema selector sets the
schema for the Tables, Schema, and Roles panels.

| Panel | What it shows |
|---|---|
| Tables | Every table and view in the selected schema, with its rows. A view is a saved query that acts like a table. Each row that is new, changed, or gone since the last poll carries a mark. Rows compare by primary key, the column or columns that identify a row, or by the whole row when the table has no primary key. The panel shows at most 100 rows per table and states the cap. |
| Changes | Each change that the polls observed, in time order: the time, the table, the kind of change, and the key. The feed keeps the last 100 observations. It needs no hook in your code. |
| Schema | The live schema as a diagram, beside the ERD from the `README.md` in the folder where you started the harness server. The panel lists each difference, each relationship in words, each `NOT NULL` column, and each table constraint. The diagram shows each column type. |
| Sessions | Each other open connection to the database (a session), whether it holds an open transaction (a group of statements that either all take effect or none do), and the session it waits for. PostgreSQL hides some activity fields of other roles from an ordinary role, so a hidden transaction start time shows as no open transaction. |
| Checks | The last result from `check.sh`: each case, pass or fail, and the expected rows beside the actual rows for a failed case. The panel shows `.cmsc127/last-run.json`. It does not start a run. |
| Roles | Each database role (a user or a group of users) and its privileges on each table, such as `SELECT` or `INSERT`. The built-in roles whose names start with `pg_` don't appear. |
| Status | The harness server, the database, the connected role, and the time of the last poll. A plain message appears when the harness server is down or the password is wrong. |

#### What the Page Looks Like

![The Tables panel listing the campus club tables and their rows](docs/screenshots/tables.png)

The Tables panel lists the event, member, and signup tables, with their rows,
in the campus club domain.

![The Changes panel listing an update and an insert](docs/screenshots/changes.png)

The Changes panel lists an update and an insert. Both carry the time
9:39:36 PM.

![The Schema panel with the ERD beside the live schema](docs/screenshots/schema.png)

The Schema panel shows the ERD from `README.md` beside the live schema and
reports "No differences found." The comparator checks identifiers, keys, and
relationships. Column types are outside that check, so the different type
labels for `signup_fee` in the two diagrams don't count as differences.

![The Sessions panel listing an idle session in a transaction](docs/screenshots/sessions.png)

The Sessions panel lists a second connection to the database, which holds an
open transaction.

![The Checks panel listing one failed case](docs/screenshots/checks.png)

The Checks panel lists five cases, and shows the expected rows and the actual
rows for the failed case.

![The Roles panel listing a role and its privileges](docs/screenshots/roles.png)

The Roles panel lists the role and its privileges on each table.

![The Status panel reporting the harness server and the last poll](docs/screenshots/status.png)

The Status panel reports the harness server, the database, the connected role,
and the time of the last poll.

#### What the Page Shows

The page is read-only. The harness server sends `SELECT` statements and reads
PostgreSQL's catalog. No query box or edit control sits on the page. Every write
comes from your own Python or `psql`.

The page shows committed data. A transaction that another session has open
stays invisible until that session runs `COMMIT`.

The page polls the harness server every second. It shows at most 100 rows per
table and keeps the last 100 change events. A change outside the row cap may not
appear in the feed.

#### Limits

No test has checked the Windows firewall. The harness server binds to `127.0.0.1`,
so it accepts connections from this computer only.

The local page loads its assets from its own folder and needs no network. No
test has started it on Windows with the network disconnected. The hosted page
needs the network on its first load. It runs offline after the Status panel
saves a copy.

The page ran in Edge on Windows. The GitHub workflow loads it in Chromium
without a visible window on Ubuntu, macOS, and Windows. It loads the local page
in Firefox and in the WebKit engine that Safari uses. It also opens the
published page in Chromium after a deploy from `main`. That run uses a harness
server on the same machine. The default browser on macOS and Linux remains
unchecked. The workflow doesn't prove that the default browser opens and draws
the page.

### Compare an ERD

Run the Quick Start first. Save this listing as `compare_example.py` in the
folder that holds `comparator.py`. Then run `python compare_example.py` from
that folder. The listing below draws a `parent` table, so run it against a
database that holds that table. When the ERD matches the live schema, the
command prints nothing and exits with status 0. Each difference prints one
line. On a schema with no tables, it prints the missing-tables message described
below.

Pass a Psycopg or pg8000 connection, the text inside a Mermaid fence, and an
optional schema. The listing below passes the `erDiagram` block, without the
fence lines. Psycopg and pg8000 are the two drivers you can pass, the libraries
that let Python talk to PostgreSQL. A connection is the open link that one
driver
makes to your database:

```python
import os
import psycopg

from comparator import compare_erd

erd_text = """erDiagram
    parent {
        int id PK
    }
"""
connection = psycopg.connect(os.environ["CMSC127_DATABASE_URL"])
differences = compare_erd(connection, erd_text)
connection.close()
for difference in differences:
    print(difference.message)
```

The schema argument defaults to `public`. The comparator reads that schema
from PostgreSQL's catalog. It doesn't use the connection's `search_path`.
Each `Difference` has a property, subject, ERD value, schema value, and message.

The comparator checks table identifiers, column identifiers, primary keys,
foreign keys, and relationship endpoints. It reads cardinality, how many rows
sit on each side of a relationship, from foreign keys, column nullability, and
unique constraints. It doesn't compare types, indexes, defaults, or `CHECK`
constraints. It doesn't count stored rows.

When the selected schema has no tables, the comparator returns one message.
The message includes the schema identifier and asks whether your migrations
(SQL files that create and change your tables) ran against this database.

### Check Python Types

The harness requires Python 3.15.x. Run the Quick Start first.

Pyright is a type checker for Python. Pyright 1.1.414 installs with the Python
packages: run `python -m pip install -r requirements.txt`. Then run `pyright`
from the folder that holds `pyrightconfig.json`. The command checks the
application and test files in strict mode. Pyright excludes `.venv` and Python
bytecode caches.

The Pylance extension (`ms-python.vscode-pylance`) reads `.vscode/settings.json`
and checks the whole workspace in strict mode.

### Run Staged Checks

Each group's project folder has one `./check.sh` entry point. The first run
fetches a fixed runner tag by its full Git reference and keeps it in the local
cache. Later runs use the cache and need no network access.

Set `CMSC127_DATABASE_URL` in the shell before you run the checks. Use the
superuser role from Block 1: `postgres` on Windows and Linux, or your own
account on macOS. The runner connects to the database named in the URL, so
that database must exist and accept the connection. It uses that
connection to create a new scratch database for each run. A scratch database is
a temporary database for one run. The checks run against it. The runner
applies migrations in filename order, then calls `./run prepare` to load data.
It drops the scratch database after the run. It doesn't change the database
named in the URL.

Use `NNNN_lowercase_description.sql` for migration files. Start with `0001` and
use consecutive numbers. The runner stops when a number is missing or a file
doesn't use this form. Keep schema changes in these committed SQL files. Keep
the loader in `load.sql`.

A stage is one group of checks, one for each lab. The runner reads
`cases/manifest.json`, each `cases/published/<lab>/manifest.json`, and
`cases/pair/manifest.json`. Each listed case has an `.expected` JSON sidecar
and may have an `.exit` sidecar. An unlisted case file fails before the runner
creates a database. The runner reads all cases up to the requested stage, so
stage 2 includes stage 1. A selected case that sets `replaces` to another
case's id removes that case from the run. The published starter uses
`replaces` on two Lab 3 cases, which take the place of the Lab 1 facts and
design cases at stage 3. `./check.sh --select-stage` prints the stage in
`.stage` at the repository root.

A group adds its own cases in the `cases/pair/manifest.json` file, inside the
`cases/pair/` folder that holds your group's own cases. The manifest file uses
the same fields as the other manifests. Its case files stay inside the
`cases/pair/` folder. The starter holds each
lab's published files under `cases/published/<lab>/`. Those folders are
protected. Group checks belong in the `cases/pair/` manifest.

Result data uses a JSON object with `columns` and `rows` fields. SQL `NULL`
uses JSON `null`. Numeric values compare by numeric value, so `1`, `1.0`, and
`1.00` match. Column names and column order must match. Row order must match
unless the manifest sets `ordered` to `false`. The runner compares duplicate
rows. A failed comparison prints the expected rows and the actual rows.

The runner supports ten case kinds. `output` calls the group's `./run` command.
`schema` compares ERD text with PostgreSQL. `reject` checks that SQL fails.
`allow` checks that SQL succeeds under a named role, then rolls it back.
`state` checks rows after an operation. `race` runs SQL steps on two sessions
in the manifest order. `query` runs a SQL file directly. `document` checks the
structure of a Markdown file and the entries for each warning row. `report` runs
a report SQL file named in a JSON body. `view` reads the catalog to prove that a
report reads a required view.

For a restricted-role check, add a lowercase `role` field and set the expected
SQLSTATE, PostgreSQL's five-character result code. A `reject` case
expects `42501`, the insufficient-privilege error code. An
`allow` case expects `00000`, the successful-completion code, and the runner
supplies that code when the case omits it. The runner creates a temporary probe role, grants
it membership in the named role, and runs the insert as that probe. An `allow`
case rolls its insert back. The runner removes the probe role after the check.
The named role must exist in the database created by the group's migrations.

A `state` body can set `operation` to `restore`. The runner calls the group's
backup and restore commands, then compares `check_sql` rows with the expected
rows. Other `state` operations still run as SQL.

A `query` case may set `document` to `true` when it owns the `document` fact.
The runner then checks that the group's `column_mapping` view maps that fact to a
`jsonb` column that holds at least one non-null value.

A warning row's first cell starts with `warning:`, whatever the letter case.
The runner prints each warning under its case and counts it on the count line.
For `query`, `state`, and `report` cases, it removes warning rows before
comparing, so a warning never fails those cases. The comparison still covers
the remaining rows. The case requires its expected rows to match them. A
`document` case checks the warning subjects instead. It requires one
`### <subject>` entry under "## Checker Warnings" for each distinct warning
subject. A missing entry fails the case.

An invariant is a rule that must hold for every correct database. The invariant
list runs after the cases. Each invariant checks one property.

| Invariant | What it checks | Limit |
|---|---|---|
| `work_sql` | Runs report files as SQL. Your group's Python isn't in the path, so it can't filter their rows. | |
| `normal_form` | Checks every mapped table and column against the catalog, then checks that a primary or unique key enforces the determinant, the column or columns that the other columns depend on. | |
| `feature` | With a report SQL `file`, strips comments and string literals, then searches the remaining text for each named feature. A feature the text doesn't show prints a `warning:` line, not a failure. For `COALESCE` only, it also searches the definitions of the views that the report reads. With a required `view`, it checks only that the view exists and that a migration created it. That required-view branch never matches features against the view text. | It can miss a feature that the stripped text hides. It can accept a feature that does no useful work. |
| `index` | Reads the index's key columns from `pg_index` and `pg_attribute`, then reads the structured plan from `EXPLAIN`. It compares the index identity with the catalog, requires that a migration created the index, requires the stated leading key column, and requires the plan's `Index Cond` to name that column. | The check disables sequential scans, so the plan does not prove the optimizer's ordinary choice. |
| `backup_restore` | Calls the group's commands and compares table rows before and after restore. | |
| `protected` | Checks the hashes of the protected files. | |
| `written` | Checks that required headings have content. | It does not judge the content. |
| `contribution` | Prints commits and changed lines by member and week. | The table is information and does not enter the count. |
| `pyright` | Runs strict Pyright and rejects a `# pyright: ignore` directive. | When Pyright is absent, the check fails with the pip repair. |

Each result line identifies a case or invariant. A failed group doesn't hide
the other group results. A `SKIP` line gives a reason and doesn't count as a
pass. An `INFO` line carries the contribution table and doesn't count. The
final count follows `== result ==` and includes the Pyright result.

The runner writes the last result to `.cmsc127/last-run.json` for the harness
page. A form fault stops the run first. It creates no database. A syntax fault
in a structured file, such as a JSON manifest, reports the file, line, and
column. A located validation fault reports the position of the entry it
rejects. A JSON file whose root isn't an object reports only the file and
message. A missing core manifest
reports position 1:1, so it prints `cases/manifest.json: line 1, column 1: file
is missing.` A listed case whose sidecar file is missing reports the case's own
line and column in the manifest, with the message `case <id>: the .expected
file is missing.` A migration numbering fault, a missing required file, or a
protected-file hash fault reports the file and the repair, with no line and
column.

Run one case with `bash check.sh STAGE --case CASE_ID`, where `STAGE` is the
stage that lists the case. Run the form check without a database with `./lint`.
`./lint` exits 0 when the form is clean and 1 when it finds a fault.
`bash check.sh` runs the same form checks first. When it finds a fault, it
prints the faults under a `== form ==` heading. The form check prints no
expected answer. It prints a cached warning subject as advice. The next run
checks the entry against its own warnings.

### Run a Doctor

A doctor is a script that checks your setup and reports a missing tool. Start
PostgreSQL first. The doctors read `CMSC127_DATABASE_URL`, so keep the URL you
set in step 4. To set it again, replace the placeholders in the blocks below
with your own values. Set the URL to a database that the installed PostgreSQL
driver can read. The doctor's connection check runs one read,
`SHOW server_version_num`, requires PostgreSQL 18, and closes the connection.
The doctor changes no files or settings. Activate the Python environment before
you run a doctor. This makes it use the installed drivers.

In PowerShell, run:

```powershell
$env:CMSC127_DATABASE_URL = 'postgresql://your_role:your_password@127.0.0.1:your_port/your_database'
.\doctor.ps1
```

In Bash, run:

```bash
export CMSC127_DATABASE_URL='postgresql://your_role:your_password@127.0.0.1:your_port/your_database'
bash doctor.sh
```

In both blocks, replace `your_role`, `your_password`, `your_port`, and
`your_database` with your own values. Use the port your `pg_isready` check
used, so the URL matches the port the launcher and the doctors check.

Both doctors check the same eight steps: Python 3.15.x, the pinned
`psycopg` 3.3.9 driver, `psql`, `pg_dump`, `pg_ctl`, Git, a listener on the
port in `CMSC127_DATABASE_URL`, and a database connection. `pg8000` 1.31.6 is
the spare driver. The connection check uses it when `psycopg` cannot connect.
The port is 5432 when the variable is absent or holds a port outside 1 to
65535.

The Bash doctor prints a wait line when a server is starting. Both doctors
pass the listener step in that state.
When the driver step fails, the doctors skip the connection check. An active
environment whose Python is not 3.15.x fails the Python step and prints
the recreate command. Each doctor prints the interpreter that ran the driver
and connection checks. Each doctor ends with a step count. It returns zero
only when every step passes.

The doctors read `CMSC127_DATABASE_URL`. They don't print its password.
Keep the password out of screenshots and shared logs.

### For Developers

The build, install, test, and release steps are in
[DEVELOPERS.md](DEVELOPERS.md).
