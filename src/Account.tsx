import { useAuth0 } from "@auth0/auth0-react";

export default function Account() {
  const { isLoading, isAuthenticated, user, error, loginWithRedirect, logout } = useAuth0();

  if (isLoading) return <span role="status">Checking session…</span>;

  if (isAuthenticated) {
    return (
      <div className="account">
        <span>{user?.name || user?.email}</span>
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
