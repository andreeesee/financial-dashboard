// ── Card network detection ─────────────────────────────────────────────────

export type CardNetwork = 'visa' | 'mastercard' | 'amex' | 'jcb' | null

export function detectCardNetwork(cardNumber: string): CardNetwork {
  const clean = cardNumber.replace(/[\s\-*]/g, '')
  if (!clean || clean.length < 1) return null
  if (clean.startsWith('4')) return 'visa'
  if (/^3[47]/.test(clean)) return 'amex'
  if (/^35/.test(clean)) return 'jcb'
  if (/^5[1-5]/.test(clean) || /^2[2-7]\d{2}/.test(clean)) return 'mastercard'
  return null
}

// ── Card network SVG icons ─────────────────────────────────────────────────

function VisaIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <text x="1" y="17" fill="#1A1F71" fontFamily="Arial, sans-serif" fontSize="20"
        fontStyle="italic" fontWeight="900" letterSpacing="-1">VISA</text>
    </svg>
  )
}

function MastercardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="14" cy="12" r="10" fill="#EB001B" />
      <circle cx="24" cy="12" r="10" fill="#F79E1B" />
      <path
        d="M19 4.54A10 10 0 0 1 23.46 12 10 10 0 0 1 19 19.46 10 10 0 0 1 14.54 12 10 10 0 0 1 19 4.54z"
        fill="#FF5F00"
      />
    </svg>
  )
}

function AmexIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 52 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="52" height="20" rx="3" fill="#2557D6" />
      <text x="5" y="14" fill="white" fontFamily="Arial, sans-serif" fontSize="10"
        fontWeight="800" letterSpacing="1">AMEX</text>
    </svg>
  )
}

function JcbIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="11" height="22" rx="4" fill="#003087" />
      <rect x="13" y="1" width="11" height="22" rx="4" fill="#CC0000" />
      <rect x="25" y="1" width="11" height="22" rx="4" fill="#007B40" />
      <text x="4" y="15" fill="white" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="700">JCB</text>
    </svg>
  )
}

export function CardNetworkIcon({
  cardNumber,
  className = 'h-4 w-auto',
}: {
  cardNumber: string
  className?: string
}) {
  const network = detectCardNetwork(cardNumber)
  if (network === 'visa') return <VisaIcon className={className} />
  if (network === 'mastercard') return <MastercardIcon className={className} />
  if (network === 'amex') return <AmexIcon className={className} />
  if (network === 'jcb') return <JcbIcon className={className} />
  return null
}

// ── Bank card gradients ────────────────────────────────────────────────────

type BankStyle = {
  background: string
  textColor: string
  abbr: string
}

function getBankStyle(bank: string): BankStyle {
  const b = bank.toLowerCase()
  // BDO AMEX — dark platinum/charcoal with gold
  if (b.includes('bdo') && (b.includes('amex') || b.includes('platinum')))
    return { background: 'linear-gradient(135deg, #3a3a3a 0%, #111111 100%)', textColor: '#C9A74A', abbr: 'BDO' }
  // BDO — red
  if (b.includes('bdo'))
    return { background: 'linear-gradient(135deg, #C8102E 0%, #7A0018 100%)', textColor: '#FFFFFF', abbr: 'BDO' }
  // MBTC / Metrobank
  if (b.includes('mbtc') || b.includes('metrobank'))
    return { background: 'linear-gradient(135deg, #4A6FA5 0%, #1A2E4A 100%)', textColor: '#D0DFF0', abbr: 'MBTC' }
  // BPI
  if (b.includes('bpi'))
    return { background: 'linear-gradient(135deg, #B22234 0%, #1A3A6B 100%)', textColor: '#FFFFFF', abbr: 'BPI' }
  // RCBC
  if (b.includes('rcbc'))
    return { background: 'linear-gradient(135deg, #E31837 0%, #7A000E 100%)', textColor: '#FFFFFF', abbr: 'RCBC' }
  // UB Gold
  if (b.includes('ub') && b.includes('gold'))
    return { background: 'linear-gradient(135deg, #C9960C 0%, #7A5A00 100%)', textColor: '#FFF3C4', abbr: 'UB' }
  // UnionBank / UB
  if (b.includes('ub') || b.includes('unionbank'))
    return { background: 'linear-gradient(135deg, #F47920 0%, #1A2E6B 100%)', textColor: '#FFFFFF', abbr: 'UB' }
  // HSBC
  if (b.includes('hsbc'))
    return { background: 'linear-gradient(135deg, #DB0011 0%, #1A1A1A 100%)', textColor: '#FFFFFF', abbr: 'HSBC' }
  // ZED
  if (b.includes('zed'))
    return { background: 'linear-gradient(135deg, #5B21B6 0%, #0D9488 100%)', textColor: '#FFFFFF', abbr: 'ZED' }
  // Default
  return { background: 'linear-gradient(135deg, #4B5563 0%, #1F2937 100%)', textColor: '#FFFFFF', abbr: bank.substring(0, 4).toUpperCase() }
}

// ── BankCardThumb ──────────────────────────────────────────────────────────
// A mini credit-card-shaped thumbnail (~56×36 px)

export function BankCardThumb({
  bank,
  cardNumber,
  className = '',
}: {
  bank: string
  cardNumber: string
  className?: string
}) {
  const style = getBankStyle(bank)
  return (
    <div
      className={`relative rounded flex flex-col justify-between overflow-hidden shrink-0 ${className}`}
      style={{ background: style.background, width: 52, height: 33 }}
    >
      {/* Decorative circle */}
      <div
        className="absolute rounded-full opacity-20"
        style={{ width: 36, height: 36, top: -10, right: -10, background: 'white' }}
      />
      {/* Card network icon */}
      <div className="absolute top-1 right-1">
        <CardNetworkIcon cardNumber={cardNumber} className="h-3 w-auto" />
      </div>
      {/* Bank name */}
      <div className="absolute bottom-1 left-1.5">
        <span style={{ color: style.textColor, fontSize: 7, fontWeight: 700, letterSpacing: '0.03em', fontFamily: 'sans-serif' }}>
          {style.abbr}
        </span>
      </div>
    </div>
  )
}
