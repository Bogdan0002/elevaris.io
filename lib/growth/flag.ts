// Growth marketing stays reversible. Set NEXT_PUBLIC_GROWTH_SITE=0 to restore the previous public pages.
export function growthSiteEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GROWTH_SITE !== '0'
}
