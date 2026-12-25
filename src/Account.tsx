import { useAuth0 } from "@auth0/auth0-react";
import { readRole } from "./read-role";

const rolesClaim = `${import.meta.env.VITE_AUTH0_AUDIENCE}/roles`;
const roleLabels = { student: "Student", staff: "Staff" };

export default function Account() {
  const { isLoading, isAuthenticated, user, error, loginWithRedirect, logout } = useAuth0();

  if (isLoading) return <span role="status">Checking session…</span>;

  if (isAuthenticated) {
    const role = readRole(user?.[rolesClaim]);

    return (
      <div className="account">
        <div>
          <div>{user?.name || user?.email}</div>
          <strong>{role ? roleLabels[role] : "Role unavailable"}</strong>
        </div>
        <button onClick={() => logout({ logoutParams: { returnTo: window.location.origin } })}>
          Log out
        </button>
      </div>
    );
  }

  return (
    <div className="account">
      {error && <span role="alert">Could not log in. Please try again.</span>}
      <button onClick={() => loginWithRedirect()}>Log in</button>
    </div>
  );
}
