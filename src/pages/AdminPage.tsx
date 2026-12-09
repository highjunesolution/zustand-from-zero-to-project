import { Link } from "react-router";
import { useAuthStore } from "../stores/useAuthStore";
import { useEffect, useState } from "react";
import {
  getAdminSummaryApi,
  type AdminSummary,
} from "../services/adminService";

const AdminPage = () => {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    let ignore = false;

    void getAdminSummaryApi()
      .then((data) => {
        if (!ignore) setSummary(data);
      })
      .catch((error: unknown) => {
        if (!ignore) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to load admin summary",
          );
        }
      });

    return () => {
      ignore = true;
    };
  }, []);

  return (
    <main>
      {error && <p role="alert">{error}</p>}

      {summary ? (
        <div>
          <h1>Admin Management</h1>
          <p>Welcome, {user?.displayName}</p>
          <p>Role: {user?.role}</p>
          <Link to={"/dashboard"}>Back to Dashboard</Link>

          <div>
            <p>{summary.reportName}</p>
            <p>Total Employees: {summary.totalEmployees}</p>
          </div>
        </div>
      ) : (
        !error && <p>Loading admin summary</p>
      )}
    </main>
  );
};
export default AdminPage;
