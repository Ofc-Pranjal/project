import { useNavigate } from "react-router-dom";
import { clearToken } from "../api/axios.js";

function readUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export default function Header() {
  const navigate = useNavigate();
  const user = readUser();

  function handleLogout() {
    clearToken();
    navigate("/login", { replace: true });
  }

  return (
    <header className="header">
      <h1>ApplyTrack</h1>
      <div className="header-actions">
        {user && <span className="user">{user.name || user.email}</span>}
        <button type="button" className="btn secondary" onClick={handleLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}
