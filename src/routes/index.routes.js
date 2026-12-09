const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs/promises');
const os = require('os');
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

const auth = require('../middleware/auth');
const { requireAdmin, requireStrictAdmin, requireAdminOrGudang } = require('../middleware/rbac');

const pembayaranPembelianService = require('../services/pembayaran-pembelian.service');
const pembayaranPenjualanService = require('../services/pembayaran-penjualan.service');
const laporanService = require('../services/laporan.service');
const kategoriService = require('../services/kategori.service');
const { todayStr, firstDayOfMonth } = require('../utils/date.helper');

// Auth routes
router.use('/', require('./auth.routes'));

// Role 'gudang' hanya diizinkan cek stok (/stock-gudang, /barang/dt, dan /logout)
router.use((req, res, next) => {
  if (req.session?.user?.hak_akses === 'gudang') {
    const p = req.path;
    const isAllowed = p === '/stock-gudang' ||
                      p.startsWith('/stock-gudang/') ||
                      p === '/barang/dt' ||
                      p === '/logout';
    if (!isAllowed) {
      if (req.xhr || req.headers.accept?.includes('application/json')) {
        return res.status(403).json({ success: false, message: 'Akses ditolak untuk role gudang' });
      }
      return res.redirect('/stock-gudang');
    }
  }
  next();
});

// Dashboard
router.get('/', auth, async (req, res, next) => {
  try {
    const today = todayStr();
    const fom = firstDayOfMonth();
    const isAdmin = ['admin', 'admin-assistant'].includes(req.session?.user?.hak_akses);

    const promises = [
      laporanService.getDashboardSummary(today, fom),
    ];
    // Admin-only: hutang alerts
    if (isAdmin) {
      promises.push(pembayaranPembelianService.getUnpaid());
      promises.push(pembayaranPenjualanService.getUnpaid());
    }

    const [summary, hutangPembelian, hutangPenjualan] = await Promise.all(promises);

    const totalHutangPembelian = hutangPembelian?.reduce((s, p) => s + (parseFloat(p.total_harga) - parseFloat(p.total_dibayar)), 0) ?? 0;
    const totalHutangPenjualan = hutangPenjualan?.reduce((s, p) => s + (parseFloat(p.total) - parseFloat(p.total_dibayar)), 0) ?? 0;

    res.render('dashboard', {
      title: 'Dashboard', activePage: 'dashboard',
      summary,
      hutangPembelian: hutangPembelian ?? [],
      hutangPenjualan: hutangPenjualan ?? [],
      totalHutangPembelian, totalHutangPenjualan,
      today, firstOfMonth: fom,
    });
  } catch (err) { next(err); }
});

// Dashboard API endpoints
router.get('/api/dashboard/top-barang', auth, async (req, res) => {
  try {
    const data = await laporanService.getTopBarang(req.query.from || firstDayOfMonth(), req.query.to || todayStr(), 10);
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/api/dashboard/daily-trend', auth, async (req, res) => {
  try {
    const data = await laporanService.getDailyTrend(req.query.from || firstDayOfMonth(), req.query.to || todayStr());
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/api/dashboard/recent-pelanggan', auth, async (req, res) => {
  try {
    const data = await laporanService.getRecentPelanggan(5);
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/api/dashboard/sales-performance', auth, requireStrictAdmin, async (req, res) => {
  try {
    const data = await laporanService.getSalesPerformance(req.query.from || firstDayOfMonth(), req.query.to || todayStr());
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/api/dashboard/kategori-breakdown', auth, async (req, res) => {
  try {
    const data = await laporanService.getKategoriBreakdown(req.query.from || firstDayOfMonth(), req.query.to || todayStr());
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// Stock Gudang (read-only, reuses barang data)
router.get('/stock-gudang', auth, async (req, res, next) => {
  try {
    const kategoriList = await kategoriService.getAll();
    res.render('stock-gudang/index', { title: 'Stock Gudang', kategoriList, activePage: 'stock-gudang' });
  } catch (err) { next(err); }
});

// Application Routes
router.use('/kategori', requireAdmin, require('./kategori.routes'));
router.use('/metode-pembayaran', auth, require('./metode-pembayaran.routes'));
router.use('/barang', require('./barang.routes'));
router.use('/supplier', requireAdmin, require('./supplier.routes'));
router.use('/pelanggan', require('./pelanggan.routes'));
router.use('/sales', requireAdmin, require('./sales.routes'));
router.use('/pengguna', requireStrictAdmin, require('./pengguna.routes'));
router.use('/penjualan', require('./penjualan.routes'));
router.use('/pembelian', require('./pembelian.routes'));
router.use('/pembelian-retur', requireAdmin, require('./pembelian-retur.routes'));
router.use('/penjualan-retur', requireAdmin, require('./penjualan-retur.routes'));
router.use('/pembayaran-pembelian', requireAdmin, require('./pembayaran-pembelian.routes'));
router.use('/pembayaran-penjualan', require('./pembayaran-penjualan.routes'));
router.use('/laporan', require('./laporan.routes'));
router.use('/bukti-hitung-fisik', require('./bukti-hitung-fisik.routes'));
router.use('/transfer-stock', auth, requireAdmin, require('./transfer-stock.routes'));

// Penjualan Nota API (Called by kacamata-pos-print microservice)
const penjualanController = require('../controllers/penjualan.controller');
router.get('/api/penjualan/nota/:no_nota', penjualanController.getByNoNota);

// Print API
router.post('/api/print/raw', auth, async (req, res) => {
  const { textData, printerName } = req.body;
  if (!textData || !printerName) {
    return res.status(400).json({ success: false, message: 'Data teks dan nama printer harus diisi' });
  }

  const tempFile = path.join(os.tmpdir(), 'nota_temp.txt');
  try {
    await fs.writeFile(tempFile, textData, 'utf8');

    // Build print command. We use standard Windows UNC path: \\COMPUTERNAME\SharedPrinterName
    const host = os.hostname();
    const printCommand = `copy /b "${tempFile}" "\\\\${host}\\${printerName}"`;

    await execAsync(printCommand);
    res.json({ success: true, message: 'Nota berhasil dicetak' });
  } catch (error) {
    console.error('Print Error:', error);
    res.status(500).json({ success: false, message: 'Gagal nge-print. Pastikan printer sudah di-share dengan nama: ' + printerName });
  } finally {
    fs.unlink(tempFile).catch(() => {}); // cleanup, ignore error jika file tidak ada
  }
});

module.exports = router;
