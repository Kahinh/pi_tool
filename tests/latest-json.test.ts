import { describe, expect, it } from 'vitest';
import {
  PLATFORMS,
  checkLatestJson,
  installerUrl,
  makeLatestJson,
  versionFromTag,
} from '../scripts/make-latest-json.mjs';

const version = '0.2.0';
const url = installerUrl('Kahinh/pi_tool', 'v0.2.0', version);
const base = { version, signature: 'c2lnbmF0dXJl\n', url, pubDate: '2026-12-03T10:00:00.000Z' };

describe('latest.json (mise à jour automatique, #32)', () => {
  it('lit la version d’un tag vX.Y.Z et refuse le reste', () => {
    expect(versionFromTag('v1.2.3')).toBe('1.2.3');
    expect(versionFromTag('1.2.3')).toBe('1.2.3');
    expect(versionFromTag('v1.2')).toBeNull();
    expect(versionFromTag('main')).toBeNull();
  });

  it('pointe vers l’installateur de la Release du tag', () => {
    expect(url).toBe('https://github.com/Kahinh/pi_tool/releases/download/v0.2.0/PiTool_0.2.0_x64-setup.exe');
  });

  it('sert chaque plateforme Windows avec la signature sans fin de ligne', () => {
    const json = makeLatestJson(base);
    expect(json.version).toBe(version);
    for (const p of PLATFORMS) expect(json.platforms[p]).toEqual({ signature: 'c2lnbmF0dXJl', url });
    expect(checkLatestJson(json, { version, url })).toEqual([]);
  });

  it('signale version, url, signature ou date incorrectes', () => {
    const json = makeLatestJson({ ...base, signature: '  ', pubDate: 'hier' });
    const errors = checkLatestJson(json, { version: '0.2.1', url: url.replace('0.2.0', '0.2.1') });
    expect(errors.some((e) => e.includes('version'))).toBe(true);
    expect(errors.some((e) => e.includes('url'))).toBe(true);
    expect(errors.some((e) => e.includes('signature vide'))).toBe(true);
    expect(errors).toContain('pub_date invalide');
    expect(checkLatestJson(null, { version, url })).toEqual(['manifeste absent ou illisible']);
    expect(checkLatestJson({ version, pub_date: base.pubDate }, { version, url })).toContain(
      'plateforme windows-x86_64 absente',
    );
  });
});
