**Table Finder CLI**

- **Purpose:** Scan `.sql` and `.cs` files to find references to a specific database table, recursively.
- **Output:** File path, line number, and line content, grouped by file. Optional Markdown report.

**Install/Run**

- Local run without install: `node bin/table-finder.js <folder> <table>`
- Or link globally for convenience: `npm link` then `table-finder <folder> <table>`

**Web UI (SPA)**

- Start local server: `npm run serve`
- Open: `http://127.0.0.1:5173`
- Enter the folder, table name, and options. The SPA calls a local API and renders results. Optionally export a Markdown report.

**Usage**

- `table-finder <folder> <tableName> [options]`
- Examples:
  - `table-finder ./src/SQL tbl_inbound_usage_trans`
  - `table-finder ./CSharpApps tbl_inbound_usage_trans --md`
  - `table-finder ./src tbl_inbound_usage_trans --xml --dtsx --md output/usage-report.md`

**Options**

- `--md [path]`: Export a Markdown report. If no path is provided, defaults to `output/usage-report.md`.
- `--xml`: Also scan `.xml` files.
- `--dtsx`: Also scan `.dtsx` files (SSIS packages).
- `--help`, `-h`: Show usage help.

**Notes**

- Matching is case-insensitive and uses word boundaries for the table name.
- Basic usage tagging (SELECT/INSERT/UPDATE/DELETE/MERGE/JOIN/FROM/INTO/EXEC) is heuristic.
- Alias detection attempts to capture patterns like `FROM <table> t` or `JOIN <table> AS t`.

**Security Note**

- The server runs locally and scans paths relative to your machine. Only use it on trusted codebases. The API does not perform authentication and is intended for local use.
