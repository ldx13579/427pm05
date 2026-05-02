const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, reportController.createReport);

router.get('/my', authenticate, reportController.getMyReports);

router.get('/pending/count', authenticate, authorize('admin', 'moderator'), reportController.getPendingCount);

router.get('/:reportId', authenticate, authorize('admin', 'moderator'), reportController.getReportById);

router.get('/', authenticate, authorize('admin', 'moderator'), reportController.getReports);

router.put('/:reportId/handle', authenticate, authorize('admin', 'moderator'), reportController.handleReport);

module.exports = router;
