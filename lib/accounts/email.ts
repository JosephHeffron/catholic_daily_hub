import { SITE_NAME } from '@/lib/config/site'

/**
 * The message that carries a temporary password, for the owner to send from their own email app
 * (the site sends no email). `href` opens it filled in. Pure and safe in client components.
 */
export function passwordEmail(
  to: { username: string; email: string },
  made: { password: string; until: string },
  origin: string,
): { text: string; href: string } {
  const last = new Date(made.until).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
  const text = [
    `Hello ${to.username},`,
    `Here is a temporary password for ${SITE_NAME}:`,
    made.password,
    `Sign in at ${origin}/account with your username or email and this password, and you’ll then choose your own. It works until ${last}.`,
    'If you didn’t ask for this, you can ignore it. Your own password still works.',
  ].join('\r\n\r\n')
  const subject = `Your ${SITE_NAME} password`
  return {
    text,
    href: `mailto:${encodeURIComponent(to.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
  }
}
