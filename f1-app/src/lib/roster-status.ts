import type { Meta } from "@/lib/api"

/**
 * Resolve a mensagem exibida quando a API retorna elenco vazio,
 * comunicando estados de atualização ou indisponibilidade sem duplicar regras.
 */
export function resolveRosterEmptyMessage(
  meta: Pick<Meta, "roster_status" | "roster_message"> | null | undefined,
  fallbackMessage: string,
): string {
  if (meta?.roster_message && meta.roster_message.trim()) {
    return meta.roster_message
  }

  switch (meta?.roster_status) {
    case "pending":
    case "waiting_t30":
      return "Elenco oficial desta temporada aguardando publicação."
    case "incomplete":
      return "Elenco oficial desta temporada ainda em atualização."
    case "unavailable":
    case "rejected":
      return "Elenco oficial temporariamente indisponível para esta temporada."
    default:
      return fallbackMessage
  }
}
