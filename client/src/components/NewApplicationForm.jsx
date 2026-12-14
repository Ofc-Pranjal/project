import { useState } from "react";
import api, { getErrorMessage } from "../api/axios.js";
import { APPLICATION_STATUSES } from "./ApplicationRow.jsx";

const APPLICATION_TYPES = ["internship", "full-time", "contract"];

const initialForm = {
  company: "",
  role: "",
  type: "internship",
  location: "",
  status: "applied",
  jobUrl: "",
  appliedDate: "",
  notes: "",
};

export default function NewApplicationForm({ onSuccess, onCancel, onError }) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await api.post("/applications", form);
      onSuccess();
    } catch (err) {
      const message = getErrorMessage(err, "Failed to create application");
      setError(message);
      if (onError) onError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="application-form">
      {error && <div className="error">{error}</div>}

      <div className="field">
        <label htmlFor="new-company">Company</label>
        <input
          id="new-company"
          name="company"
          type="text"
          value={form.company}
          onChange={handleChange}
          maxLength={100}
          required
        />
      </div>

      <div className="field">
        <label htmlFor="new-role">Role</label>
        <input
          id="new-role"
          name="role"
          type="text"
          value={form.role}
          onChange={handleChange}
          maxLength={100}
          required
        />
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="new-type">Type</label>
          <select
            id="new-type"
            name="type"
            value={form.type}
            onChange={handleChange}
          >
            {APPLICATION_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="new-status">Status</label>
          <select
            id="new-status"
            name="status"
            value={form.status}
            onChange={handleChange}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="field">
        <label htmlFor="new-location">Location</label>
        <input
          id="new-location"
          name="location"
          type="text"
          value={form.location}
          onChange={handleChange}
          maxLength={100}
        />
      </div>

      <div className="field">
        <label htmlFor="new-jobUrl">Job URL</label>
        <input
          id="new-jobUrl"
          name="jobUrl"
          type="url"
          value={form.jobUrl}
          onChange={handleChange}
          placeholder="https://…"
        />
      </div>

      <div className="field">
        <label htmlFor="new-appliedDate">Applied date</label>
        <input
          id="new-appliedDate"
          name="appliedDate"
          type="date"
          value={form.appliedDate}
          onChange={handleChange}
        />
      </div>

      <div className="field">
        <label htmlFor="new-notes">Notes</label>
        <textarea
          id="new-notes"
          name="notes"
          value={form.notes}
          onChange={handleChange}
          maxLength={2000}
          rows={4}
        />
      </div>

      <div className="form-actions">
        <button
          type="button"
          className="btn secondary"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Adding…" : "Add application"}
        </button>
      </div>
    </form>
  );
}
