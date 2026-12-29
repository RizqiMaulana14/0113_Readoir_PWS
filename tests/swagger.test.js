const assert = require("node:assert/strict");
const test = require("node:test");

process.env.NODE_ENV = "development";
process.env.DB_DIALECT = "postgres";
process.env.DB_USER = "postgres";
process.env.DB_DATABASE = "test";
process.env.JWT_ACCESS_SECRET = "test-access-secret";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret";

let databaseCalls = 0;
const dbPath = require.resolve("../config/db");
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: async () => {
    databaseCalls++;
  }
};

const app = require("../index");
const apiRouter = require("../routes/api");
const { signAccessToken } = require("../utils/jwt");
const { checkSessionChronology } = require("../controller/readingSessionController");

test("Swagger, OpenAPI, JWT, Role Authorization, dan kecocokan router", async () => {
  const server = app.listen(0, "127.0.0.1");
  try {
    await new Promise((resolve, reject) => {
      server.once("listening", resolve);
      server.once("error", reject);
    });

    const base = `http://127.0.0.1:${server.address().port}`;

    const docs = await fetch(base + "/api-docs");
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /SwaggerUIBundle/);

    const chatUi = await fetch(base + "/chat");
    assert.equal(chatUi.status, 200);
    assert.match(await chatUi.text(), /Readoir AI Assistant/);

    const chatCss = await fetch(base + "/chat/style.css");
    assert.equal(chatCss.status, 200);
    assert.match(await chatCss.text(), /\.bubble/);

    const chatJs = await fetch(base + "/chat/app.js");
    assert.equal(chatJs.status, 200);
    assert.match(await chatJs.text(), /\/api\/chatbot/);

    const rootRes = await fetch(base + "/");
    assert.equal(rootRes.status, 200);
    const rootJson = await rootRes.json();
    assert.equal(rootJson.chat, "/chat");

    const response = await fetch(base + "/openapi.json");
    assert.equal(response.status, 200);
    const spec = await response.json();
    assert.equal(spec.openapi, "3.0.3");
    assert.equal(spec.servers[0].url, "/api");
    assert.equal(databaseCalls, 0);

    const actual = apiRouter.stack
      .filter((l) => l.route)
      .flatMap((l) =>
        Object.keys(l.route.methods).map(
          (m) => `${m} ${l.route.path.replace(/:(\w+)/g, "{$1}")}`
        )
      );
    const documented = Object.entries(spec.paths).flatMap(([p, ops]) =>
      Object.keys(ops).map((m) => `${m} ${p}`)
    );

    assert.deepEqual(documented.sort(), actual.sort());
    assert.equal(documented.length, 32);

    const publicPaths = ["/auth/register", "/auth/login", "/auth/refresh"];
    for (const [routePath, ops] of Object.entries(spec.paths)) {
      for (const op of Object.values(ops)) {
        assert.deepEqual(
          op.security,
          publicPaths.includes(routePath) ? [] : [{ bearerAuth: [] }]
        );
      }
    }

    let refCount = 0;
    const verifyRefs = (v) => {
      if (!v || typeof v !== "object") return;
      assert.equal(
        Object.prototype.hasOwnProperty.call(v, ""),
        false,
        "Ditemukan key kosong pada spesifikasi OpenAPI (kemungkinan $ref rusak)"
      );
      if (v.$ref) {
        refCount++;
        assert.ok(spec.components.schemas[v.$ref.split("/").pop()], v.$ref);
      }
      for (const child of Object.values(v)) verifyRefs(child);
    };
    verifyRefs(spec);
    assert.ok(refCount > 0, "Spesifikasi OpenAPI harus memiliki referensi $ref yang valid");

    const protectedRes = await fetch(base + "/api/books");
    assert.equal(protectedRes.status, 401);
    assert.equal(
      (await protectedRes.json()).message,
      "Authorization token tidak ditemukan."
    );
    assert.equal(databaseCalls, 1);

    const loginRes = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}"
    });
    assert.equal(loginRes.status, 400);

    const emptyBodyLoginRes = await fetch(base + "/api/auth/login", {
      method: "POST"
    });
    assert.equal(emptyBodyLoginRes.status, 400);

    const invalidJsonRes = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid json"
    });
    assert.equal(invalidJsonRes.status, 400);

    const guestToken = signAccessToken({
      id_user: 1,
      email: "guest@example.com",
      nama: "Guest",
      role: "guest"
    });
    const roleForbiddenRes = await fetch(base + "/api/books", {
      headers: { Authorization: `Bearer ${guestToken}` }
    });
    assert.equal(roleForbiddenRes.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("checkSessionChronology memvalidasi kronologi tanggal berbasis urutan halaman", () => {
  const existing = [
    { tanggal_membaca: "2026-12-20", halaman_awal: 0, halaman_akhir: 50 },
    { tanggal_membaca: "2026-12-24", halaman_awal: 50, halaman_akhir: 100 }
  ];

  // Sesi lanjutan dengan tanggal lebih awal dari sesi sebelumnya -> ditolak
  const earlierThanPrev = checkSessionChronology(existing, "2026-12-19", 50, 80);
  assert.match(earlierThanPrev, /tidak boleh lebih awal/);

  // Sesi lanjutan setelah 50-100 dengan tanggal lebih awal dari 2026-12-24 -> ditolak
  const earlierThanSecond = checkSessionChronology(existing, "2026-12-22", 100, 150);
  assert.match(earlierThanSecond, /tidak boleh lebih awal/);

  // Sesi backfill (halaman lebih awal) dengan tanggal lebih baru dari sesi lanjutan -> ditolak
  const backfillTooLate = checkSessionChronology(existing, "2026-12-25", 10, 40);
  assert.match(backfillTooLate, /tidak boleh lebih baru/);

  // Sesi backfill valid (di antara tanggal sesi sebelumnya dan selanjutnya) -> lolos
  assert.equal(checkSessionChronology(existing, "2026-12-22", 25, 50), null);

  // Banyak sesi pada tanggal yang sama -> tetap diperbolehkan
  assert.equal(checkSessionChronology(existing, "2026-12-24", 100, 140), null);
  assert.equal(checkSessionChronology(existing, "2026-12-20", 0, 25), null);

  // Sesi lanjutan normal pada tanggal lebih baru -> lolos
  assert.equal(checkSessionChronology(existing, "2026-12-26", 100, 160), null);
});
