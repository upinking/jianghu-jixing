/*
 * Regenerate the offline snapshot using Node.js 22.13+.
 * node --experimental-vm-modules relations/import-data.mjs
 * Pass the pinned checkout’s src/data directory to regenerate without GitHub access.
 */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { stripTypeScriptTypes } from 'node:module';
import { createContext, SourceTextModule } from 'node:vm';

const repository = 'https://github.com/stephninja028-creator/Jinyong_network-map';
const commit = '57d5dac7f98dcaa6a16e286f23369e731187e979';
const sourceUrl = `https://raw.githubusercontent.com/stephninja028-creator/Jinyong_network-map/${commit}/src/data/`;
const files = [
  'index', 'types', 'tianlong', 'shediao', 'shendiao',
  'xiaoao', 'yitian', 'ludingji', 'remaining_books',
];

const localSource = process.argv[2];
const download = promisify(execFile);
const context = createContext();
const modules = new Map(await Promise.all(files.map(async name => {
  const url = `${sourceUrl}${name}.ts`;
  const source = localSource
    ? await readFile(join(localSource, `${name}.ts`), 'utf8')
    : (await download('curl', ['--fail', '--silent', '--show-error', '--location', '--max-time', '20', url])).stdout;
  const code = stripTypeScriptTypes(source);
  return [`./${name}`, new SourceTextModule(code, { context, identifier: url })];
})));

const entry = modules.get('./index');
await entry.link(specifier => modules.get(specifier));
await entry.evaluate();

const { BOOKS, RELATION_STYLES, allCharacters, allRelations } = entry.namespace;
const characterIds = new Set(allCharacters.map(character => character.id));
const hasEndpoints = ({ source, target }) => characterIds.has(source) && characterIds.has(target);
const relationships = allRelations.filter(hasEndpoints);
const unresolvedRelationships = allRelations.filter(relation => !hasEndpoints(relation));

function writeRows(name, rows) {
  return `  ${name}: [\n${rows.map(row => `    ${JSON.stringify(row)},`).join('\n')}\n  ],`;
}

const output = [
  '// 江湖谱 / Jinyong_network-map 人物与关系数据的离线快照',
  `// ${repository}/tree/${commit}/src/data`,
  '// 由 relations/import-data.mjs 生成。沿用上游聚合顺序、人物别名、关系名称及书目标签。',
  '// 缺少人物节点的关系保留在 source.unresolvedRelationships，供核对上游记录。',
  'window.JianghuRelations = {',
  writeRows('books', BOOKS),
  writeRows('characters', allCharacters),
  writeRows('relationships', relationships),
  `  relationStyles: ${JSON.stringify(RELATION_STYLES)},`,
  '  source: {',
  '    name: "江湖谱 / Jinyong_network-map",',
  `    repository: "${repository}",`,
  `    commit: "${commit}",`,
  '    unresolvedRelationships: [',
  ...unresolvedRelationships.map(relation => `      ${JSON.stringify(relation)},`),
  '    ],',
  '  },',
  '};',
  '',
].join('\n');

await writeFile(new URL('./data.js', import.meta.url), output, 'utf8');
console.log(`${BOOKS.length} books, ${allCharacters.length} characters, ${relationships.length} drawable relationships, ${unresolvedRelationships.length} unresolved relationships`);
