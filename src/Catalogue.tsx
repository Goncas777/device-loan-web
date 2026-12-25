import { useAuth0 } from "@auth0/auth0-react";
import { useEffect, useState } from "react";

const pageSize = 6;

type Reservation = {
  id: string;
  modelId: string;
  status: string;
  expiresAt: string;
};

type DeviceModel = {
  id: string;
  brand: string;
  model: string;
  category: string;
  availableCount: number;
};

export default function Catalogue({ canReserve }: { canReserve: boolean }) {
  const { getAccessTokenSilently } = useAuth0();
  const [reservation, setReservation] = useState<Reservation>();
  const [checking, setChecking] = useState(canReserve);
  const [cancelling, setCancelling] = useState(false);
  const [pendingId, setPendingId] = useState<string>();
  const [message, setMessage] = useState("");
  const [models, setModels] = useState<DeviceModel[]>();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("name-asc");
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);

  async function loadModels(signal?: AbortSignal) {
    try {
      const response = await fetch("/api/models", { signal });
      if (!response.ok) throw new Error("Catalogue unavailable");

      const data = await response.json();
      if (!Array.isArray(data.models)) throw new Error("Missing models");
      setModels(data.models);
    } catch {
      if (!signal?.aborted) setFailed(true);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadModels(controller.signal);
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!canReserve) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function checkReservation() {
      try {
        const token = await getAccessTokenSilently();
        const response = await fetch("/api/reservations/me", {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        if (!response.ok) throw new Error("History unavailable");

        const { reservations } = await response.json();
        if (!signal.aborted) {
          const active = reservations.find((item: Reservation) =>
            item.status === "reserved" && Date.parse(item.expiresAt) > Date.now()
          );
          setReservation(active);
        }
      } catch {
        if (!signal.aborted) setMessage("Could not check your reservation. Please refresh the page.");
      } finally {
        if (!signal.aborted) setChecking(false);
      }
    }

    checkReservation();
    return () => controller.abort();
  }, [canReserve, getAccessTokenSilently]);

  useEffect(() => {
    if (!reservation) return;
    const remaining = Date.parse(reservation.expiresAt) - Date.now();
    const timer = window.setTimeout(() => {
      setReservation(undefined);
      setMessage("The collection deadline has passed. Please refresh the page.");
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [reservation]);

  async function cancelReservation() {
    if (!reservation || !window.confirm("Cancel your reservation?")) return;
    if (Date.parse(reservation.expiresAt) <= Date.now()) return;
    setCancelling(true);
    setMessage("");

    try {
      const token = await getAccessTokenSilently();
      const response = await fetch(`/api/reservations/${encodeURIComponent(reservation.id)}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 204) {
        setMessage("Reservation cancelled.");
      } else if (response.status === 404 || response.status === 409) {
        setMessage("This reservation can no longer be cancelled. Please refresh the page.");
      } else {
        throw new Error("Cancellation failed");
      }
      setReservation(undefined);
      await loadModels();
    } catch {
      setMessage("Could not confirm the cancellation. Please refresh the page to check.");
    } finally {
      setCancelling(false);
    }
  }

  async function reserve(modelId: string, name: string) {
    setPendingId(modelId);
    setMessage("");

    try {
      const token = await getAccessTokenSilently();
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ modelId }),
      });

      if (response.status === 201) {
        setReservation(await response.json());
        setMessage(`${name} reserved. Collect it within 48 hours.`);
      } else if (response.status === 409) {
        setMessage("This model may be unavailable, or you may already have a reservation or loan.");
      } else if (response.status === 401 || response.status === 403) {
        setMessage("Your account could not reserve this device. Please check your login.");
        return;
      } else {
        throw new Error("Unexpected reservation response");
      }
      await loadModels();
    } catch {
      setMessage("The reservation could not be confirmed. Please check before trying again.");
    } finally {
      setPendingId(undefined);
    }
  }

  if (failed) {
    return (
      <>
        {canReserve && message && <p role="status">{message}</p>}
        <p role="alert">Could not load the catalogue. Please refresh the page.</p>
      </>
    );
  }
  if (!models) return <p role="status">Loading devices…</p>;
  if (models.length === 0) return <p>There are no models in the catalogue yet.</p>;

  const reservedModel = models.find((model) => model.id === reservation?.modelId);
  const query = search.trim().toLowerCase();
  const categories = [...new Set(models.map((device) => device.category))].sort();
  const matches = models.filter(({ brand, model, category }) => {
    const matchesCategory = selectedCategory === "" || category === selectedCategory;
    return matchesCategory && `${brand} ${model}`.toLowerCase().includes(query);
  });

  matches.sort((a, b) => {
    if (sortBy === "availability" && a.availableCount !== b.availableCount) {
      return b.availableCount - a.availableCount;
    }

    const byName = a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
    return sortBy === "name-desc" ? -byName : byName;
  });

  const pageCount = Math.ceil(matches.length / pageSize);
  const start = (page - 1) * pageSize;
  const visibleModels = matches.slice(start, start + pageSize);

  return (
    <>
      {canReserve && message && <p role="status">{message}</p>}
      {canReserve && reservation && (
        <div className="current-reservation">
          <div>
            <strong>Your reservation</strong>
            <div>{reservedModel ? `${reservedModel.brand} ${reservedModel.model}` : reservation.modelId}</div>
            Collect by {new Date(reservation.expiresAt).toLocaleString("en-GB")}
          </div>
          <button disabled={cancelling} onClick={cancelReservation}>
            {cancelling ? "Cancelling…" : "Cancel reservation"}
          </button>
        </div>
      )}
      <div className="catalogue-filters">
        <label>
          Search by brand or model
          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Category
          <select
            value={selectedCategory}
            onChange={(event) => {
              setSelectedCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={sortBy}
            onChange={(event) => {
              setSortBy(event.target.value);
              setPage(1);
            }}
          >
            <option value="name-asc">Name (A–Z)</option>
            <option value="name-desc">Name (Z–A)</option>
            <option value="availability">Most available</option>
          </select>
        </label>
      </div>

      {matches.length === 0 && <p role="status">No devices match these filters.</p>}
      <ul className="catalogue">
        {visibleModels.map(({ id, brand, model, category, availableCount }) => (
          <li key={id}>
            <div>
              <small>{category}</small>
              <h3>{brand} {model}</h3>
            </div>
            <span>{availableCount === 0 ? "None available" : `${availableCount} available`}</span>
            {canReserve && (
              <button
                aria-label={`Reserve ${brand} ${model}`}
                disabled={availableCount === 0 || checking || cancelling || !!reservation || pendingId !== undefined}
                onClick={() => reserve(id, `${brand} ${model}`)}
              >
                {pendingId === id ? "Reserving…" : "Reserve"}
              </button>
            )}
          </li>
        ))}
      </ul>
      {pageCount > 1 && (
        <nav className="pagination" aria-label="Catalogue pages">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span aria-live="polite">Page {page} of {pageCount}</span>
          <button disabled={page === pageCount} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </nav>
      )}
    </>
  );
}
