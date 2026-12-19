import bios from '@/data/saintBios.json'

// Our own write-ups of the saints and feasts in the US calendar, keyed by the celebration's
// name exactly as romcal gives it (after splitCelebrations). Written by hand in our own
// words, so they need no credit; celebrations without one use the Wikipedia summary.
export type SaintBio = { bio: string; patronage?: string[] }

const BY_NAME = bios as Record<string, SaintBio>

/** Our write-up for this celebration, or null when we have not written one. */
export function saintBioFor(name: string): SaintBio | null {
  return Object.hasOwn(BY_NAME, name) ? BY_NAME[name] : null
}
