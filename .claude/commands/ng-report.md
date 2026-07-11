Generate a complete Angular standards compliance report.

## Step 0 — Load project config (ALWAYS first)

Read `.claude/project.md`.
- If Status is `NOT CONFIGURED`: stop and say "Run `/ng-init` first."
- Extract: `PROJECT_NAME`, `APP_FULL_NAME`, `I18N_PREFIX`, `TEAM_NAME`, `ANGULAR_VERSION`

Load rules: `.claude/standards/angular-standards.md`

## Execution

If `/ng-analyze` was just run in this session, use those results.
Otherwise run the full analysis from `.claude/commands/ng-analyze.md` first.

## Report Output

Save as: `{PROJECT_NAME}-standards-report-{YYYY-MM-DD}.html`

Generate a self-contained HTML file with the structure below. All CSS must be inline.

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>{APP_FULL_NAME} — Angular Standards Report</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
         margin: 0; padding: 24px; background: #f8fafc; color: #1e293b; }
  h1 { font-size: 1.5rem; font-weight: 700; margin-bottom: 4px; }
  .meta { color: #64748b; font-size: 0.875rem; margin-bottom: 24px; }
  .score-card { background: white; border-radius: 8px; padding: 20px;
                box-shadow: 0 1px 3px rgba(0,0,0,.1); margin-bottom: 16px; }
  .score-pct { font-size: 2.5rem; font-weight: 700; }
  .score-pct.pass { color: #16a34a; } .score-pct.warn { color: #d97706; }
  .score-pct.fail { color: #dc2626; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th { background: #f1f5f9; text-align: left; padding: 8px 12px;
       font-size: 0.8rem; text-transform: uppercase; letter-spacing: .05em; }
  td { padding: 8px 12px; border-bottom: 1px solid #e2e8f0; font-size: 0.875rem; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 4px;
           font-size: 0.75rem; font-weight: 600; }
  .critical { background: #fef2f2; color: #dc2626; }
  .high     { background: #fff7ed; color: #ea580c; }
  .medium   { background: #fffbeb; color: #d97706; }
  .low      { background: #eff6ff; color: #2563eb; }
  .section  { background: white; border-radius: 8px; padding: 20px;
              box-shadow: 0 1px 3px rgba(0,0,0,.1); margin-bottom: 16px; }
  .section h2 { font-size: 1rem; margin-top: 0; }
  pre { background: #f8fafc; padding: 8px 12px; border-radius: 4px;
        font-size: 0.8rem; overflow-x: auto; margin: 4px 0; }
  .check-item { display: flex; gap: 8px; padding: 6px 0;
                border-bottom: 1px solid #f1f5f9; font-size: 0.875rem; }
</style>
</head>
<body>

<h1>{APP_FULL_NAME} — Angular Standards Compliance Report</h1>
<div class="meta">
  Generated: {DATE} &nbsp;·&nbsp; Team: {TEAM_NAME} &nbsp;·&nbsp;
  Angular: {ANGULAR_VERSION} &nbsp;·&nbsp; Analyzer: Claude
</div>

<!-- Overall Score -->
<div class="score-card">
  <div class="score-pct [pass|warn|fail]">{N}%</div>
  <div>Overall Compliance · {PASS} of {TOTAL} checks passed</div>
  <table>
    <tr><th>Severity</th><th>Count</th><th>Blocks PR</th></tr>
    <tr><td><span class="badge critical">CRITICAL</span></td><td>{N}</td><td>Yes</td></tr>
    <tr><td><span class="badge high">HIGH</span></td>    <td>{N}</td><td>Yes</td></tr>
    <tr><td><span class="badge medium">MEDIUM</span></td><td>{N}</td><td>No</td></tr>
    <tr><td><span class="badge low">LOW</span></td>      <td>{N}</td><td>No</td></tr>
  </table>
</div>

<!-- Category Breakdown -->
<div class="section">
  <h2>Category Breakdown</h2>
  <table>
    <tr><th>Category</th><th>CRITICAL</th><th>HIGH</th><th>MEDIUM</th><th>LOW</th><th>Total</th></tr>
    <!-- rows: Architecture, TypeScript, Templates, Forms, Services, i18n, Naming -->
  </table>
</div>

<!-- Violations by Severity (one section per level) -->
<div class="section">
  <h2><span class="badge critical">CRITICAL</span> — Must fix before PR</h2>
  <table>
    <tr><th>File</th><th>Line</th><th>Rule</th><th>Description</th></tr>
  </table>
</div>

<div class="section">
  <h2><span class="badge high">HIGH</span> — Fix before merge</h2>
  <!-- same table -->
</div>

<div class="section">
  <h2><span class="badge medium">MEDIUM</span> — Fix this sprint</h2>
</div>

<div class="section">
  <h2><span class="badge low">LOW</span> — Fix during refactor</h2>
</div>

<!-- Pre-Submission Checklist -->
<div class="section">
  <h2>Pre-Submission Checklist (20 items)</h2>
  <!-- Each of the 20 items from angular-standards.md with ✅ or ❌ -->
  <div class="check-item"><span>{✅/❌}</span><span>{item text}</span></div>
</div>

<!-- Top Recommendations -->
<div class="section">
  <h2>Top 10 Recommended Fixes</h2>
  <table>
    <tr><th>#</th><th>Rule</th><th>Instances</th><th>Effort</th><th>Command</th></tr>
    <!-- e.g. <tr><td>1</td><td>TS-02 takeUntil</td><td>47</td><td>Low</td>
               <td><pre>/ng-fix --rule TS-02</pre></td></tr> -->
  </table>
</div>

<!-- Files Analyzed -->
<div class="section">
  <h2>Files Analyzed</h2>
  <div class="meta">Total: {N} · Compliant: {N} · With violations: {N}</div>
  <table>
    <tr><th>File</th><th>Lines</th><th>CRIT</th><th>HIGH</th><th>MED</th><th>LOW</th></tr>
  </table>
</div>

</body>
</html>
```

Fill all `{placeholders}` with real analysis data.
Save the file and confirm: `Report saved: {PROJECT_NAME}-standards-report-{YYYY-MM-DD}.html`
