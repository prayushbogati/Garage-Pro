import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const root = path.resolve(__dirname, '..');
  const openApiPath = path.resolve(root, '../openapi.json');
  const outPath = path.resolve(root, 'src/lib/api/schema.d.ts');

  if (!fs.existsSync(openApiPath)) {
    throw new Error(`OpenAPI document not found: ${openApiPath}`);
  }

  const mod = await import('openapi-typescript');
  const generate = mod.default as unknown as (doc: unknown) => Promise<unknown>;
  const astToString = (mod as { astToString?: (nodes: unknown) => string }).astToString;
  const doc = JSON.parse(fs.readFileSync(openApiPath, 'utf8') as string);
  const nodes = await generate(doc);
  const ts = typeof astToString === 'function' ? astToString(nodes) : String(nodes);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, ts, 'utf8');

  console.log(`Generated ${outPath} from ${openApiPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
