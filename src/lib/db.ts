import { Client } from 'pg';

export async function connectDb() {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
  });

  await client.connect();
  return client;
}
