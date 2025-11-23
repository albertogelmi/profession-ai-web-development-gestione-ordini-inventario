import { Server as SocketIOServer } from "socket.io";
import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { JwtBlacklistService } from "../services/JwtBlacklistService";
import { UserRepository } from "../repositories/UserRepository";
import { errorEmitter } from "./errorEmitter";

interface AuthenticatedSocket extends SocketIOServer {
  userId?: string;
  userRole?: string;
}

export interface OrderPaidEventData {
  orderId: number;
  customerId: number;
  customerName: string;
  totalAmount: number;
  paymentDate: Date;
  paymentProvider: string;
  transactionId: string;
}

export class WebSocketManager {
  private io: SocketIOServer;
  private jwtBlacklistService: JwtBlacklistService;
  private userRepository: UserRepository;

  constructor(server: HttpServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3001",
        methods: ["GET", "POST"],
        credentials: true,
      },
    });

    this.jwtBlacklistService = new JwtBlacklistService();
    this.userRepository = new UserRepository();

    this.setupAuthentication();
    this.setupEventHandlers();
  }

  /**
   * Setup JWT authentication for WebSocket connections
   */
  private setupAuthentication(): void {
    this.io.use(async (socket: any, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          return next(new Error("Authentication required"));
        }

        // Check if token is blacklisted
        const isBlacklisted = await this.jwtBlacklistService.isTokenBlacklisted(token);
        if (isBlacklisted) {
          return next(new Error("Token is no longer valid"));
        }

        // Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
        
        if (!decoded.userId || !decoded.role) {
          return next(new Error("Invalid token format"));
        }

        // Only allow technical users (not customers) to connect
        if (decoded.role !== "user") {
          return next(new Error("Access denied: technical users only"));
        }

        // Verify user still exists and is active
        const user = await this.userRepository.findById(decoded.userId);
        if (!user || !user.isActive || user.isBlocked) {
          return next(new Error("User account is no longer active"));
        }

        // Attach user info to socket
        socket.userId = decoded.userId;
        socket.userRole = decoded.role;
        socket.username = `${user.firstName} ${user.lastName}`.trim();

        next();
      } catch (error) {
        errorEmitter.emitBusinessError(error as Error, {
          path: "WebSocketManager.authentication",
        });
        next(new Error("Authentication failed"));
      }
    });
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupEventHandlers(): void {
    this.io.on("connection", (socket: any) => {
      console.info(`🔌 Technical user connected: ${socket.username} (${socket.id})`);

      // Join technical users room
      socket.join("technical-users");

      // Handle disconnection
      socket.on("disconnect", (reason: string) => {
        console.info(`🔌 Technical user disconnected: ${socket.username} (${socket.id}) - Reason: ${reason}`);
      });

      // Handle ping for keep-alive
      socket.on("ping", () => {
        socket.emit("pong", { timestamp: new Date().toISOString() });
      });
    });

    console.info("🔌 WebSocket server initialized with authentication");
  }

  /**
   * Emit order paid event to all connected technical users
   */
  public emitOrderPaidEvent(eventData: OrderPaidEventData): void {
    try {
      const payload = {
        type: "order.paid",
        timestamp: new Date().toISOString(),
        data: {
          orderId: eventData.orderId,
          customerId: eventData.customerId,
          customerName: eventData.customerName,
          totalAmount: eventData.totalAmount,
          paymentDate: eventData.paymentDate,
          paymentProvider: eventData.paymentProvider,
          transactionId: eventData.transactionId,
        },
      };

      // Emit to all technical users
      this.io.to("technical-users").emit("order.paid", payload);

      console.info(`🔔 Order paid event emitted to technical users - Order ID: ${eventData.orderId}`);
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "WebSocketManager.emitOrderPaidEvent",
      });
    }
  }

  /**
   * Emit event to a specific technical user by userId
   */
  public emitToSpecificUser(userId: string, eventType: string, payload: any): void {
    try {
      // Find socket(s) for the specific user
      const sockets = Array.from(this.io.sockets.sockets.values());
      const userSockets = sockets.filter((socket: any) => socket.userId === userId);

      if (userSockets.length > 0) {
        userSockets.forEach((socket) => {
          socket.emit(eventType, payload);
        });
        console.info(`🔔 Event '${eventType}' emitted to user ${userId} (${userSockets.length} connections)`);
      } else {
        console.info(`⚠️ User ${userId} not connected - event '${eventType}' not delivered`);
      }
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "WebSocketManager.emitToSpecificUser",
      });
    }
  }

  /**
   * Get number of connected technical users
   */
  public getConnectedUsersCount(): Promise<number> {
    return new Promise((resolve) => {
      this.io.in("technical-users").allSockets().then((sockets) => {
        resolve(sockets.size);
      });
    });
  }

  /**
   * Get WebSocket server instance
   */
  public getServer(): SocketIOServer {
    return this.io;
  }
}

// Singleton instance
let websocketManager: WebSocketManager | null = null;

export const initializeWebSocketManager = (server: HttpServer): WebSocketManager => {
  if (websocketManager) {
    throw new Error("WebSocket manager already initialized");
  }
  websocketManager = new WebSocketManager(server);
  return websocketManager;
};

export const getWebSocketManager = (): WebSocketManager => {
  if (!websocketManager) {
    throw new Error("WebSocket manager not initialized");
  }
  return websocketManager;
};