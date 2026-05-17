export type StockoutUrgency = 'CRITICAL' | 'URGENT' | 'NORMAL'

export type ParseResult =
  | { intent: 'STOCKOUT'; product: string | null; facility: string | null; urgency: StockoutUrgency }
  | { intent: 'HELP' }
  | { intent: 'UNKNOWN' }

const STOCKOUT_TRIGGERS = ['stock out', 'stockout', 'out']
const HELP_TRIGGERS = ['help', 'hi', 'hello', '?']
const URGENCY_KEYWORDS: [string, StockoutUrgency][] = [
  ['critical', 'CRITICAL'],
  ['urgent', 'URGENT'],
  ['low', 'NORMAL'],
]

/**
 * Parse an inbound WhatsApp message into a structured intent.
 *
 * @param body          Raw message text from Twilio
 * @param productNames  Active product names from DB (used for splitting product vs facility)
 * @param facilityNames Active facility names from DB (used for fuzzy facility match)
 */
export function parseMessage(
  body: string,
  productNames: string[],
  facilityNames: string[]
): ParseResult {
  const lower = body.trim().toLowerCase()

  // --- Intent detection ---
  const isHelp = HELP_TRIGGERS.some((t) => lower === t)
  const isStockout = STOCKOUT_TRIGGERS.some((t) => lower.startsWith(t + ' ') || lower === t)

  if (isHelp) return { intent: 'HELP' }
  if (!isStockout) return { intent: 'UNKNOWN' }

  // Strip intent keyword from start (try longest first)
  let remainder = lower
  const sortedTriggers = [...STOCKOUT_TRIGGERS].sort((a, b) => b.length - a.length)
  for (const trigger of sortedTriggers) {
    if (remainder.startsWith(trigger + ' ')) {
      remainder = remainder.slice(trigger.length).trim()
      break
    } else if (remainder === trigger) {
      remainder = ''
      break
    }
  }

  // --- Urgency extraction (CRITICAL > URGENT > NORMAL) ---
  const URGENCY_PRIORITY: StockoutUrgency[] = ['CRITICAL', 'URGENT', 'NORMAL']
  let urgency: StockoutUrgency = 'NORMAL'

  for (const [keyword, level] of URGENCY_KEYWORDS) {
    if (remainder.indexOf(keyword) !== -1) {
      if (URGENCY_PRIORITY.indexOf(level) < URGENCY_PRIORITY.indexOf(urgency)) {
        urgency = level
      }
      remainder = remainder.replace(keyword, '').trim()
    }
  }

  if (!remainder) return { intent: 'STOCKOUT', product: null, facility: null, urgency }

  // --- Product extraction (longest match wins) ---
  let product: string | null = null
  const sortedProducts = [...productNames].sort((a, b) => b.length - a.length)
  for (const name of sortedProducts) {
    const nameLower = name.toLowerCase()
    const idx = remainder.indexOf(nameLower)
    if (idx !== -1) {
      product = name // preserve DB casing
      remainder = (remainder.slice(0, idx) + remainder.slice(idx + nameLower.length)).trim()
      break
    }
  }

  // --- Facility extraction (what's left; exact match or raw lowercase string) ---
  const rawFacility = remainder.trim() || null
  let facility: string | null = rawFacility

  if (rawFacility) {
    const sortedFacilities = [...facilityNames].sort((a, b) => b.length - a.length)
    for (const name of sortedFacilities) {
      if (name.toLowerCase() === rawFacility) {
        facility = name // preserve DB casing
        break
      }
    }
  }

  return { intent: 'STOCKOUT', product, facility, urgency }
}
