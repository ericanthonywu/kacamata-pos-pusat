const laporanService = require('../services/laporan.service');
const salesService = require('../services/sales.service');
const { todayStr, firstDayOfMonth, getMonthRange } = require('../utils/date.helper');

exports.kas = async function (req, res, next) {
  try {
    const isAssistant = req.session?.user?.hak_akses === 'admin-assistant';
    const today = todayStr();
    const filters = {
      from: isAssistant ? today : (req.query.from || firstDayOfMonth()),
      to: isAssistant ? today : (req.query.to || today),
      sales_id: req.query.sales_id || null,
    };
    const [summary, salesList] = await Promise.all([
      laporanService.getKasReport(filters),
      salesService.getAll(),
    ]);
    res.render('laporan/kas', {
      title: 'Laporan Kas',
      summary: summary.summary,
      salesList,
      filters,
      activePage: 'laporan-kas',
    });
  } catch (err) { next(err); }
};

exports.kasDatatables = async function (req, res) {
  try {
    const isAssistant = req.session?.user?.hak_akses === 'admin-assistant';
    const query = isAssistant
      ? { ...req.query, from: todayStr(), to: todayStr() }
      : req.query;
    const result = await laporanService.getKasDatatablesData(query);
    res.json({
      draw: parseInt(req.query.draw),
      recordsTotal: result.recordsTotal,
      recordsFiltered: result.recordsFiltered,
      data: result.data,
    });
  } catch (err) {
    res.json({ error: err.message });
  }
};

exports.kasChart = async function (req, res) {
  try {
    const isAssistant = req.session?.user?.hak_akses === 'admin-assistant';
    const today = todayStr();
    const data = await laporanService.getKasChartData({
      from: isAssistant ? today : req.query.from,
      to: isAssistant ? today : req.query.to,
      sales_id: req.query.sales_id,
      // admin-assistant hanya boleh melihat grafik harian
      group_by: isAssistant ? 'day' : (req.query.group_by || 'day'),
    });
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
};

exports.komisi = async function (req, res, next) {
  try {
    const today = new Date();
    const bulan = req.query.bulan ? parseInt(req.query.bulan) : today.getMonth() + 1;
    const tahun = req.query.tahun ? parseInt(req.query.tahun) : today.getFullYear();
    const { from, to } = getMonthRange(bulan, tahun);

    const filters = {
      from, to, bulan, tahun,
      sales_id: req.query.sales_id || null,
      tipe: req.query.tipe || 'frame',
    };

    const [data, salesList] = await Promise.all([
      laporanService.getKomisiReport(filters),
      salesService.getAll()
    ]);

    const grandTotal = data.reduce((s, r) => s + (parseFloat(r.total_komisi) || 0), 0);
    res.render('laporan/komisi', {
      title: 'Laporan Komisi Sales',
      data, filters, grandTotal, salesList,
      activePage: 'laporan-komisi',
    });
  } catch (err) { next(err); }
};

exports.komisiDetail = async function (req, res, next) {
  try {
    const today = new Date();
    const bulan = req.query.bulan ? parseInt(req.query.bulan) : today.getMonth() + 1;
    const tahun = req.query.tahun ? parseInt(req.query.tahun) : today.getFullYear();
    const { from, to } = getMonthRange(bulan, tahun);

    const sales_id = req.params.sales_id;
    if (!sales_id) return res.redirect('/laporan/komisi');

    const filters = {
      from, to, bulan, tahun,
      sales_id: sales_id,
      tipe: req.query.tipe || 'frame',
    };

    const [details, sales] = await Promise.all([
      laporanService.getKomisiDetail(filters),
      salesService.getById(sales_id)
    ]);

    const grandTotal = details.reduce((s, r) => s + (parseFloat(r.nominal_komisi) || 0), 0);
    res.json({
      details, filters, grandTotal, sales
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
};
