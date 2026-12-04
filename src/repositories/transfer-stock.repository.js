const db = require('../config/database');

const HEADER_TABLE = 'transfer_stock';
const DETAIL_TABLE = 'transfer_stock_detail';

exports.createTransferRecord = async function (headerData, detailsData, trx) {
  const conn = trx || db;
  const [header] = await conn(HEADER_TABLE).insert(headerData).returning('*');

  if (Array.isArray(detailsData) && detailsData.length > 0) {
    const rows = detailsData.map((d) => ({
      ...d,
      transfer_stock_id: header.id,
    }));
    await conn(DETAIL_TABLE).insert(rows);
  }

  return header;
};

exports.updateBranchSync = function (id, branchSynced, branchNote) {
  return db(HEADER_TABLE)
    .where('id', id)
    .update({
      branch_synced: Boolean(branchSynced),
      branch_note: branchNote || null,
    });
};

exports.findHeaderById = function (id) {
  return db(HEADER_TABLE).where('id', id).first();
};

exports.findDetailsByTransferId = function (transferStockId) {
  return db(DETAIL_TABLE)
    .select(
      `${DETAIL_TABLE}.*`,
      'barang.sph_r as b_sph_r',
      'barang.cyl_r as b_cyl_r',
      'barang.add_r as b_add_r',
      'barang.sph_l as b_sph_l',
      'barang.cyl_l as b_cyl_l',
      'barang.add_l as b_add_l'
    )
    .leftJoin('barang', `${DETAIL_TABLE}.local_barang_id`, 'barang.id')
    .where(`${DETAIL_TABLE}.transfer_stock_id`, transferStockId)
    .orderBy(`${DETAIL_TABLE}.id`, 'asc');
};

exports.getDatatablesData = async function (params) {
  const { start = 0, length = 10, search, order, columns: dtColumns } = params;

  const totalCountRes = await db(HEADER_TABLE).count('id as count').first();
  const recordsTotal = parseInt(totalCountRes.count, 10) || 0;

  let baseQuery = db(HEADER_TABLE);

  if (search && search.value) {
    const term = `%${search.value}%`;
    baseQuery = baseQuery.where(function () {
      this.where('tujuan', 'ilike', term)
        .orWhere('notes', 'ilike', term)
        .orWhere('user_nama', 'ilike', term)
        .orWhere('branch_note', 'ilike', term)
        .orWhereExists(function () {
          this.select(db.raw(1))
            .from(DETAIL_TABLE)
            .whereRaw('transfer_stock_detail.transfer_stock_id = transfer_stock.id')
            .andWhere(function () {
              this.where('local_barang_nama', 'ilike', term)
                .orWhere('barcode_id', 'ilike', term)
                .orWhere('external_barang_nama', 'ilike', term);
            });
        });
    });
  }

  const filteredCountRes = await baseQuery.clone().count('id as count').first();
  const recordsFiltered = parseInt(filteredCountRes.count, 10) || 0;

  const allowedOrderCols = new Set([
    'id',
    'tanggal',
    'created_at',
    'tujuan',
    'user_nama',
    'total_items',
    'total_qty',
    'branch_synced',
  ]);

  if (order && order.length > 0) {
    const colIndex = parseInt(order[0].column, 10);
    const dir = order[0].dir === 'asc' ? 'asc' : 'desc';
    const colName = dtColumns?.[colIndex]?.data;
    if (colName && allowedOrderCols.has(colName)) {
      baseQuery = baseQuery.orderBy(colName, dir);
    } else {
      baseQuery = baseQuery.orderBy('created_at', 'desc');
    }
  } else {
    baseQuery = baseQuery.orderBy('created_at', 'desc');
  }

  const parsedLength = parseInt(length, 10);
  const parsedStart = parseInt(start, 10) || 0;
  if (parsedLength > 0) {
    baseQuery = baseQuery.limit(parsedLength).offset(parsedStart);
  }

  const data = await baseQuery.select('*');

  return {
    recordsTotal,
    recordsFiltered,
    data,
  };
};
