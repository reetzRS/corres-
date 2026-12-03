export function Brand({ compact = false }: { compact?: boolean }) {
  return <a className={`brand ${compact ? 'brand--compact' : ''}`} href="#pedir" aria-label="corrES, início">
    {!compact && <span className="brand__symbol" aria-hidden="true"><i /><i /><i /></span>}
    corr<span className="brand__region">ES</span>
  </a>;
}
