import mongoose from "mongoose";
import { env } from "./env.js";

/**
 * Connect to MongoDB using the configured connection string.
 */
export async function connectDatabase() {
  const conn = await mongoose.connect(env.mongoUri);
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn;
}
