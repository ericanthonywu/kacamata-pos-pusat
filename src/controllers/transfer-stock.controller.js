const transferStockService = require('../services/transfer-stock.service');
const barangService = require('../services/barang.service');
const kategoriService = require('../services/kategori.service');
const { ok, fail } = require('../utils/response');

exports.index = async function (req, res, next) {
  try {
    const barangList = await barangService.getAll();
    const kategoriList = await kategoriService.getAll();
    const externalConfig = transferStockService.getExternalConfig();
    res.render('transfer-stock/index', {
      title: 'Transfer Stock',
      activePage: 'transfer-stock',
      barangList: barangList,
      kategoriList: kategoriList,
      externalConfig: externalConfig
    });
  } catch (err) {
    next(err);
  }
};

exports.getExternalItems = async function (req, res) {
  try {
    const result = await transferStockService.getExternalItems();
    ok(res, result);
  } catch (err) {
    fail(res, err);
  }
};

exports.executeTransfer = async function (req, res) {
  try {
    const result = await transferStockService.executeTransfer(req.body, req.session?.user);
    ok(res, result);
  } catch (err) {
    fail(res, err);
  }
};

exports.getHistoryDatatables = async function (req, res) {
  try {
    const result = await transferStockService.getHistoryDatatables(req.query);
    res.json({
      draw: parseInt(req.query.draw, 10) || 0,
      recordsTotal: result.recordsTotal,
      recordsFiltered: result.recordsFiltered,
      data: result.data,
    });
  } catch (err) {
    res.json({ error: err.message });
  }
};

exports.getHistoryDetail = async function (req, res) {
  try {
    const id = parseInt(req.params.id, 10);
    const result = await transferStockService.getHistoryDetail(id);
    ok(res, result);
  } catch (err) {
    fail(res, err);
  }
};
