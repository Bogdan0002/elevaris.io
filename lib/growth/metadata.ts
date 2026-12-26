import type { Metadata } from 'next'

export function growthMetadata(title: string, description: string, path: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: `https://elevaris.app${path}` },
    openGraph: { title, description, url: `https://elevaris.app${path}` },
    twitter: { title, description },
  }
}
