// Moolre SMS (https://api.moolre.com/open/sms/send). Best-effort by design:
// sendSms never throws and never blocks an order/payment flow — failures are
// logged and returned as { ok: false }.

const ENDPOINT = 'https://api.moolre.com/open/sms/send'
const TIMEOUT_MS = 8000

// Ghana numbers: accepts 0241234567, 241234567, 233241234567, +233 24 123 4567
// and returns the local 10-digit form (0XXXXXXXXX), or null if unusable.
export function normalizeGhanaPhone(raw: string | null | undefined): string | null {
  if (!raw) return null
  let d = raw.replace(/[^\d]/g, '')
  if (d.startsWith('233')) d = d.slice(3)
  if (d.length === 9) d = '0' + d
  return /^0\d{9}$/.test(d) ? d : null
}

export async function sendSms(
  to: string | null | undefined,
  message: string,
  ref?: string,
): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.MOOLRE_VAS_KEY
  const senderid = process.env.MOOLRE_SENDER_ID
  if (!key || !senderid) return { ok: false, error: 'SMS not configured' }

  const recipient = normalizeGhanaPhone(to)
  if (!recipient) return { ok: false, error: 'Invalid phone number' }

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-API-VASKEY': key },
      body: JSON.stringify({
        type: 1,
        senderid,
        messages: [{ recipient, message, ...(ref ? { ref } : {}) }],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = (await res.json().catch(() => null)) as { status?: number; code?: string; message?: string; meta?: { requestid?: string } } | null
    if (body?.status === 1) return { ok: true }
    const error = `${body?.code ?? res.status}: ${body?.message ?? 'unknown error'}`
    console.error('[sms] Moolre rejected message', error, body?.meta?.requestid ?? '')
    return { ok: false, error }
  } catch (e) {
    console.error('[sms] send failed', e instanceof Error ? e.message : e)
    return { ok: false, error: 'SMS request failed' }
  }
}
