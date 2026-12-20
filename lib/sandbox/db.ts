// lib/sandbox/db.ts
// In-memory MongoDB setup using mongodb-memory-server

import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';

let mongoServer: MongoMemoryServer | null = null;
let mongoClient: MongoClient | null = null;

export async function startDb() {
  mongoServer = await MongoMemoryServer.create();
  const uri = await mongoServer.getUri();
  mongoClient = new MongoClient(uri);
  await mongoClient.connect();
  return mongoClient;
}

export async function stopDb() {
  if (mongoClient) {
    await mongoClient.close();
    mongoClient = null;
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function getDb() {
  if (!mongoClient) {
    throw new Error('MongoDB not connected. Call startDb() first.');
  }
  return mongoClient.db();
}
