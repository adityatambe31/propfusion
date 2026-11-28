import { MongoClient, ServerApiVersion } from "mongodb";

const uri = process.env.MONGODB_URI;
// Preserve existing production behavior when this variable is not supplied.
// Set MONGODB_DB_NAME=propfusion_dev in your development .env.local.
const dbName = process.env.MONGODB_DB_NAME || "propfusion";

const options = {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
  maxPoolSize: 10,
  minPoolSize: 1,
};

let client: MongoClient | undefined;

// Connect on demand. The driver shares concurrent connection attempts and can
// retry after a failed connection without a new application process.
function getClient() {
  if (!uri) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (process.env.NODE_ENV === "development") {
    return (global._mongoClient ??= new MongoClient(uri, options));
  }

  return (client ??= new MongoClient(uri, options));
}

export function getAuthDb() {
  return getClient().db(dbName);
}

export async function getDb() {
  const connection = await getClient().connect();
  return connection.db(dbName);
}

declare global {
  var _mongoClient: MongoClient | undefined;
}
