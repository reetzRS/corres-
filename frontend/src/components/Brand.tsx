export function Brand({ compact = false }: { compact?: boolean }) {
  return <a className={`brand ${compact ? 'brand--compact' : ''}`} href="#pedir" aria-label="Corres, início">
    {!compact && <span className="brand__symbol" aria-hidden="true"><i /><i /><i /></span>}
    corres<span className="brand__period">.</span>
  </a>;
}
