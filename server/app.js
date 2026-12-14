import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import cors from "cors";
import mongoose from "mongoose";
import dotenv from "dotenv";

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
  res.status(404).json({ error: "Not found" });
});

// Central error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
