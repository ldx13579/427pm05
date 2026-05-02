const express = require('express');
const router = express.Router();
const { categoryController } = require('../controllers');
const { authenticate, authorize, optionalAuth } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.get('/', categoryController.getCategories);
router.get('/stats', categoryController.getCategoryStats);
router.get('/slug/:slug', optionalAuth, categoryController.getCategoryBySlug);
router.get('/:categoryId', optionalAuth, categoryController.getCategoryById);
router.post('/', authenticate, authorize('admin'), validate(schemas.createCategory), categoryController.createCategory);
router.put('/:categoryId', authenticate, authorize('admin'), categoryController.updateCategory);
router.delete('/:categoryId', authenticate, authorize('admin'), categoryController.deleteCategory);

module.exports = router;
