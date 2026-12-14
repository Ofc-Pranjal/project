import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.js";
import applicationRoutes from "./routes/applications.js";
import errorHandler from "./middleware/errorHandler.js";

dotenv.config();

const app = express();

// Security headers
app.use(helmet());

// Request logging
app.use(morgan("dev"));

// CORS restricted to CLIENT_URL
const corsOptions = process.env.CLIENT_URL ? { origin: process.env.CLIENT_URL } : {};
app.use(cors(corsOptions));

// JSON body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Auth routes
app.use("/api/auth", authRoutes);

// Application routes
app.use("/api/applications", applicationRoutes);

// Health endpoint to check server and MongoDB status
app.get("/api/health", (req, res) => {
  const health = {
    server: "OK",
    timestamp: new Date().toISOString(),
    mongoConnection: mongoose.connection.readyState === 1,
  };
  res.json(health);
});

// Basic 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ success: false, error: { message: "Not found" } });
});

// Central error handler
app.use(errorHandler);

export default app;
