import type { RequestLogEntry, SearchStats } from '../model/athleteSearchSlice';

const OUTCOME_LABELS: Record<RequestLogEntry['outcome'], string> = {
  sent: 'sent',
  cache: 'from cache',
  done: 'shown',
  aborted: 'cancelled',
  stale: 'stale, ignored',
  failed: 'failed',
};

/**
 * Small diagnostic panel for the demonstration and the report: it shows how
 * many searches were requested and how many really reached the server.
 */
export function RequestMonitor({ stats, log }: { stats: SearchStats; log: RequestLogEntry[] }) {
  return (
    <details className="request-monitor">
      <summary>
        Request monitor: {stats.requested} searches → {stats.sent} sent to the server, {stats.fromCache} from
        cache, {stats.aborted} cancelled, {stats.stale} stale ignored
      </summary>
      <ol className="request-monitor__log">
        {log.map((entry, i) => (
          <li key={`${entry.requestId}-${entry.outcome}-${i}`}>
            <code>{entry.key || '(empty query)'}</code>{' '}
            <span className={`request-monitor__outcome request-monitor__outcome--${entry.outcome}`}>
              {OUTCOME_LABELS[entry.outcome]}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
