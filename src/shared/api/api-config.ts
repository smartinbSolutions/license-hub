// Dev talks to the local API; production builds use the live panel server.
// Override either with VITE_API_BASE_URL in .env.
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? "http://127.0.0.1:8787" : "https://panel-server.smartinb.com");

export const ACTIVATION_ENDPOINT = `${API_BASE_URL}/api/activateLicense`;
