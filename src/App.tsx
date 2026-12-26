import { useAuth0 } from "@auth0/auth0-react";
import { readRole } from "./read-role";
import Account from "./Account";
import Catalogue from "./Catalogue";

export default function App({ loginEnabled = false }: { loginEnabled?: boolean }) {
  const { isAuthenticated, user } = useAuth0();
  const rolesClaim = `${import.meta.env.VITE_AUTH0_AUDIENCE}/roles`;
  const role = isAuthenticated ? readRole(user?.[rolesClaim]) : undefined;

  return (
    <main>
      <header>
        <h1>Device loans</h1>
        {loginEnabled && <Account role={role} />}
      </header>
      {role !== "staff" && <p>You can have one reservation or loan at a time.</p>}

      <h2>Device catalogue</h2>
      <Catalogue key={`${user?.sub}-${role}`} role={role} />

      {role !== "staff" && (
        <>
          <h2>Collection</h2>
          <p>Collect your device within 48 hours of booking.</p>

          <h2>Return</h2>
          <p>Return your device within 48 hours of collection.</p>
        </>
      )}
    </main>
  );
}
