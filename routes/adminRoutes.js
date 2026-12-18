
const express = require('express');
const router = express.Router();

// Import admin controller
const adminController = require('../controllers/adminController');

// Import admin middleware
const isAdmin = require('../middleware/adminMiddleware');

// ===============================
// ADMIN DASHBOARD
// ===============================

router.get('/', isAdmin, adminController.getDashboard);

router.get('/dashboard', isAdmin, adminController.getDashboard);


// ===============================
// ORDER MANAGEMENT
// ===============================

router.post(
    '/orders/:orderId/status',
    isAdmin,
    adminController.updateOrderStatus
);


// ===============================
// PRODUCT MANAGEMENT
// ===============================

// View all products
router.get(
    '/products',
    isAdmin,
    adminController.getAdminProducts
);

// Add product page
router.get(
    '/products/add',
    isAdmin,
    adminController.getAddProduct
);

// Save new product
router.post(
    '/products/add',
    isAdmin,
    adminController.addProduct
);

// Edit product page
router.get(
    '/products/edit/:id',
    isAdmin,
    adminController.getEditProduct
);

// Update product
router.post(
    '/products/update/:id',
    isAdmin,
    adminController.updateProduct
);

// Delete product
router.post(
    '/products/delete/:id',
    isAdmin,
    adminController.deleteProduct
);

module.exports = router;
