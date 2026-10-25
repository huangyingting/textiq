import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

import {
  scanDesignSystem,
  scanText,
  themeColorNames,
} from "./check-design-system.mjs";
import { createTestFixtureRoot } from "./test-fixtures.mjs";

function createScanFixture(name, t) {
  const root = createTestFixtureRoot(name, t);
  mkdirSync(join(root, "src", "app"), { recursive: true });
  writeFileSync(
    join(root, "src", "app", "globals.css"),
    "@theme inline { --color-ds-surface: var(--ds-surface); --color-ds-danger-text: var(--ds-danger-text); }",
  );
  return root;
}

test("native colors are rejected through JSX syntax, including multiline expression attributes", () => {
  const findings = scanText(
    "src/components/example.tsx",
    `<><input type="color" /><input\n type={'color'} /><input type="text" /></>`,
  );
  assert.equal(
    findings.filter((finding) => finding.rule === "native-color").length,
    2,
  );
  assert.equal(
    scanText("src/components/example.test.tsx", `<input type="color" />`)
      .length,
    0,
  );
  assert.equal(
    scanText("src/components/ui/color.tsx", `// <input type="color" />`).length,
    0,
  );
});

test("semantic colors come from theme declarations, not comments or raw variables", () => {
  assert.deepEqual(
    [
      ...themeColorNames(`
      /* --color-ds-typo: red; */
      :root { --ds-raw: red; --color-ds-outside: blue; }
      @theme inline {
        --color-ds-surface: var(--ds-surface);
        --color-ds-danger-text: var(--ds-danger-text);
        --radius-ds-sm: 6px;
      }
    `),
    ],
    ["ds-surface", "ds-danger-text"],
  );
});

test("unknown literal semantic utilities report exact locations across variants and templates", () => {
  const text = [
    "const classes = `bg-ds-surface ${active ? 'hover:text-ds-status-error-text/80' : 'text-ds-danger-text'}`;",
    '<div className="border-l-ds-typo ring-offset-ds-other" />',
  ].join("\n");
  const findings = scanText(
    "src/components/example.tsx",
    text,
    new Set(["ds-surface", "ds-danger-text"]),
  );
  assert.deepEqual(
    findings.map(({ match, lineNumber, columnNumber }) => ({
      match,
      lineNumber,
      columnNumber,
    })),
    [
      { match: "text-ds-status-error-text", lineNumber: 1, columnNumber: 50 },
      { match: "border-l-ds-typo", lineNumber: 2, columnNumber: 17 },
      { match: "ring-offset-ds-other", lineNumber: 2, columnNumber: 34 },
    ],
  );
});

test("semantic color checking skips comments, tests, data values and incomplete dynamic utilities", () => {
  assert.deepEqual(
    scanText(
      "src/components/example.tsx",
      `
      // bg-ds-typo
      /* text-ds-missing */
      const token = "palette.ds-custom";
      const classes = \`bg-ds-\${tone} text-ds-danger\${suffix} border-ds-tone-\${tone}\`;
      <div style={{ color: "#123456" }} data-color="brand.blue" />;
    `,
    ),
    [],
  );
  assert.deepEqual(
    scanText("src/components/example.test.tsx", '"bg-ds-missing"'),
    [],
  );
});

test("shared UI literals and CSS apply declarations also validate semantic colors", () => {
  assert.equal(
    scanText("src/components/ui/button.tsx", '"text-ds-typo"')[0].rule,
    "unknown-semantic-color",
  );
  const findings = scanText(
    "src/app/globals.css",
    "/* @apply bg-ds-ignored; */\n.x { @apply bg-ds-surface hover:border-ds-typo/30; }",
    new Set(["ds-surface"]),
  );
  assert.deepEqual(findings, [
    {
      filePath: "src/app/globals.css",
      lineNumber: 2,
      columnNumber: 33,
      rule: "unknown-semantic-color",
      match: "border-ds-typo",
    },
  ]);
  const css =
    ".x { @apply /* text-ds-ignored */ bg-ds-surface /* bg-ds-ignored */ text-ds-typo; }";
  const commented = scanText(
    "src/app/globals.css",
    css,
    new Set(["ds-surface"]),
  );
  assert.deepEqual(
    commented.map(({ match, columnNumber }) => ({ match, columnNumber })),
    [{ match: "text-ds-typo", columnNumber: css.indexOf("text-ds-typo") + 1 }],
  );
});

test("repository scans honor custom theme colors and reject missing token sources", (t) => {
  const root = createScanFixture("design-system-custom-theme", t);
  writeFileSync(
    join(root, "src", "app", "globals.css"),
    "@theme inline { --color-ds-custom: red; }",
  );
  writeFileSync(
    join(root, "src", "app", "example.tsx"),
    '<div className="bg-ds-custom hover:text-ds-missing/80" />',
  );
  assert.deepEqual(
    scanDesignSystem(root).map(({ rule, match }) => ({ rule, match })),
    [{ rule: "unknown-semantic-color", match: "text-ds-missing" }],
  );
  const emptyRoot = createTestFixtureRoot("design-system-missing-theme", t);
  assert.throws(() => scanDesignSystem(emptyRoot), /ENOENT/);
});

test("design-system check: flags raw numeric z-index classes", () => {
  const findings = scanText(
    "src/components/example.tsx",
    '<div className="fixed z-50" />',
  );

  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "raw-z-index");
  assert.equal(findings[0].match, "z-50");
});

test("design-system check: accepts named semantic z-index utilities", () => {
  const findings = scanText(
    "src/components/example.tsx",
    '<div className="fixed z-toast" />',
  );

  assert.deepEqual(findings, []);
});

test("design-system check: flags raw arbitrary hex color classes", () => {
  const findings = scanText(
    "src/app/app/example.tsx",
    '<div className="bg-[#ffffff]" />',
  );

  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "raw-hex-class");
  assert.equal(findings[0].match, "bg-[#ffffff]");
});

test("design-system check: ignores token-owned UI primitive hex values", () => {
  const findings = scanText(
    "src/components/ui/color-picker.tsx",
    'const white = "#ffffff";',
  );

  assert.deepEqual(findings, []);
});

test("design-system check: flags raw arbitrary radius classes outside token layers", () => {
  const findings = scanText(
    "src/app/app/example.tsx",
    '<div className="rounded-[4px]" />',
  );

  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "raw-radius-class");
  assert.equal(findings[0].match, "rounded-[4px]");
});

test("design-system check: accepts DS token radius classes", () => {
  const findings = scanText(
    "src/app/app/example.tsx",
    '<div className="rounded-[var(--ds-radius-sm,8px)]" />',
  );

  assert.deepEqual(findings, []);
});

test("design-system check: flags raw arbitrary shadow classes outside token layers", () => {
  const findings = scanText(
    "src/app/app/example.tsx",
    '<div className="shadow-[0_4px_12px_rgba(0,0,0,0.2)]" />',
  );

  assert.equal(findings.length, 1);
  assert.equal(findings[0].rule, "raw-shadow-class");
  assert.equal(findings[0].match, "shadow-[0_4px_12px_rgba(0,0,0,0.2)]");
});

test("design-system check: flags non-DS neutral utility classes", () => {
  const findings = scanText(
    "src/components/example.tsx",
    '<div className="bg-zinc-100 text-gray-900" />',
  );

  assert.equal(findings.length, 2);
  assert.equal(findings[0].rule, "non-ds-neutral-class");
  assert.equal(findings[1].match, "text-gray-900");
});

test("design-system check: flags native <select> in feature components", () => {
  const findings = scanText(
    "src/components/example.tsx",
    '<select value={value} onChange={onChange}>\n  <option value="a">A</option>\n</select>',
  );

  const selectFindings = findings.filter(
    (finding) => finding.rule === "native-select",
  );
  assert.equal(selectFindings.length, 1);
  assert.equal(selectFindings[0].match, "<select");
});

test("design-system check: flags a native <select> whose tag spans lines", () => {
  const findings = scanText(
    "src/app/app/example.tsx",
    "<select\n  value={value}\n>",
  );

  const selectFindings = findings.filter(
    (finding) => finding.rule === "native-select",
  );
  assert.equal(selectFindings.length, 1);
});

test("design-system check: does not confuse other tags for native <select>", () => {
  const findings = scanText(
    "src/components/example.tsx",
    "<SelectMenu />\n<selectItems />\n// mentions the word select in a comment",
  );

  assert.deepEqual(
    findings.filter((finding) => finding.rule === "native-select"),
    [],
  );
});

test("design-system check: allows native <select> in shared UI primitives", () => {
  const findings = scanText("src/components/ui/select-menu.tsx", "<select />");

  assert.deepEqual(
    findings.filter((finding) => finding.rule === "native-select"),
    [],
  );
});

test("design-system check: ignores native <select> in test and non-JSX files", () => {
  const testFindings = scanText(
    "src/components/example.test.tsx",
    "<select />",
  );
  const nonJsxFindings = scanText(
    "src/lib/example.ts",
    "collection.select(row);",
  );

  assert.deepEqual(
    testFindings.filter((finding) => finding.rule === "native-select"),
    [],
  );
  assert.deepEqual(
    nonJsxFindings.filter((finding) => finding.rule === "native-select"),
    [],
  );
});

test("design-system check: skips token-owned chrome files but still scans z-index", () => {
  assert.deepEqual(
    scanText(
      "src/app/globals.css",
      ".x { @apply bg-[#fff] rounded-[4px] shadow-[0_0_1px_black] z-50; }",
    ),
    [
      {
        filePath: "src/app/globals.css",
        lineNumber: 1,
        columnNumber: 60,
        rule: "raw-z-index",
        match: "z-50",
      },
    ],
  );
  assert.deepEqual(
    scanText(
      "src/components/ui/button.tsx",
      '<button className="bg-[#fff] rounded-[4px] shadow-[0_0_1px_black]" />',
    ),
    [],
  );
});

test("design-system check: scans repository roots and skips unsupported files", (t) => {
  const repoRoot = createScanFixture("design-system-scan-test", t);
  mkdirSync(join(repoRoot, "src", "app", "nested"), { recursive: true });
  mkdirSync(join(repoRoot, "src", "app", ".next"), { recursive: true });
  mkdirSync(join(repoRoot, "src", "components"), { recursive: true });
  mkdirSync(join(repoRoot, "src", "components", "node_modules", "package"), {
    recursive: true,
  });
  writeFileSync(
    join(repoRoot, "src", "app", "nested", "bad.tsx"),
    '<div className="z-50 bg-[#abcdef]" />\n',
  );
  writeFileSync(
    join(repoRoot, "src", "components", "bad.css"),
    ".x { @apply rounded-[2px]; }\n",
  );
  writeFileSync(
    join(repoRoot, "src", "components", "notes.md"),
    '<div className="z-50" />\n',
  );
  writeFileSync(
    join(repoRoot, "src", "app", ".next", "ignored.tsx"),
    '<div className="z-50" />\n',
  );
  writeFileSync(
    join(
      repoRoot,
      "src",
      "components",
      "node_modules",
      "package",
      "ignored.tsx",
    ),
    '<div className="z-50" />\n',
  );

  const findings = scanDesignSystem(repoRoot);

  assert.deepEqual(
    findings.map((finding) => finding.rule),
    ["raw-z-index", "raw-hex-class", "raw-radius-class"],
  );
});

test("design-system check: table-driven source filter keeps scan coverage", (t) => {
  const repoRoot = createScanFixture("design-system-filter-table", t);
  const cases = [
    { path: ["src", "app", "included.tsx"], shouldReport: true },
    { path: ["src", "components", "included.js"], shouldReport: true },
    { path: ["src", "components", "notes.md"], shouldReport: false },
    { path: ["src", "app", ".next", "ignored.tsx"], shouldReport: false },
    {
      path: ["src", "components", "node_modules", "pkg", "ignored.tsx"],
      shouldReport: false,
    },
  ];

  for (const item of cases) {
    mkdirSync(join(repoRoot, ...item.path.slice(0, -1)), { recursive: true });
    writeFileSync(
      join(repoRoot, ...item.path),
      '<div className="z-50 bg-[#fff]" />\n',
    );
  }

  const reportedFiles = scanDesignSystem(repoRoot)
    .map((finding) => finding.filePath)
    .sort();
  const expectedFiles = cases
    .filter((item) => item.shouldReport)
    .map((item) => item.path.join("/"))
    .sort();

  assert.deepEqual([...new Set(reportedFiles)], expectedFiles);
});

test("design-system CLI reports pass and failure results", (t) => {
  const scriptPath = join(process.cwd(), "scripts", "check-design-system.mjs");
  const passRoot = createScanFixture("design-system-cli-pass", t);
  const failRoot = createScanFixture("design-system-cli-fail", t);
  mkdirSync(join(passRoot, "src", "app"), { recursive: true });
  mkdirSync(join(failRoot, "src", "app"), { recursive: true });
  writeFileSync(
    join(passRoot, "src", "app", "ok.tsx"),
    '<div className="z-modal bg-ds-surface" />\n',
  );
  writeFileSync(
    join(failRoot, "src", "app", "bad.tsx"),
    '<div className="z-50 shadow-[0_0_1px_black] text-ds-typo" />\n',
  );

  const passed = spawnSync(process.execPath, [scriptPath], {
    cwd: passRoot,
    encoding: "utf8",
  });
  assert.equal(passed.status, 0);
  assert.match(passed.stdout, /passed/);

  const failed = spawnSync(process.execPath, [scriptPath], {
    cwd: failRoot,
    encoding: "utf8",
  });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /raw-z-index/);
  assert.match(failed.stderr, /raw-shadow-class/);
  assert.match(failed.stderr, /unknown-semantic-color/);
});
