export type Reservation = {
  id: string;
  modelId: string;
  deviceId: string;
  studentId?: string;
  overdue?: boolean;
  status: "reserved" | "cancelled" | "collected" | "returned" | "expired";
  reservedAt: string;
  expiresAt: string;
  cancelledAt?: string;
  collectedAt?: string;
  dueAt?: string;
  returnedAt?: string;
};

const labels = {
  reserved: "Reserved",
  cancelled: "Cancelled",
  collected: "On loan",
  returned: "Returned",
  expired: "Expired",
};

function date(value: string) {
  return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

type Props = {
  history?: Reservation[];
  models: { id: string; brand: string; model: string }[];
  checking: boolean;
  isStaff: boolean;
  pendingId?: string;
  onRecord: (item: Reservation) => void;
};

export default function ReservationHistory({
  history, models, checking, isStaff, pendingId, onRecord,
}: Props) {
  if (checking) return <p role="status">Loading reservations and loans…</p>;
  if (!history) return <p role="alert">Could not load reservations and loans. Please refresh the page.</p>;
  if (!history.length) {
    return <p>{isStaff ? "There are no reservations or loans yet." : "You have no reservations or loans yet."}</p>;
  }

  return (
    <ul className="catalogue history">
      {history.map((item) => {
        const model = models.find((device) => device.id === item.modelId);
        const deadlinePassed = item.status === "reserved" && Date.parse(item.expiresAt) <= Date.now();

        const canCollect = item.status === "reserved" && !deadlinePassed;
        const action = canCollect ? "Record collection" : "Record return";
        const overdue = isStaff && item.status === "collected" && item.overdue;

        return (
          <li key={item.id}>
            <div>
              <h3>{model ? `${model.brand} ${model.model}` : item.modelId}</h3>
              {isStaff && (
                <>
                  <div>Student ID: {item.studentId}</div>
                  <div>Device ID: {item.deviceId}</div>
                </>
              )}
              <div>Reserved on {date(item.reservedAt)}</div>
              {item.status === "reserved" && !deadlinePassed && <div>Collect by {date(item.expiresAt)}</div>}
              {item.cancelledAt && <div>Cancelled on {date(item.cancelledAt)}</div>}
              {item.collectedAt && <div>Collected on {date(item.collectedAt)}</div>}
              {item.status === "collected" && item.dueAt && <div>Return by {date(item.dueAt)}</div>}
              {item.returnedAt && <div>Returned on {date(item.returnedAt)}</div>}
              {item.status === "expired" && <div>Expired on {date(item.expiresAt)}</div>}
              {isStaff && (canCollect || item.status === "collected") && (
                <button
                  disabled={pendingId !== undefined}
                  onClick={() => onRecord(item)}
                  aria-label={`${action} of ${item.deviceId}`}
                >
                  {pendingId === item.id ? "Recording…" : action}
                </button>
              )}
            </div>
            {overdue ? (
              <span className="overdue">Overdue</span>
            ) : (
              <span>{deadlinePassed ? "Collection deadline passed" : labels[item.status]}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
