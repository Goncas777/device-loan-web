import { useEffect, useState } from "react";

type DeviceModel = {
  id: string;
  brand: string;
  model: string;
  category: string;
  availableCount: number;
};

export default function Catalogue() {
  const [models, setModels] = useState<DeviceModel[]>();
  const [search, setSearch] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadModels() {
      try {
        const response = await fetch("/api/models", { signal: controller.signal });
        if (!response.ok) throw new Error("Catalogue unavailable");

        const data = await response.json();
        if (!Array.isArray(data.models)) throw new Error("Missing models");
        setModels(data.models);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }

    loadModels();
    return () => controller.abort();
  }, []);

  if (failed) return <p role="alert">Could not load the catalogue. Please refresh the page.</p>;
  if (!models) return <p role="status">Loading devices…</p>;
  if (models.length === 0) return <p>There are no models in the catalogue yet.</p>;

  const query = search.trim().toLowerCase();
  const matches = models.filter(({ brand, model }) =>
    `${brand} ${model}`.toLowerCase().includes(query),
  );

  return (
    <>
      <label htmlFor="model-search">Search by brand or model</label>
      <input
        id="model-search"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {matches.length === 0 && <p role="status">No devices match your search.</p>}
      <ul className="catalogue">
        {matches.map(({ id, brand, model, category, availableCount }) => (
          <li key={id}>
            <div>
              <small>{category}</small>
              <h3>{brand} {model}</h3>
            </div>
            <span>{availableCount === 0 ? "None available" : `${availableCount} available`}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
