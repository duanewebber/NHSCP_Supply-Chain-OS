import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { prisma } from '@/lib/prisma'
import { normaliseSaPhone } from '@/lib/whatsapp'
import { parseMessage } from '@/lib/whatsapp-parser'
import { createStockoutAlert } from '@/lib/stockout'

/**
 * Validate X-Twilio-Signature using HMAC-SHA1.
 * https://www.twilio.com/docs/usage/webhooks/webhooks-security
 */
function validateTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  signature: string
): boolean {
  const sortedKeys = Object.keys(params).sort()
  const paramStr = sortedKeys.map((k) => k + params[k]).join('')
  const toSign = url + paramStr
  const expected = createHmac('sha1', authToken).update(toSign).digest('base64')
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
  } catch {
    return false
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Wrap a message string in TwiML for Twilio to send back to the user. */
function twiml(message: string): NextResponse {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`
  return new NextResponse(xml, {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

const HELP_REPLY = [
  'NHSCP Bot — commands:',
  '• STOCKOUT [product] [facility] [CRITICAL/URGENT]',
  '  e.g. STOCKOUT male condoms Khayelitsha CHC URGENT',
  '• HELP — show this message',
].join('\n')

export async function POST(request: NextRequest) {
  // Parse form body first (needed for both signature validation and message handling)
  const formData = await request.formData()
  const params: Record<string, string> = {}
  formData.forEach((value, key) => {
    params[key] = String(value)
  })

  // --- Twilio signature validation ---
  const authToken = process.env.TWILIO_AUTH_TOKEN
  const webhookUrl = process.env.TWILIO_WEBHOOK_URL

  if (authToken && webhookUrl) {
    const signature = request.headers.get('x-twilio-signature') ?? ''
    if (!validateTwilioSignature(authToken, webhookUrl, params, signature)) {
      return new NextResponse('Forbidden', { status: 403 })
    }
  } else if (process.env.NODE_ENV === 'production') {
    console.error('[inbound] Missing TWILIO_AUTH_TOKEN or TWILIO_WEBHOOK_URL in production')
    return new NextResponse('Forbidden', { status: 403 })
  }
  // Dev/test: validation skipped when env vars not set

  const from: string = params['From'] ?? ''
  const body: string = params['Body'] ?? ''
  return await handleMessage(from, body)
}

async function handleMessage(from: string, body: string): Promise<NextResponse> {
  // Strip "whatsapp:" prefix that Twilio adds
  const rawPhone = from.replace(/^whatsapp:/i, '')
  const phone = normaliseSaPhone(rawPhone)

  if (!phone) {
    return twiml("You're not registered with NHSCP. Contact your programme coordinator.")
  }

  // Identify participant by phone number
  const participant = await prisma.participant.findFirst({
    where: { contactPhone: phone, active: true },
  })

  if (!participant) {
    return twiml("You're not registered with NHSCP. Contact your programme coordinator.")
  }

  // Fetch product and facility names for parsing
  const [products, facilities] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, select: { name: true } }),
    prisma.healthFacility.findMany({ where: { active: true }, select: { name: true } }),
  ])

  const productNames = products.map((p) => p.name)
  const facilityNames = facilities.map((f) => f.name)

  const parsed = parseMessage(body, productNames, facilityNames)

  if (parsed.intent === 'HELP') {
    return twiml(HELP_REPLY)
  }

  if (parsed.intent === 'UNKNOWN') {
    return twiml('Not understood. Reply HELP for available commands.')
  }

  // STOCKOUT intent
  try {
    const replyMessage = await createStockoutAlert(participant.id, body, {
      product: parsed.product,
      facility: parsed.facility,
      urgency: parsed.urgency,
    })
    return twiml(replyMessage)
  } catch (err) {
    console.error('[inbound] createStockoutAlert failed:', err)
    return twiml('Sorry, something went wrong logging your stockout. Please try again or contact your programme coordinator.')
  }
}
