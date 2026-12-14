export default function Pagination({ page, pages, onPageChange }) {
  const safePages = Math.max(1, pages || 1);

  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="btn secondary"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        Previous
      </button>
      <span className="page-info">
        Page {page} of {safePages}
      </span>
      <button
        type="button"
        className="btn secondary"
        disabled={page >= safePages}
        onClick={() => onPageChange(page + 1)}
      >
        Next
      </button>
    </nav>
  );
}
