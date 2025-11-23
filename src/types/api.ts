import { Request, Response } from "express";
import { JwtPayload } from "../utils/jwt";
import { User } from "../entities/User";
import { Customer } from "../entities/Customer";
import { Shipment, ShipmentStatus } from "../entities/Shipment";
import { OrderStatus } from "../entities/CustomerOrder";

// ========== BASE API TYPES ==========

export interface AuthenticatedRequest<P, ResBody, ReqBody, ReqQuery>
  extends Request<P, ResBody, ReqBody, ReqQuery> {
  user: JwtPayload;
  token: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  requestId?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

// ========== COMMON QUERY TYPES ==========

export interface PaginationQuery {
  page?: string;
  limit?: string;
}

// ========== USER API TYPES ==========

export interface GetAllUsersResponseData {
  users: User[];
  count: number;
}

export interface GetAllUsersRequest
  extends Request<{}, GetAllUsersResponseData> {}

export interface GetAllUsersResponse
  extends ApiResponse<GetAllUsersResponseData> {}

export interface CreateUserResponseData {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    startDate: Date;
  };
  password: string;
}

export interface CreateUserRequestBody {
  id: string;
  firstName: string;
  lastName: string;
}

export interface CreateUserRequest
  extends Request<{}, CreateUserResponseData, CreateUserRequestBody> {}

export interface CreateUserResponse
  extends ApiResponse<CreateUserResponseData> {}

export interface DeleteUserRequest extends Request<{ id: string }> {}

export interface DeleteUserResponse extends ApiResponse<{}> {}

export interface UpdatePasswordRequestBody {
  password: string;
  newPassword: string;
}

export interface UpdatePasswordRequest
  extends Request<{ id: string }, {}, UpdatePasswordRequestBody> {}

export interface UpdatePasswordResponse extends ApiResponse<{}> {}

export interface LoginResponseData {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  };
  token: string;
  tokenExpiry: Date;
}

export interface LoginRequestBody {
  userId: string;
  password: string;
}

export interface LoginRequest
  extends Request<{}, LoginResponseData, LoginRequestBody> {}

export interface LoginResponse extends ApiResponse<LoginResponseData> {}

export interface SearchUsersResponseData extends PaginatedResponse<User> {}

export interface SearchUsersQuery extends PaginationQuery {
  searchTerm?: string;
  isBlocked?: string;
}

export interface SearchUsersRequest
  extends Request<{}, SearchUsersResponseData, {}, SearchUsersQuery> {}

export interface SearchUsersResponse
  extends ApiResponse<SearchUsersResponseData> {}

export interface ResetPasswordResponseData {
  newPassword: string;
}

export interface ResetPasswordRequest
  extends Request<{ id: string }, ResetPasswordResponseData> {}

export interface ResetPasswordResponse
  extends ApiResponse<ResetPasswordResponseData> {}

export interface BlockUserRequestBody {
  reason?: string;
}

export interface BlockUserRequest
  extends Request<{ id: string }, {}, BlockUserRequestBody> {}

export interface BlockUserResponse extends ApiResponse<{}> {}

export interface UnblockUserRequest extends Request<{ id: string }> {}

export interface UnblockUserResponse extends ApiResponse<{}> {}

export interface LogoutRequest extends AuthenticatedRequest<{}, {}, {}, {}> {}

export interface LogoutResponse extends ApiResponse<{}> {}

// ========== CUSTOMER API TYPES ==========

export interface GetAllCustomersResponseData {
  customers: Customer[];
  count: number;
}

export interface GetAllCustomersRequest
  extends Request<{}, GetAllCustomersResponseData> {}

export interface GetAllCustomersResponse
  extends ApiResponse<GetAllCustomersResponseData> {}

export interface GetCustomerByIdRequest
  extends AuthenticatedRequest<{}, Customer, {}, {}> {}

export interface GetCustomerByIdResponse extends ApiResponse<Customer> {}

export interface CreateCustomerResponseData {
  customer: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
    startDate: Date;
  };
  password: string;
}

export interface CreateCustomerRequestBody {
  email: string;
  firstName: string;
  lastName: string;
}

export interface CreateCustomerRequest
  extends Request<{}, CreateCustomerResponseData, CreateCustomerRequestBody> {}

export interface CreateCustomerResponse
  extends ApiResponse<CreateCustomerResponseData> {}

export interface DeleteCustomerRequest
  extends AuthenticatedRequest<{}, {}, {}, {}> {}

export interface DeleteCustomerResponse extends ApiResponse<{}> {}

export interface UpdatePasswordCustomerRequestBody {
  email: string;
  password: string;
  newPassword: string;
}

export interface UpdatePasswordCustomerRequest
  extends Request<{}, {}, UpdatePasswordCustomerRequestBody> {}

export interface UpdatePasswordCustomerResponse extends ApiResponse<{}> {}

export interface LoginCustomerResponseData {
  customer: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    isActive: boolean;
  };
  token: string;
  tokenExpiry: Date;
}

export interface LoginCustomerRequestBody {
  email: string;
  password: string;
}

export interface LoginCustomerRequest
  extends Request<{}, LoginCustomerResponseData, LoginCustomerRequestBody> {}

export interface LoginCustomerResponse
  extends ApiResponse<LoginCustomerResponseData> {}

export interface SearchCustomersResponseData
  extends PaginatedResponse<Customer> {}

export interface SearchCustomersQuery extends PaginationQuery {
  searchTerm?: string;
  email?: string;
  isBlocked?: string;
}

export interface SearchCustomersRequest
  extends Request<{}, SearchCustomersResponseData, {}, SearchCustomersQuery> {}

export interface SearchCustomersResponse
  extends ApiResponse<SearchCustomersResponseData> {}

export interface ResetPasswordCustomerRequestBody {
  email: string;
}

export interface ResetPasswordCustomerRequest
  extends Request<
    {},
    ResetPasswordResponseData,
    ResetPasswordCustomerRequestBody
  > {}

export interface ResetPasswordCustomerResponse
  extends ApiResponse<ResetPasswordResponseData> {}

export interface BlockCustomerRequestBody {
  reason?: string;
}

export interface BlockCustomerRequest
  extends Request<{ id: number }, {}, BlockCustomerRequestBody> {}

export interface BlockCustomerResponse extends ApiResponse<{}> {}

export interface UnblockCustomerRequest extends Request<{ id: number }> {}

export interface UnblockCustomerResponse extends ApiResponse<{}> {}

export interface LogoutCustomerRequest
  extends AuthenticatedRequest<{}, {}, {}, {}> {}

export interface LogoutCustomerResponse extends ApiResponse<{}> {}

// ========== PRODUCT API TYPES ==========

export interface ProductDetailResponseData {
  productCode: string;
  name: string;
  description?: string;
  price: number;
  availableQuantity: number;
  reservedQuantity: number;
  safetyStock: number;
  createdBy: string;
  createdAt: Date;
  updatedBy: string;
  lastUpdate: Date;
  isActive: boolean;
}

export interface GetAllProductsResponseData {
  products: ProductDetailResponseData[];
  count: number;
}

export interface GetAllProductsRequest
  extends AuthenticatedRequest<{}, GetAllProductsResponseData, {}, {}> {}

export interface GetAllProductsResponse
  extends ApiResponse<GetAllProductsResponseData> {}

export interface GetProductRequest
  extends AuthenticatedRequest<
    { productCode: string },
    ProductDetailResponseData,
    {},
    {}
  > {}

export interface GetProductResponse
  extends ApiResponse<ProductDetailResponseData> {}

export interface CreateProductRequestBody {
  productCode: string;
  name: string;
  description?: string;
  price: number;
  initialQuantity?: number;
  safetyStock?: number;
}

export interface CreateProductRequest
  extends AuthenticatedRequest<
    {},
    ProductDetailResponseData,
    CreateProductRequestBody,
    {}
  > {}

export interface CreateProductResponse
  extends ApiResponse<ProductDetailResponseData> {}

export interface UpdateProductRequestBody {
  name?: string;
  description?: string;
  price?: number;
}

export interface UpdateProductRequest
  extends AuthenticatedRequest<
    { productCode: string },
    ProductDetailResponseData,
    UpdateProductRequestBody,
    {}
  > {}

export interface UpdateProductResponse
  extends ApiResponse<ProductDetailResponseData> {}

export interface UpdateInventoryResponseData {
  productCode: string;
  previousAvailableQuantity?: number;
  newAvailableQuantity?: number;
  previousSafetyStock?: number;
  newSafetyStock?: number;
  updatedBy: string;
  timestamp: Date;
}

export interface UpdateInventoryRequestBody {
  availableQuantity?: number;
  safetyStock?: number;
}

export interface UpdateInventoryRequest
  extends AuthenticatedRequest<
    { productCode: string },
    UpdateInventoryResponseData,
    UpdateInventoryRequestBody,
    {}
  > {}

export interface UpdateInventoryResponse
  extends ApiResponse<UpdateInventoryResponseData> {}

export interface DeleteProductResponseData {
  productCode: string;
}

export interface DeleteProductRequest
  extends AuthenticatedRequest<
    { productCode: string },
    DeleteProductResponseData,
    {},
    {}
  > {}

export interface DeleteProductResponse
  extends ApiResponse<DeleteProductResponseData> {}

export interface RestoreProductResponseData {
  productCode: string;
}

export interface RestoreProductRequest
  extends AuthenticatedRequest<
    { productCode: string },
    RestoreProductResponseData,
    {},
    {}
  > {}

export interface RestoreProductResponse
  extends ApiResponse<RestoreProductResponseData> {}

export interface SearchProductsResponseData
  extends PaginatedResponse<ProductDetailResponseData> {}

export interface SearchProductsQuery extends PaginationQuery {
  name?: string;
  priceMin?: string;
  priceMax?: string;
  productCode?: string;
}

export interface SearchProductsRequest
  extends AuthenticatedRequest<
    {},
    SearchProductsResponseData,
    {},
    SearchProductsQuery
  > {}

export interface SearchProductsResponse
  extends ApiResponse<SearchProductsResponseData> {}

// ========== TYPE GUARDS ==========

export function isValidBooleanString(value: any): value is "true" | "false" {
  return value.toLowerCase() === "true" || value.toLowerCase() === "false";
}

// ========== ORDER API TYPES ==========

// Tipi per gli articoli del carrello
export interface OrderItemResponseData {
  id: number;
  productCode: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
}

// Tipi per il riepilogo del carrello
export interface OrderSummaryResponseData {
  totalItems: number;
  totalAmount: number;
  totalQuantity: number;
}

// Tipi per l'indirizzo di spedizione
export interface ShippingAddressData {
  firstName: string;
  lastName: string;
  addressLine: string;
  city: string;
  postalCode: string;
  province: string;
}

// API: POST /api/orders - Crea carrello
export interface CreateOrderResponseData {
  orderId: number;
  customerId: number;
  status: string;
  createdAt: Date;
  lastUpdated?: Date;
}

export interface CreateOrderRequest
  extends AuthenticatedRequest<{}, CreateOrderResponseData, {}, {}> {}
export interface CreateOrderResponse
  extends ApiResponse<CreateOrderResponseData> {}

// API: POST /api/orders/:id/items - Aggiunge item al carrello
export interface AddItemToOrderRequestBody {
  productCode: string;
  quantity: number;
}

export interface AddItemToOrderResponseData {
  item: OrderItemResponseData;
  summary: OrderSummaryResponseData;
}

export interface AddItemToOrderRequest
  extends AuthenticatedRequest<
    { id: string },
    AddItemToOrderResponseData,
    AddItemToOrderRequestBody,
    {}
  > {}
export interface AddItemToOrderResponse
  extends ApiResponse<AddItemToOrderResponseData> {}

// API: PUT /api/orders/:id/items/:itemId - Aggiorna quantità item
export interface UpdateOrderItemRequestBody {
  quantity: number;
}

export interface UpdateOrderItemResponseData {
  item: OrderItemResponseData;
  summary: OrderSummaryResponseData;
}

export interface UpdateOrderItemRequest
  extends AuthenticatedRequest<
    { id: string; itemId: string },
    UpdateOrderItemResponseData,
    UpdateOrderItemRequestBody,
    {}
  > {}
export interface UpdateOrderItemResponse
  extends ApiResponse<UpdateOrderItemResponseData> {}

// API: DELETE /api/orders/:id/items/:itemId - Rimuove item
export interface RemoveOrderItemResponseData {
  removedItemId: number;
  summary: OrderSummaryResponseData;
}

export interface RemoveOrderItemRequest
  extends AuthenticatedRequest<
    { id: string; itemId: string },
    RemoveOrderItemResponseData,
    {},
    {}
  > {}
export interface RemoveOrderItemResponse
  extends ApiResponse<RemoveOrderItemResponseData> {}

// API: GET /api/orders/:id
export interface GetOrderResponseData {
  orderId: number;
  customerId: number;
  customerName: string;
  status: OrderStatus;
  createdAt: Date;
  lastUpdated: Date;
  items: OrderItemResponseData[];
  summary: OrderSummaryResponseData;
  shippingAddress?: ShippingAddressData;
}

export interface GetOrderRequest
  extends AuthenticatedRequest<{ id: string }, GetOrderResponseData, {}, {}> {}
export interface GetOrderResponse extends ApiResponse<GetOrderResponseData> {}

// API: POST /api/orders/:id/checkout - Checkout e validazione
export interface CheckoutOrderRequestBody {
  shippingAddress: ShippingAddressData;
}

export interface UnavailableProductData {
  productCode: string;
  availableToSell: number;
  requested: number;
}

export interface CheckoutOrderResponseData {
  valid: boolean;
  unavailableProducts: UnavailableProductData[];
  order: {
    id: number;
    status: string;
    reservedAt: Date;
  };
}

export interface CheckoutOrderRequest
  extends AuthenticatedRequest<
    { id: string },
    CheckoutOrderResponseData,
    CheckoutOrderRequestBody,
    {}
  > {}
export interface CheckoutOrderResponse
  extends ApiResponse<CheckoutOrderResponseData> {}

// API: GET /api/orders/search - Ricerca ordini avanzata
export interface SearchOrdersQuery extends PaginationQuery {
  searchTerm?: string;
  customerId?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  minAmount?: string;
  maxAmount?: string;
}

export interface SearchOrdersResponseData
  extends PaginatedResponse<GetOrderResponseData> {}

export interface SearchOrdersRequest
  extends AuthenticatedRequest<
    {},
    SearchOrdersResponseData,
    {},
    SearchOrdersQuery
  > {}

export interface SearchOrdersResponse
  extends ApiResponse<SearchOrdersResponseData> {}

// API: PATCH /api/orders/:id/process - Process order
export interface ProcessOrderResponseData {
  order: {
    id: number;
    status: string;
    managedBy: string;
    lastUpdated: Date;
  };
}

export interface ProcessOrderRequest
  extends AuthenticatedRequest<
    { id: string },
    ProcessOrderResponseData,
    {},
    {}
  > {}
export interface ProcessOrderResponse
  extends ApiResponse<ProcessOrderResponseData> {}

// ========== SHIPMENT API TYPES ==========

// API: POST /api/orders/:id/ship - Create shipment
export interface CreateShipmentRequestBody {
  carrier: string;
}

export interface CreateShipmentResponseData {
  shipment: Shipment;
  order: {
    id: number;
    status: string;
    managedBy?: string;
  };
}

export interface CreateShipmentRequest
  extends AuthenticatedRequest<
    { id: string },
    CreateShipmentResponseData,
    CreateShipmentRequestBody,
    {}
  > {}
export interface CreateShipmentResponse
  extends ApiResponse<CreateShipmentResponseData> {}

// API: PATCH /api/orders/:id/ship/sent - Mark shipment as sent
export interface MarkShipmentSentRequestBody {
  actualShippingDate?: Date;
}

export interface MarkShipmentSentResponseData {
  shipment: Shipment;
  order: {
    id: number;
    status: string;
    managedBy?: string;
  };
}

export interface MarkShipmentSentRequest
  extends AuthenticatedRequest<
    { id: string },
    MarkShipmentSentResponseData,
    MarkShipmentSentRequestBody,
    {}
  > {}
export interface MarkShipmentSentResponse
  extends ApiResponse<MarkShipmentSentResponseData> {}

// ========== PAYMENT API TYPES ==========

// API: POST /api/payments - Initiate payment
export interface InitiatePaymentRequestBody {
  orderId: number;
  paymentMethod: "STRIPE" | "PAYPAL";
}

export interface InitiatePaymentResponseData {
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

export interface InitiatePaymentRequest
  extends AuthenticatedRequest<
    {},
    InitiatePaymentResponseData,
    InitiatePaymentRequestBody,
    {}
  > {}
export interface InitiatePaymentResponse
  extends ApiResponse<InitiatePaymentResponseData> {}

// API: POST /api/payments/webhook - Payment webhook
export interface PaymentWebhookRequestBody {
  status: "COMPLETED" | "FAILED" | "CANCELLED";
  transactionId: string;
  timestamp: Date;
  orderId?: number;
}

export interface PaymentWebhookResponseData {
  received: boolean;
  processed: boolean;
  orderId?: number;
  status?: string;
}

export interface PaymentWebhookRequest
  extends Request<{}, PaymentWebhookResponseData, PaymentWebhookRequestBody> {}
export interface PaymentWebhookResponse
  extends ApiResponse<PaymentWebhookResponseData> {}

// API: GET /api/shipments - Get shipments
export interface GetShipmentsQuery extends PaginationQuery {
  orderId?: string;
  customerId?: number;
  trackingCode?: string;
  carrier?: string;
  status?: string;
}

export interface GetShipmentsResponseData extends PaginatedResponse<Shipment> {}

export interface GetShipmentsRequest
  extends AuthenticatedRequest<
    {},
    GetShipmentsResponseData,
    {},
    GetShipmentsQuery
  > {}
export interface GetShipmentsResponse
  extends ApiResponse<GetShipmentsResponseData> {}

// API: POST /api/shipments/webhook - Shipment webhook
export interface ShipmentWebhookRequestBody {
  trackingCode: string;
  status: ShipmentStatus;
  timestamp: Date;
  location?: string;
  estimatedDelivery?: Date;
}

export interface ShipmentWebhookResponseData {
  received: boolean;
  processed: boolean;
  trackingCode: string;
  status?: string;
}

export interface ShipmentWebhookRequest
  extends Request<
    {},
    ShipmentWebhookResponseData,
    ShipmentWebhookRequestBody
  > {}
export interface ShipmentWebhookResponse
  extends ApiResponse<ShipmentWebhookResponseData> {}

// ========== UTILITY FUNCTIONS ==========

export function createApiResponse<T>(
  success: boolean,
  message: string,
  data?: T,
  error?: string
): ApiResponse<T> {
  return {
    success,
    message,
    data,
    error,
  };
}

export function createPaginationResponse<T>(
  items: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResponse<T> {
  const totalPages = Math.ceil(total / limit);

  return {
    items,
    total,
    page,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}
