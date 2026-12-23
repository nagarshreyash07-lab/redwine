import mongoose from "mongoose";

mongoose.connection.on("connected", () => console.info("MongoDB connection established."));
mongoose.connection.on("disconnected", () => console.warn("MongoDB connection lost; Mongoose will attempt to reconnect."));
mongoose.connection.on("error", (error) => console.error("MongoDB connection error:", error.message));

export async function connectDB() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not configured");
  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    maxPoolSize: 20,
    minPoolSize: 1,
    autoIndex: false
  });
  // Build declared indexes without dropping existing indexes (unlike syncIndexes).
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  console.info("MongoDB connected and declared indexes are ready.");
}
