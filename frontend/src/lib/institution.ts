const value = (key: string, fallback: string) => import.meta.env[key] || fallback

export const institution = {
  name: value('VITE_INSTITUTION_NAME', 'CampusConnect'),
  tagline: value('VITE_INSTITUTION_TAGLINE', 'Connected campus management'),
  logoUrl: import.meta.env.VITE_INSTITUTION_LOGO_URL || '',
}
