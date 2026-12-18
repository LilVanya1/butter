import { globSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const [index, count] = process.argv.slice(2).map(Number);
const config = JSON.parse(readFileSync('stryker.config.json', 'utf8'));
const files = globSync(config.mutate).map(path => ({
  path: path.replaceAll('\\', '/'), size: statSync(path).size,
}));
if (!Number.isInteger(count) || count < 1 || count > files.length ||
    !Number.isInteger(index) || index < 0 || index >= count) throw Error('Invalid mutation shard');

const shards = Array.from({length: count}, () => ({ size: 0, paths: [] }));
for (const file of files.sort((a,b) => b.size - a.size || a.path.localeCompare(b.path))) {
  const target = shards.reduce((a,b) => a.size <= b.size ? a : b);
  target.paths.push(file.path);
  target.size += file.size;
}
config.mutate = shards[index].paths;
config.concurrency = 2;
mkdirSync('reports/mutation', {recursive:true});
writeFileSync('reports/mutation/shard.json', JSON.stringify(config, null, 2));
console.log(config.mutate);
