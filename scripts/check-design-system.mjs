#!/usr/bin/env node

import process from "node:process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import ts from "typescript";
import {
  extensionOf,
  makeShouldScanFile,
  scanRepositoryRoots,
  toPosix,
} from "./source-scan-utils.mjs";

const SCAN_ROOTS = ["src/app", "src/components"];
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".css"]);
const RAW_Z_CLASS = /\bz-(?:\[(?:\d+)\]|\d+)\b/g;
const RAW_HEX_ARBITRARY_CLASS =
  /\b(?:bg|text|border|ring|shadow|fill|stroke|from|via|to)-\[#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\]/g;
const RAW_RADIUS_ARBITRARY_CLASS =
  /\brounded(?:-[trbl]{1,2})?-\[(?!var\()[^\]]+\]/g;
const RAW_SHADOW_ARBITRARY_CLASS = /\bshadow-\[(?!var\()[^\]]+\]/g;
const NON_DS_NEUTRAL_CLASS =
  /\b(?:bg|text|border|ring)-(?:slate|gray|zinc|neutral|stone)-\d{2,3}(?:\/\d{1,3})?\b/g;
const NATIVE_SELECT_ELEMENT = /<select(?=[\s/>]|$)/g;
const JSX_EXTENSIONS = new Set([".tsx", ".jsx"]);
const SCRIPT_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx"]);
const SEMANTIC_COLOR_CLASS =
  /(?<![\w-])(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|divide|fill|stroke|accent|caret|decoration|from|via|to)-(ds-[a-z0-9-]+)\b/g;

const shouldScanFile = makeShouldScanFile({
  sourceExtensions: SOURCE_EXTENSIONS,
});

function shouldScanRawHex(filePath) {
  const normalized = toPosix(filePath);
  if (normalized === "src/app/globals.css") {
    return false;
  }
  if (normalized.startsWith("src/components/ui/")) {
    return false;
  }
  return true;
}

function shouldScanRawChrome(filePath) {
  const normalized = toPosix(filePath);
  if (normalized === "src/app/globals.css") {
    return false;
  }
  if (normalized.startsWith("src/components/ui/")) {
    return false;
  }
  return true;
}

function shouldScanNativeSelect(filePath) {
  const normalized = toPosix(filePath);
  if (!JSX_EXTENSIONS.has(extensionOf(normalized))) {
    return false;
  }
  if (/\.(?:test|spec)\.[jt]sx?$/.test(normalized)) {
    return false;
  }
  // The shared UI primitives layer owns any sanctioned low-level controls.
  if (normalized.startsWith("src/components/ui/")) {
    return false;
  }
  return true;
}

function finding(filePath, lineNumber, columnNumber, rule, match) {
  return { filePath, lineNumber, columnNumber, rule, match };
}

export function themeColorNames(css) {
  const names = new Set();
  postcss.parse(css).walkAtRules("theme", (rule) => {
    rule.walkDecls(/^--color-ds-/, (declaration) => {
      names.add(declaration.prop.slice("--color-".length));
    });
  });
  return names;
}

function scanSemanticColors(filePath, text, colorNames) {
  const findings = [];
  const inspect = (literal, offset, location) => {
    for (const match of literal.matchAll(SEMANTIC_COLOR_CLASS)) {
      const name = match[1];
      const suffix = literal.slice(match.index + match[0].length);
      if (
        name.endsWith("-") ||
        /^-*\$\{/.test(suffix) ||
        colorNames.has(name)
      ) {
        continue;
      }
      const { lineNumber, columnNumber } = location(offset + match.index);
      findings.push(
        finding(
          filePath,
          lineNumber,
          columnNumber,
          "unknown-semantic-color",
          match[0],
        ),
      );
    }
  };
  if (SCRIPT_EXTENSIONS.has(extensionOf(filePath))) {
    if (/\.(?:test|spec)\.[jt]sx?$/.test(filePath)) return findings;
    const source = ts.createSourceFile(
      filePath,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const location = (offset) => {
      const { line, character } = source.getLineAndCharacterOfPosition(offset);
      return { lineNumber: line + 1, columnNumber: character + 1 };
    };
    const visit = (node) => {
      if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
        inspect(node.getText(source), node.getStart(source), location);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  } else if (extensionOf(filePath) === ".css") {
    const css = postcss.parse(text);
    css.walkAtRules("apply", (rule) => {
      const rawParams = rule.raws.params?.raw ?? rule.params;
      // Preserve source offsets when PostCSS retains inline parameter comments.
      const params = rawParams.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
        comment.replace(/[^\r\n]/g, " "),
      );
      const offset =
        rule.source.start.offset +
        1 +
        rule.name.length +
        rule.raws.afterName.length;
      inspect(params, offset, (index) => {
        const { line, col } = css.source.input.fromOffset(index);
        return { lineNumber: line, columnNumber: col };
      });
    });
  }
  return findings;
}

export function scanText(filePath, text, colorNames = new Set()) {
  const findings = [];
  if (
    JSX_EXTENSIONS.has(extensionOf(filePath)) &&
    !/\.(?:test|spec)\.[jt]sx?$/.test(filePath)
  ) {
    const source = ts.createSourceFile(
      filePath,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node) => {
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        node.tagName.getText(source) === "input"
      ) {
        for (const attribute of node.attributes.properties) {
          if (
            !ts.isJsxAttribute(attribute) ||
            attribute.name.getText(source) !== "type"
          )
            continue;
          const value =
            attribute.initializer && ts.isJsxExpression(attribute.initializer)
              ? attribute.initializer.expression
              : attribute.initializer;
          if (
            !value ||
            !ts.isStringLiteralLike(value) ||
            value.text !== "color"
          )
            continue;
          const { line, character } = source.getLineAndCharacterOfPosition(
            attribute.getStart(source),
          );
          findings.push(
            finding(
              filePath,
              line + 1,
              character + 1,
              "native-color",
              attribute.getText(source),
            ),
          );
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  const lines = text.split(/\r?\n/);
  const scanHex = shouldScanRawHex(filePath);
  const scanChrome = shouldScanRawChrome(filePath);
  const scanNativeSelect = shouldScanNativeSelect(filePath);

  lines.forEach((line, lineIndex) => {
    for (const match of line.matchAll(RAW_Z_CLASS)) {
      findings.push(
        finding(
          filePath,
          lineIndex + 1,
          (match.index ?? 0) + 1,
          "raw-z-index",
          match[0],
        ),
      );
    }

    if (scanNativeSelect) {
      for (const match of line.matchAll(NATIVE_SELECT_ELEMENT)) {
        findings.push(
          finding(
            filePath,
            lineIndex + 1,
            (match.index ?? 0) + 1,
            "native-select",
            match[0],
          ),
        );
      }
    }

    if (!scanHex) {
      if (!scanChrome) {
        return;
      }
    }

    if (scanChrome) {
      for (const match of line.matchAll(RAW_RADIUS_ARBITRARY_CLASS)) {
        findings.push(
          finding(
            filePath,
            lineIndex + 1,
            (match.index ?? 0) + 1,
            "raw-radius-class",
            match[0],
          ),
        );
      }

      for (const match of line.matchAll(RAW_SHADOW_ARBITRARY_CLASS)) {
        findings.push(
          finding(
            filePath,
            lineIndex + 1,
            (match.index ?? 0) + 1,
            "raw-shadow-class",
            match[0],
          ),
        );
      }

      for (const match of line.matchAll(NON_DS_NEUTRAL_CLASS)) {
        findings.push(
          finding(
            filePath,
            lineIndex + 1,
            (match.index ?? 0) + 1,
            "non-ds-neutral-class",
            match[0],
          ),
        );
      }
    }

    if (scanHex) {
      for (const match of line.matchAll(RAW_HEX_ARBITRARY_CLASS)) {
        findings.push(
          finding(
            filePath,
            lineIndex + 1,
            (match.index ?? 0) + 1,
            "raw-hex-class",
            match[0],
          ),
        );
      }
    }
  });

  return [...findings, ...scanSemanticColors(filePath, text, colorNames)];
}

export function scanDesignSystem(repoRoot = process.cwd()) {
  const colorNames = themeColorNames(
    readFileSync(join(repoRoot, "src/app/globals.css"), "utf8"),
  );
  return scanRepositoryRoots({
    repoRoot,
    roots: SCAN_ROOTS,
    sourceExtensions: SOURCE_EXTENSIONS,
    scanText: (filePath, text) => scanText(filePath, text, colorNames),
    shouldScanFile,
  });
}

function main() {
  const findings = scanDesignSystem();
  if (findings.length === 0) {
    console.log("Design-system guardrails passed.");
    return;
  }

  console.error("Design-system guardrails failed:");
  for (const item of findings) {
    const guidance =
      item.rule === "raw-z-index"
        ? "Use a named semantic z utility from globals.css (for example z-raised, z-canvas, z-panel, z-modal, z-menu, z-toast)."
        : item.rule === "raw-hex-class"
          ? "Move raw hex colors into the DS token/theme layer; feature class names must use semantic utilities."
          : item.rule === "native-select"
            ? "Use the shared SelectMenu primitive from @/components/ui instead of a native <select> so controls stay visually and behaviorally consistent."
            : item.rule === "native-color"
              ? "Use the shared transactional ColorPicker or EditorColorField; preserve the owner's color value and reset semantics."
              : item.rule === "unknown-semantic-color"
                ? "Use an existing --color-ds-* utility declared in globals.css; fix the consumer instead of adding a misspelling alias."
                : "Use DS radius, elevation, and neutral utilities instead of raw chrome classes.";
    console.error(
      `${item.filePath}:${item.lineNumber}:${item.columnNumber} ${item.rule} ${item.match} — ${guidance}`,
    );
  }
  process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
