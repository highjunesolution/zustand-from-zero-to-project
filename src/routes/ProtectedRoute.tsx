import { Navigate, Outlet, useLocation } from "react-router";
import { useAuthStore } from "../stores/useAuthStore";

const ProtectedRoute = () => {
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.authStatus);
  const location = useLocation();

  if (authStatus !== "authenticated" || !user) {
    return (
      <Navigate
        to={"/login"}
        replace
        state={{ from: location.pathname + location.search + location.hash }}
      />
    );
  }
  return <Outlet />;
};
export default ProtectedRoute;
