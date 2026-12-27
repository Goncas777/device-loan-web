import { useSubscriptions } from "./use-subscriptions";
import { useAuth0 } from "@auth0/auth0-react";
import { useCallback, useEffect, useState } from "react";
import ReservationHistory, { type Reservation } from "./ReservationHistory";
import type { readRole } from "./read-role";

const pageSize = 6;

type DeviceModel = {
  id: string;
  brand: string;
  model: string;
  category: string;
  availableCount: number;
};

export default function Catalogue({ role }: { role: ReturnType<typeof readRole> }) {
  const canReserve = role === "student";
  const alerts = useSubscriptions(canReserve);
  const isStaff = role === "staff";
  const { getAccessTokenSilently } = useAuth0();
  const [history, setHistory] = useState<Reservation[]>();
  const [checking, setChecking] = useState(canReserve || isStaff);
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
      setFailed(false);
    } catch {
      if (!signal?.aborted) setFailed(true);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadModels(controller.signal);
    return () => controller.abort();
  }, []);

  const loadHistory = useCallback(async (signal?: AbortSignal) => {
    setChecking(true);
    try {
      const token = await getAccessTokenSilently();
      const url = isStaff ? "/api/reservations" : "/api/reservations/me";
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (!response.ok) throw new Error("History unavailable");

      const { reservations } = await response.json();
      if (!Array.isArray(reservations)) throw new Error("Missing history");
      if (!signal?.aborted) setHistory(reservations);
    } catch {
      if (!signal?.aborted) setHistory(undefined);
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }, [getAccessTokenSilently, isStaff]);

  useEffect(() => {
    if (!role) return;
    const controller = new AbortController();
    loadHistory(controller.signal);
    return () => controller.abort();
  }, [role, loadHistory]);

  const personalHistory = canReserve ? history : undefined;
  const reservation = personalHistory?.find((item) =>
    item.status === "reserved" && Date.parse(item.expiresAt) > Date.now()
  );
  const onLoan = personalHistory?.some((item) => item.status === "collected");

  useEffect(() => {
    if (!reservation) return;
    const remaining = Date.parse(reservation.expiresAt) - Date.now();
    const timer = window.setTimeout(() => {
      setMessage("The collection deadline has passed. Please refresh the page.");
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [reservation]);

  async function recordLoanAction(item: Reservation) {
    if (!isStaff || pendingId !== undefined) return;
    if (item.status !== "reserved" && item.status !== "collected") return;

    const collecting = item.status === "reserved";
    const action = collecting ? "collect" : "return";
    const label = collecting ? "collection" : "return";
    if (!window.confirm(`Record ${label} of ${item.deviceId} by ${item.studentId}?`)) return;

    setPendingId(item.id);
    setMessage("");
    try {
      if (collecting && Date.parse(item.expiresAt) <= Date.now()) {
        setMessage("The collection deadline has passed.");
        await loadHistory();
        return;
      }

      const token = await getAccessTokenSilently();
      const response = await fetch(`/api/reservations/${encodeURIComponent(item.id)}/${action}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.status === 204) {
        setMessage(`${collecting ? "Collection" : "Return"} recorded for ${item.deviceId}.`);
      } else if (response.status === 404 || response.status === 409) {
        setMessage(collecting
          ? "This reservation is no longer available for collection."
          : "This loan is no longer available for return.");
      } else if (response.status === 401 || response.status === 403) {
        setMessage(`Your account could not record this ${label}. Please check your login.`);
        return;
      } else {
        throw new Error(`Could not record ${label}`);
      }
      await Promise.all([loadHistory(), collecting ? undefined : loadModels()]);
    } catch {
      setMessage(`Could not confirm the ${label}. Refresh the page before trying again.`);
    } finally {
      setPendingId(undefined);
    }
  }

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
      await Promise.all([loadHistory(), loadModels()]);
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
        const created = await response.json();
        setHistory((previous) => [created, ...(previous ?? [])]);
        setMessage(`${name} reserved. Collect it within 48 hours.`);
      } else if (response.status === 409) {
        await loadHistory();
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

  const historySection = role && (
    <section>
      <h2>{isStaff ? "All reservations and loans" : "My reservations and loans"}</h2>
      {isStaff && message && <p role="status">{message}</p>}
      <ReservationHistory
        history={history}
        models={models ?? []}
        checking={checking}
        isStaff={isStaff}
        pendingId={pendingId}
        onRecord={recordLoanAction}
      />
    </section>
  );

  if (failed) {
    return (
      <>
        {canReserve && message && <p role="status">{message}</p>}
        <p role="alert">Could not load the catalogue. Please refresh the page.</p>
        {historySection}
      </>
    );
  }
  if (!models) return <p role="status">Loading devices…</p>;
  if (models.length === 0) {
    return (
      <>
        <p>There are no models in the catalogue yet.</p>
        {historySection}
      </>
    );
  }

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
      {canReserve && onLoan && <p>Return your current device before reserving another.</p>}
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
      {canReserve && alerts.message && <p role="status">{alerts.message}</p>}
      <ul className="catalogue">
        {visibleModels.map(({ id, brand, model, category, availableCount }) => (
          <li key={id}>
            <div>
              <small>{category}</small>
              <h3>{brand} {model}</h3>
              {canReserve && alerts.modelIds && (
                <label className="availability-alert">
                  <input
                    type="checkbox"
                    aria-label={`Email me when available: ${brand} ${model}`}
                    checked={alerts.modelIds.includes(id)}
                    disabled={alerts.saving}
                    onChange={() => alerts.toggle(id, `${brand} ${model}`)}
                  />
                  Email me when available
                </label>
              )}
            </div>
            <span>{availableCount === 0 ? "None available" : `${availableCount} available`}</span>
            {canReserve && (
              <button
                aria-label={`Reserve ${brand} ${model}`}
                disabled={availableCount === 0 || checking || cancelling || !!reservation || onLoan || pendingId !== undefined}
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
      {historySection}
    </>
  );
}
