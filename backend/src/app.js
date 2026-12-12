
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import path from "node:path";

import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import workspaceDataRoutes from "./routes/workspaceDataRoutes.js";
import invoiceRoutes from "./routes/invoiceRoutes.js";

const app = express();

// Security configuration
app.disable("x-powered-by");

if (env.trustProxy) {
  app.set("trust proxy", 1);
}

// CORS configuration
const allowedOrigins = new Set(
  [
    ...env.frontendOrigins,
    "https://billsystem-fron.vercel.app",
    "http://localhost:5173",
  ].map((origin) => origin.trim().replace(/\/$/, ""))
);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin.replace(/\/$/, ""))) {
      return callback(null, true);
    }

    console.error("CORS blocked origin:", origin);

    const error = new Error(`Origin not allowed: ${origin}`);
    error.status = 403;
    return callback(error);
  },

  credentials: true,

  methods: [
    "GET",
    "HEAD",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "OPTIONS",
  ],

  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
  ],

  optionsSuccessStatus: 204,
};

// IMPORTANT: CORS must run before Helmet and all other middleware.
app.use(cors(corsOptions));

// Security headers
app.use(helmet());

// Parse JSON requests
app.use(
  express.json({
    limit: "1mb",
    strict: true,
  })
);

// Parse cookies
app.use(cookieParser());

// Health check
app.get("/api/health", (_request, response) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  response.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ok" : "unavailable",
    message: databaseConnected
      ? "Billing API is running"
      : "Billing database is unavailable",
  });
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/workspace-data", workspaceDataRoutes);
app.use("/api/invoices", invoiceRoutes);

// API not found
app.use("/api", notFound);

// Serve frontend if configured
if (env.frontendDistDir) {
  app.use(express.static(env.frontendDistDir));

  app.get(/.*/, (_request, response, next) => {
    response.sendFile(
      path.join(env.frontendDistDir, "index.html"),
      (error) => {
        if (error) next(error);
      }
    );
  });
}

// Handle unknown routes
app.use(notFound);

// Global error handler
app.use(errorHandler);

export default app;
