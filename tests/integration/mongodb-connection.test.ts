import { MongoClient } from "mongodb";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

it("defers MongoDB connections and retries a failed connection on the shared client", async () => {
  vi.resetModules();
  vi.stubEnv("MONGODB_URI", "mongodb://unused.example/propfusion");
  const connect = vi.spyOn(MongoClient.prototype, "connect")
    .mockRejectedValueOnce(new Error("MongoDB temporarily unavailable"))
    .mockImplementation(async function (this: MongoClient) { return this; });
  const { getAuthDb, getDb } = await import("@/lib/db/mongodb");

  const authDb = getAuthDb();
  expect(connect).not.toHaveBeenCalled();

  await expect(getDb()).rejects.toThrow("MongoDB temporarily unavailable");
  const appDb = await getDb();

  expect(appDb.client).toBe(authDb.client);
  expect(appDb.databaseName).toBe(authDb.databaseName);
  expect(connect).toHaveBeenCalledTimes(2);
});
