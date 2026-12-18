import { Link } from "react-router";
import { useAuthStore } from "../stores/useAuthStore";
import { useEffect, useState } from "react";
import {
  getAdminSummaryApi,
  type AdminSummary,
} from "../services/adminService";
import { ApiHttpError } from "../services/ApiHttpError";

const AdminPage = () => {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const user = useAuthStore((state) => state.user);
  const sessionExpired = useAuthStore((state) => state.sessionExpired);

  useEffect(() => {
    let ignore = false;
    setSummary(null);
    setError(null);

    void getAdminSummaryApi()
      .then((data) => {
        if (!ignore) setSummary(data);
      })
      .catch((error: unknown) => {
        if (ignore) return;

        if (error instanceof ApiHttpError && error.status === 401) {
          sessionExpired();
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Unable to load admin summary",
        );
      });

    return () => {
      ignore = true;
    };
  }, [refreshKey, sessionExpired]);

  return (
    <main>
      {error && <p role="alert">{error}</p>}

      <div>
        <h1>Admin Management</h1>
        <p>Welcome, {user?.displayName}</p>
        <p>Role: {user?.role}</p>
        <Link to={"/dashboard"}>Back to Dashboard</Link>
      </div>
      {summary ? (
        <div>
          <p>{summary.reportName}</p>
          <p>Total Employees: {summary.totalEmployees}</p>
        </div>
      ) : (
        !error && <p>Loading admin summary</p>
      )}

      <button type="button" onClick={() => setRefreshKey((value) => value + 1)}>
        Reload Admin Summary
      </button>
    </main>
  );
};
export default AdminPage;
