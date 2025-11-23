import { Shipment, ShipmentStatus } from "../entities/Shipment";
import { OrderStatus } from "../entities/CustomerOrder";
import { UpdatePasswordRequestBody } from "./api";

// ========== COMMON QUERY TYPES ==========

interface PaginationQuery {
  page?: number;
  limit?: number;
}

// ========== USER SERVICES TYPES ==========

export interface UpdatePasswordServiceRequest
  extends UpdatePasswordRequestBody {
  userId: string;
}

export interface LogoutServiceRequest {
  token: string;
  userReference: string;
}

export interface SearchUsersServiceRequest extends PaginationQuery {
  searchTerm?: string;
  isBlocked?: boolean;
}

// ========== CUSTOMER SERVICES TYPES ==========

export interface UpdatePasswordCustomerServiceRequest
  extends UpdatePasswordRequestBody {
  email: string;
}

export interface LogoutCustomerServiceRequest {
  token: string;
  customerReference: string;
}

export interface SearchCustomersServiceRequest extends PaginationQuery {
  searchTerm?: string;
  email?: string;
  isBlocked?: boolean;
}

// ========== PRODUCT SERVICES TYPES ==========

export interface CreateProductServiceRequest {
  productCode: string;
  name: string;
  description?: string;
  price: number;
  initialQuantity?: number;
  safetyStock?: number;
  createdBy: string;
}

export interface UpdateProductServiceRequest {
  productCode: string;
  name?: string;
  description?: string;
  price?: number;
  updatedBy: string;
}

export interface UpdateInventoryServiceRequest {
  productCode: string;
  availableQuantity?: number;
  safetyStock?: number;
  updatedBy: string;
}

export interface UpdateInventoryServiceResponse {
  availableQuantity: number;
  safetyStock: number;
  lastUpdate: Date;
}

export interface DeleteProductServiceRequest {
  productCode: string;
  deletedBy: string;
}

export interface RestoreProductServiceRequest {
  productCode: string;
  restoredBy: string;
}

export interface SearchProductsServiceRequest extends PaginationQuery {
  name?: string;
  priceMin?: number;
  priceMax?: number;
  productCode?: string;
}

// ========== ORDER SERVICES TYPES ==========

export interface CreateOrderServiceRequest {
  customerId: number;
}

export interface CreateOrderServiceResponse {
  new: boolean;
  orderId: number;
  customerId: number;
  status: string;
  createdAt: Date;
  lastUpdated?: Date;
}

export interface AddItemToOrderServiceRequest {
  orderId: number;
  customerId: number;
  productCode: string;
  quantity: number;
}

export interface AddItemToOrderServiceResponse {
  itemId: number;
  productCode: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface UpdateOrderItemServiceRequest {
  orderId: number;
  customerId: number;
  itemId: number;
  quantity: number;
}

export interface UpdateOrderItemServiceResponse {
  itemId: number;
  productCode: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface RemoveOrderItemServiceRequest {
  orderId: number;
  customerId: number;
  itemId: number;
}

export interface GetOrderServiceRequest {
  orderId: number;
  role: "user" | "customer";
  customerId?: number;
}

export interface OrderItemServiceData {
  id: number;
  productCode: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

export interface GetOrderServiceResponse {
  orderId: number;
  customerId: number;
  customerName: string;
  status: OrderStatus;
  createdAt: Date;
  lastUpdated: Date;
  items: OrderItemServiceData[];
  summary: {
    totalItems: number;
    totalAmount: number;
    totalQuantity: number;
  };
  shippingAddress?: {
    firstName: string;
    lastName: string;
    addressLine: string;
    city: string;
    postalCode: string;
    province: string;
  };
}

export interface CheckoutOrderServiceRequest {
  orderId: number;
  customerId: number;
  shippingAddress: {
    firstName: string;
    lastName: string;
    addressLine: string;
    city: string;
    postalCode: string;
    province: string;
  };
}

export interface UnavailableProductServiceData {
  productCode: string;
  availableToSell: number;
  requested: number;
}

export interface CheckoutOrderServiceResponse {
  valid: boolean;
  unavailableProducts: UnavailableProductServiceData[];
  order: {
    id: number;
    status: string;
    reservedAt: Date;
  };
}

export interface SearchOrdersServiceRequest {
  searchTerm?: string;
  customerId?: number;
  status?: string;
  startDate?: Date;
  endDate?: Date;
  minAmount?: number;
  maxAmount?: number;
  page: number;
  limit: number;
}

export interface SearchOrdersServiceResponse {
  items: GetOrderServiceResponse[];
  total: number;
  page: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface ProcessOrderServiceRequest {
  orderId: number;
  userId: string;
}

export interface ProcessOrderServiceResponse {
  order: {
    id: number;
    status: string;
    managedBy: string;
    lastUpdated: Date;
  };
}

// ========== SHIPMENT SERVICE TYPES ==========

export interface CreateShipmentServiceRequest {
  orderId: number;
  carrier: string;
  userId: string;
}

export interface CreateShipmentServiceResponse {
  shipment: Shipment;
  order: {
    id: number;
    status: string;
    managedBy?: string;
  };
}

export interface MarkShipmentSentServiceRequest {
  orderId: number;
  userId: string;
  actualShippingDate?: Date;
}

export interface MarkShipmentSentServiceResponse {
  shipment: Shipment;
  order: {
    id: number;
    status: string;
    managedBy?: string;
  };
}

export interface GetShipmentsServiceRequest extends PaginationQuery {
  orderId?: number;
  customerId?: number;
  trackingCode?: string;
  carrier?: string;
  status?: string;
}

// ========== PAYMENT SERVICE TYPES ==========

export interface InitiatePaymentServiceRequest {
  orderId: number;
  customerId: number;
  paymentMethod: "STRIPE" | "PAYPAL";
}

export interface InitiatePaymentServiceResponse {
  transactionId: string;
  paymentProvider: string;
  paymentUrl: string;
  sessionId: string;
  expiresAt: Date;
  order: {
    id: number;
    status: string;
    totalAmount: number;
  };
}

export interface HandlePaymentWebhookServiceRequest {
  status: "COMPLETED" | "FAILED" | "CANCELLED";
  transactionId: string;
  timestamp: Date;
  orderId?: number;
}

export interface HandlePaymentWebhookServiceResponse {
  received: boolean;
  processed: boolean;
  orderId?: number;
  status?: string;
}

export interface HandleShipmentWebhookServiceRequest {
  trackingCode: string;
  status: ShipmentStatus;
  timestamp: Date;
  location?: string;
  estimatedDelivery?: Date;
}

export interface HandleShipmentWebhookServiceResponse {
  received: boolean;
  processed: boolean;
  trackingCode: string;
  status?: string;
}
