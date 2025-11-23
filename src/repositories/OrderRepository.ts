import { Repository, EntityManager } from "typeorm";
import { AppDataSource } from "../config/database";
import { CustomerOrder, OrderStatus } from "../entities/CustomerOrder";
import { OrderItem } from "../entities/OrderItem";
import { errorEmitter } from "../utils/errorEmitter";
import { createError } from "../middleware/errorHandler";
import {
  CreateOrderRepositoryRequest,
  UpdateOrderRepositoryRequest,
  FindOrderRepositoryRequest,
  CreateOrderItemRepositoryRequest,
  UpdateOrderItemRepositoryRequest,
  DeleteOrderItemRepositoryRequest,
  FindOrderItemRepositoryRequest,
  OrderWithItemsData,
  OrderItemData,
  SearchOrdersRepositoryRequest,
} from "../types/repositories";

export class OrderRepository {
  private orderRepository: Repository<CustomerOrder>;
  private orderItemRepository: Repository<OrderItem>;

  constructor() {
    this.orderRepository = AppDataSource.getRepository(CustomerOrder);
    this.orderItemRepository = AppDataSource.getRepository(OrderItem);
  }

  // ========== ORDER OPERATIONS ==========

  /**
   * Create a new order for a customer
   * @param request CreateOrderRepositoryRequest object containing customerId
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the created CustomerOrder entity
   */
  async createOrder(
    request: CreateOrderRepositoryRequest,
    manager?: EntityManager
  ): Promise<CustomerOrder> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      const order = repo.create({
        customerId: request.customerId,
        status: OrderStatus.CART,
        startDate: new Date(),
        lastUpdate: new Date(),
      });

      return await repo.save(order);
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.createOrder",
      });
      throw error;
    }
  }

  /**
   * Find an order by its ID and customer ID
   * @param request FindOrderRepositoryRequest object containing orderId and customerId
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the found CustomerOrder entity or null if not found
   */
  async findOrderById(
    request: FindOrderRepositoryRequest,
    manager?: EntityManager
  ): Promise<CustomerOrder | null> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;
      const queryBuilder = repo.createQueryBuilder("order");

      queryBuilder.where("order.id = :orderId", { orderId: request.orderId });
      if (request.customerId !== undefined) {
        queryBuilder.andWhere("order.customerId = :customerId", {
          customerId: request.customerId,
        });
      }

      return await queryBuilder.getOne();
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderById",
      });
      throw error;
    }
  }

  /**
   * Find an order by its transaction ID (and optionally order ID)
   * @param transactionId The transaction ID associated with the order
   * @param orderId Optional order ID to further narrow down the search
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the found CustomerOrder entity or null if not found
   */
  async findOrderByTransactionId(
    transactionId: string,
    orderId?: number,
    manager?: EntityManager
  ): Promise<CustomerOrder | null> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;
      const queryBuilder = repo.createQueryBuilder("order");

      queryBuilder.where("order.transactionId = :transactionId", {
        transactionId,
      });
      if (orderId !== undefined) {
        queryBuilder.andWhere("order.id = :orderId", { orderId });
      }

      return await queryBuilder.getOne();
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderByTransactionId",
      });
      throw error;
    }
  }

  /**
   * Find an order with its items by order ID and customer ID
   * @param request FindOrderRepositoryRequest object containing orderId and customerId
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to OrderWithItemsData or null if not found
   */
  async findOrderWithItems(
    request: FindOrderRepositoryRequest,
    manager?: EntityManager
  ): Promise<OrderWithItemsData | null> {
    try {
      // Get the order with customer data
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      const orderWithCustomer = await repo
        .createQueryBuilder("order")
        .leftJoinAndSelect("order.customer", "customer")
        .where("order.id = :orderId", { orderId: request.orderId })
        .andWhere(
          request.customerId !== undefined
            ? "order.customerId = :customerId"
            : "1=1",
          request.customerId !== undefined
            ? { customerId: request.customerId }
            : {}
        )
        .getOne();

      if (!orderWithCustomer) {
        return null;
      }

      // Then get the order items
      const orderItems = await this.getOrderItems(
        orderWithCustomer.id,
        manager
      );

      const items: OrderItemData[] = orderItems.map((item: OrderItem) => ({
        id: item.id,
        productCode: item.productMaster.productCode,
        productName: item.productVersion.name,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        totalPrice: item.unitPrice * item.quantity,
      }));

      return {
        id: orderWithCustomer.id,
        customerId: orderWithCustomer.customerId,
        customerFirstName: orderWithCustomer.customer.firstName,
        customerLastName: orderWithCustomer.customer.lastName,
        status: orderWithCustomer.status,
        createdAt: orderWithCustomer.startDate,
        lastUpdated: orderWithCustomer.lastUpdate,
        shippingFirstName: orderWithCustomer.shippingFirstName,
        shippingLastName: orderWithCustomer.shippingLastName,
        shippingAddressLine: orderWithCustomer.addressLine,
        shippingCity: orderWithCustomer.city,
        shippingPostalCode: orderWithCustomer.postalCode,
        shippingProvince: orderWithCustomer.province,
        items,
      };
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderWithItems",
      });
      throw error;
    }
  }

  /**
   * Update an existing order with new details
   * @param request UpdateOrderRepositoryRequest object containing orderId and fields to update
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the updated CustomerOrder entity or null if not found
   */
  async updateOrder(
    request: UpdateOrderRepositoryRequest,
    manager?: EntityManager
  ): Promise<CustomerOrder | null> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      const order = await repo.findOne({
        where: { id: request.orderId },
      });

      if (!order) {
        throw createError("Order not found", 404);
      }

      if (request.status) {
        order.status = request.status as OrderStatus;
      }

      // Update shipping fields
      if (request.resetShippingAddress) {
        order.shippingFirstName = null;
        order.shippingLastName = null;
        order.addressLine = null;
        order.city = null;
        order.postalCode = null;
        order.province = null;
      } else {
        if (request.shippingFirstName !== undefined) {
          order.shippingFirstName = request.shippingFirstName;
        }
        if (request.shippingLastName !== undefined) {
          order.shippingLastName = request.shippingLastName;
        }
        if (request.shippingAddressLine !== undefined) {
          order.addressLine = request.shippingAddressLine;
        }
        if (request.shippingCity !== undefined) {
          order.city = request.shippingCity;
        }
        if (request.shippingPostalCode !== undefined) {
          order.postalCode = request.shippingPostalCode;
        }
        if (request.shippingProvince !== undefined) {
          order.province = request.shippingProvince;
        }
      }

      if (request.userId !== undefined) {
        order.userId = request.userId;
      }

      order.lastUpdate = new Date();

      return await repo.save(order);
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.updateOrder",
      });
      throw error;
    }
  }

  // ========== ORDER ITEM OPERATIONS ==========

  /**
   * Create a new order item
   * @param request CreateOrderItemRepositoryRequest object containing order item details
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the created OrderItem entity
   */
  async createOrderItem(
    request: CreateOrderItemRepositoryRequest,
    manager?: EntityManager
  ): Promise<OrderItem> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      const orderItem = repo.create({
        ...request,
      });

      const savedItem = await repo.save(orderItem);

      // Aggiorna timestamp dell'ordine
      await this.updateOrderTimestamp(request.orderId, manager);

      // Ricarica con le relazioni
      return (await repo.findOne({
        where: { id: savedItem.id },
        relations: ["productMaster", "productVersion"],
      })) as OrderItem;
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.createOrderItem",
      });
      throw error;
    }
  }

  /**
   * Find an order item by its ID and order ID
   * @param request FindOrderItemRepositoryRequest object containing itemId and orderId
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to an OrderItem or null if not found
   */
  async findOrderItem(
    request: FindOrderItemRepositoryRequest,
    manager?: EntityManager
  ): Promise<OrderItem | null> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      return await repo.findOne({
        where: {
          id: request.itemId,
          orderId: request.orderId,
        },
        relations: ["productMaster", "productVersion"],
      });
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderItem",
      });
      throw error;
    }
  }

  /**
   * Find an order item by product master ID within an order
   * @param orderId The ID of the order
   * @param productMasterId The ID of the product master
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the found OrderItem entity or null if not found
   */
  async findOrderItemByProduct(
    orderId: number,
    productMasterId: number,
    manager?: EntityManager
  ): Promise<OrderItem | null> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      return await repo.findOne({
        where: {
          orderId,
          productMasterId,
        },
        relations: ["productMaster", "productVersion"],
      });
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderItemByProduct",
      });
      throw error;
    }
  }

  /**
   * Update an existing order item
   * @param request UpdateOrderItemRepositoryRequest object containing itemId and fields to update
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the updated OrderItem entity or null if not found
   */
  async updateOrderItem(
    request: UpdateOrderItemRepositoryRequest,
    manager?: EntityManager
  ): Promise<OrderItem | null> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      const orderItem = await repo.findOne({
        where: { id: request.itemId },
      });

      if (!orderItem) {
        return null;
      }

      orderItem.quantity = request.quantity;

      if (request.unitPrice !== undefined) {
        orderItem.unitPrice = request.unitPrice;
      }

      await repo.save(orderItem);

      // Aggiorna timestamp dell'ordine
      await this.updateOrderTimestamp(orderItem.orderId, manager);

      // Ricarica con le relazioni
      return await repo.findOne({
        where: { id: request.itemId },
        relations: ["productMaster", "productVersion"],
      });
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.updateOrderItem",
      });
      throw error;
    }
  }

  /**
   * Delete an order item
   * @param request DeleteOrderItemRepositoryRequest object containing itemId and orderId
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to a boolean indicating success of the deletion
   */
  async deleteOrderItem(
    request: DeleteOrderItemRepositoryRequest,
    manager?: EntityManager
  ): Promise<boolean> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      const result = await repo.delete({
        id: request.itemId,
        orderId: request.orderId,
      });

      const success = (result.affected ?? 0) > 0;

      // Aggiorna timestamp dell'ordine se la cancellazione è avvenuta con successo
      if (success) {
        await this.updateOrderTimestamp(request.orderId, manager);
      }

      return success;
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.deleteOrderItem",
      });
      throw error;
    }
  }

  /**
   * Get all order items for a specific order
   * @param orderId The ID of the order
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to an array of OrderItem entities
   */
  async getOrderItems(
    orderId: number,
    manager?: EntityManager
  ): Promise<OrderItem[]> {
    try {
      const repo = manager
        ? manager.getRepository(OrderItem)
        : this.orderItemRepository;

      return await repo.find({
        where: { orderId },
        relations: ["productMaster", "productVersion"],
      });
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.getOrderItems",
      });
      throw error;
    }
  }

  // ========== HELPER METHODS ==========

  /**
   * Update the last_update timestamp of an order
   * @param orderId The ID of the order to update
   * @param manager Optional EntityManager for transaction support
   */
  private async updateOrderTimestamp(
    orderId: number,
    manager?: EntityManager
  ): Promise<void> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;
      await repo.update({ id: orderId }, { lastUpdate: new Date() });
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.updateOrderTimestamp",
      });
      throw error;
    }
  }

  /**
   * Find orders by customer ID and status, with an optional limit on the number of results
   * @param customerId The ID of the customer
   * @param status The status of the orders to find
   * @param limit Number of orders to return
   * @param manager Optional EntityManager for transaction support
   * @returns An array of CustomerOrder objects
   */
  async findOrdersByCustomerAndStatus(
    customerId: number,
    status: OrderStatus[],
    limit?: number,
    manager?: EntityManager
  ): Promise<CustomerOrder[]> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;
      const queryBuilder = repo
        .createQueryBuilder("order")
        .where("order.customerId = :customerId", { customerId })
        .andWhere("order.status IN (:...status)", { status })
        .orderBy("order.startDate", "DESC");

      if (limit) {
        queryBuilder.take(limit);
      }

      return await queryBuilder.getMany();
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrdersByCustomerAndStatus",
      });
      throw error;
    }
  }

  /**
   * Find the active cart for a customer
   * @param customerId The ID of the customer
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to the active cart CustomerOrder or null if not found
   */
  async findCustomerCart(
    customerId: number,
    manager?: EntityManager
  ): Promise<CustomerOrder | null> {
    try {
      const carts = await this.findOrdersByCustomerAndStatus(
        customerId,
        [OrderStatus.CART, OrderStatus.RESERVED],
        1,
        manager
      );
      return carts.length > 0 ? carts[0] || null : null;
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findCustomerCart",
      });
      throw error;
    }
  }

  /**
   * Update order status
   * @param orderId The ID of the order to update
   * @param status New status for the order
   * @param manager Optional EntityManager for transaction support
   */
  async updateOrderStatus(
    orderId: number,
    status: OrderStatus,
    manager?: EntityManager
  ): Promise<void> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      await repo.update(
        { id: orderId },
        {
          status,
          lastUpdate: new Date(),
        }
      );
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.updateOrderStatus",
      });
      throw error;
    }
  }

  /**
   * Update payment information for an order
   * @param orderId The ID of the order
   * @param paymentData Payment information to update
   * @param manager Optional EntityManager for transaction support
   */
  async updateOrderPayment(
    orderId: number,
    paymentData: {
      paymentProvider?: string;
      transactionId?: string;
      paymentStatus?: "COMPLETED" | "FAILED";
      paymentDate?: Date;
    },
    manager?: EntityManager
  ): Promise<void> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      const updateData: any = {
        lastUpdate: new Date(),
      };

      if (paymentData.paymentProvider !== undefined) {
        updateData.paymentProvider = paymentData.paymentProvider;
      }

      if (paymentData.transactionId !== undefined) {
        updateData.transactionId = paymentData.transactionId;
      }

      if (paymentData.paymentStatus !== undefined) {
        updateData.paymentStatus = paymentData.paymentStatus;
      }

      if (paymentData.paymentDate !== undefined) {
        updateData.paymentDate = paymentData.paymentDate;
      }

      await repo.update({ id: orderId }, updateData);
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.updateOrderPayment",
      });
      throw error;
    }
  }

  /**
   * Find order items by order ID
   * @param orderId The ID of the order
   * @param manager Optional EntityManager for transaction support
   * @returns Promise resolving to array of OrderItem
   */
  async findOrderItems(
    orderId: number,
    manager?: EntityManager
  ): Promise<OrderItem[]> {
    try {
      return await this.getOrderItems(orderId, manager);
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.findOrderItems",
      });
      throw error;
    }
  }

  /**
   * Ricerca avanzata ordini con filtri multipli
   * @param request - Parametri di ricerca
   * @param manager - Entity manager per la transazione
   * @returns Array di ordini con items e totale
   */
  async searchOrders(
    request: SearchOrdersRepositoryRequest,
    manager?: EntityManager
  ): Promise<{ orders: OrderWithItemsData[]; total: number }> {
    try {
      const repo = manager
        ? manager.getRepository(CustomerOrder)
        : this.orderRepository;

      // Costruzione query base per contare
      let countQuery = repo.createQueryBuilder("o").leftJoin("o.customer", "c");

      // Applicazione filtri per il count
      if (request.searchTerm) {
        countQuery = countQuery.andWhere(
          "(c.firstName LIKE :searchTerm OR c.lastName LIKE :searchTerm OR CAST(o.id AS CHAR) LIKE :searchTerm)",
          { searchTerm: `%${request.searchTerm}%` }
        );
      }

      if (request.customerId) {
        countQuery = countQuery.andWhere("o.customerId = :customerId", {
          customerId: request.customerId,
        });
      }

      if (request.status) {
        countQuery = countQuery.andWhere("o.status = :status", {
          status: request.status,
        });
      }

      if (request.startDate) {
        countQuery = countQuery.andWhere("o.startDate >= :startDate", {
          startDate: request.startDate,
        });
      }

      if (request.endDate) {
        countQuery = countQuery.andWhere("o.startDate <= :endDate", {
          endDate: request.endDate,
        });
      }

      // Count totale
      const total = await countQuery.getCount();

      // Query per ottenere gli ordini con customer
      let query = repo
        .createQueryBuilder("o")
        .leftJoinAndSelect("o.customer", "c");

      // Applicazione stessi filtri
      if (request.searchTerm) {
        query = query.andWhere(
          "(c.firstName LIKE :searchTerm OR c.lastName LIKE :searchTerm OR CAST(o.id AS CHAR) LIKE :searchTerm)",
          { searchTerm: `%${request.searchTerm}%` }
        );
      }

      if (request.customerId) {
        query = query.andWhere("o.customerId = :customerId", {
          customerId: request.customerId,
        });
      }

      if (request.status) {
        query = query.andWhere("o.status = :status", {
          status: request.status,
        });
      }

      if (request.startDate) {
        query = query.andWhere("o.startDate >= :startDate", {
          startDate: request.startDate,
        });
      }

      if (request.endDate) {
        query = query.andWhere("o.startDate <= :endDate", {
          endDate: request.endDate,
        });
      }

      // Ordinamento e paginazione
      const ordersEntities = await query
        .orderBy("o.lastUpdate", "DESC")
        .addOrderBy("o.startDate", "DESC")
        .skip(request.offset)
        .take(request.limit)
        .getMany();

      // Per ogni ordine, otteniamo gli items usando il metodo esistente
      const orders: OrderWithItemsData[] = [];

      for (const orderEntity of ordersEntities) {
        const orderItems = await this.getOrderItems(orderEntity.id, manager);

        const items: OrderItemData[] = orderItems.map((item) => ({
          id: item.id,
          productCode: item.productMaster.productCode,
          productName: item.productVersion.name,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          totalPrice: item.quantity * item.unitPrice,
        }));

        orders.push({
          id: orderEntity.id,
          customerId: orderEntity.customerId,
          customerFirstName: orderEntity.customer.firstName,
          customerLastName: orderEntity.customer.lastName,
          status: orderEntity.status,
          createdAt: orderEntity.startDate,
          lastUpdated: orderEntity.lastUpdate,
          shippingFirstName: orderEntity.shippingFirstName,
          shippingLastName: orderEntity.shippingLastName,
          shippingAddressLine: orderEntity.addressLine,
          shippingCity: orderEntity.city,
          shippingPostalCode: orderEntity.postalCode,
          shippingProvince: orderEntity.province,
          items,
        });
      }

      // Filtro post-query per importi
      let filteredOrders = orders;
      if (request.minAmount !== undefined || request.maxAmount !== undefined) {
        filteredOrders = orders.filter((order) => {
          const totalAmount = order.items.reduce(
            (sum, item) => sum + item.totalPrice,
            0
          );
          if (
            request.minAmount !== undefined &&
            totalAmount < request.minAmount
          ) {
            return false;
          }
          if (
            request.maxAmount !== undefined &&
            totalAmount > request.maxAmount
          ) {
            return false;
          }
          return true;
        });
      }

      return { orders: filteredOrders, total };
    } catch (error) {
      errorEmitter.emitDatabaseError(error as Error, {
        path: "OrderRepository.searchOrders",
      });
      throw error;
    }
  }
}
