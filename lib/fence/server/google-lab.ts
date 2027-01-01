import { labOpen } from './lab'
import { MAP_KEY } from './readiness'

/** The bench for developers. Three locks: only on a developer's machine, never on Vercel, and switched on by hand. */
export const googleLab = () => ({ open: labOpen() && !process.env.VERCEL && process.env.FENCE_GOOGLE_LAB === 'on', key: process.env[MAP_KEY] || null })

/** The page in Ops has a key of its own. The public pages never read it, so setting it switches nothing on for visitors. */
export const OPS_MAP_KEY = 'FENCE_GOOGLE_OPS_KEY'
export const opsMapKey = () => process.env[OPS_MAP_KEY]?.trim() || null