import mongoose from 'mongoose';
import type { Config } from './config.ts';

export async function connect(config: Pick<Config, 'mongoUri' | 'dbName'>) {
  await mongoose.connect(config.mongoUri, { dbName: config.dbName, maxPoolSize: 10, serverSelectionTimeoutMS: 10_000 });
}
