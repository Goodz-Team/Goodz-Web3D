const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const optionsPath = path.join(root, "src", "debug", "options.ts");
const readmePath = path.join(root, "src", "debug", "README.md");

function fail(message) {
  console.error(`[debug-docs] ${message}`);
  process.exit(1);
}

const optionsSource = fs.readFileSync(optionsPath, "utf8");
const readmeSource = fs.readFileSync(readmePath, "utf8");
const paramsBlock = optionsSource.match(/DEBUG_QUERY_PARAMS\s*=\s*{([\s\S]*?)} as const/);

if (!paramsBlock) {
  fail(`Cannot find DEBUG_QUERY_PARAMS in ${path.relative(root, optionsPath)}.`);
}

const params = [...paramsBlock[1].matchAll(/:\s*"([^"]+)"/g)].map((match) => match[1]);

if (params.length === 0) {
  fail("DEBUG_QUERY_PARAMS does not contain any string values.");
}

const missingParams = params.filter((param) => !readmeSource.includes(`\`${param}\``));

if (missingParams.length > 0) {
  fail(`Missing debug URL params in src/debug/README.md: ${missingParams.join(", ")}`);
}

if (!readmeSource.includes("docs:debug:check")) {
  fail("src/debug/README.md must mention the docs:debug:check maintenance command.");
}

console.log(`[debug-docs] OK: documented ${params.length} debug URL params.`);
