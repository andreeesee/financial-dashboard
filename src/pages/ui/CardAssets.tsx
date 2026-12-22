// ── Card network detection (BIN + bank name fallback) ──────────────────────

export type CardNetwork = 'visa' | 'mastercard' | 'amex' | 'jcb' | null

export function detectCardNetwork(cardNumber: string, bank = ''): CardNetwork {
  const clean = (cardNumber || '').replace(/[\s\-*]/g, '')
  if (clean && /^\d/.test(clean)) {
    if (clean.startsWith('4')) return 'visa'
    if (/^3[47]/.test(clean)) return 'amex'
    if (/^35/.test(clean)) return 'jcb'
    if (/^5[1-5]/.test(clean) || /^2[2-7]\d{2}/.test(clean)) return 'mastercard'
  }
  const b = (bank || '').toLowerCase()
  if (/\bamex\b|american express/.test(b)) return 'amex'
  if (/\bjcb\b/.test(b)) return 'jcb'
  if (/\bmc\b|mastercard|world|titanium/.test(b)) return 'mastercard'
  if (/\bvisa\b|\bvs\b|airmiles|airasia|signature/.test(b)) return 'visa'
  return null
}

// ── Card network SVG icons ─────────────────────────────────────────────────

function VisaIcon({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <svg
      className={`${light ? 'text-white' : 'text-[#1A1F71] dark:text-sky-300'} ${className || ''}`}
      viewBox="0 0 60 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <text
        x="1"
        y="16"
        fill="currentColor"
        fontFamily="Arial, Helvetica, sans-serif"
        fontSize="18"
        fontStyle="italic"
        fontWeight="900"
        letterSpacing="-0.5"
      >
        VISA
      </text>
    </svg>
  )
}

function MastercardIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 38 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="14" cy="12" r="9.5" fill="#EB001B" />
      <circle cx="24" cy="12" r="9.5" fill="#F79E1B" />
      <path
        d="M19 4.7A9.5 9.5 0 0 1 23.2 12 9.5 9.5 0 0 1 19 19.3 9.5 9.5 0 0 1 14.8 12 9.5 9.5 0 0 1 19 4.7z"
        fill="#FF5F00"
      />
    </svg>
  )
}

function AmexIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 52 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="52" height="20" rx="3" fill="#016FD0" />
      <text
        x="5"
        y="13.5"
        fill="white"
        fontFamily="Arial, sans-serif"
        fontSize="9.5"
        fontWeight="800"
        letterSpacing="1"
      >
        AMEX
      </text>
    </svg>
  )
}

function JcbIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="11" height="22" rx="3.5" fill="#003087" />
      <rect x="12.5" y="1" width="11" height="22" rx="3.5" fill="#CC0000" />
      <rect x="24" y="1" width="11" height="22" rx="3.5" fill="#007B40" />
      <text x="4" y="15" fill="white" fontFamily="Arial, sans-serif" fontSize="7" fontWeight="800">
        JCB
      </text>
    </svg>
  )
}

export function CardNetworkIcon({
  cardNumber,
  bank = '',
  className = 'h-4 w-auto',
  light = false,
}: {
  cardNumber: string
  bank?: string
  className?: string
  light?: boolean
}) {
  const network = detectCardNetwork(cardNumber, bank)
  if (network === 'visa') return <VisaIcon className={className} light={light} />
  if (network === 'mastercard') return <MastercardIcon className={className} />
  if (network === 'amex') return <AmexIcon className={className} />
  if (network === 'jcb') return <JcbIcon className={className} />
  return null
}

// ── Bespoke PH Credit Card Artwork ─────────────────────────────────────────

type CardDesign = {
  background: string
  accentBg?: string
  textColor: string
  subColor?: string
  abbr: string
  tier?: string
  chipTone: 'gold' | 'silver'
  visaLight?: boolean
}

function getCardDesign(bank: string): CardDesign {
  const b = (bank || '').toLowerCase()

  // Maya Visa — iconic matte black + neon Maya green glow
  if (b.includes('maya')) {
    return {
      background: 'linear-gradient(135deg, #111827 0%, #050507 65%, #064E3B 100%)',
      accentBg: 'radial-gradient(circle at 85% 20%, rgba(0,230,118,0.45), transparent 55%)',
      textColor: '#00E676',
      subColor: '#A7F3D0',
      abbr: 'maya',
      tier: 'BLACK',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // ZED MC — iridescent violet/indigo/cyan titanium
  if (b.includes('zed')) {
    return {
      background: 'linear-gradient(135deg, #312E81 0%, #5B21B6 48%, #0E7490 100%)',
      accentBg: 'radial-gradient(circle at 80% 15%, rgba(56,189,248,0.45), transparent 55%)',
      textColor: '#FFFFFF',
      subColor: '#CFFAFE',
      abbr: 'ZED',
      tier: 'TITANIUM',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // BDO Platinum AMEX — brushed black-gold
  if (b.includes('bdo') && b.includes('amex')) {
    return {
      background: 'linear-gradient(135deg, #27272A 0%, #111113 60%, #292524 100%)',
      accentBg: 'radial-gradient(circle at 85% 85%, rgba(212,175,55,0.28), transparent 55%)',
      textColor: '#EAB308',
      subColor: '#D6D3D1',
      abbr: 'BDO',
      tier: 'PLATINUM',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // BDO Platinum JCB — sleek charcoal slate + crimson highlight
  if (b.includes('bdo') && b.includes('jcb')) {
    return {
      background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 65%, #3F1D2B 100%)',
      accentBg: 'radial-gradient(circle at 90% 15%, rgba(244,63,94,0.28), transparent 55%)',
      textColor: '#F8FAFC',
      subColor: '#CBD5E1',
      abbr: 'BDO',
      tier: 'PLATINUM',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // BDO Platinum MC — obsidian metallic
  if (b.includes('bdo') && b.includes('platinum')) {
    return {
      background: 'linear-gradient(135deg, #3F3F46 0%, #18181B 60%, #09090B 100%)',
      accentBg: 'linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)',
      textColor: '#F4F4F5',
      subColor: '#D4AF37',
      abbr: 'BDO',
      tier: 'PLATINUM',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // BDO (other) — signature blue/gold
  if (b.includes('bdo')) {
    return {
      background: 'linear-gradient(135deg, #0038A8 0%, #001F5B 100%)',
      textColor: '#FACC15',
      abbr: 'BDO',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // HSBC Live+ — bold HSBC crimson + dark charcoal
  if (b.includes('hsbc')) {
    return {
      background: 'linear-gradient(135deg, #DB0011 0%, #8B000B 55%, #18181B 100%)',
      accentBg: 'radial-gradient(circle at 18% 20%, rgba(255,255,255,0.2), transparent 50%)',
      textColor: '#FFFFFF',
      subColor: '#FECDD3',
      abbr: 'HSBC',
      tier: 'LIVE+',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // BPI Visa Signature — iconic matte black + burgundy ribbon + gold
  if (b.includes('bpi') && b.includes('signature')) {
    return {
      background: 'linear-gradient(135deg, #18181B 0%, #2B0A10 55%, #7F1D1D 100%)',
      accentBg: 'linear-gradient(125deg, transparent 55%, rgba(212,175,55,0.22) 70%, transparent 85%)',
      textColor: '#FDE68A',
      subColor: '#FCA5A5',
      abbr: 'BPI',
      tier: 'SIGNATURE',
      chipTone: 'gold',
      visaLight: true,
    }
  }
  if (b.includes('bpi')) {
    return {
      background: 'linear-gradient(135deg, #B22234 0%, #58111A 100%)',
      textColor: '#FFFFFF',
      abbr: 'BPI',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // UB Gold Visa — metallic champagne gold
  if ((b.includes('ub') || b.includes('unionbank')) && b.includes('gold')) {
    return {
      background: 'linear-gradient(135deg, #E5B94B 0%, #B8860B 55%, #6B4E05 100%)',
      accentBg: 'linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.25) 50%, transparent 65%)',
      textColor: '#FFFBEB',
      subColor: '#FEF3C7',
      abbr: 'UB',
      tier: 'GOLD',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // UB Rewards Platinum MC — deep navy + UB orange accent
  if (b.includes('ub') || b.includes('unionbank')) {
    return {
      background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #C2410C 100%)',
      accentBg: 'radial-gradient(circle at 85% 80%, rgba(249,115,22,0.5), transparent 55%)',
      textColor: '#FFFFFF',
      subColor: '#FDBA74',
      abbr: 'UB',
      tier: 'REWARDS',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // MBTC World MC — deep royal midnight + gold
  if ((b.includes('mbtc') || b.includes('metrobank')) && b.includes('world')) {
    return {
      background: 'linear-gradient(135deg, #0A192F 0%, #1E3A8A 60%, #172554 100%)',
      accentBg: 'radial-gradient(circle at 85% 20%, rgba(234,179,8,0.28), transparent 55%)',
      textColor: '#FDE047',
      subColor: '#BFDBFE',
      abbr: 'MBTC',
      tier: 'WORLD',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // MBTC Travel Visa Signature — oceanic sapphire-teal
  if ((b.includes('mbtc') || b.includes('metrobank')) && b.includes('travel')) {
    return {
      background: 'linear-gradient(135deg, #0C4A6E 0%, #0F172A 60%, #115E59 100%)',
      accentBg: 'radial-gradient(circle at 80% 25%, rgba(45,212,191,0.35), transparent 55%)',
      textColor: '#FFFFFF',
      subColor: '#99F6E4',
      abbr: 'MBTC',
      tier: 'TRAVEL VS',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // MBTC Titanium MC — brushed titanium steel
  if (b.includes('mbtc') || b.includes('metrobank')) {
    return {
      background: 'linear-gradient(135deg, #475569 0%, #1E293B 55%, #0F172A 100%)',
      accentBg: 'linear-gradient(115deg, transparent 35%, rgba(148,163,184,0.25) 50%, transparent 65%)',
      textColor: '#F1F5F9',
      subColor: '#93C5FD',
      abbr: 'MBTC',
      tier: 'TITANIUM',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // RCBC AirAsia — signature AirAsia crimson
  if (b.includes('airasia')) {
    return {
      background: 'linear-gradient(135deg, #E11D2E 0%, #991B1B 65%, #450A0A 100%)',
      accentBg: 'radial-gradient(circle at 85% 20%, rgba(255,255,255,0.22), transparent 55%)',
      textColor: '#FFFFFF',
      subColor: '#FECACA',
      abbr: 'RCBC',
      tier: 'AIRASIA',
      chipTone: 'silver',
      visaLight: true,
    }
  }

  // RCBC Airmiles / Preferred — royal sapphire blue
  if (b.includes('rcbc')) {
    return {
      background: 'linear-gradient(135deg, #0369A1 0%, #1E3A8A 60%, #0F172A 100%)',
      accentBg: 'radial-gradient(circle at 80% 20%, rgba(56,189,248,0.35), transparent 55%)',
      textColor: '#FFFFFF',
      subColor: '#BAE6FD',
      abbr: 'RCBC',
      tier: 'AIRMILES',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // PNB World MC — rich maroon & gold
  if (b.includes('pnb')) {
    return {
      background: 'linear-gradient(135deg, #581C3C 0%, #1E1B4B 65%, #0F172A 100%)',
      accentBg: 'radial-gradient(circle at 85% 20%, rgba(250,204,21,0.3), transparent 55%)',
      textColor: '#FDE047',
      subColor: '#FBCFE8',
      abbr: 'PNB',
      tier: 'WORLD',
      chipTone: 'gold',
      visaLight: true,
    }
  }

  // Default fallback
  return {
    background: 'linear-gradient(135deg, #374151 0%, #111827 100%)',
    textColor: '#F9FAFB',
    abbr: (bank || 'CARD').substring(0, 4).toUpperCase(),
    chipTone: 'silver',
    visaLight: true,
  }
}

// ── BankCardThumb (Realistic 62×39 mini credit card) ───────────────────────

export function BankCardThumb({
  bank,
  cardNumber,
  className = '',
}: {
  bank: string
  cardNumber: string
  className?: string
}) {
  const style = getCardDesign(bank)
  const chipGrad =
    style.chipTone === 'gold'
      ? 'linear-gradient(135deg, #FDE68A 0%, #D97706 100%)'
      : 'linear-gradient(135deg, #E2E8F0 0%, #94A3B8 100%)'

  return (
    <div
      className={`relative rounded-md flex flex-col justify-between overflow-hidden shrink-0 shadow-md ring-1 ring-white/15 select-none ${className}`}
      style={{ background: style.background, width: 62, height: 39 }}
    >
      {/* Ambient motif / sheen */}
      {style.accentBg && (
        <div className="absolute inset-0 pointer-events-none" style={{ background: style.accentBg }} />
      )}
      <div
        className="absolute inset-x-0 top-0 h-px opacity-40 pointer-events-none"
        style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.8), transparent)' }}
      />

      {/* Top row: Bank abbr + network icon */}
      <div className="relative z-10 flex items-center justify-between px-1.5 pt-1">
        <span
          style={{
            color: style.textColor,
            fontSize: 7.5,
            fontWeight: 800,
            letterSpacing: '0.04em',
            lineHeight: 1,
          }}
        >
          {style.abbr}
        </span>
        <CardNetworkIcon cardNumber={cardNumber} bank={bank} className="h-2.5 w-auto" light={style.visaLight} />
      </div>

      {/* Bottom row: EMV chip + tier */}
      <div className="relative z-10 flex items-end justify-between px-1.5 pb-1">
        <div
          className="rounded-[2px] opacity-90"
          style={{
            width: 11,
            height: 8,
            background: chipGrad,
            boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.25)',
          }}
        />
        {style.tier && (
          <span
            style={{
              color: style.subColor || style.textColor,
              fontSize: 5.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              opacity: 0.9,
              lineHeight: 1,
            }}
          >
            {style.tier}
          </span>
        )}
      </div>
    </div>
  )
}
