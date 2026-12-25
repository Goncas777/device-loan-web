import { Auth0Provider } from "@auth0/auth0-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { sessionCache } from "./session-cache";
import "./index.css";

const domain = import.meta.env.VITE_AUTH0_DOMAIN;
const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID;
const audience = import.meta.env.VITE_AUTH0_AUDIENCE;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {domain && clientId && audience ? (
      <Auth0Provider
        domain={domain}
        clientId={clientId}
        cache={sessionCache}
        authorizationParams={{ audience, redirect_uri: window.location.origin }}
      >
        <App loginEnabled />
      </Auth0Provider>
    ) : (
      <App />
    )}
  </StrictMode>,
);
