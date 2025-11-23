import { OrderRepository } from "../repositories/OrderRepository";
import { ProductRepository } from "../repositories/ProductRepository";
import { ShipmentRepository } from "../repositories/ShipmentRepository";
import { OrderStatus, CustomerOrder } from "../entities/CustomerOrder";
import { TransactionManager } from "../utils/transactionManager";
import { errorEmitter } from "../utils/errorEmitter";
import { createError } from "../middleware/errorHandler";
import {
  CreateOrderServiceRequest,
  CreateOrderServiceResponse,
  AddItemToOrderServiceRequest,
  AddItemToOrderServiceResponse,
  UpdateOrderItemServiceRequest,
  UpdateOrderItemServiceResponse,
  RemoveOrderItemServiceRequest,
  GetOrderServiceRequest,
  GetOrderServiceResponse,
  CheckoutOrderServiceRequest,
  CheckoutOrderServiceResponse,
  UnavailableProductServiceData,
  ProcessOrderServiceRequest,
  ProcessOrderServiceResponse,
  CreateShipmentServiceRequest,
  CreateShipmentServiceResponse,
  MarkShipmentSentServiceRequest,
  MarkShipmentSentServiceResponse,
  SearchOrdersServiceRequest,
  SearchOrdersServiceResponse,
} from "../types/services";
import { SearchOrdersRepositoryRequest } from "../types/repositories";
import { ShipmentStatus } from "../entities/Shipment";

export class OrderService {
  private orderRepository: OrderRepository;
  private productRepository: ProductRepository;
  private shipmentRepository: ShipmentRepository;
  private transactionManager: TransactionManager;

  constructor() {
    this.orderRepository = new OrderRepository();
    this.productRepository = new ProductRepository();
    this.shipmentRepository = new ShipmentRepository();
    this.transactionManager = new TransactionManager();
  }

  /**
   * Create a new order or return existing active cart for a customer
   * @param request CreateOrderServiceRequest object containing customerId
   * @returns CreateOrderServiceResponse object with order details
   */
  async createOrder(
    request: CreateOrderServiceRequest
  ): Promise<CreateOrderServiceResponse> {
    try {
      // Use shared transaction manager for create order operation
      return await this.transactionManager.withTransaction(async (manager) => {
        // Check for existing cart
        let existingCart = await this.orderRepository.findCustomerCart(
          request.customerId,
          manager
        );

        if (existingCart) {
          if (existingCart.status === OrderStatus.RESERVED) {
            existingCart = await this.convertReservedOrderToCart(
              existingCart.id,
              manager
            );
          }

          return {
            new: false,
            orderId: existingCart.id,
            customerId: existingCart.customerId,
            status: existingCart.status,
            createdAt: existingCart.startDate,
            lastUpdated: existingCart.lastUpdate,
          };
        }

        // Create new cart
        const order = await this.orderRepository.createOrder(
          {
            customerId: request.customerId,
          },
          manager
        );

        return {
          new: true,
          orderId: order.id,
          customerId: order.customerId,
          status: order.status,
          createdAt: order.startDate,
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.createOrder",
      });
      throw error;
    }
  }

  /**
   * Add an item to an order, either by creating a new item or updating an existing one
   * @param request AddItemToOrderServiceRequest object containing orderId, customerId, productCode, and quantity
   * @returns AddItemToOrderServiceResponse object with details of the added or updated order item
   */
  async addItemToOrder(
    request: AddItemToOrderServiceRequest
  ): Promise<AddItemToOrderServiceResponse> {
    try {
      // Use shared transaction manager for add item operation
      return await this.transactionManager.withTransaction(async (manager) => {
        // First, verify the order exists and belongs to the customer
        const order = await this.orderRepository.findOrderById(
          {
            orderId: request.orderId,
            customerId: request.customerId,
          },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        // Check if order can be modified
        if (
          order.status !== OrderStatus.CART &&
          order.status !== OrderStatus.RESERVED
        ) {
          throw createError(
            "Cannot modify order: order must be in CART or RESERVED status",
            400
          );
        }

        // If order is RESERVED, convert it back to CART first
        if (order.status === OrderStatus.RESERVED) {
          await this.convertReservedOrderToCart(request.orderId, manager);
        }

        // Get the current version for the product
        const currentProductVersion =
          await this.productRepository.getCurrentVersion(
            request.productCode,
            manager
          );
        if (currentProductVersion === null) {
          throw createError("Product not found", 404);
        }

        // Check if item already exists in the order
        const existingItem = await this.orderRepository.findOrderItemByProduct(
          request.orderId,
          currentProductVersion.productMasterId,
          manager
        );

        let orderItem;
        if (existingItem) {
          // Update existing item quantity
          const newQuantity = existingItem.quantity + request.quantity;
          orderItem = await this.orderRepository.updateOrderItem(
            {
              itemId: existingItem.id,
              quantity: newQuantity,
              unitPrice: currentProductVersion.price, // Update price to current price
            },
            manager
          );

          if (!orderItem) {
            throw createError("Failed to update order item", 500);
          }
        } else {
          // Create new item
          orderItem = await this.orderRepository.createOrderItem(
            {
              orderId: request.orderId,
              productMasterId: currentProductVersion.productMasterId,
              productVersionId: currentProductVersion.id,
              unitPrice: currentProductVersion.price,
              quantity: request.quantity,
            },
            manager
          );
        }

        return {
          itemId: orderItem.id,
          productCode: orderItem.productMaster.productCode,
          productName: orderItem.productVersion.name,
          unitPrice: orderItem.unitPrice,
          quantity: orderItem.quantity,
          totalPrice: orderItem.unitPrice * orderItem.quantity,
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.addItemToOrder",
      });
      throw error;
    }
  }

  /**
   * Update an item in an order
   * @param request UpdateOrderItemServiceRequest object containing orderId, customerId, itemId, and quantity
   * @returns UpdateOrderItemServiceResponse object with details of the updated order item
   */
  async updateOrderItem(
    request: UpdateOrderItemServiceRequest
  ): Promise<UpdateOrderItemServiceResponse> {
    try {
      // Use shared transaction manager for update item operation
      return await this.transactionManager.withTransaction(async (manager) => {
        // First, verify the order exists and belongs to the customer
        const order = await this.orderRepository.findOrderById(
          {
            orderId: request.orderId,
            customerId: request.customerId,
          },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        // Check if order can be modified
        if (
          order.status !== OrderStatus.CART &&
          order.status !== OrderStatus.RESERVED
        ) {
          throw createError(
            "Cannot modify order: order must be in CART or RESERVED status",
            400
          );
        }

        // If order is RESERVED, convert it back to CART first
        if (order.status === OrderStatus.RESERVED) {
          await this.convertReservedOrderToCart(request.orderId, manager);
        }

        // Verify the item exists and belongs to the order
        const existingItem = await this.orderRepository.findOrderItem(
          {
            itemId: request.itemId,
            orderId: request.orderId,
          },
          manager
        );

        if (!existingItem) {
          throw createError("Order item not found", 404);
        }

        // Get the current version for the product
        const currentProductVersion =
          await this.productRepository.getCurrentVersion(
            existingItem.productMaster.productCode,
            manager
          );
        if (currentProductVersion === null) {
          throw createError("Product not found", 404);
        }

        // Update the item
        const updatedItem = await this.orderRepository.updateOrderItem(
          {
            itemId: request.itemId,
            quantity: request.quantity,
            unitPrice: currentProductVersion.price, // Update price to current price
          },
          manager
        );

        if (!updatedItem) {
          throw createError("Failed to update order item", 500);
        }

        return {
          itemId: updatedItem.id,
          productCode: updatedItem.productMaster.productCode,
          productName: updatedItem.productVersion.name,
          unitPrice: updatedItem.unitPrice,
          quantity: updatedItem.quantity,
          totalPrice: updatedItem.unitPrice * updatedItem.quantity,
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.updateOrderItem",
      });
      throw error;
    }
  }

  /**
   * Remove an item from an order
   * @param request RemoveOrderItemServiceRequest object containing orderId, customerId, and itemId
   * @returns void
   */
  async removeOrderItem(request: RemoveOrderItemServiceRequest): Promise<void> {
    try {
      // Use shared transaction manager for remove item operation
      return await this.transactionManager.withTransaction(async (manager) => {
        // First, verify the order exists and belongs to the customer
        const order = await this.orderRepository.findOrderById(
          {
            orderId: request.orderId,
            customerId: request.customerId,
          },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        // Check if order can be modified
        if (
          order.status !== OrderStatus.CART &&
          order.status !== OrderStatus.RESERVED
        ) {
          throw createError(
            "Cannot modify order: order must be in CART or RESERVED status",
            400
          );
        }

        // If order is RESERVED, convert it back to CART first
        if (order.status === OrderStatus.RESERVED) {
          await this.convertReservedOrderToCart(request.orderId, manager);
        }

        // Verify the item exists and belongs to the order
        const existingItem = await this.orderRepository.findOrderItem(
          {
            itemId: request.itemId,
            orderId: request.orderId,
          },
          manager
        );

        if (!existingItem) {
          throw createError("Order item not found", 404);
        }

        // Remove the item
        const deleted = await this.orderRepository.deleteOrderItem(
          {
            itemId: request.itemId,
            orderId: request.orderId,
          },
          manager
        );

        if (!deleted) {
          throw createError("Failed to remove order item", 500);
        }
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.removeOrderItem",
      });
      throw error;
    }
  }

  /**
   * Get order details along with its items for a specific customer
   * @param request GetOrderServiceRequest object containing orderId and customerId
   * @returns GetOrderServiceResponse object containing order details and items
   */
  async getOrder(
    request: GetOrderServiceRequest
  ): Promise<GetOrderServiceResponse> {
    try {
      // Use shared transaction manager for get order operation to ensure data consistency
      return await this.transactionManager.withTransaction(async (manager) => {
        if (request.role === "customer" && !request.customerId) {
          throw createError("Customer ID is required for customer role", 400);
        }
        const orderWithItems = await this.orderRepository.findOrderWithItems(
          {
            orderId: request.orderId,
            ...(request.customerId ? { customerId: request.customerId } : {}),
          },
          manager
        );

        if (!orderWithItems) {
          throw createError("Order not found", 404);
        }

        // Calculate totals
        const totalItems = orderWithItems.items.length;
        const totalQuantity = orderWithItems.items.reduce(
          (sum, item) => sum + item.quantity,
          0
        );
        const totalAmount = orderWithItems.items.reduce(
          (sum, item) => sum + item.totalPrice,
          0
        );

        // Prepare shipping address if available
        const shippingAddress =
          orderWithItems.shippingFirstName ||
          orderWithItems.shippingLastName ||
          orderWithItems.shippingAddressLine ||
          orderWithItems.shippingCity ||
          orderWithItems.shippingPostalCode ||
          orderWithItems.shippingProvince
            ? {
                firstName: orderWithItems.shippingFirstName || "",
                lastName: orderWithItems.shippingLastName || "",
                addressLine: orderWithItems.shippingAddressLine || "",
                city: orderWithItems.shippingCity || "",
                postalCode: orderWithItems.shippingPostalCode || "",
                province: orderWithItems.shippingProvince || "",
              }
            : undefined;

        return {
          orderId: orderWithItems.id,
          customerId: orderWithItems.customerId,
          customerName: `${orderWithItems.customerFirstName || ""} ${
            orderWithItems.customerLastName || ""
          }`.trim(),
          status: orderWithItems.status as OrderStatus,
          createdAt: orderWithItems.createdAt,
          lastUpdated: orderWithItems.lastUpdated,
          items: orderWithItems.items,
          summary: {
            totalItems,
            totalAmount,
            totalQuantity,
          },
          shippingAddress,
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.getOrder",
      });
      throw error;
    }
  }

  /**
   * Checkout an order by reserving inventory and updating order status
   * @param request CheckoutOrderServiceRequest object containing orderId, customerId, and shippingAddress
   * @returns CheckoutOrderServiceResponse object with details of the checked out order
   */
  async checkoutOrder(
    request: CheckoutOrderServiceRequest
  ): Promise<CheckoutOrderServiceResponse> {
    try {
      // Use shared transaction manager for checkout process
      return await this.transactionManager.withTransaction(async (manager) => {
        // First, verify the order exists and belongs to the customer
        const order = await this.orderRepository.findOrderById(
          {
            orderId: request.orderId,
            customerId: request.customerId,
          },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        // Verify the order is in CART status
        if (order.status !== OrderStatus.CART) {
          throw createError(
            "Cannot checkout order: order is not in CART status",
            400
          );
        }

        // Get all order items
        const orderItems = await this.orderRepository.getOrderItems(
          request.orderId,
          manager
        );

        if (orderItems.length === 0) {
          throw createError("Cannot checkout empty order", 400);
        }

        // Check inventory availability for all items
        const inventoryChecks = orderItems.map((item) => ({
          productCode: item.productMaster.productCode,
          requestedQuantity: item.quantity,
        }));

        const availabilityResults =
          await this.productRepository.checkInventoryAvailability(
            inventoryChecks,
            manager
          );

        // Identify unavailable products
        const unavailableProducts: UnavailableProductServiceData[] = [];
        for (const result of availabilityResults) {
          if (!result.sufficient) {
            unavailableProducts.push({
              productCode: result.productCode,
              availableToSell: result.availableToSell,
              requested:
                inventoryChecks.find(
                  (check) => check.productCode === result.productCode
                )?.requestedQuantity || 0,
            });
          }
        }

        // If any products are unavailable, return validation failure
        if (unavailableProducts.length > 0) {
          return {
            valid: false,
            unavailableProducts,
            order: {
              id: order.id,
              status: order.status,
              reservedAt: order.startDate, // Use startDate as placeholder
            },
          };
        }

        // All products are available, proceed with reservation
        const reservationRequests = orderItems.map((item) => ({
          productCode: item.productMaster.productCode,
          quantity: item.quantity,
          orderId: request.orderId,
        }));

        const reservationSuccess =
          await this.productRepository.reserveInventory(
            reservationRequests,
            manager
          );

        if (!reservationSuccess) {
          throw createError("Failed to reserve inventory", 500);
        }

        // Update order status to RESERVED and set shipping address
        const updatedOrder = await this.orderRepository.updateOrder(
          {
            orderId: request.orderId,
            status: OrderStatus.RESERVED,
            shippingFirstName: request.shippingAddress.firstName,
            shippingLastName: request.shippingAddress.lastName,
            shippingAddressLine: request.shippingAddress.addressLine,
            shippingCity: request.shippingAddress.city,
            shippingPostalCode: request.shippingAddress.postalCode,
            shippingProvince: request.shippingAddress.province,
          },
          manager
        );

        if (!updatedOrder) {
          throw createError("Failed to update order status", 500);
        }

        return {
          valid: true,
          unavailableProducts: [],
          order: {
            id: updatedOrder.id,
            status: updatedOrder.status,
            reservedAt: updatedOrder.lastUpdate,
          },
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.checkoutOrder",
      });
      throw error;
    }
  }

  // ========== HELPER METHODS ==========

  /**
   * Convert a RESERVED order back to CART status
   * This releases reserved inventory and clears shipping address
   * @param orderId The ID of the order to convert
   * @param manager Transaction manager instance
   * @returns void
   */
  private async convertReservedOrderToCart(
    orderId: number,
    manager: any
  ): Promise<CustomerOrder> {
    try {
      // Get all order items to release reserved inventory
      const orderItems = await this.orderRepository.getOrderItems(
        orderId,
        manager
      );

      // Release reserved inventory for each item
      for (const item of orderItems) {
        await this.productRepository.releaseReservedInventory(
          item.productMaster.productCode,
          orderId,
          item.quantity,
          manager
        );
      }

      // Update order status to CART and clear shipping address
      await this.orderRepository.updateOrder(
        {
          orderId: orderId,
          status: OrderStatus.CART,
          resetShippingAddress: true,
        },
        manager
      );

      // Return the updated order
      const order = await this.orderRepository.findOrderById(
        { orderId },
        manager
      );
      if (!order) {
        throw createError("Order not found after conversion", 500);
      }
      return order;
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.convertReservedOrderToCart",
      });
      throw error;
    }
  }

  /**
   * Validate if a customer owns a specific order
   * @param orderId The ID of the order to validate
   * @param customerId The ID of the customer to validate ownership against
   * @returns A boolean indicating whether the customer owns the order
   */
  async validateOrderOwnership(
    orderId: number,
    customerId: number
  ): Promise<boolean> {
    try {
      // Use shared transaction manager for validate order ownership operation
      return await this.transactionManager.withTransaction(async (manager) => {
        const order = await this.orderRepository.findOrderById(
          {
            orderId,
            customerId,
          },
          manager
        );

        return order !== null;
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.validateOrderOwnership",
      });
      throw error;
    }
  }

  /**
   * Process order from NEW to PROCESSING (take order in charge)
   * @param request ProcessOrderServiceRequest containing orderId and userId
   * @returns ProcessOrderServiceResponse with updated order details
   */
  async processOrder(
    request: ProcessOrderServiceRequest
  ): Promise<ProcessOrderServiceResponse> {
    try {
      return await this.transactionManager.withTransaction(async (manager) => {
        // Get order and verify it exists and is in NEW status
        const order = await this.orderRepository.findOrderById(
          { orderId: request.orderId },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        if (order.status !== OrderStatus.NEW) {
          throw createError(
            `Order must be in NEW status to process. Current status: ${order.status}`,
            400
          );
        }

        // Update order status to PROCESSING and set managedBy
        await this.orderRepository.updateOrder(
          {
            orderId: request.orderId,
            status: OrderStatus.PROCESSING,
            userId: request.userId,
          },
          manager
        );

        // Emit order.processing event to the specific technical user who took charge
        try {
          const { getWebSocketManager } = await import("../utils/websocketManager");
          const websocketManager = getWebSocketManager();
          
          // Get order details for the event
          const orderWithItems = await this.orderRepository.findOrderWithItems(
            { orderId: request.orderId },
            manager
          );
          
          if (orderWithItems) {
            const totalAmount = orderWithItems.items.reduce(
              (sum, item) => sum + item.totalPrice,
              0
            );

            const eventData = {
              type: "order.processing",
              timestamp: new Date().toISOString(),
              data: {
                orderId: order.id,
                customerId: order.customerId,
                customerName: `${orderWithItems.customerFirstName || ''} ${orderWithItems.customerLastName || ''}`.trim() || "Unknown Customer",
                totalAmount,
                managedBy: request.userId,
                statusChangedAt: new Date(),
              },
            };

            // Emit to the specific technical user who took charge
            websocketManager.emitToSpecificUser(request.userId, "order.processing", eventData);
          }
        } catch (wsError) {
          // Log WebSocket error but don't fail the order processing
          errorEmitter.emitBusinessError(wsError as Error, {
            path: "OrderService.processOrder.websocket",
          });
        }

        return {
          order: {
            id: order.id,
            status: OrderStatus.PROCESSING,
            managedBy: request.userId,
            lastUpdated: new Date(),
          },
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.processOrder",
      });
      throw error;
    }
  }

  /**
   * Create shipment for PROCESSING order (PROCESSING -> SHIPPING)
   * @param request CreateShipmentServiceRequest containing order and shipment details
   * @returns CreateShipmentServiceResponse with shipment and order details
   */
  async createShipment(
    request: CreateShipmentServiceRequest
  ): Promise<CreateShipmentServiceResponse> {
    try {
      return await this.transactionManager.withTransaction(async (manager) => {
        // Get order and verify it exists and is in PROCESSING status
        const order = await this.orderRepository.findOrderById(
          { orderId: request.orderId },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        if (order.status !== OrderStatus.PROCESSING) {
          throw createError(
            `Order must be in PROCESSING status to create shipment. Current status: ${order.status}`,
            400
          );
        }

        // TODO: Insert here call to external shipping API to create shipment and obtain tracking code

        // Generate tracking code
        // In a real system, this would come from the shipping carrier API
        const trackingCode = await this.shipmentRepository.generateTrackingCode(
          request.carrier
        );

        // Generate estimated delivery date (e.g., 5 days from now)
        // In a real system, this would come from the shipping carrier API
        const estimatedDelivery = new Date();
        estimatedDelivery.setDate(estimatedDelivery.getDate() + 5);

        // Create shipment
        const shipment = await this.shipmentRepository.createShipment(
          {
            orderId: request.orderId,
            carrier: request.carrier,
            trackingCode,
            createdBy: request.userId,
            estimatedDelivery,
          },
          manager
        );

        // Update order status to SHIPPING
        await this.orderRepository.updateOrderStatus(
          request.orderId,
          OrderStatus.SHIPPING,
          manager
        );

        return {
          shipment,
          order: {
            id: order.id,
            status: OrderStatus.SHIPPING,
            managedBy: request.userId,
          },
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.createShipment",
      });
      throw error;
    }
  }

  /**
   * Mark shipment as sent (SHIPPING -> SHIPPED)
   * @param request MarkShipmentSentServiceRequest containing order details
   * @returns MarkShipmentSentServiceResponse with updated shipment and order details
   */
  async markShipmentSent(
    request: MarkShipmentSentServiceRequest
  ): Promise<MarkShipmentSentServiceResponse> {
    try {
      return await this.transactionManager.withTransaction(async (manager) => {
        // Get order and verify it exists and is in SHIPPING status
        const order = await this.orderRepository.findOrderById(
          { orderId: request.orderId },
          manager
        );

        if (!order) {
          throw createError("Order not found", 404);
        }

        if (order.status !== OrderStatus.SHIPPING) {
          throw createError(
            `Order must be in SHIPPING status to mark as sent. Current status: ${order.status}`,
            400
          );
        }

        // Find shipment for this order
        const shipment = await this.shipmentRepository.findShipmentByOrderId(
          request.orderId,
          manager
        );

        if (!shipment) {
          throw createError("No shipment found for this order", 404);
        }

        // Update shipment status to PICKED_UP and set shipping date
        const updatedShipment = await this.shipmentRepository.updateShipment(
          {
            shipmentId: shipment.id,
            status: ShipmentStatus.PICKED_UP,
            shipmentDate: request.actualShippingDate || new Date(),
            updatedBy: request.userId,
          },
          manager
        );

        if (!updatedShipment) {
          throw createError("Failed to update shipment", 500);
        }

        // Update order status to SHIPPED
        await this.orderRepository.updateOrderStatus(
          request.orderId,
          OrderStatus.SHIPPED,
          manager
        );

        // Update inventory (decrement available_quantity and reserved_quantity)
        // Get all order items to update inventory
        const orderItems = await this.orderRepository.findOrderItems(
          request.orderId,
          manager
        );

        // Update inventory for each product in the order
        for (const item of orderItems) {
          await this.productRepository.updateInventoryAfterShipment(
            {
              productMasterId: item.productMasterId,
              quantity: item.quantity,
            },
            manager
          );
        }

        // Emit order.sent event to the technical user who managed the order
        try {
          const { getWebSocketManager } = await import("../utils/websocketManager");
          const websocketManager = getWebSocketManager();
          
          // Get order details for the event
          const orderWithItems = await this.orderRepository.findOrderWithItems(
            { orderId: request.orderId },
            manager
          );
          
          if (orderWithItems && order.userId) {
            const totalAmount = orderWithItems.items.reduce(
              (sum, item) => sum + item.totalPrice,
              0
            );

            const eventData = {
              type: "order.sent",
              timestamp: new Date().toISOString(),
              data: {
                orderId: order.id,
                customerId: order.customerId,
                customerName: `${orderWithItems.customerFirstName || ''} ${orderWithItems.customerLastName || ''}`.trim() || "Unknown Customer",
                totalAmount,
                managedBy: order.userId,
                carrier: updatedShipment.carrier,
                trackingCode: updatedShipment.trackingCode,
                shipmentDate: updatedShipment.shipmentDate,
                estimatedDelivery: updatedShipment.estimatedDelivery,
                statusChangedAt: new Date(),
              },
            };

            // Emit to the specific technical user who managed the order
            websocketManager.emitToSpecificUser(order.userId, "order.sent", eventData);
          }
        } catch (wsError) {
          // Log WebSocket error but don't fail the shipment processing
          errorEmitter.emitBusinessError(wsError as Error, {
            path: "OrderService.markShipmentSent.websocket",
          });
        }

        return {
          shipment: updatedShipment,
          order: {
            id: order.id,
            status: OrderStatus.SHIPPED,
            managedBy: request.userId,
          },
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.markShipmentSent",
      });
      throw error;
    }
  }

  /**
   * Check user role and permissions for accessing order data
   * @param userRole The role of the authenticated user
   * @param userId The authenticated user's ID
   * @param customerId The customer ID to validate against user ID
   */
  async checkUserRole(userRole: string, userId: string, customerId?: string) {
    if (userRole === "customer") {
      if (customerId && parseInt(customerId, 10) !== parseInt(userId, 10)) {
        throw createError(
          "Unauthorized access: customer ID does not match user ID",
          403
        );
      }
    }
  }

  /**
   * Ricerca avanzata ordini con filtri multipli
   * @param request - Parametri di ricerca
   * @returns Lista paginata di ordini
   */
  async searchOrders(
    request: SearchOrdersServiceRequest
  ): Promise<SearchOrdersServiceResponse> {
    try {
      return await this.transactionManager.withTransaction(async (manager) => {
        // Preparazione parametri repository
        const repositoryRequest: SearchOrdersRepositoryRequest = {
          searchTerm: request.searchTerm,
          customerId: request.customerId,
          status: request.status,
          startDate: request.startDate,
          endDate: request.endDate,
          minAmount: request.minAmount,
          maxAmount: request.maxAmount,
          limit: request.limit,
          offset: (request.page - 1) * request.limit,
        };

        // Esecuzione ricerca
        const { orders, total } = await this.orderRepository.searchOrders(
          repositoryRequest,
          manager
        );

        // Trasformazione dati in formato GetOrderServiceResponse
        const items = orders.map((order) => {
          const totalItems = order.items.length;
          const totalQuantity = order.items.reduce(
            (sum, item) => sum + item.quantity,
            0
          );
          const totalAmount = order.items.reduce(
            (sum, item) => sum + item.totalPrice,
            0
          );

          const shippingAddress = order.shippingAddressLine
            ? {
                firstName: order.shippingFirstName || "",
                lastName: order.shippingLastName || "",
                addressLine: order.shippingAddressLine,
                city: order.shippingCity || "",
                postalCode: order.shippingPostalCode || "",
                province: order.shippingProvince || "",
              }
            : undefined;

          return {
            orderId: order.id,
            customerId: order.customerId,
            customerName: `${order.customerFirstName || ""} ${
              order.customerLastName || ""
            }`.trim(),
            status: order.status as OrderStatus,
            totalAmount,
            totalItems,
            totalQuantity,
            createdAt: order.createdAt,
            lastUpdated: order.lastUpdated,
            items: order.items,
            summary: {
              totalItems,
              totalAmount,
              totalQuantity,
            },
            shippingAddress,
          } as GetOrderServiceResponse;
        });

        // Calcolo paginazione
        const totalPages = Math.ceil(total / request.limit);

        return {
          items,
          total,
          page: request.page,
          totalPages,
          hasNextPage: request.page < totalPages,
          hasPreviousPage: request.page > 1,
        };
      });
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: "OrderService.searchOrders",
      });
      throw error;
    }
  }
}
