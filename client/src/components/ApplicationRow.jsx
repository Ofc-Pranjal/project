export const APPLICATION_STATUSES = [
  "wishlist",
  "applied",
  "oa",
  "interview",
  "offer",
  "rejected",
  "ghosted",
];

const formatDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
};

export default function ApplicationRow({ application, onStatusChange, onError }) {
  const {
    company,
    role,
    type,
    location,
    salary,
    appliedDate,
    followUpDate,
    status,
  } = application;

  async function handleChange(e) {
    const nextStatus = e.target.value;
    if (nextStatus === status) return;
    try {
      await onStatusChange(application._id, nextStatus);
    } catch (err) {
      onError(err);
    }
  }

  return (
    <tr>
      <td>
        <div className="company-cell">
          <span className="company-name">{company}</span>
          <span className="company-role">{role}</span>
        </div>
      </td>
      <td>{type || "—"}</td>
      <td>{location || "—"}</td>
      <td>{salary != null ? salary : "—"}</td>
      <td>{formatDate(appliedDate)}</td>
      <td>{formatDate(followUpDate)}</td>
      <td>
        <div className="status-cell">
          <span className={`badge badge-${status}`}>{status}</span>
          <select
            className="status-select"
            value={status}
            onChange={handleChange}
            aria-label={`Status for ${company} ${role}`}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </td>
    </tr>
  );
}
