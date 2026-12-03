/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function (knex) {
  await knex.schema.createTable('transfer_stock', (t) => {
    t.increments('id').primary();
    t.date('tanggal').notNullable();
    t.string('tujuan', 100).notNullable().defaultTo('Cabang Ketapang');
    t.integer('total_items').notNullable().defaultTo(0);
    t.integer('total_qty').notNullable().defaultTo(0);
    t.text('notes');
    t.boolean('branch_synced').notNullable().defaultTo(false);
    t.text('branch_note');
    t.integer('user_id');
    t.string('user_nama', 100);
    t.timestamp('created_at').defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('transfer_stock_detail', (t) => {
    t.increments('id').primary();
    t.integer('transfer_stock_id')
      .notNullable()
      .references('id')
      .inTable('transfer_stock')
      .onDelete('CASCADE');
    t.integer('local_barang_id');
    t.string('local_barang_nama', 255).notNullable();
    t.string('barcode_id', 100);
    t.string('external_barang_id', 100);
    t.string('external_barang_nama', 255);
    t.integer('qty').notNullable();
    t.integer('old_qty');
    t.integer('new_qty');
  });
};

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('transfer_stock_detail');
  await knex.schema.dropTableIfExists('transfer_stock');
};
