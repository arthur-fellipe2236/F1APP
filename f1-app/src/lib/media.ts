function apiOrigin(): string | null {
  const env = (import.meta as { env?: { VITE_API_URL?: string; PROD?: boolean } }).env
  const base = (env?.VITE_API_URL ?? "").replace(/\/$/, "")
  if (base) return base
  // Em build de produção sem API configurada nao existe backend para o proxy.
  if (env?.PROD) return null
  return "" // dev: proxy do Vite encaminha /api -> f1-api
}

/**
 * Eleva a largura solicitada em URLs do Cloudinary F2/F3 (ex.: c_lfill,w_40)
 * para evitar upscaling pixelado em cards, respeitando o teto de `width`.
 */
export function upgradeCloudinaryWidth(url: string, width: number): string {
  if (!url.includes("res.cloudinary.com/prod-f2f3/") || !Number.isFinite(width) || width <= 0) {
    return url
  }
  const targetWidth = Math.min(Math.round(width), 640)
  return url.replace(/\/c_lfill,w_(\d+)\//, (_match, rawW: string) => {
    const currentW = Number(rawW)
    const nextW = Number.isFinite(currentW) ? Math.max(currentW, targetWidth) : targetWidth
    return `/c_lfill,w_${nextW}/`
  })
}

export function mediaUrl(
  url: string | null | undefined,
  width: number,
): string | null {
  if (!url) return null
  if (url.startsWith("/")) return url
  const upgraded = upgradeCloudinaryWidth(url, width)
  const origin = apiOrigin()
  if (origin === null) return upgraded
  return `${origin}/api/v1/media/proxy?url=${encodeURIComponent(upgraded)}&w=${width}`
}
