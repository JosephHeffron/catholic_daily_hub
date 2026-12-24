// Light or dark, chosen with the button in the header (components/ThemeToggle.tsx). The choice is
// kept in localStorage.theme and applied as <html data-theme="light|dark">, which themeCss()
// (lib/theme.ts) follows. Without a choice there is no attribute, and the device's setting decides.

export const THEME_KEY = 'theme'

export type ThemeChoice = 'light' | 'dark'

export const parseChoice = (raw: string | null): ThemeChoice | null =>
  raw === 'light' || raw === 'dark' ? raw : null

/** The choice kept in this browser, or null. */
export function savedChoice(): ThemeChoice | null {
  try {
    return parseChoice(localStorage.getItem(THEME_KEY))
  } catch {
    return null
  }
}

/** What pressing the button saves: nothing when the device already uses it, so it is followed again. */
export function nextChoice(shown: ThemeChoice, device: ThemeChoice): ThemeChoice | null {
  const next = shown === 'dark' ? 'light' : 'dark'
  return next === device ? null : next
}

/** Runs in <head> before the body paints, so a chosen theme never flashes. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}`

/**
 * Puts the choice on the page. The browser's own bar takes the first theme-color that applies, so
 * ours goes before the layout's two, which follow the device.
 */
export function applyChoice(choice: ThemeChoice | null): void {
  const root = document.documentElement
  const ours = document.querySelector<HTMLMetaElement>('meta#theme-color')
  if (!choice) {
    root.removeAttribute('data-theme')
    ours?.remove()
    return
  }
  root.setAttribute('data-theme', choice)
  const meta = ours ?? document.createElement('meta')
  meta.id = 'theme-color'
  meta.name = 'theme-color'
  // The variable, not the page's background, which may still be fading from the other one.
  meta.content = getComputedStyle(root).getPropertyValue('--page').trim()
  if (!ours) document.head.prepend(meta)
}
