#!/usr/bin/env node

const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const COMMANDS = new Set([
  "definition",
  "references",
  "quickinfo",
  "document-symbols",
  "diagnostics",
  "workspace-symbols",
]);

function usage() {
  console.log(`Usage:
  node scripts/ts-nav.cjs definition <file:line:column>
  node scripts/ts-nav.cjs references <file:line:column>
  node scripts/ts-nav.cjs quickinfo <file:line:column>
  node scripts/ts-nav.cjs document-symbols <file>
  node scripts/ts-nav.cjs diagnostics [file]
  node scripts/ts-nav.cjs workspace-symbols <query> [maxResults]

Examples:
  npm run ts:def -- src/main.ts:1:10
  npm run ts:refs -- src/app/bootstrap.ts:12:24
  npm run ts:symbols -- src/app/bootstrap.ts
  npm run ts:workspace-symbols -- bootstrap
  npm run ts:diag`);
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function toRelative(fileName) {
  return path.relative(process.cwd(), fileName).replaceAll(path.sep, "/") || ".";
}

function getLineText(fileName, line) {
  const text = fs.readFileSync(fileName, "utf8");
  return text.split(/\r?\n/)[line - 1]?.trim() ?? "";
}

function normalizeInputFile(fileName) {
  return ts.normalizePath(path.resolve(fileName));
}

function parseLocation(value) {
  const match = /^(.*):(\d+):(\d+)$/.exec(value ?? "");
  if (!match) {
    throw new Error("Location must use file:line:column.");
  }

  return {
    fileName: normalizeInputFile(match[1]),
    line: Number(match[2]),
    column: Number(match[3]),
  };
}

function readProjectConfig(configPath) {
  const resolvedConfigPath = path.resolve(configPath);
  const configText = ts.sys.readFile(resolvedConfigPath);

  if (configText === undefined) {
    throw new Error(`Cannot read ${toRelative(resolvedConfigPath)}.`);
  }

  const parsedConfig = ts.parseConfigFileTextToJson(resolvedConfigPath, configText);
  if (parsedConfig.error) {
    throw new Error(formatDiagnostic(parsedConfig.error));
  }

  const parsed = ts.parseJsonConfigFileContent(
    parsedConfig.config,
    ts.sys,
    path.dirname(resolvedConfigPath),
    undefined,
    resolvedConfigPath,
  );

  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors.map(formatDiagnostic).join("\n"));
  }

  return parsed;
}

function createLanguageService(configPath = "tsconfig.json") {
  const config = readProjectConfig(configPath);
  const fileVersions = new Map(config.fileNames.map((fileName) => [fileName, "0"]));

  const host = {
    getCompilationSettings: () => config.options,
    getScriptFileNames: () => [...fileVersions.keys()],
    getScriptVersion: (fileName) => fileVersions.get(fileName) ?? "0",
    getScriptSnapshot(fileName) {
      if (!ts.sys.fileExists(fileName)) {
        return undefined;
      }

      return ts.ScriptSnapshot.fromString(ts.sys.readFile(fileName));
    },
    getCurrentDirectory: () => process.cwd(),
    getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
    realpath: ts.sys.realpath,
    useCaseSensitiveFileNames: () => ts.sys.useCaseSensitiveFileNames,
  };

  return {
    config,
    service: ts.createLanguageService(host, ts.createDocumentRegistry()),
  };
}

function getPosition(fileName, line, column) {
  const source = ts.sys.readFile(fileName);
  if (source === undefined) {
    throw new Error(`Cannot read ${toRelative(fileName)}.`);
  }

  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const lineCount = sourceFile.getLineStarts().length;
  if (line < 1 || line > lineCount) {
    throw new Error(`Line ${line} is outside ${toRelative(fileName)} (${lineCount} lines).`);
  }

  const lineStart = sourceFile.getLineStarts()[line - 1];
  const nextLineStart = sourceFile.getLineStarts()[line] ?? source.length;
  const maxColumn = nextLineStart - lineStart + 1;
  if (column < 1 || column > maxColumn) {
    throw new Error(`Column ${column} is outside ${toRelative(fileName)} line ${line}.`);
  }

  return lineStart + column - 1;
}

function formatSpan(fileName, textSpan) {
  const source = ts.sys.readFile(fileName);
  if (source === undefined) {
    return `${toRelative(fileName)}:?:?`;
  }

  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true);
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(textSpan.start);
  return `${toRelative(fileName)}:${line + 1}:${character + 1}`;
}

function formatDiagnostic(diagnostic) {
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  const category = ts.DiagnosticCategory[diagnostic.category].toLowerCase();

  if (!diagnostic.file || diagnostic.start === undefined) {
    return `${category} TS${diagnostic.code}: ${message}`;
  }

  const { line, character } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
  return `${toRelative(diagnostic.file.fileName)}:${line + 1}:${character + 1} ${category} TS${diagnostic.code}: ${message}`;
}

function formatDisplayParts(parts) {
  return ts.displayPartsToString(parts ?? []);
}

function formatKind(kind, modifiers) {
  return [modifiers, kind].filter(Boolean).join(" ");
}

function assertProjectFile(config, fileName) {
  if (!config.fileNames.includes(fileName)) {
    throw new Error(`${toRelative(fileName)} is not included by tsconfig.json.`);
  }
}

function printLocationEntry(entry) {
  const position = formatSpan(entry.fileName, entry.textSpan);
  const lineNumber = Number(position.split(":").at(-2));
  const snippet = Number.isFinite(lineNumber) ? getLineText(entry.fileName, lineNumber) : "";
  const suffix = entry.name ? ` ${entry.kind ?? "symbol"} ${entry.name}` : "";

  console.log(`- ${position}${suffix}`);
  if (snippet) {
    console.log(`  ${snippet}`);
  }
}

function runDefinition(service, location) {
  const position = getPosition(location.fileName, location.line, location.column);
  const definitions = service.getDefinitionAndBoundSpan(location.fileName, position)?.definitions ?? [];

  if (definitions.length === 0) {
    fail(`No definition found at ${toRelative(location.fileName)}:${location.line}:${location.column}.`);
    return;
  }

  console.log(`Definitions for ${toRelative(location.fileName)}:${location.line}:${location.column}`);
  for (const definition of definitions) {
    printLocationEntry(definition);
  }
}

function runReferences(service, location) {
  const position = getPosition(location.fileName, location.line, location.column);
  const referencedSymbols = service.findReferences(location.fileName, position) ?? [];
  const references = referencedSymbols.flatMap((symbol) => symbol.references);

  if (references.length === 0) {
    fail(`No references found at ${toRelative(location.fileName)}:${location.line}:${location.column}.`);
    return;
  }

  console.log(`References for ${toRelative(location.fileName)}:${location.line}:${location.column}`);
  for (const reference of references) {
    const flags = [
      reference.isDefinition ? "definition" : "",
      reference.isWriteAccess ? "write" : "",
    ].filter(Boolean);
    const positionText = formatSpan(reference.fileName, reference.textSpan);
    const lineNumber = Number(positionText.split(":").at(-2));
    const snippet = Number.isFinite(lineNumber) ? getLineText(reference.fileName, lineNumber) : "";

    console.log(`- ${positionText}${flags.length ? ` [${flags.join(", ")}]` : ""}`);
    if (snippet) {
      console.log(`  ${snippet}`);
    }
  }
}

function runQuickInfo(service, location) {
  const position = getPosition(location.fileName, location.line, location.column);
  const info = service.getQuickInfoAtPosition(location.fileName, position);

  if (!info) {
    fail(`No quickinfo found at ${toRelative(location.fileName)}:${location.line}:${location.column}.`);
    return;
  }

  console.log(formatDisplayParts(info.displayParts));
  const documentation = formatDisplayParts(info.documentation);
  if (documentation) {
    console.log(documentation);
  }
}

function printNavigationItem(fileName, item, depth = 0) {
  const span = item.nameSpan ?? item.spans?.[0];
  const position = span ? formatSpan(fileName, span) : `${toRelative(fileName)}:?:?`;
  const indent = "  ".repeat(depth);

  console.log(`${indent}- ${position} ${formatKind(item.kind, item.kindModifiers)} ${item.text}`);

  for (const child of item.childItems ?? []) {
    printNavigationItem(fileName, child, depth + 1);
  }
}

function runDocumentSymbols(service, config, fileArg) {
  if (!fileArg) {
    usage();
    process.exitCode = 1;
    return;
  }

  const fileName = normalizeInputFile(fileArg);
  assertProjectFile(config, fileName);

  const tree = service.getNavigationTree(fileName);
  const symbols = tree.childItems ?? [];

  if (symbols.length === 0) {
    console.log(`No document symbols in ${toRelative(fileName)}.`);
    return;
  }

  console.log(`Document symbols for ${toRelative(fileName)}`);
  for (const symbol of symbols) {
    printNavigationItem(fileName, symbol);
  }
}

function runDiagnostics(service, config, fileArg) {
  const fileNames = fileArg ? [normalizeInputFile(fileArg)] : config.fileNames;
  const diagnostics = fileNames.flatMap((fileName) => [
    ...service.getSyntacticDiagnostics(fileName),
    ...service.getSemanticDiagnostics(fileName),
  ]);

  if (diagnostics.length === 0) {
    console.log(`No TypeScript diagnostics in ${fileArg ? toRelative(fileNames[0]) : "project"}.`);
    return;
  }

  for (const diagnostic of diagnostics) {
    console.log(formatDiagnostic(diagnostic));
  }

  if (diagnostics.some((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)) {
    process.exitCode = 1;
  }
}

function runWorkspaceSymbols(service, query, maxResultsArg) {
  if (!query) {
    usage();
    process.exitCode = 1;
    return;
  }

  const maxResults = maxResultsArg ? Number(maxResultsArg) : 80;
  if (!Number.isInteger(maxResults) || maxResults < 1) {
    throw new Error("maxResults must be a positive integer.");
  }

  const items = service.getNavigateToItems(query, maxResults, undefined, true, true);

  if (items.length === 0) {
    console.log(`No workspace symbols matching "${query}".`);
    return;
  }

  console.log(`Workspace symbols matching "${query}"`);
  for (const item of items) {
    const container = item.containerName ? ` (${item.containerName})` : "";

    console.log(`- ${formatSpan(item.fileName, item.textSpan)} ${formatKind(item.kind, item.kindModifiers)} ${item.name}${container}`);
  }
}

function main() {
  const [command, target, extra] = process.argv.slice(2);

  if (!COMMANDS.has(command)) {
    usage();
    process.exitCode = 1;
    return;
  }

  const { config, service } = createLanguageService();

  if (command === "document-symbols") {
    runDocumentSymbols(service, config, target);
    return;
  }

  if (command === "diagnostics") {
    runDiagnostics(service, config, target);
    return;
  }

  if (command === "workspace-symbols") {
    runWorkspaceSymbols(service, target, extra);
    return;
  }

  if (!target) {
    usage();
    process.exitCode = 1;
    return;
  }

  const location = parseLocation(target);
  assertProjectFile(config, location.fileName);

  if (command === "definition") {
    runDefinition(service, location);
  } else if (command === "references") {
    runReferences(service, location);
  } else {
    runQuickInfo(service, location);
  }
}

try {
  main();
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
