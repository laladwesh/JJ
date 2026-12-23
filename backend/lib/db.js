import mongoose from "mongoose";
export async function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set (put it in backend/.env or the Render environment).");
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 30000, connectTimeoutMS: 30000, family: 4 });
  return mongoose.connection;
}
