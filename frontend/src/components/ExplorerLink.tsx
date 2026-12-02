import { explorerLink } from '../config/runtime';
import { shortAddress } from '../domain/rides';

export function ExplorerLink({ value, type = 'address', label, disabled = false }: { value: string; type?: 'address' | 'tx'; label?: string; disabled?: boolean }) {
  const link = disabled ? null : explorerLink(type, value);
  return link ? <a className="text-link address" href={link} target="_blank" rel="noreferrer">{label || shortAddress(value)}</a>
    : <span className="address" title={value}>{label || shortAddress(value)}</span>;
}
