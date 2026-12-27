import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";

export function useSubscriptions(isStudent: boolean) {
  const { getAccessTokenSilently } = useAuth0();
  const [modelIds, setModelIds] = useState<string[]>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isStudent) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      try {
        const token = await getAccessTokenSilently();
        const response = await fetch("/api/subscriptions", {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        if (!response.ok) throw new Error("Subscriptions unavailable");

        const data = await response.json();
        if (!Array.isArray(data.modelIds)) throw new Error("Missing model IDs");
        if (!signal.aborted) setModelIds(data.modelIds);
      } catch {
        if (!signal.aborted) setMessage("Could not load your alerts. Please refresh the page.");
      }
    }

    load();
    return () => controller.abort();
  }, [getAccessTokenSilently, isStudent]);

  async function toggle(id: string, name: string) {
    if (!isStudent || !modelIds || saving) return;
    const subscribed = modelIds.includes(id);
    setSaving(true);
    setMessage(`Saving alert for ${name}…`);

    try {
      const token = await getAccessTokenSilently();
      const response = await fetch(`/api/subscriptions/${encodeURIComponent(id)}`, {
        method: subscribed ? "DELETE" : "PUT",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status !== 204) throw new Error("Subscription update failed");

      setModelIds(subscribed ? modelIds.filter(modelId => modelId !== id) : [...modelIds, id]);
      setMessage(`Alert ${subscribed ? "removed" : "saved"} for ${name}.`);
    } catch {
      setMessage(`Could not confirm the alert for ${name}. Refresh the page to check.`);
    } finally {
      setSaving(false);
    }
  }

  return { modelIds, saving, message, toggle };
}
