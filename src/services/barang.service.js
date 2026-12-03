const repo = require('../repositories/barang.repository');
const bhfRepo = require('../repositories/bukti-hitung-fisik.repository');

exports.getAll = function (filters) { return repo.findAll(filters); };
exports.getDatatablesData = function (params) { return repo.getDatatablesData(params); };
exports.getById = function (id) { return repo.findById(id); };
exports.search = function (q, kategori_nama, limit) { return repo.search(q, kategori_nama, limit); };

function normalizeRxValue(val) {
  if (val === null || val === undefined) return '';
  let s = String(val).trim();
  if (!s || s === '0' || s === '0.00' || s === '+0' || s === '-0' || s === '+0.00' || s === '-0.00') return '';
  if (s.startsWith('+')) s = s.substring(1);
  const num = parseFloat(s);
  if (!isNaN(num)) {
    if (Math.abs(num) >= 25 && !s.includes('.')) return (num / 100).toFixed(2);
    return num.toFixed(2);
  }
  return s.toLowerCase();
}

function getRxSignature(item) {
  return [item.sph_r, item.cyl_r, item.add_r, item.sph_l, item.cyl_l, item.add_l]
    .map(normalizeRxValue)
    .join('|');
}

async function ensureUniqueBarang(data, excludeId = null) {
  const candidates = await repo.findActiveByName(data.nama_barang, excludeId);
  if (candidates.length === 0) return;

  const targetRx = getRxSignature(data);
  const duplicate = candidates.find(c => getRxSignature(c) === targetRx);
  if (duplicate) {
    const hasRx = targetRx.replace(/\|/g, '') !== '';
    const msg = hasRx
      ? `Barang "${data.nama_barang.trim()}" dengan ukuran resep yang sama sudah ada`
      : `Barang dengan nama "${data.nama_barang.trim()}" sudah ada`;
    throw Object.assign(new Error(msg), { status: 400 });
  }
}

exports.create = async function (data) {
  if (!data.nama_barang || !data.nama_barang.trim()) throw Object.assign(new Error('Nama barang harus diisi'), { status: 400 });
  await ensureUniqueBarang(data);
  const barcode_id = await repo.generateBarcodeId();
  return repo.create({
    nama_barang: data.nama_barang.trim(),
    kategori_id: data.kategori_id || null,
    qty: (data.qty === '' || data.qty == null) ? 0 : parseInt(data.qty),
    harga_jual: parseFloat(data.harga_jual) || 0,
    sph_r: data.sph_r || null,
    sph_l: data.sph_l || null,
    cyl_r: data.cyl_r || null,
    cyl_l: data.cyl_l || null,
    add_r: data.add_r || null,
    add_l: data.add_l || null,
    barcode_id,
  });
};

exports.update = async function (id, data, options = {}) {
  if (!data.nama_barang || !data.nama_barang.trim()) throw Object.assign(new Error('Nama barang harus diisi'), { status: 400 });
  await ensureUniqueBarang(data, id);

  const { log_hitung_fisik, user_nama } = options;

  // If logging requested, fetch current barang to compare qty
  let oldBarang = null;
  if (log_hitung_fisik) {
    oldBarang = await repo.findById(id);
    if (!oldBarang) throw Object.assign(new Error('Barang tidak ditemukan'), { status: 404 });
  }

  const updateData = {
    nama_barang: data.nama_barang.trim(),
    kategori_id: data.kategori_id || null,
    qty: (data.qty === '' || data.qty == null) ? 0 : parseInt(data.qty),
    harga_jual: parseFloat(data.harga_jual) || 0,
    sph_r: data.sph_r || null,
    sph_l: data.sph_l || null,
    cyl_r: data.cyl_r || null,
    cyl_l: data.cyl_l || null,
    add_r: data.add_r || null,
    add_l: data.add_l || null,
  };

  const result = await repo.update(id, updateData);

  // Create bukti hitung fisik log if requested and stock actually changed
  if (log_hitung_fisik && oldBarang) {
    const oldQty = parseInt(oldBarang.qty);
    const newQty = parseInt(updateData.qty);

    if (oldQty !== newQty) {
      await bhfRepo.create({
        barang_id: id,
        nama_barang: oldBarang.nama_barang,
        barcode_id: oldBarang.barcode_id || '',
        qty_sebelum: oldQty,
        qty_sesudah: newQty,
        selisih: newQty - oldQty,
        diubah_oleh: user_nama || '',
      });
    }
  }

  return result;
};

exports.del = function (id) { return repo.del(id); };

exports.bulkDel = async function (ids) {
  const validIds = [...new Set((ids || []).map(id => parseInt(id, 10)).filter(id => Number.isInteger(id) && id > 0))];
  if (validIds.length === 0) {
    throw Object.assign(new Error('Pilih minimal satu barang untuk dihapus'), { status: 400 });
  }
  return repo.bulkDel(validIds);
};
