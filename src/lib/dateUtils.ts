/**
 * Formats a date string (YYYY-MM-DD) to pt-BR locale without timezone shift.
 * Avoids the off-by-one issue caused by `new Date("YYYY-MM-DD")` parsing as UTC.
 */
export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  // If it's a date-only string (YYYY-MM-DD), split and format manually
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  // Fallback for datetime strings
  return new Date(dateStr).toLocaleDateString('pt-BR');
}
