import "reflect-metadata";
import express from "express";
import { createServer } from "http";
import path from "path";
import dotenv from "dotenv";
import { AppDataSource } from "./config/database";
import { initializeWebSocketManager } from "./utils/websocketManager";

// Middleware imports
import { corsMiddleware, helmetMiddleware } from "./middleware/security";
import { accessLogger, captureResponseBody } from "./middleware/logging";
import { apiLimiter } from "./middleware/rateLimiter";
import {
  errorHandler,
  notFoundHandler,
  setupGlobalErrorHandlers,
} from "./middleware/errorHandler";

// Routes imports
import { createUserRoutes } from "./routes/userRoutes";
import { createProductRoutes } from "./routes/productRoutes";
import { createCustomerRoutes } from "./routes/customerRoutes";
import { createOrderRoutes } from "./routes/orderRoutes";
import { createPaymentRoutes } from "./routes/paymentRoutes";
import { createShipmentRoutes } from "./routes/shipmentRoutes";

// Load environment variables
dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 3000;

// Setup global error handlers
setupGlobalErrorHandlers();

// Logging middleware
app.use(accessLogger);
app.use(captureResponseBody);

// Security middleware
app.use(helmetMiddleware);

// Rate limiting
app.use("/api/", apiLimiter);

// Body parsing middleware
// Aumenta i limiti di body size per JSON e URL-encoded
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Start server
const startServer = async () => {
  try {
    // Initialize database connection
    await AppDataSource.initialize();
    console.info("📊 Database connected successfully");

    // Initialize WebSocket manager
    const websocketManager = initializeWebSocketManager(server);
    console.info("🔌 WebSocket manager initialized");

    // Create user routes
    const userRoutes = createUserRoutes();
    app.use("/api/users", userRoutes);

    // Create customer routes
    const customerRoutes = createCustomerRoutes();
    app.use("/api/customers", customerRoutes);

    // Create product routes
    const productRoutes = createProductRoutes();
    app.use("/api/products", productRoutes);

    // Create order routes
    const orderRoutes = createOrderRoutes();
    app.use("/api/orders", orderRoutes);

    // Create payment routes
    const paymentRoutes = createPaymentRoutes();
    app.use("/api/payments", paymentRoutes);

    // Create shipment routes
    const shipmentRoutes = createShipmentRoutes();
    app.use("/api/shipments", shipmentRoutes);

    // Basic route
    app.get("/", corsMiddleware, (req, res) => {
      res.json({
        message: "🚀 QuickStock Solutions API",
        version: "1.0.0",
        status: "active",
        timestamp: new Date().toISOString(),
        endpoints: {
          health: "/health",
          users: "/api/users",
          customers: "/api/customers",
          products: "/api/products",
          orders: "/api/orders",
          payments: "/api/payments",
          shipments: "/api/shipments",
          docs: "/api/docs",
          userInterface: "/user-interface",
        },
      });
    });

    // WebSocket user interface page
    app.get("/user-interface", corsMiddleware, (req, res) => {
      res.sendFile(path.join(__dirname, "pages", "user-interface.html"));
    });

    // Health check endpoint
    app.get("/health", corsMiddleware, async (req, res) => {
      const connectedUsers = await websocketManager.getConnectedUsersCount();
      res.json({
        status: "OK",
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || "development",
        database: "connected",
        websocket: {
          status: "active",
          connectedTechnicalUsers: connectedUsers,
        },
        memory: {
          used:
            Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + " MB",
          total:
            Math.round(process.memoryUsage().heapTotal / 1024 / 1024) + " MB",
        },
      });
    });

    // API documentation endpoint
    app.get("/api/docs", corsMiddleware, (req, res) => {
      try {
        const apiDocs = require('./docs/api-documentation.json');
        res.json(apiDocs);
      } catch (error) {
        console.error('Error loading API documentation:', error);
        res.status(500).json({
          success: false,
          message: "API documentation not available",
          error: "Documentation file not found"
        });
      }
    });

    // API documentation in OpenAPI/Swagger format
    app.get("/api/openapi", corsMiddleware, (req, res) => {
      try {
        const apiDocs = require('./docs/api-documentation.json');
        res.setHeader('Content-Type', 'application/json');
        res.json(apiDocs);
      } catch (error) {
        console.error('Error loading OpenAPI documentation:', error);
        res.status(500).json({
          success: false,
          message: "OpenAPI documentation not available"
        });
      }
    });

    // 404 handler
    app.use(notFoundHandler);

    // Error handler
    app.use(errorHandler);

    server.listen(PORT, () => {
      console.info(`🚀 Server is running on port ${PORT}`);
      console.info(`📍 API URL: http://localhost:${PORT}`);
      console.info(`🔌 WebSocket URL: ws://localhost:${PORT}`);
      console.info(`🧪 User Interface Page: http://localhost:${PORT}/user-interface`);
      console.info(`🏥 Health check: http://localhost:${PORT}/health`);
      console.info(`📚 API docs: http://localhost:${PORT}/api/docs`);
      console.info(`🔧 Environment: ${process.env.NODE_ENV || "development"}`);
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
