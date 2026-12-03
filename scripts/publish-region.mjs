// Publishes one more region: copies its schools from the local archive
// (data/private/, never committed) into data/schools.json. Schools already
// published are left untouched.
//
// Usage: node scripts/publish-region.mjs "Región de Valparaíso"
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SCHOOLS_PATH = fileURLToPath(new URL('../data/schools.json', import.meta.url));
const ARCHIVE_PATH = fileURLToPath(new URL('../data/private/schools.full.json', import.meta.url));

const archive = JSON.parse(readFileSync(ARCHIVE_PATH, 'utf8'));
const published = JSON.parse(readFileSync(SCHOOLS_PATH, 'utf8'));
const publishedIds = new Set(published.map((s) => s.id));

const region = process.argv[2];
const additions = archive.filter((s) => s.region === region && !publishedIds.has(s.id));

if (additions.length === 0) {
  const pending = [...new Set(archive.filter((s) => !publishedIds.has(s.id)).map((s) => s.region))];
  console.error(`No hay colegios por publicar para "${region ?? ''}". Regiones pendientes:\n- ${pending.join('\n- ')}`);
  process.exit(1);
}

const result = [...published, ...additions].sort((a, b) => a.id - b.id);
writeFileSync(SCHOOLS_PATH, JSON.stringify(result));
console.log(`${additions.length} colegios de ${region} agregados (total publicado: ${result.length})`);
