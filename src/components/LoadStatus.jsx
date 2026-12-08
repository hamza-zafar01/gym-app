// Shown instead of a page while its data loads, or when loading failed.
export default function LoadStatus({ status, onRetry }) {
  if (status === 'error') {
    return (
      <div className="load-status" role="alert">
        <p>Could not load your data. Check your connection and try again.</p>
        <button className="btn" onClick={onRetry}>Try again</button>
      </div>
    )
  }
  return <p className="load-status muted" role="status">Loading…</p>
}
