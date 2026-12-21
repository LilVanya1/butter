// Read-only structural hints for a review. Counts are not quality gates.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const cwd = fileURLToPath(new URL('../', import.meta.url));
const files = execFileSync('git', ['ls-files', '-z', '--', 'src'], { cwd, encoding: 'utf8' })
  .split('\0').filter(path => /\.tsx?$/.test(path));
const modules = [];
const functions = [];
const counts = { explicitAny: 0, nonNull: 0, emptyCatch: 0, simImportsUi: 0 };

for (const path of files) {
  const code = readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
  const line = pos => source.getLineAndCharacterOfPosition(pos).line + 1;
  modules.push({ path, lines: code.trimEnd().split('\n').length });
  function visit(node) {
    if (ts.isFunctionLike(node) && node.body) {
      const start = line(node.getStart(source));
      functions.push({ path, start, name: node.name?.getText() ?? node.parent?.name?.getText() ?? '(inline)',
        lines: line(node.end - 1) - start + 1 });
    }
    if (ts.isNonNullExpression(node)) counts.nonNull++;
    if (node.kind === ts.SyntaxKind.AnyKeyword) counts.explicitAny++;
    if (ts.isCatchClause(node) && node.block.statements.length === 0) counts.emptyCatch++;
    if (ts.isImportDeclaration(node) && path.startsWith('src/sim/') && node.moduleSpecifier.text.includes('/ui/')) {
      counts.simImportsUi++;
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

const summary = (items, threshold) => ({
  total: items.length,
  threshold,
  above: items.filter(item => item.lines > threshold).length,
  longest: items.sort((a, b) => b.lines - a.lines).slice(0, 10),
});
console.log(JSON.stringify({ modules: summary(modules, 300), functions: summary(functions, 100), counts }, null, 2));
