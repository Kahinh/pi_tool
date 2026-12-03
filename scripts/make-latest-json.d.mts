export const DEFAULT_REPO: string;
export const PLATFORMS: string[];
export function versionFromTag(tag: string): string | null;
export function installerName(version: string): string;
export function installerUrl(repo: string, tag: string, version: string): string;
export interface LatestJson {
  version: string;
  notes: string;
  pub_date: string;
  platforms: Record<string, { signature: string; url: string }>;
}
export function makeLatestJson(input: {
  version: string;
  signature: string;
  url: string;
  pubDate: string;
  notes?: string;
}): LatestJson;
export function checkLatestJson(json: unknown, expected: { version: string; url: string }): string[];
