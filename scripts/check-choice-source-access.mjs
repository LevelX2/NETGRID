#!/usr/bin/env node
// Choice sources are written and read through one place:
// packages/shared/src/choice-source.ts and choice-bindings.ts.
// See docs/architecture/engine/pending-choice-registry.md.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** Findings still allowed per area. Only lower these numbers. */
const REMAINING = {
  "packages/shared/src": 0,
  "packages/engine/src": 0,
  "packages/ai/src": 309,
  "apps/server": 0,
  "apps/web": 69,
};

const OWNERS = new Set([
  "packages/shared/src/choice-source.ts",
  "packages/shared/src/choice-bindings.ts",
]);
const SKIPPED_DIRECTORIES = new Set(["node_modules", "dist", ".next"]);
const TEXT_METHODS = new Set([
  "endsWith",
  "includes",
  "indexOf",
  "match",
  "replace",
  "search",
  "slice",
  "split",
  "startsWith",
  "substring",
]);

const kinds = readKinds();

if (process.argv.includes("--self-test")) selfTest();
else checkRepository();

function readKinds() {
  const text = readFileSync(
    path.join(repoRoot, "packages/shared/src/choice-source.ts"),
    "utf8",
  );
  const list = /CHOICE_SOURCE_KINDS = \[([\s\S]*?)\] as const/.exec(text)?.[1];
  const found = [...(list ?? "").matchAll(/"([^"]+)"/g)].map(
    ([, kind]) => kind,
  );
  if (found.length === 0) throw new Error("choice source kinds not found");
  return found;
}

/** Receivers that hold the source of a choice. */
function isChoiceSourceExpression(node) {
  const text = node.getText().replace(/[!?]/g, "");
  return (
    /(?:^|\.|[a-z])[cC]hoice\.source$/.test(text) ||
    /(?:^|\.|[a-z])[cC]hoiceSource$/.test(text)
  );
}

function namesKind(text) {
  return kinds.some(
    (kind) =>
      text === kind ||
      text.startsWith(`${kind}:`) ||
      (text.includes(".") && kind.startsWith(text)),
  );
}

function isConcatenation(node) {
  return (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  );
}

/**
 * A template with bindings is a source when it is assigned to or compared with
 * one. Option ids, choice ids and damage sources may start with the same word.
 */
function writesChoiceSource(node) {
  const { parent } = node;
  if (
    ts.isTemplateExpression(node) &&
    ![node.head, ...node.templateSpans.map(({ literal }) => literal)].some(
      ({ text }) => text.includes(":"),
    )
  )
    return false;
  if (
    ts.isPropertyAssignment(parent) &&
    parent.name.getText() === "source" &&
    ts.isObjectLiteralExpression(parent.parent)
  )
    return parent.parent.properties.some(
      (property) => property.name?.getText() === "choiceId",
    );
  if (ts.isBinaryExpression(parent))
    return isChoiceSourceExpression(
      parent.left === node ? parent.right : parent.left,
    );
  return (
    ts.isVariableDeclaration(parent) &&
    /ChoiceSource/.test(parent.type?.getText() ?? "")
  );
}

function findingsIn(fileName, text) {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings = [];
  const report = (node, reason) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    findings.push(`${fileName}:${line + 1} ${reason}`);
  };
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      TEXT_METHODS.has(node.expression.name.text)
    ) {
      const [argument] = node.arguments;
      const literal =
        argument && ts.isStringLiteralLike(argument)
          ? argument.text
          : undefined;
      if (
        isChoiceSourceExpression(node.expression.expression) ||
        (node.expression.name.text === "startsWith" &&
          literal !== undefined &&
          // Damage sources also start with "trace:".
          literal !== "trace:" &&
          namesKind(literal))
      )
        report(
          node,
          `takes a choice source apart with ${node.expression.name.text}()`,
        );
    }
    if (
      (ts.isTemplateExpression(node) || isConcatenation(node)) &&
      writesChoiceSource(node)
    )
      report(node, "joins a choice source by hand");
    if (
      ts.isBinaryExpression(node) &&
      [
        ts.SyntaxKind.EqualsEqualsEqualsToken,
        ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ].includes(node.operatorToken.kind) &&
      !ts.isTypeOfExpression(node.left) &&
      isChoiceSourceExpression(node.left) &&
      ts.isStringLiteralLike(node.right) &&
      !kinds.includes(node.right.text.split(":")[0])
    )
      report(node, `compares with the unknown kind "${node.right.text}"`);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

function sourceFiles(directory) {
  return readdirSync(path.join(repoRoot, directory), {
    withFileTypes: true,
  }).flatMap((entry) => {
    const file = `${directory}/${entry.name}`;
    if (entry.isDirectory())
      return SKIPPED_DIRECTORIES.has(entry.name) ? [] : sourceFiles(file);
    return /\.tsx?$/.test(entry.name) &&
      !/\.(?:test|test-support|generated|d)\.tsx?$/.test(entry.name) &&
      !OWNERS.has(file)
      ? [file]
      : [];
  });
}

function checkRepository() {
  const errors = [];
  for (const [area, allowed] of Object.entries(REMAINING)) {
    const findings = sourceFiles(area).flatMap((file) =>
      findingsIn(file, readFileSync(path.join(repoRoot, file), "utf8")),
    );
    if (findings.length > allowed)
      errors.push(
        `${area}: ${findings.length} findings, allowed ${allowed}`,
        ...findings.map((finding) => `  ${finding}`),
      );
    else if (findings.length < allowed)
      errors.push(
        `${area}: only ${findings.length} findings left, lower REMAINING from ${allowed}`,
      );
  }
  if (errors.length > 0) {
    console.error("CHOICE_SOURCE_ACCESS FAILED");
    for (const error of errors) console.error(`- ${error}`);
    console.error(
      "Use bindChoiceSource, readChoiceBindings or isChoiceSourceOf from @netgrid/shared.",
    );
    process.exit(1);
  }
  const open = Object.values(REMAINING).reduce((sum, count) => sum + count, 0);
  console.log(
    `CHOICE_SOURCE_ACCESS OK kinds=${kinds.length} remaining=${open}`,
  );
}

function selfTest() {
  const cases = [
    ['choice.source.split(":")', 1],
    ['state.pendingChoice?.source.startsWith("discard_phase")', 1],
    ["choiceSource.slice(3)", 1],
    ['text.startsWith("p3_38.")', 1],
    ["({ choiceId, source: `trace:${id}:corp_payment` })", 1],
    ["({ choiceId, source: `v120.event_modification.${kind}` })", 0],
    ["choice.source === `${PREFIX}:${id}:${version}`", 1],
    ["choice.source !== PREFIX + id", 1],
    ["({ damageId, source: `trace:${id}` })", 0],
    ['choice.source === "p3_38.no_such_kind"', 1],
    ['choice.source === "discard_phase"', 0],
    ['modifier.source.slice("strength_support:".length)', 0],
    ['isChoiceSourceOf(choice.source, "trace")', 0],
    ["`trace_${id}`", 0],
  ];
  const failed = cases.filter(
    ([text, expected]) => findingsIn("case.ts", text).length !== expected,
  );
  if (failed.length > 0) {
    for (const [text] of failed) console.error(`self-test failed: ${text}`);
    process.exit(1);
  }
  console.log(`CHOICE_SOURCE_ACCESS SELF_TEST OK cases=${cases.length}`);
}
