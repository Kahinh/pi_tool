// Manifeste de mise à jour `latest.json` lu par l'updater Tauri (#32), publié avec chaque Release.
// L'application installée lit https://github.com/<dépôt>/releases/latest/download/latest.json,
// compare sa version et, si elle est plus ancienne, télécharge l'installateur dont la signature
// (fichier `.sig` produit par `tauri build` avec la clé privée) est vérifiée par la clé publique.
//
//   node scripts/make-latest-json.mjs <dossier nsis> <vX.Y.Z>   → écrit <dossier>/latest.json (avant publication)
//   node scripts/make-latest-json.mjs --verify-published <vX.Y.Z> → contrôle la Release publiée (après)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_REPO = 'Kahinh/pi_tool';
/** Plateformes servies : la clé générique et celle propre à l'installateur NSIS. */
export const PLATFORMS = ['windows-x86_64', 'windows-x86_64-nsis'];
const SEMVER = /^\d+\.\d+\.\d+$/;

/** `v1.2.3` → `1.2.3` ; `null` si le tag n'est pas de cette forme. */
export function versionFromTag(tag) {
  const v = String(tag).replace(/^v/, '');
  return SEMVER.test(v) ? v : null;
}

/** Nom de l'installateur produit par `tauri build` pour cette version. */
export function installerName(version) {
  return `PiTool_${version}_x64-setup.exe`;
}

export function installerUrl(repo, tag, version) {
  return `https://github.com/${repo}/releases/download/${tag}/${installerName(version)}`;
}

/** Contenu de `latest.json` (format attendu par tauri-plugin-updater 2). */
export function makeLatestJson({ version, signature, url, pubDate, notes = '' }) {
  const entry = { signature: signature.trim(), url };
  return {
    version,
    notes,
    pub_date: pubDate,
    platforms: Object.fromEntries(PLATFORMS.map((p) => [p, { ...entry }])),
  };
}

/** Erreurs d'un manifeste par rapport à la version et à l'URL attendues (liste vide = valide). */
export function checkLatestJson(json, { version, url }) {
  const errors = [];
  if (!json || typeof json !== 'object') return ['manifeste absent ou illisible'];
  if (json.version !== version) errors.push(`version ${json.version} au lieu de ${version}`);
  if (Number.isNaN(Date.parse(json.pub_date))) errors.push('pub_date invalide');
  for (const p of PLATFORMS) {
    const entry = json.platforms?.[p];
    if (!entry) {
      errors.push(`plateforme ${p} absente`);
      continue;
    }
    if (entry.url !== url) errors.push(`${p} : url ${entry.url} au lieu de ${url}`);
    if (typeof entry.signature !== 'string' || entry.signature.trim() === '') errors.push(`${p} : signature vide`);
  }
  return errors;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function writeManifest(dir, tag, repo) {
  const version = versionFromTag(tag) ?? fail(`Tag invalide : ${tag} (attendu vX.Y.Z)`);
  const exe = join(dir, installerName(version));
  const sig = `${exe}.sig`;
  if (!existsSync(exe)) fail(`Installateur introuvable : ${exe}`);
  if (!existsSync(sig)) fail(`Signature introuvable : ${sig} (build sans TAURI_SIGNING_PRIVATE_KEY ?)`);
  const url = installerUrl(repo, tag, version);
  const json = makeLatestJson({
    version,
    signature: readFileSync(sig, 'utf8'),
    url,
    pubDate: new Date().toISOString(),
    notes: `pi_tool ${tag}`,
  });
  const errors = checkLatestJson(json, { version, url });
  if (errors.length) fail(`latest.json invalide :\n- ${errors.join('\n- ')}`);
  const out = join(dir, 'latest.json');
  writeFileSync(out, JSON.stringify(json, null, 2) + '\n');
  console.log(`${out} écrit (${version}, ${url}).`);
}

async function verifyPublished(tag, repo) {
  const version = versionFromTag(tag) ?? fail(`Tag invalide : ${tag} (attendu vX.Y.Z)`);
  const url = installerUrl(repo, tag, version);
  // Ce que lisent les applications installées : la dernière Release, pas celle de ce tag.
  const manifestUrl = `https://github.com/${repo}/releases/latest/download/latest.json`;
  const res = await fetch(manifestUrl, { redirect: 'follow' });
  if (!res.ok) fail(`${manifestUrl} : HTTP ${res.status}`);
  const errors = checkLatestJson(await res.json(), { version, url });
  if (errors.length) fail(`latest.json publié invalide :\n- ${errors.join('\n- ')}`);
  const exe = await fetch(url, { method: 'HEAD', redirect: 'follow' });
  if (!exe.ok) fail(`${url} : HTTP ${exe.status}`);
  console.log(`Release ${tag} : latest.json et installateur accessibles.`);
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const repo = process.env.GITHUB_REPOSITORY || DEFAULT_REPO;
  const args = process.argv.slice(2);
  if (args[0] === '--verify-published' && args[1]) await verifyPublished(args[1], repo);
  else if (args.length === 2) writeManifest(args[0], args[1], repo);
  else fail('Usage : make-latest-json.mjs <dossier nsis> <vX.Y.Z> | --verify-published <vX.Y.Z>');
}
