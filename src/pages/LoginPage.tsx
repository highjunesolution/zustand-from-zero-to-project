import { useLocation, useNavigate } from "react-router";
import { useAuthStore } from "../stores/useAuthStore";
import LoginForm from "../components/LoginForm";
import { useEffect } from "react";

function getRedirectPath(state: unknown) {
  if (typeof state !== "object" || state === null || !("from" in state)) {
    return "/dashboard";
  }

  const from = state.from;
  if (
    typeof from !== "string" ||
    !from.startsWith("/") ||
    from.startsWith("//") ||
    from.includes("\\")
  ) {
    return "/dashboard";
  }

  return from;
}

const LoginPage = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.authStatus);

  const redirectTo = getRedirectPath(location.state);

  const hasValidFrom =
    typeof location.state === "object" &&
    location.state !== null &&
    "from" in location.state &&
    location.state.from === redirectTo;

  useEffect(() => {
    if (authStatus === "authenticated" && user) {
      void navigate(redirectTo, { replace: true });
    }
  }, [authStatus, user, redirectTo, navigate]);

  if (authStatus === "authenticated" && user) {
    return <p>Redirecting...</p>;
  }

  return (
    <>
      {hasValidFrom && (
        <p>After login, you will return to {redirectTo}</p>
      )}
      <LoginForm />
    </>
  );
};
export default LoginPage;
