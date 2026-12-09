const router = require('express').Router();
const auth = require('../middleware/auth');
const c = require('../controllers/laporan.controller');
const marginC = require('../controllers/margin.controller');
const { requireStrictAdmin } = require('../middleware/rbac');

router.get('/kas', auth, c.kas);
router.get('/kas/dt', auth, c.kasDatatables);
router.get('/kas/chart', auth, c.kasChart);
router.get('/komisi', auth, requireStrictAdmin, c.komisi);
router.get('/komisi/detail/:sales_id', auth, requireStrictAdmin, c.komisiDetail);

// Margin analysis (strict admin only, bukan admin-assistant)
router.get('/margin', auth, requireStrictAdmin, marginC.index);
router.get('/margin/dt', auth, requireStrictAdmin, marginC.datatables);
router.get('/margin/detail/:id', auth, requireStrictAdmin, marginC.detail);
router.get('/margin/chart/trend', auth, requireStrictAdmin, marginC.chartTrend);
router.get('/margin/chart/top-items', auth, requireStrictAdmin, marginC.chartTopItems);
router.get('/margin/chart/status', auth, requireStrictAdmin, marginC.chartStatus);
router.get('/margin/chart/sales', auth, requireStrictAdmin, marginC.chartSalesMargin);

module.exports = router;
