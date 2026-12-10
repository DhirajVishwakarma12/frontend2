import mongoose from "mongoose";
import { env } from "./env.js";
import User from "../models/User.js";
import WorkspaceData from "../models/WorkspaceData.js";
import Invoice from "../models/Invoice.js";

export async function connectDatabase() {
  console.log("Connecting to MongoDB...");
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  console.log("MongoDB connection established.");
  await User.createIndexes();
  await WorkspaceData.createIndexes();
  await Invoice.createIndexes();
  const existingAdmin = await User.exists({ role: "admin" });
  if (!existingAdmin) {
    await User.updateOne(
      { email: env.adminEmail },
      { $setOnInsert: { email: env.adminEmail, passwordHash: env.adminPasswordHash, role: "admin" } },
      { upsert: true },
    );
    await User.updateOne({ email: env.adminEmail }, { $set: { role: "admin" } });
  }
}

export async function closeDatabase() {
  await mongoose.disconnect();
}
