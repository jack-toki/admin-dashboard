export function safeCockpitReturn(value) {
  const raw = String(value || '');
  // Only allow same-origin, internal paths. Block protocol-relative
  // (//evil), backslash tricks, and absolute URLs (https://evil).
  if (!raw.startsWith('/')) return '/';
  if (raw.startsWith('//') || raw.includes('\\') || raw.includes('://')) return '/';
  return raw;
}
