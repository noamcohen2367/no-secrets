export function buildChangeSummary(changes: Array<{ label: string; value: string }>): string {
  if (changes.length === 0) return '';
  const parts = changes.map(c => `עודכן ${c.label} - ${c.value}`);
  if (parts.length === 1) return parts[0];
  return parts.slice(0, -1).join(', ') + ' ו' + parts[parts.length - 1];
}
