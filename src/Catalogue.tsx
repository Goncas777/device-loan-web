import { useEffect, useState } from "react";

const pageSize = 6;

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
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("name-asc");
  const [page, setPage] = useState(1);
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
