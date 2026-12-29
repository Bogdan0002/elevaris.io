const SOCIAL: Array<[RegExp, string]> = [
  [/(^|\.)facebook\.com$/i, 'facebook'],
  [/(^|\.)fb\.com$/i, 'facebook'],
  [/(^|\.)instagram\.com$/i, 'instagram'],
  [/(^|\.)linktr\.ee$/i, 'linktree'],
  [/(^|\.)linktree\.com$/i, 'linktree'],
  [/(^|\.)yelp\.com$/i, 'directory'],
  [/(^|\.)yellowpages\.com$/i, 'directory'],
  [/(^|\.)bbb\.org$/i, 'directory'],
  [/(^|\.)angi\.com$/i, 'directory'],
  [/(^|\.)houzz\.com$/i, 'directory'],
  [/(^|\.)thumbtack\.com$/i, 'directory'],
  [/(^|\.)booksy\.com$/i, 'booking_platform'],
  [/(^|\.)vagaro\.com$/i, 'booking_platform'],
  [/(^|\.)squareup\.com$/i, 'booking_platform'],
  [/(^|\.)styleseat\.com$/i, 'booking_platform'],
  [/(^|\.)tiktok\.com$/i, 'other_social'],
  [/(^|\.)twitter\.com$/i, 'other_social'],
  [/(^|\.)x\.com$/i, 'other_social'],
  [/(^|\.)linkedin\.com$/i, 'other_social'],
]

export function classifyWebsite(url: string | null | undefined, domain: string | null | undefined): string {
  if (!url && !domain) return 'no_website'
  if (!domain) return 'unknown'
  for (const [pattern, type] of SOCIAL) {
    if (pattern.test(domain)) return type
  }
  return 'independent'
}
