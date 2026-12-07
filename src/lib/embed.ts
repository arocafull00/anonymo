export const EMBED_PROFILES = { clinica: 'salud', circulantis: 'finanzas' } as const

type EmbedTheme = keyof typeof EMBED_PROFILES

const theme = new URLSearchParams(window.location.search).get('theme')

export const EMBED_THEME: EmbedTheme | null = theme !== null && theme in EMBED_PROFILES ? (theme as EmbedTheme) : null
