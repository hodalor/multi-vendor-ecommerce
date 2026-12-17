import mongoose from 'mongoose';
import { env } from './env.js';
import User from '../models/User.js';

async function relaxEmailIndex() {
  const col = mongoose.connection.collection('users');
  const indexes = await col.indexes().catch(() => []);
  for (const idx of indexes) {
    const keys = Object.keys(idx.key || {});
    if (keys.length === 1 && keys[0] === 'email' && idx.unique && !idx.partialFilterExpression) {
      await col.dropIndex(idx.name);
      console.log(`Dropped legacy unique email index ${idx.name} so phone-only accounts can register`);
    }
  }
  await User.syncIndexes();
}

export async function connectDB() {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  await relaxEmailIndex().catch((err) => console.error('User index sync:', err.message));
  return conn;
}
