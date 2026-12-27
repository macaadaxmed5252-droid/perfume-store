import { existsSync, readdirSync } from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

/** Uses the MongoDB already installed on this PC, on a throwaway data folder. Never touches Atlas. */
function installedMongod(): string | undefined {
  const root = 'C:/Program Files/MongoDB/Server';
  if (process.env['MONGOMS_SYSTEM_BINARY'] || !existsSync(root)) return undefined;
  return readdirSync(root).sort().reverse().map((v) => `${root}/${v}/bin/mongod.exe`).find((p) => existsSync(p));
}
export default async function setup() {
  const systemBinary = installedMongod();
  const db = await MongoMemoryReplSet.create({ replSet: { count: 1 }, ...(systemBinary && { binary: { systemBinary, checkMD5: false } }) });
  process.env['TEST_MONGODB_URI'] = db.getUri();
  return async () => { await db.stop(); };
}
