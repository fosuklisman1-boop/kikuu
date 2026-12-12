import { createBrowserClient } from '@supabase/ssr'
import { getCookieDomain } from '@/lib/cookie-domain'

export function createClient() {
  const domain = typeof window !== 'undefined'
    ? getCookieDomain(window.location.hostname, process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? '')
    : undefined

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { domain },
    }
  )
}

// Auth cookies are written with Domain=.telomall.com (shared with shop
// subdomains). A leftover host-only cookie with the same name — from before
// that change, or an old session — sits beside it, and the client library
// then reads the stale copy while writing the new one. That mismatch froze
// the tab on sign-in. A cookie set without a Domain attribute is a different
// cookie from the Domain=... one, so expiring it here removes only the stale
// copy. No-op when sessions are host-only anyway (localhost, *.vercel.app).
export function clearStaleHostOnlyAuthCookies() {
  if (typeof document === 'undefined') return
  const domain = getCookieDomain(window.location.hostname, process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? '')
  if (!domain) return
  for (const part of document.cookie.split('; ')) {
    const name = part.split('=')[0]
    if (name.startsWith('sb-')) document.cookie = `${name}=; path=/; max-age=0`
  }
}
