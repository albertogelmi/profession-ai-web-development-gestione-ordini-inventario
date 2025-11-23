import { Response } from "express";
import { OrderService } from "../services/OrderService";
import { asyncHandler, createError } from "../middleware/errorHandler";
import {
  CreateOrderRequest,
  CreateOrderResponse,
  AddItemToOrderRequest,
  AddItemToOrderRequestBody,
  AddItemToOrderResponse,
  UpdateOrderItemRequest,
  UpdateOrderItemRequestBody,
  UpdateOrderItemResponse,
  RemoveOrderItemRequest,
  RemoveOrderItemResponse,
  GetOrderRequest,
  GetOrderResponse,
  CheckoutOrderRequest,
  CheckoutOrderRequestBody,
  CheckoutOrderResponse,
  ProcessOrderRequest,
  ProcessOrderResponse,
  CreateShipmentRequest,
  CreateShipmentResponse,
  MarkShipmentSentRequest,
  MarkShipmentSentResponse,
  SearchOrdersRequest,
  SearchOrdersQuery,
  SearchOrdersResponse,
  createApiResponse,
} from "../types/api";
import { SearchOrdersServiceRequest } from "../types/services";

export class OrderController {
  private orderService: OrderService;

  constructor() {
    this.orderService = new OrderService();
  }

  /**
   * POST /api/orders
   * Create a new order (cart) for the authenticated customer
   */
  createOrder = asyncHandler(
    async (
      req: CreateOrderRequest,
      res: Response<CreateOrderResponse>
    ): Promise<void> => {
      const customerId = req.user?.userId;
      if (!customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderData = await this.orderService.createOrder({
        customerId: parseInt(customerId),
      });

      if (orderData.new) {
        res.status(201).json(
          createApiResponse(true, "Order created successfully", {
            orderId: orderData.orderId,
            customerId: orderData.customerId,
            status: orderData.status,
            createdAt: orderData.createdAt,
          })
        );
      } else {
        res.status(200).json(
          createApiResponse(true, "Existing active cart retrieved", {
            orderId: orderData.orderId,
            customerId: orderData.customerId,
            status: orderData.status,
            createdAt: orderData.createdAt,
            lastUpdated: orderData.lastUpdated,
          })
        );
      }
    }
  );

  /**
   * POST /api/orders/:id/items
   * Add an item to the order
   */
  addItemToOrder = asyncHandler(
    async (
      req: AddItemToOrderRequest,
      res: Response<AddItemToOrderResponse>
    ): Promise<void> => {
      const customerId = req.user?.userId;
      if (!customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Invalid order ID", 400);
      }

      const requestBody: AddItemToOrderRequestBody = req.body;

      // Validate input
      this.validateAddItemRequest(requestBody);

      const itemData = await this.orderService.addItemToOrder({
        orderId,
        customerId: parseInt(customerId),
        productCode: requestBody.productCode,
        quantity: requestBody.quantity,
      });

      // Get updated order summary
      const orderData = await this.orderService.getOrder({
        orderId,
        role: "customer",
        customerId: parseInt(customerId),
      });

      const responseData = {
        item: {
          id: itemData.itemId,
          productCode: itemData.productCode,
          productName: itemData.productName,
          unitPrice: itemData.unitPrice,
          quantity: itemData.quantity,
          totalPrice: itemData.totalPrice,
        },
        summary: orderData.summary,
      };

      res
        .status(201)
        .json(
          createApiResponse(
            true,
            "Item added to order successfully",
            responseData
          )
        );
    }
  );

  /**
   * PUT /api/orders/:id/items/:itemId
   * Update an item quantity in the order
   */
  updateOrderItem = asyncHandler(
    async (
      req: UpdateOrderItemRequest,
      res: Response<UpdateOrderItemResponse>
    ): Promise<void> => {
      const customerId = req.user?.userId;
      if (!customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      const itemId = parseInt(req.params.itemId);

      if (isNaN(orderId)) {
        throw createError("Invalid order ID", 400);
      }

      if (isNaN(itemId)) {
        throw createError("Invalid item ID", 400);
      }

      const requestBody: UpdateOrderItemRequestBody = req.body;

      // Validate input
      this.validateUpdateItemRequest(requestBody);

      const updatedItemData = await this.orderService.updateOrderItem({
        orderId,
        customerId: parseInt(customerId),
        itemId,
        quantity: requestBody.quantity,
      });

      // Get updated order summary
      const orderData = await this.orderService.getOrder({
        orderId,
        role: "customer",
        customerId: parseInt(customerId),
      });

      const responseData = {
        item: {
          id: updatedItemData.itemId,
          productCode: updatedItemData.productCode,
          productName: updatedItemData.productName,
          unitPrice: updatedItemData.unitPrice,
          quantity: updatedItemData.quantity,
          totalPrice: updatedItemData.totalPrice,
        },
        summary: orderData.summary,
      };

      res
        .status(200)
        .json(
          createApiResponse(
            true,
            "Order item updated successfully",
            responseData
          )
        );
    }
  );

  /**
   * DELETE /api/orders/:id/items/:itemId
   * Remove an item from the order
   */
  removeOrderItem = asyncHandler(
    async (
      req: RemoveOrderItemRequest,
      res: Response<RemoveOrderItemResponse>
    ): Promise<void> => {
      const customerId = req.user?.userId;
      if (!customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      const itemId = parseInt(req.params.itemId);

      if (isNaN(orderId)) {
        throw createError("Invalid order ID", 400);
      }

      if (isNaN(itemId)) {
        throw createError("Invalid item ID", 400);
      }

      await this.orderService.removeOrderItem({
        orderId,
        customerId: parseInt(customerId),
        itemId,
      });

      // Get updated order summary
      const orderData = await this.orderService.getOrder({
        orderId,
        role: "customer",
        customerId: parseInt(customerId),
      });

      const responseData = {
        removedItemId: itemId,
        summary: orderData.summary,
      };

      res
        .status(200)
        .json(
          createApiResponse(
            true,
            "Order item removed successfully",
            responseData
          )
        );
    }
  );

  /**
   * GET /api/orders/:id
   * Get order details with all items
   */
  getOrder = asyncHandler(
    async (
      req: GetOrderRequest,
      res: Response<GetOrderResponse>
    ): Promise<void> => {
      const role = req.user?.role;
      const customerId = req.user?.userId;
      if (!role) {
        throw createError("Authentication required", 401);
      }
      if (role === "customer" && !customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Invalid order ID", 400);
      }

      const orderData = await this.orderService.getOrder({
        orderId,
        role,
        customerId: customerId ? parseInt(customerId) : undefined,
      });

      res
        .status(200)
        .json(
          createApiResponse(true, "Order retrieved successfully", orderData)
        );
    }
  );

  /**
   * POST /api/orders/:id/checkout
   * Checkout the order (validate and reserve inventory)
   */
  checkoutOrder = asyncHandler(
    async (
      req: CheckoutOrderRequest,
      res: Response<CheckoutOrderResponse>
    ): Promise<void> => {
      const customerId = req.user?.userId;
      if (!customerId) {
        throw createError("Customer authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Invalid order ID", 400);
      }

      const requestBody: CheckoutOrderRequestBody = req.body;

      // Validate input
      this.validateCheckoutRequest(requestBody);

      const checkoutResult = await this.orderService.checkoutOrder({
        orderId,
        customerId: parseInt(customerId),
        shippingAddress: requestBody.shippingAddress,
      });

      const statusCode = checkoutResult.valid ? 200 : 409; // 409 Conflict for unavailable products
      const message = checkoutResult.valid
        ? "Order checked out successfully"
        : "Some products are not available in sufficient quantity";

      res
        .status(statusCode)
        .json(createApiResponse(checkoutResult.valid, message, checkoutResult));
    }
  );

  /**
   * PATCH /api/orders/:id/process
   * Take order in charge for processing (NEW -> PROCESSING)
   * Only accessible by technical users from localhost
   */
  processOrder = asyncHandler(
    async (
      req: ProcessOrderRequest,
      res: Response<ProcessOrderResponse>
    ): Promise<void> => {
      const userId = req.user?.userId;
      if (!userId) {
        throw createError("User authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Valid order ID required", 400);
      }

      const result = await this.orderService.processOrder({
        orderId,
        userId,
      });

      res
        .status(200)
        .json(createApiResponse(true, "Order processed successfully", result));
    }
  );

  /**
   * POST /api/orders/:id/ship
   * Create shipment for PROCESSING order (PROCESSING -> SHIPPING)
   * Only accessible by technical users from localhost
   */
  createShipment = asyncHandler(
    async (
      req: CreateShipmentRequest,
      res: Response<CreateShipmentResponse>
    ): Promise<void> => {
      const userId = req.user?.userId;
      if (!userId) {
        throw createError("User authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Valid order ID required", 400);
      }

      const { carrier } = req.body;

      if (!carrier || carrier.trim().length < 2) {
        throw createError(
          "Carrier name is required and must be at least 2 characters",
          400
        );
      }

      const shipmentData = await this.orderService.createShipment({
        orderId,
        carrier: carrier.toUpperCase().trim(),
        userId,
      });

      res
        .status(201)
        .json(
          createApiResponse(true, "Shipment created successfully", shipmentData)
        );
    }
  );

  /**
   * PATCH /api/orders/:id/ship/sent
   * Mark shipment as sent (SHIPPING -> SHIPPED)
   * Only accessible by technical users from localhost
   */
  markShipmentSent = asyncHandler(
    async (
      req: MarkShipmentSentRequest,
      res: Response<MarkShipmentSentResponse>
    ): Promise<void> => {
      const userId = req.user?.userId;
      if (!userId) {
        throw createError("User authentication required", 401);
      }

      const orderId = parseInt(req.params.id);
      if (isNaN(orderId)) {
        throw createError("Valid order ID required", 400);
      }

      const { actualShippingDate } = req.body;

      const result = await this.orderService.markShipmentSent({
        orderId,
        userId,
        actualShippingDate,
      });

      res
        .status(200)
        .json(
          createApiResponse(
            true,
            "Shipment marked as sent successfully",
            result
          )
        );
    }
  );

  // ========== VALIDATION METHODS ==========

  private validateAddItemRequest(request: AddItemToOrderRequestBody): void {
    if (!request.productCode || request.productCode.trim().length === 0) {
      throw createError("Product code is required", 400);
    }

    if (!request.quantity || request.quantity <= 0) {
      throw createError("Quantity must be a positive number", 400);
    }

    if (!Number.isInteger(request.quantity)) {
      throw createError("Quantity must be a whole number", 400);
    }

    // Trim productCode
    request.productCode = request.productCode.toUpperCase().trim();
  }

  private validateUpdateItemRequest(request: UpdateOrderItemRequestBody): void {
    if (!request.quantity || request.quantity <= 0) {
      throw createError("Quantity must be a positive number", 400);
    }

    if (!Number.isInteger(request.quantity)) {
      throw createError("Quantity must be a whole number", 400);
    }
  }

  private validateCheckoutRequest(request: CheckoutOrderRequestBody): void {
    if (!request.shippingAddress) {
      throw createError("Shipping address is required", 400);
    }

    const { shippingAddress } = request;

    if (
      !shippingAddress.firstName ||
      shippingAddress.firstName.trim().length < 2
    ) {
      throw createError("First name must be at least 2 characters long", 400);
    }

    if (
      !shippingAddress.lastName ||
      shippingAddress.lastName.trim().length < 2
    ) {
      throw createError("Last name must be at least 2 characters long", 400);
    }

    if (
      !shippingAddress.addressLine ||
      shippingAddress.addressLine.trim().length < 5
    ) {
      throw createError("Address line must be at least 5 characters long", 400);
    }

    if (!shippingAddress.city || shippingAddress.city.trim().length < 2) {
      throw createError("City must be at least 2 characters long", 400);
    }

    if (
      !shippingAddress.postalCode ||
      shippingAddress.postalCode.trim().length < 5
    ) {
      throw createError("Postal code must be at least 5 characters long", 400);
    }

    if (
      !shippingAddress.province ||
      shippingAddress.province.trim().length < 2
    ) {
      throw createError("Province must be at least 2 characters long", 400);
    }

    // Trim all string fields
    shippingAddress.firstName = shippingAddress.firstName.trim();
    shippingAddress.lastName = shippingAddress.lastName.trim();
    shippingAddress.addressLine = shippingAddress.addressLine.trim();
    shippingAddress.city = shippingAddress.city.trim();
    shippingAddress.postalCode = shippingAddress.postalCode.trim();
    shippingAddress.province = shippingAddress.province.trim();
  }

  /**
   * GET /api/orders/search
   * Advanced order search with multiple criteria
   */
  searchOrders = asyncHandler(
    async (
      req: SearchOrdersRequest,
      res: Response<SearchOrdersResponse>
    ): Promise<void> => {
      const {
        searchTerm,
        customerId,
        status,
        startDate,
        endDate,
        minAmount,
        maxAmount,
        page = "1",
        limit = "50",
      }: SearchOrdersQuery = req.query;

      const userId = req.user?.userId;
      const userRole = req.user?.role;

      if (!userId || !userRole) {
        throw createError("Authentication required", 401);
      }

      // Parse and validate pagination parameters
      const pageNum = page ? parseInt(page) : 1;
      const limitNum = limit ? parseInt(limit) : 50;

      // Parse and validate other numeric parameters
      let minAmountNum: number | undefined;
      if (minAmount) {
        minAmountNum = parseFloat(minAmount);
        if (isNaN(minAmountNum) || minAmountNum < 0) {
          throw createError("minAmount must be a valid positive number", 400);
        }
      }

      let maxAmountNum: number | undefined;
      if (maxAmount) {
        maxAmountNum = parseFloat(maxAmount);
        if (isNaN(maxAmountNum) || maxAmountNum < 0) {
          throw createError("maxAmount must be a valid positive number", 400);
        }
      }

      // Parse dates
      let startDateObj: Date | undefined;
      if (startDate) {
        startDateObj = new Date(startDate);
        if (isNaN(startDateObj.getTime())) {
          throw createError("startDate must be a valid date", 400);
        }
      }

      let endDateObj: Date | undefined;
      if (endDate) {
        endDateObj = new Date(endDate);
        if (isNaN(endDateObj.getTime())) {
          throw createError("endDate must be a valid date", 400);
        }
      }

      // Validate date range
      if (startDateObj && endDateObj && startDateObj > endDateObj) {
        throw createError("startDate must be before endDate", 400);
      }

      // Validate amount range
      if (minAmountNum && maxAmountNum && minAmountNum > maxAmountNum) {
        throw createError("minAmount must be less than maxAmount", 400);
      }

      // Check user role and permissions
      await this.orderService.checkUserRole(userRole, userId, customerId);

      const searchRequest: SearchOrdersServiceRequest = {
        searchTerm: searchTerm?.trim(),
        customerId:
          userRole === "customer"
            ? parseInt(userId, 10)
            : customerId
            ? parseInt(customerId.toString(), 10)
            : undefined,
        status: status?.trim(),
        startDate: startDateObj,
        endDate: endDateObj,
        minAmount: minAmountNum,
        maxAmount: maxAmountNum,
        page: pageNum,
        limit: Math.min(limitNum, 100), // Max 100
      };

      const searchResponseData = await this.orderService.searchOrders(
        searchRequest
      );

      res.json(
        createApiResponse(
          true,
          "Orders retrieved successfully",
          searchResponseData
        )
      );
    }
  );
}
