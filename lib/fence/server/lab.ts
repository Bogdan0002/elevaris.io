/** Pages that only exist on a developer's machine. A local production build opens them with FENCE_LAB=on. */
export const labOpen = () => process.env.NODE_ENV !== 'production' || process.env.FENCE_LAB === 'on'
