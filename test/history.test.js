import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const vite = await createServer({
  configFile: false,
  envDir: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => vite.close());

const { default: ReservationHistory } = await vite.ssrLoadModule("/src/ReservationHistory.tsx");

function render(status, fields = {}, props = {}) {
  const item = {
    id: "booking-1",
    modelId: "laptop",
    deviceId: "device-1",
    studentId: "student-1",
    reservedAt: new Date(Date.now() - 3600000).toISOString(),
    expiresAt: new Date(Date.now() + 3600000).toISOString(),
    status,
    ...fields,
  };
  return renderToStaticMarkup(createElement(ReservationHistory, {
    history: [item],
    models: [{ id: "laptop", brand: "Dell", model: "Latitude" }],
    checking: false,
    isStaff: true,
    onRecord() {},
    ...props,
  }));
}

test("staff can record collection only before the deadline", () => {
  const active = render("reserved");
  assert.match(active, /Record collection of device-1/);
  assert.doesNotMatch(active, /Record return/);

  const late = render("reserved", { expiresAt: new Date(Date.now() - 1000).toISOString() });
  assert.match(late, /Collection deadline passed/);
  assert.doesNotMatch(late, /<button/);
});

test("staff can record returns for current and overdue loans", () => {
  for (const overdue of [false, true]) {
    const html = render("collected", { overdue });
    assert.match(html, overdue ? /Overdue/ : /On loan/);
    assert.match(html, /Record return of device-1/);
    assert.doesNotMatch(html, /Record collection/);
  }
});

test("completed and closed records have no actions", () => {
  for (const status of ["returned", "cancelled", "expired"]) {
    assert.doesNotMatch(render(status), /<button/);
  }
  const html = render("returned", { returnedAt: new Date().toISOString() });
  assert.match(html, /Returned on/);
  assert.doesNotMatch(html, /Return by|Overdue/);
});

test("students see the model without staff controls or internal IDs", () => {
  for (const status of ["reserved", "collected"]) {
    const html = render(status, {}, { isStaff: false });
    assert.match(html, /Dell Latitude/);
    assert.doesNotMatch(html, /<button|student-1|device-1/);
  }
});

test("a pending request disables actions on every loan", () => {
  for (const pendingId of ["booking-1", "another-booking"]) {
    assert.match(render("collected", {}, { pendingId }), /<button[^>]*disabled/);
  }
});