import { useEffect, useState } from 'react';
import { remainingTime } from '../../domain/rides';

/** Local interpolation is display-only. Domain permissions keep using block timestamps. */
export function Countdown({ deadline, blockTimestamp }: { deadline: number; blockTimestamp: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    setElapsed(0);
    const start = Date.now();
    const interval = window.setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(interval);
  }, [blockTimestamp]);
  return <span className="countdown">{remainingTime(deadline, blockTimestamp + elapsed)}</span>;
}
