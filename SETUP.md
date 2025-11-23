# 🔧 Complete Setup Guide - QuickStock Solutions

Complete documentation for installing and configuring a Node.js + TypeScript + Express + MySQL + TypeORM backend project.

## 📋 System Requirements

### Software Requirements
- **Node.js** (version 18.x or higher) - [Download](https://nodejs.org/)
- **npm** (package manager, included with Node.js)
- **Docker Desktop** (for database setup) - [Download](https://www.docker.com/products/docker-desktop/)
- **Git** (for version control) - [Download](https://git-scm.com/)

### Development Tools (Recommended)
- **Visual Studio Code** - [Download](https://code.visualstudio.com/)
- **Postman** (API testing) - [Download](https://www.postman.com/)
- **MySQL Workbench** (optional, for database management)

### System Requirements
- **Operating System**: Windows 10/11, macOS 10.15+, or Linux
- **RAM**: Minimum 4GB (8GB recommended for smooth Docker operation)
- **Storage**: At least 2GB free space
- **Network**: Internet connection for dependency downloads

---

## 🎯 Technologies Used

### Core Dependencies
- **Node.js** - JavaScript runtime environment
- **TypeScript** - Typed superset of JavaScript
- **Express.js** (v5.1.0) - Web application framework
- **MySQL** - Relational database management system
- **TypeORM** (v0.3.27) - Object-Relational Mapping library
- **mysql2** (v3.15.2) - MySQL client for Node.js

### Security & Authentication
- **jsonwebtoken** (v9.0.2) - JWT token generation and verification
- **bcrypt** (v6.0.0) - Password hashing
- **helmet** (v8.1.0) - Security headers middleware
- **cors** (v2.8.5) - Cross-Origin Resource Sharing middleware
- **express-rate-limit** (v8.1.0) - Rate limiting middleware

### Real-time & Logging
- **socket.io** (v4.8.1) - WebSocket library for real-time communication
- **morgan** (v1.10.1) - HTTP request logger

### Configuration & Utilities
- **dotenv** (v17.2.3) - Environment variables loader
- **reflect-metadata** (v0.2.2) - Metadata reflection API (required for TypeORM decorators)

### Development Dependencies
- **typescript** (v5.9.3) - TypeScript compiler
- **ts-node** (v10.9.2) - TypeScript execution engine
- **ts-node-dev** (v2.0.0) - Development server with auto-restart
- **nodemon** (v3.1.10) - File watcher for auto-restart
- **@types/*** - TypeScript type definitions for various libraries

---

## 📦 Quick Start

### 1. Clone the Repository
```bash
git clone <repository-url>
cd profession-ai-web-development-gestione-ordini-inventario
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Setup Database with Docker
```bash
# Start MySQL container
docker run --name mysql-quickstock -e MYSQL_ROOT_PASSWORD=rootpassword -p 3306:3306 -d mysql:latest

# Create database
docker exec -it mysql-quickstock mysql -u root -prootpassword -e "CREATE DATABASE quickstock;"

# Execute DDL script to create tables
docker cp ddl.sql mysql-quickstock:/tmp/ddl.sql
docker exec -it mysql-quickstock bash -c "mysql -u root -prootpassword --database=quickstock < /tmp/ddl.sql"

# (Optional) Execute DML script for sample data
docker cp dml.sql mysql-quickstock:/tmp/dml.sql
docker exec -it mysql-quickstock bash -c "mysql -u root -prootpassword --database=quickstock < /tmp/dml.sql"
```

### 4. Configure Environment Variables
Create a `.env` file in the project root:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=rootpassword
DB_DATABASE=quickstock
JWT_SECRET=your-super-secret-jwt-key
PORT=3000
```

### 5. Start Development Server
```bash
npm run dev
```

### 6. Verify Installation
- Open browser: `http://localhost:3000`
- Check health endpoint: `http://localhost:3000/health`

---

## 🛠️ Available NPM Scripts

### Development Scripts

#### `npm run dev`
Starts the development server with auto-restart on file changes.
- Uses `ts-node-dev` for fast TypeScript compilation
- `--respawn`: Restarts on crashes
- `--transpile-only`: Skips type checking for faster startup

#### `npm run dev:watch`
Enhanced development mode with explicit watch on `src` folder.
- Same as `dev` but with explicit `--watch src` flag
- Useful for ensuring all file changes are detected

#### `npm run dev:inspect`
Starts development server with debugging enabled on port 9229.
- Allows attaching a debugger (Chrome DevTools, VS Code)
- Use with VS Code debugger configurations (see below)

#### `npm run start:ts`
Runs the TypeScript code directly without watch mode.
- Single execution without auto-restart
- Useful for one-time testing

### Production Scripts

#### `npm run build`
Compiles TypeScript to JavaScript in the `dist/` folder.
- Uses `tsc` (TypeScript compiler)
- Output configured in `tsconfig.json`

#### `npm run start`
Runs the compiled JavaScript from `dist/server.js`.
- Use after `npm run build`
- Production-ready execution

#### `npm test`
Placeholder for test execution (not yet implemented).

---

## 🐛 VS Code Debugging

The `.vscode/launch.json` file contains two debugger configurations:

### Configuration 1: Launch npm: dev:inspect
**Type**: Launch
- Launches the application with `npm run dev:inspect`
- Automatically starts the server with debugging enabled
- Opens integrated terminal for output
- **How to use**: Press F5 or go to Run and Debug panel → Select "Launch npm: dev:inspect" → Start Debugging

### Configuration 2: Attach to ts-node-dev
**Type**: Attach
- Attaches to an already running `dev:inspect` process
- Connects to port 9229
- Auto-restarts debugger when the server restarts
- **How to use**: First run `npm run dev:inspect` manually, then attach the debugger from VS Code

**Debugging Tips**:
- Set breakpoints by clicking left of line numbers
- Use Debug Console to evaluate expressions
- `skipFiles` configuration ignores Node.js internals for cleaner debugging

---

## 📁 Project Structure

```
src/
├── server.ts              # Application entry point
├── config/
│   └── database.ts        # TypeORM DataSource configuration
├── controllers/           # HTTP request handlers
├── entities/              # TypeORM entity models
├── middleware/            # Express middleware (auth, logging, security)
├── routes/                # API route definitions
├── services/              # Business logic layer
├── repositories/          # Database access layer
├── types/                 # TypeScript type definitions
└── utils/                 # Helper functions and utilities
```

---

## 🌐 API Endpoints

### Core API Information
- `GET /` - API information and available endpoints
- `GET /health` - Health check with system status
- `GET /api/docs` - Complete API documentation
- `GET /user-interface` - WebSocket user interface page

### API Endpoints by Resource

#### Users (Technical Users - Admin Functions)
- `GET /api/users` - List all active users
- `GET /api/users/search` - Advanced user search with filters
- `POST /api/users` - Create new technical user
- `POST /api/users/login` - User login with JWT
- `PATCH /api/users/:id/password` - Update password
- `POST /api/users/:id/reset-password` - Force password reset
- `POST /api/users/profile/logout` - Logout and blacklist JWT
- `POST /api/users/:id/block` - Block user temporarily
- `POST /api/users/:id/unblock` - Unblock user
- `DELETE /api/users/:id` - Delete user (soft delete)

#### Customers (End Customers)
- `GET /api/customers` - List all active customers
- `GET /api/customers/search` - Advanced customer search
- `GET /api/customers/profile` - Get customer profile
- `POST /api/customers` - Create new customer
- `POST /api/customers/login` - Customer login with JWT
- `PATCH /api/customers/password` - Update password
- `POST /api/customers/reset-password` - Force password reset
- `POST /api/customers/profile/logout` - Logout and blacklist JWT
- `POST /api/customers/:id/block` - Block customer
- `POST /api/customers/:id/unblock` - Unblock customer
- `DELETE /api/customers/profile` - Delete customer profile

#### Products & Inventory
- `GET /api/products` - List all active products with inventory
- `GET /api/products/search` - Advanced product search
- `GET /api/products/:productCode` - Get specific product details
- `POST /api/products` - Create new product
- `PATCH /api/products/:productCode` - Update product
- `PATCH /api/products/:productCode/inventory` - Update inventory quantity
- `DELETE /api/products/:productCode` - Delete product (soft delete)
- `POST /api/products/:productCode/restore` - Restore deleted product

#### Orders Management
- `POST /api/orders` - Create new order (cart)
- `GET /api/orders/:id` - Get order details with items
- `GET /api/orders/search` - Advanced order search
- `POST /api/orders/:id/items` - Add item to order
- `PUT /api/orders/:id/items/:itemId` - Update item quantity
- `DELETE /api/orders/:id/items/:itemId` - Remove item from order
- `POST /api/orders/:id/checkout` - Checkout order (validate & reserve inventory)
- `PATCH /api/orders/:id/process` - Process order (NEW → PROCESSING)
- `POST /api/orders/:id/ship` - Create shipment for order
- `PATCH /api/orders/:id/ship/sent` - Mark shipment as sent

#### Payments
- `POST /api/payments` - Initiate payment for reserved order
- `POST /api/payments/webhook` - Payment webhook from provider

#### Shipments
- `GET /api/shipments` - Get shipments with filtering
- `POST /api/shipments/webhook` - Shipment webhook from provider

---

✅ **Setup complete!** The project is ready for development.