export function getDriverMonogram(name: string, code?: string | null): string {
  const cleanCode = code?.trim().toUpperCase()
  if (cleanCode && cleanCode.length >= 2 && cleanCode.length <= 3) {
    return cleanCode
  }
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "F1"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}
