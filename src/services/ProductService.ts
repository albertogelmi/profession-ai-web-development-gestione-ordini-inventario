import { ProductRepository } from '../repositories/ProductRepository';
import { createError } from '../middleware/errorHandler';
import { errorEmitter } from '../utils/errorEmitter';
import {
  GetAllProductsResponseData,
  ProductDetailResponseData,
  SearchProductsResponseData
} from '../types/api';
import {
  CreateProductServiceRequest,
  UpdateProductServiceRequest,
  UpdateInventoryServiceRequest,
  UpdateInventoryServiceResponse,
  DeleteProductServiceRequest,
  RestoreProductServiceRequest,
  SearchProductsServiceRequest
} from '../types/services';

export class ProductService {
  private productRepository: ProductRepository;

  constructor() {
    this.productRepository = new ProductRepository();
  }

  /**
   * Lista tutti i prodotti attivi con quantità disponibile
   */
  async getAllActiveProducts(): Promise<GetAllProductsResponseData> {
    try {
      const productsWithInventory = await this.productRepository.findAllActiveWithInventory();

      const products = productsWithInventory
        .filter(p => p.currentVersion) // Solo prodotti con versione corrente
        .map(p => ({
          productCode: p.productMaster.productCode,
          name: p.currentVersion!.name,
          description: p.currentVersion!.description,
          price: p.currentVersion!.price,
          availableQuantity: p.inventory?.availableQuantity || 0,
          reservedQuantity: p.inventory?.reservedQuantity || 0,
          safetyStock: p.inventory?.safetyStock || 0,
          createdBy: p.productMaster.createdBy || 'system',
          createdAt: p.productMaster.createdAt,
          updatedBy: p.currentVersion!.updatedBy || 'system',
          lastUpdate: p.currentVersion!.lastUpdate,
          isActive: p.currentVersion!.isActive
        }));

      return {
        products,
        count: products.length
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.getAllActiveProducts',
      });
      throw error;
    }
  }

  /**
   * Trova un prodotto specifico per codice con quantità disponibile
   */
  async getProductByCode(productCode: string): Promise<ProductDetailResponseData | null> {
    try {
      const productWithInventory = await this.productRepository.findByProductCodeWithInventory(productCode);

      if (!productWithInventory || !productWithInventory.currentVersion) {
        return null;
      }

      const { productMaster, currentVersion, inventory } = productWithInventory;

      return {
        productCode: productMaster.productCode,
        name: currentVersion.name,
        description: currentVersion.description,
        price: currentVersion.price,
        availableQuantity: inventory?.availableQuantity || 0,
        reservedQuantity: inventory?.reservedQuantity || 0,
        safetyStock: inventory?.safetyStock || 0,
        createdBy: productMaster.createdBy || 'system',
        createdAt: productMaster.createdAt,
        updatedBy: currentVersion.updatedBy || 'system',
        lastUpdate: currentVersion.lastUpdate,
        isActive: currentVersion.isActive
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.getProductByCode',
      });
      throw error;
    }
  }

  /**
   * Censimento nuovo prodotto
   */
  async createProduct(productData: CreateProductServiceRequest): Promise<ProductDetailResponseData> {
    try {
      // Validazione input
      this.validateProductData(productData);

      // Verifica che il product code non esista già
      const exists = await this.productRepository.existsByProductCode(productData.productCode);
      if (exists) {
        throw createError(`Product with code '${productData.productCode}' already exists`, 409);
      }

      // Crea il prodotto
      const createRequest = {
        productCode: productData.productCode,
        name: productData.name,
        description: productData.description,
        price: productData.price,
        initialQuantity: productData.initialQuantity,
        safetyStock: productData.safetyStock,
        createdBy: productData.createdBy
      };

      const productWithInventory = await this.productRepository.createProduct(createRequest);

      if (!productWithInventory.currentVersion) {
        throw createError('Failed to create product version', 500);
      }

      return {
        productCode: productWithInventory.productMaster.productCode,
        name: productWithInventory.currentVersion.name,
        description: productWithInventory.currentVersion.description,
        price: productWithInventory.currentVersion.price,
        availableQuantity: productWithInventory.inventory?.availableQuantity || 0,
        reservedQuantity: productWithInventory.inventory?.reservedQuantity || 0,
        safetyStock: productWithInventory.inventory?.safetyStock || 0,
        createdBy: productWithInventory.productMaster.createdBy || 'system',
        createdAt: productWithInventory.productMaster.createdAt,
        updatedBy: productWithInventory.currentVersion.updatedBy || 'system',
        lastUpdate: productWithInventory.currentVersion.lastUpdate,
        isActive: productWithInventory.currentVersion.isActive
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.createProduct'
      });
      throw error;
    }
  }

  /**
   * Modifica prodotto (crea nuova versione)
   */
  async updateProduct(updateData: UpdateProductServiceRequest): Promise<ProductDetailResponseData | null> {
    try {
      // Validazione input
      this.validateUpdateProductData(updateData);

      // Verifica che il prodotto esista
      const existingProduct = await this.productRepository.findByProductCodeWithInventory(updateData.productCode);
      if (!existingProduct || !existingProduct.currentVersion) {
        throw createError('Product not found', 404);
      }

      // Aggiorna il prodotto (crea nuova versione)
      const updateRequest = {
        name: updateData.name,
        description: updateData.description,
        price: updateData.price,
        updatedBy: updateData.updatedBy
      };

      const updatedProduct = await this.productRepository.updateProductVersion(updateData.productCode, updateRequest);

      if (!updatedProduct || !updatedProduct.currentVersion) {
        throw createError('Failed to update product', 500);
      }

      return {
        productCode: updatedProduct.productMaster.productCode,
        name: updatedProduct.currentVersion.name,
        description: updatedProduct.currentVersion.description,
        price: updatedProduct.currentVersion.price,
        availableQuantity: updatedProduct.inventory?.availableQuantity || 0,
        reservedQuantity: updatedProduct.inventory?.reservedQuantity || 0,
        safetyStock: updatedProduct.inventory?.safetyStock || 0,
        createdBy: updatedProduct.productMaster.createdBy || 'system',
        createdAt: updatedProduct.productMaster.createdAt,
        updatedBy: updatedProduct.currentVersion.updatedBy || 'system',
        lastUpdate: updatedProduct.currentVersion.lastUpdate,
        isActive: updatedProduct.currentVersion.isActive
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.updateProduct'
      });
      throw error;
    }
  }

  /**
   * Censimento/modifica quantità disponibile del prodotto
   */
  async updateInventoryQuantity(updateData: UpdateInventoryServiceRequest): Promise<UpdateInventoryServiceResponse> {
    try {
      // Validazione input
      this.validateInventoryData(updateData);

      // Verifica che il prodotto esista
      const existingProduct = await this.productRepository.findByProductCodeWithInventory(updateData.productCode);
      if (!existingProduct || !existingProduct.currentVersion) {
        throw createError('Product not found', 404);
      }

      if (updateData.availableQuantity && updateData.availableQuantity - (existingProduct.inventory?.reservedQuantity || 0) < 0) {
        throw createError('Available quantity cannot be less than reserved quantity', 400);
      }

      // Aggiorna la quantità
      const updatedInventory = await this.productRepository.updateInventoryQuantity(
        updateData.productCode, 
        updateData.updatedBy, 
        updateData.availableQuantity,
        updateData.safetyStock,
      );

      if (!updatedInventory) {
        throw createError('Failed to update inventory quantity', 500);
      }

      return {
        availableQuantity: updatedInventory.availableQuantity,
        safetyStock: updatedInventory.safetyStock,
        lastUpdate: updatedInventory.lastUpdate
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.updateInventoryQuantity'
      });
      throw error;
    }
  }

  /**
   * Soft delete prodotto
   */
  async deleteProduct(deleteData: DeleteProductServiceRequest): Promise<boolean> {
    try {
      // Verifica che il prodotto esista
      const existingProduct = await this.productRepository.findByProductCodeWithInventory(deleteData.productCode);
      if (!existingProduct || !existingProduct.currentVersion) {
        throw createError('Product not found', 404);
      }

      // TODO: Aggiungere controlli business rules (es. ordini aperti)

      const success = await this.productRepository.softDeleteProduct(deleteData.productCode, deleteData.deletedBy);

      if (!success) {
        throw createError('Failed to delete product', 500);
      }

      return true;
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.deleteProduct'
      });
      throw error;
    }
  }

  /**
   * Validazione dati prodotto per creazione
   */
  private validateProductData(productData: CreateProductServiceRequest): void {
    if (!productData.productCode || productData.productCode.trim().length === 0) {
      throw createError('Product code is required', 400);
    }

    if (productData.productCode.trim().length > 100) {
      throw createError('Product code must be at most 100 characters long', 400);
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(productData.productCode.trim())) {
      throw createError('Product code can only contain letters, numbers, underscores and hyphens', 400);
    }

    if (!productData.name || productData.name.trim().length < 2) {
      throw createError('Product name must be at least 2 characters long', 400);
    }

    if (productData.name.trim().length > 255) {
      throw createError('Product name must be at most 255 characters long', 400);
    }

    if (productData.price === undefined || productData.price < 0) {
      throw createError('Product price must be a positive number', 400);
    }

    if (productData.price > 999999999.99) {
      throw createError('Product price is too high', 400);
    }

    if (productData.initialQuantity !== undefined && productData.initialQuantity < 0) {
      throw createError('Initial quantity must be a positive number', 400);
    }
    if (productData.initialQuantity !== undefined && !Number.isInteger(productData.initialQuantity)) {
      throw createError('Initial quantity must be an integer', 400);
    }

    if (productData.safetyStock !== undefined && productData.safetyStock < 0) {
      throw createError('Safety stock must be a positive number', 400);
    }
    if (productData.safetyStock !== undefined && !Number.isInteger(productData.safetyStock)) {
      throw createError('Safety stock must be an integer', 400);
    }

    if (!productData.createdBy || productData.createdBy.trim().length === 0) {
      throw createError('Created by is required', 400);
    }

    // Normalizza i dati
    productData.productCode = productData.productCode.trim().toUpperCase();
    productData.name = productData.name.trim();
    if (productData.description) {
      productData.description = productData.description.trim();
    }
  }

  /**
   * Validazione dati per aggiornamento prodotto
   */
  private validateUpdateProductData(updateData: UpdateProductServiceRequest): void {
    if (updateData.name !== undefined) {
      if (!updateData.name || updateData.name.trim().length < 2) {
        throw createError('Product name must be at least 2 characters long', 400);
      }
      if (updateData.name.trim().length > 255) {
        throw createError('Product name must be at most 255 characters long', 400);
      }
      updateData.name = updateData.name.trim();
    }

    if (updateData.description !== undefined && updateData.description !== null) {
      updateData.description = updateData.description.trim();
    }

    if (updateData.price !== undefined) {
      if (updateData.price < 0) {
        throw createError('Product price must be a positive number', 400);
      }
      if (updateData.price > 999999999.99) {
        throw createError('Product price is too high', 400);
      }
    }

    if (!updateData.updatedBy || updateData.updatedBy.trim().length === 0) {
      throw createError('Updated by is required', 400);
    }

    // Verifica che almeno un campo sia specificato per l'aggiornamento
    if (updateData.name === undefined && updateData.description === undefined && updateData.price === undefined) {
      throw createError('At least one field (name, description, price) must be specified for update', 400);
    }
  }

  /**
   * Validazione dati inventario
   */
  private validateInventoryData(inventoryData: UpdateInventoryServiceRequest): void {
    if (inventoryData.availableQuantity !== null && inventoryData.availableQuantity !== undefined) {
      if (!Number.isInteger(inventoryData.availableQuantity)) {
        throw createError('Available quantity must be an integer', 400);
      }

      if (inventoryData.availableQuantity < 0) {
        throw createError('Available quantity must be a non-negative integer', 400);
      }
    }

    if (inventoryData.safetyStock !== null && inventoryData.safetyStock !== undefined) {
      if (!Number.isInteger(inventoryData.safetyStock)) {
        throw createError('Safety stock must be an integer', 400);
      }

      if (inventoryData.safetyStock < 0) {
        throw createError('Safety stock must be a non-negative integer', 400);
      }
    }

    if (!inventoryData.updatedBy || inventoryData.updatedBy.trim().length === 0) {
      throw createError('Updated by is required', 400);
    }
  }

  /**
   * Ripristino prodotto soft-deleted
   */
  async restoreProduct(restoreData: RestoreProductServiceRequest): Promise<ProductDetailResponseData> {
    try {
      // Validazione input
      if (!restoreData.productCode || restoreData.productCode.trim().length === 0) {
        throw createError('Product code is required', 400);
      }

      if (!restoreData.restoredBy || restoreData.restoredBy.trim().length === 0) {
        throw createError('Restored by is required', 400);
      }

      const normalizedProductCode = restoreData.productCode.trim().toUpperCase();

      // Verifica che il prodotto sia effettivamente eliminato
      const deletedProduct = await this.productRepository.findDeletedProductByCode(normalizedProductCode);
      if (!deletedProduct || !deletedProduct.currentVersion) {
        throw createError('No deleted product found with this code', 404);
      }

      // Verifica che non ci sia già una versione attiva
      const activeProduct = await this.productRepository.findByProductCodeWithInventory(normalizedProductCode);
      if (activeProduct && activeProduct.currentVersion && activeProduct.currentVersion.isActive) {
        throw createError('Product is already active, cannot restore', 409);
      }

      // Ripristina il prodotto
      const restoredProduct = await this.productRepository.restoreProduct(normalizedProductCode, restoreData.restoredBy);

      if (!restoredProduct || !restoredProduct.currentVersion) {
        throw createError('Failed to restore product', 500);
      }

      return {
        productCode: restoredProduct.productMaster.productCode,
        name: restoredProduct.currentVersion.name,
        description: restoredProduct.currentVersion.description,
        price: restoredProduct.currentVersion.price,
        availableQuantity: restoredProduct.inventory?.availableQuantity || 0,
        reservedQuantity: restoredProduct.inventory?.reservedQuantity || 0,
        safetyStock: restoredProduct.inventory?.safetyStock || 0,
        createdBy: restoredProduct.productMaster.createdBy || 'system',
        createdAt: restoredProduct.productMaster.createdAt,
        updatedBy: restoredProduct.currentVersion.updatedBy || 'system',
        lastUpdate: restoredProduct.currentVersion.lastUpdate,
        isActive: restoredProduct.currentVersion.isActive
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.restoreProduct'
      });
      throw error;
    }
  }

  /**
   * Ricerca avanzata prodotti con filtri
   */
  async searchProducts(searchParams: SearchProductsServiceRequest): Promise<SearchProductsResponseData> { 
    try {
      // Validazione parametri di ricerca
      this.validateSearchParams(searchParams);

      // Normalizza i parametri di paginazione
      const page = searchParams.page || 1;
      const limit = Math.min(searchParams.limit || 50, 100); // Max 100 results per page
      const offset = (page - 1) * limit;

      // Normalizza i parametri
      const filters = {
        name: searchParams.name?.trim(),
        priceMin: searchParams.priceMin,
        priceMax: searchParams.priceMax,
        productCode: searchParams.productCode?.trim().toUpperCase(),
        limit,
        offset
      };

      // Esegui ricerca
      const { products: productsWithInventory, total } = await this.productRepository.searchProducts(filters);

      // Mappa i risultati
      const products = productsWithInventory
        .filter(p => p.currentVersion) // Solo prodotti con versione corrente
        .map(p => ({
          productCode: p.productMaster.productCode,
          name: p.currentVersion!.name,
          description: p.currentVersion!.description,
          price: p.currentVersion!.price,
          availableQuantity: p.inventory?.availableQuantity || 0,
          reservedQuantity: p.inventory?.reservedQuantity || 0,
          safetyStock: p.inventory?.safetyStock || 0,
          createdBy: p.productMaster.createdBy || 'system',
          createdAt: p.productMaster.createdAt,
          updatedBy: p.currentVersion!.updatedBy || 'system',
          lastUpdate: p.currentVersion!.lastUpdate,
          isActive: p.currentVersion!.isActive
        }));

      const totalPages = Math.ceil(total / limit);

      return {
        items: products,
        total,
        page,
        totalPages
      };
    } catch (error) {
      errorEmitter.emitBusinessError(error as Error, {
        path: 'ProductService.searchProducts'
      });
      throw error;
    }
  }

  /**
   * Validazione parametri di ricerca
   */
  private validateSearchParams(searchParams: SearchProductsServiceRequest): void {
    if (searchParams.priceMin !== undefined && searchParams.priceMin < 0) {
      throw createError('Minimum price must be non-negative', 400);
    }

    if (searchParams.priceMax !== undefined && searchParams.priceMax < 0) {
      throw createError('Maximum price must be non-negative', 400);
    }

    if (searchParams.priceMin !== undefined && searchParams.priceMax !== undefined) {
      if (searchParams.priceMin > searchParams.priceMax) {
        throw createError('Minimum price cannot be greater than maximum price', 400);
      }
    }

    if (searchParams.limit !== undefined) {
      if (!Number.isInteger(searchParams.limit) || searchParams.limit <= 0) {
        throw createError('Limit must be a positive integer', 400);
      }
      if (searchParams.limit > 100) {
        throw createError('Limit cannot exceed 100', 400);
      }
    }

    if (searchParams.page !== undefined) {
      if (!Number.isInteger(searchParams.page) || searchParams.page < 1) {
        throw createError('Page must be a positive integer', 400);
      }
    }

    // Verifica che almeno un criterio di ricerca sia specificato
    if (!searchParams.name && 
        !searchParams.productCode && 
        searchParams.priceMin === undefined && 
        searchParams.priceMax === undefined) {
      throw createError('At least one search criterion must be specified', 400);
    }
  }
}