import type { ReactNode } from 'react';
import { CircleAlert, Info } from 'lucide-react';

export function Notice({ children, error = false, action }: { children: ReactNode; error?: boolean; action?: ReactNode }) {
  return <div className={`notice ${error ? 'notice--error' : ''}`} role={error ? 'alert' : 'status'}>
    {error ? <CircleAlert size={19} aria-hidden="true" /> : <Info size={19} aria-hidden="true" />}
    <div>{children}</div>{action}
  </div>;
}
