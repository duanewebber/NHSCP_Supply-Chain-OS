import { Resend } from 'resend'

// Lazy singleton — env vars may be absent during build
let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY ?? '')
  return _resend
}

// ─── Payload builders (pure functions — easy to test) ─────────────────────

export interface OrderNotificationPayload {
  orderUrl: string
  subject: string
  emailHtml: string
  whatsappBody: string
}

export function buildOrderNotificationPayload(opts: {
  participantName: string
  productName: string
  quantityAvailable: number
  closesAt: Date
  token: string
  baseUrl: string
}): OrderNotificationPayload {
  const { participantName, productName, quantityAvailable, closesAt, token, baseUrl } = opts
  const orderUrl = `${baseUrl}/order/${token}`
  const deadline = closesAt.toLocaleString('en-ZA', {
    timeZone: 'Africa/Johannesburg',
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return {
    orderUrl,
    subject: `[NHSCP] Stock available — ${productName} — order by ${deadline}`,
    emailHtml: `
      <p>Dear ${participantName},</p>
      <p>Stock is now available for ordering under the NHSCP programme (RT75-2025).</p>
      <p><strong>Product:</strong> ${productName}<br/>
      <strong>Available:</strong> ${quantityAvailable.toLocaleString()} units<br/>
      <strong>Order by:</strong> ${deadline}</p>
      <p><a href="${orderUrl}" style="background:#1e6e25;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">Place Order →</a></p>
      <p style="color:#94a3b8;font-size:12px;">This link is unique to ${participantName} and expires at ${deadline}.<br/>NHSCP · RT75-2025 · Batho Pele Group</p>
    `,
    whatsappBody: `[NHSCP] Stock available: ${productName} (${quantityAvailable.toLocaleString()} units). Order by ${deadline}: ${orderUrl}`,
  }
}

// ─── Dispatch functions ────────────────────────────────────────────────────

interface ParticipantContact {
  name: string
  contactEmail: string | null
  contactPhone: string | null
}

export async function notifyParticipantWindowOpen(opts: {
  participant: ParticipantContact
  payload: OrderNotificationPayload
}): Promise<void> {
  const { participant, payload } = opts

  // Email via Resend
  if (participant.contactEmail && process.env.RESEND_API_KEY) {
    try {
      await getResend().emails.send({
        from: process.env.RESEND_FROM_EMAIL ?? 'noreply@bathopele.co.za',
        to: participant.contactEmail,
        subject: payload.subject,
        html: payload.emailHtml,
      })
    } catch (err) {
      console.error('[notifications] Resend error:', err)
    }
  }

  // WhatsApp stub — log until Twilio credentials are configured
  if (participant.contactPhone) {
    console.log('[notifications] WhatsApp stub:', {
      to: participant.contactPhone,
      body: payload.whatsappBody,
    })
    // TODO: Replace stub with Twilio when TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN,
    // TWILIO_WHATSAPP_FROM are available in .env.local
  }
}
