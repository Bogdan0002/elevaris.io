import { labOpen } from './lab'
import { MAP_KEY } from './readiness'

/** The Google prototype. Three locks: only on a developer's machine, never on Vercel, and switched on by hand. */
export const googleLab = () => ({ open: labOpen() && !process.env.VERCEL && process.env.FENCE_GOOGLE_LAB === 'on', key: process.env[MAP_KEY] || null })