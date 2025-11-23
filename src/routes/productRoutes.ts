import { Router } from 'express';
import { ProductController } from '../controllers/ProductController';
import { domainRestriction } from '../middleware/domainRestriction';
import { corsMiddleware } from '../middleware/security';
import { authenticateTokenUser } from '../middleware/auth';

/**
 * Factory per creare le routes dei prodotti
 * @returns Router Express configurato
 */
export function createProductRoutes(): Router {
  const router = Router();
  
  // Istanziazione controller
  const productController = new ProductController();

  // Middleware per tutte le route dei prodotti
  router.use(corsMiddleware); // CORS abilitato per tutte le route prodotti
  router.use(domainRestriction); // Domains restriction abilitato per tutte le route prodotti
  router.use(authenticateTokenUser); // JWT richiesto per tutte le API prodotti

  /**
   * @route GET /api/products
   * @desc Lista tutti i prodotti attivi con quantità disponibile
   * @access Localhost only + JWT required
   */
  router.get('/', productController.getAllProducts);

  /**
   * @route GET /api/products/search
   * @desc Ricerca avanzata prodotti con filtri
   * @access Localhost only + JWT required
   */
  router.get('/search', productController.searchProducts);

  /**
   * @route GET /api/products/:productCode
   * @desc Inquiry prodotto specifico con quantità disponibile
   * @access Localhost only + JWT required
   */
  router.get('/:productCode', productController.getProductByCode);

  /**
   * @route POST /api/products
   * @desc Censimento nuovo prodotto
   * @access Localhost only + JWT required
   */
  router.post('/', productController.createProduct);

  /**
   * @route PATCH /api/products/:productCode
   * @desc Modifica prodotto (product_version: name, description, price)
   * @access Localhost only + JWT required
   */
  router.patch('/:productCode', productController.updateProduct);

  /**
   * @route PATCH /api/products/:productCode/inventory
   * @desc Censimento/modifica quantità disponibile del prodotto
   * @access Localhost only + JWT required
   */
  router.patch('/:productCode/inventory', productController.updateInventoryQuantity);

  /**
   * @route DELETE /api/products/:productCode
   * @desc Soft delete prodotto (product_version + quantità disponibile)
   * @access Localhost only + JWT required
   */
  router.delete('/:productCode', productController.deleteProduct);

  /**
   * @route POST /api/products/:productCode/restore
   * @desc Ripristino prodotto soft-deleted
   * @access Localhost only + JWT required
   */
  router.post('/:productCode/restore', productController.restoreProduct);

  return router;
}

export default createProductRoutes;