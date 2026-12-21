export const APP_VERSION =
  typeof __APP_VERSION__ === 'string' && __APP_VERSION__.trim()
    ? __APP_VERSION__.trim()
    : 'dev';

export const RELEASE_TAG_RE =
  /^v\d{4}\.(?:[1-9]|1[0-2])\.(?:[1-9]|[12]\d|3[01])\.\d+(?:a\d+)?$/;

const DESCRIBE_OFFSET_RE =
  /^(v\d{4}\.(?:[1-9]|1[0-2])\.(?:[1-9]|[12]\d|3[01])\.\d+(?:a\d+)?)-\d+-g([0-9a-f]+)$/i;

export function getVersionTagUrl(
  version: string,
  repoUrl = 'https://github.com/ypwhs/PianoVis',
): string {
  const trimmed = version.trim();
  if (RELEASE_TAG_RE.test(trimmed)) {
    return `${repoUrl}/tree/${trimmed}`;
  }
  const match = DESCRIBE_OFFSET_RE.exec(trimmed);
  if (match) {
    return `${repoUrl}/commit/${match[2]}`;
  }
  return repoUrl;
}
