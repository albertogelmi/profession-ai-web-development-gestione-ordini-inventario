import { Router } from "express";
import { OrderController } from "../controllers/OrderController";
import {
  authenticateToken,
  authenticateTokenCustomer,
  authenticateTokenUser,
} from "../middleware/auth";
import { corsMiddleware } from "../middleware/security";
import { domainRestriction } from "../middleware/domainRestriction";

/**
 * Factory per creare le routes degli ordini
 * @returns Router Express configurato
 */
export function createOrderRoutes(): Router {
  const router = Router();

  // Istanziazione controller
  const orderController = new OrderController();

  /**
   * @route POST /api/orders
   * @desc Create a new order (cart) for the authenticated customer
   * @access Public, JWT required (Customer)
   */
  router.post("/", authenticateTokenCustomer, orderController.createOrder);

  /**
   * @route GET /api/orders/search
   * @desc Advanced order search with multiple criteria
   * @access Public, JWT required (Customer or User)
   */
  router.get("/search", authenticateToken, orderController.searchOrders);

  /**
   * @route GET /api/orders/:id
   * @desc Get order details with all items
   * @access Public, JWT required (Customer or User)
   */
  router.get("/:id", authenticateToken, orderController.getOrder);

  /**
   * @route POST /api/orders/:id/items
   * @desc Add an item to the order
   * @access Public, JWT required (Customer)
   */
  router.post(
    "/:id/items",
    authenticateTokenCustomer,
    orderController.addItemToOrder
  );

  /**
   * @route PUT /api/orders/:id/items/:itemId
   * @desc Update an item quantity in the order
   * @access Public, JWT required (Customer)
   */
  router.put(
    "/:id/items/:itemId",
    authenticateTokenCustomer,
    orderController.updateOrderItem
  );

  /**
   * @route DELETE /api/orders/:id/items/:itemId
   * @desc Remove an item from the order
   * @access Public, JWT required (Customer)
   */
  router.delete(
    "/:id/items/:itemId",
    authenticateTokenCustomer,
    orderController.removeOrderItem
  );

  /**
   * @route POST /api/orders/:id/checkout
   * @desc Checkout the order (validate and reserve inventory)
   * @access Public, JWT required (Customer)
   */
  router.post(
    "/:id/checkout",
    authenticateTokenCustomer,
    orderController.checkoutOrder
  );

  /**
   * @route PATCH /api/orders/:id/process
   * @desc Take order in charge for processing (NEW -> PROCESSING)
   * @access Localhost only, JWT required (User)
   */
  router.patch(
    "/:id/process",
    corsMiddleware,
    domainRestriction,
    authenticateTokenUser,
    orderController.processOrder
  );

  /**
   * @route POST /api/orders/:id/ship
   * @desc Create shipment for an order (PROCESSING -> SHIPPING)
   * @access Localhost only, JWT required (User)
   */
  router.post(
    "/:id/ship",
    corsMiddleware,
    domainRestriction,
    authenticateTokenUser,
    orderController.createShipment
  );

  /**
   * @route PATCH /api/orders/:id/ship/sent
   * @desc Mark shipment as sent/picked up by carrier (SHIPPING -> SHIPPED)
   * @access Localhost only, JWT required (User)
   */
  router.patch(
    "/:id/ship/sent",
    corsMiddleware,
    domainRestriction,
    authenticateTokenUser,
    orderController.markShipmentSent
  );

  return router;
}

export default createOrderRoutes;
