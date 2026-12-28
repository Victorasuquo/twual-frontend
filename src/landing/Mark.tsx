// The Twual "t" mark, drawn once as SVG so the wordmark, favicon and app icons match.
export function Mark({ size = 24, inverse = false }: { size?: number; inverse?: boolean }) {
  const bubble = inverse ? 'var(--paper)' : 'var(--green)'; const letter = inverse ? 'var(--green)' : 'var(--paper)'
  return <svg className="mark-svg" width={size} height={size} viewBox="8 8 84 84" aria-hidden="true" focusable="false"><g transform="rotate(-8 50 50)"><path d="M50 12A38 38 0 0 1 88 50A38 38 0 0 1 50 88L17 88Q12 88 12 83L12 50A38 38 0 0 1 50 12Z" fill={bubble} /><path d="M47 33V61Q47 67 53 67Q57 67 59 63M39 44H57" fill="none" stroke={letter} strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" /></g></svg>
}

export function Wordmark({ inverse = false, href = '/' }: { inverse?: boolean; href?: string }) {
  return <a className="wordmark" href={href} aria-label="Twual home"><Mark inverse={inverse} /> twual</a>
}
