import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage } from "../api/axios.js";
import Header from "../components/Header.jsx";
import ApplicationRow, {
  APPLICATION_STATUSES,
} from "../components/ApplicationRow.jsx";
import Pagination from "../components/Pagination.jsx";
import NewApplicationForm from "../components/NewApplicationForm.jsx";

const LIMIT = 20;

export default function Applications() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = { page, limit: LIMIT };
      if (statusFilter) params.status = statusFilter;
      if (query.trim()) params.q = query.trim();
      const { data } = await api.get("/applications", { params });
      const payload = data.data || {};
      setItems(payload.items || []);
      setTotal(payload.total ?? 0);
      setPage(payload.page ?? page);
      setPages(payload.pages ?? 1);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load applications"));
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, query]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  async function handleStatusChange(id, status) {
    const { data } = await api.patch(`/applications/${id}/status`, { status });
    const updated = data.data?.application;
    if (updated) {
      setItems((prev) =>
        prev.map((item) => (item._id === id ? { ...item, ...updated } : item))
      );
    }
  }

  function handleRowError(err) {
    setError(getErrorMessage(err, "Failed to update status"));
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    setPage(1);
    setQuery(searchInput);
  }

  function handleStatusFilter(e) {
    setStatusFilter(e.target.value);
    setPage(1);
  }

  function handleCreated() {
    setShowForm(false);
    setPage(1);
    setStatusFilter("");
    setSearchInput("");
    setQuery("");
    fetchApplications();
  }

  return (
    <div className="container">
      <Header />

      <div className="page-title">
        <h2>Applications</h2>
        <span className="page-count">
          {total} application{total === 1 ? "" : "s"}
        </span>
        <button
          type="button"
          className="btn page-action"
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? "Close form" : "New application"}
        </button>
      </div>

      {showForm && (
        <div className="card form-card">
          <h3 className="form-title">New application</h3>
          <NewApplicationForm
            onSuccess={handleCreated}
            onCancel={() => setShowForm(false)}
            onError={setError}
          />
        </div>
      )}

      <div className="filter-bar">
        <form className="search-box grow" onSubmit={handleSearchSubmit}>
          <div className="field grow">
            <label htmlFor="search">Search company or role</label>
            <input
              id="search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search…"
            />
          </div>
          <button type="submit" className="btn secondary">
            Search
          </button>
        </form>

        <div className="field">
          <label htmlFor="status-filter">Status</label>
          <select
            id="status-filter"
            className="filter-select"
            value={statusFilter}
            onChange={handleStatusFilter}
          >
            <option value="">All statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="state-text">
          <div className="spinner" aria-hidden="true" />
          <p className="state-message">Loading applications…</p>
        </div>
      ) : items.length === 0 ? (
        <div className="state-text">
          <div className="state-icon" aria-hidden="true">
            📂
          </div>
          <p className="state-title">No applications found</p>
          <p className="state-message">
            Try a different search or filter, or check back later.
          </p>
          <button
            type="button"
            className="btn secondary"
            onClick={() => {
              setSearchInput("");
              setQuery("");
              setStatusFilter("");
              setPage(1);
            }}
          >
            Clear search &amp; filters
          </button>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="applications">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th>Salary</th>
                  <th>Applied</th>
                  <th>Follow-up</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((application) => (
                  <ApplicationRow
                    key={application._id}
                    application={application}
                    onStatusChange={handleStatusChange}
                    onError={handleRowError}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} pages={pages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
