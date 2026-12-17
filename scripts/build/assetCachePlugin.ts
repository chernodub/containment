import {createHash} from 'node:crypto';
import {readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {join, posix, relative, resolve, sep} from 'node:path';
import type {Plugin} from 'vite';

const CACHEABLE_DIRS = ['assets', 'fonts'] as const;
const MANIFEST_NAME = 'asset-manifest.json';
const META_NAME = 'containment-asset-manifest';

function collectFiles(rootDir: string, dir: string, out: Record<string, string>) {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  entries.sort();
  for (const name of entries) {
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      collectFiles(rootDir, full, out);
    } else if (stat.isFile()) {
      const rel = relative(rootDir, full).split(sep).join(posix.sep);
      const hash = createHash('sha256').update(readFileSync(full)).digest('hex').slice(0, 16);
      out[rel] = hash;
    }
  }
}

/**
 * Emits dist/asset-manifest.json with per-file SHA-256 content hashes for all
 * runtime assets and fonts, and stamps dist/index.html with the manifest
 * version so the Service Worker only downloads changed files across deploys.
 */
export function assetCachePlugin(): Plugin {
  let outDir = 'dist';
  let root = process.cwd();
  return {
    name: 'containment-asset-cache',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = config.build.outDir;
    },
    closeBundle() {
      const distDir = resolve(root, outDir);
      const files: Record<string, string> = {};
      for (const dir of CACHEABLE_DIRS) {
        collectFiles(distDir, join(distDir, dir), files);
      }
      const filesJson = JSON.stringify(files);
      const version = createHash('sha256').update(filesJson).digest('hex').slice(0, 16);
      writeFileSync(join(distDir, MANIFEST_NAME), JSON.stringify({version, files}));

      const indexPath = join(distDir, 'index.html');
      const html = readFileSync(indexPath, 'utf8');
      const metaTag = `<meta name="${META_NAME}" content="${version}">`;
      const existing = new RegExp(`<meta\\s+name="${META_NAME}"[^>]*>`, 'i');
      const updated = existing.test(html)
        ? html.replace(existing, metaTag)
        : html.replace('</head>', `    ${metaTag}\n  </head>`);
      writeFileSync(indexPath, updated);
    },
  };
}
