import Account from "./Account";
import Catalogue from "./Catalogue";

export default function App({ loginEnabled = false }: { loginEnabled?: boolean }) {
  return (
    <main>
      <header>
        <h1>Device loans</h1>
        {loginEnabled && <Account />}
      </header>
      <p>You can have one reservation or loan at a time.</p>

      <h2>Device catalogue</h2>
      <Catalogue />

      <h2>Collection</h2>
      <p>Collect your device within 48 hours of booking.</p>

      <h2>Return</h2>
      <p>Return your device within 48 hours of collection.</p>
    </main>
  );
}
