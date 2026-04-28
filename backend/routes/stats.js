const express = require('express');
const router = express.Router();
const { statController } = require('../controllers');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/dashboard', authenticate, authorize('admin', 'moderator'), statController.getDashboardStats);
router.get('/trends', statController.getDailyTrends);
router.get('/hot-topics', statController.getHotTopics);
router.get('/user-locations', statController.getUserLocations);
router.get('/active-users', statController.getMostActiveUsers);
router.get('/category-distribution', statController.getCategoryDistribution);

module.exports = router;
