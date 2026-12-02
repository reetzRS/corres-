import { zoneLabel } from '../domain/rides';

export function RouteLine() {
  return <svg className="route-line" viewBox="0 0 44 16" fill="none" aria-hidden="true"><path d="M4 8h36" stroke="currentColor" /><circle cx="4" cy="8" r="2.5" stroke="currentColor" fill="white" /><circle cx="40" cy="8" r="2.5" fill="currentColor" /></svg>;
}

export function RouteName({ origin, destination }: { origin: number; destination: number }) {
  return <span className="route-name"><span>{zoneLabel(origin)}</span><RouteLine /><span>{zoneLabel(destination)}</span></span>;
}
