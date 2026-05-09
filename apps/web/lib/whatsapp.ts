/**
 * WhatsApp notification utility via Twilio.
 * Falls back silently (console.warn) when env vars are not configured.
 * Never throws — callers don't need try/catch.
 */

/**
 * Normalise a South African phone number to E.164 (+27...).
 * Returns null if input is empty or null.
 */
export function normaliseSaPhone(phone: string | null | undefined): string | null {
  if (!phone) return null
  const digits = phone.replace(/[\s\-()]/g, '')
  if (digits.startsWith('+27')) return digits
  if (digits.startsWith('0') && digits.length === 10) return '+27' + digits.slice(1)
  return /^\+\d{7,15}$/.test(digits) ? digits : null
}

/**
 * Send a WhatsApp message via Twilio.
 * Silently skips if TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_WHATSAPP_FROM are absent.
 */
export async function sendWhatsApp(to: string | null | undefined, body: string): Promise<void> {
  const sid = process.env.TWILIO_ACCOUNT_SID
  const token = process.env.TWILIO_AUTH_TOKEN
  const from = process.env.TWILIO_WHATSAPP_FROM

  const normalisedTo = normaliseSaPhone(to)

  if (!sid || !token || !from) {
    console.warn('[whatsapp] Twilio env vars not configured — skipping send')
    return
  }
  if (!normalisedTo) {
    console.warn('[whatsapp] No valid phone number — skipping send')
    return
  }

  try {
    const credentials = Buffer.from(`${sid}:${token}`).toString('base64')
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: from,
          To: `whatsapp:${normalisedTo}`,
          Body: body,
        }).toString(),
      }
    )
    if (!res.ok) {
      const text = await res.text()
      console.error('[whatsapp] Twilio error:', res.status, text)
    }
  } catch (err) {
    console.error('[whatsapp] send failed:', err)
  }
}
