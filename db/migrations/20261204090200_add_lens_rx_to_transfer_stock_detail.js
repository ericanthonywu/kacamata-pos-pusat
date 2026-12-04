/**
 * @param { import("knex").Knex } knex
 */
exports.up = async function (knex) {
  await knex.schema.alterTable('transfer_stock_detail', (t) => {
    t.string('sph_r', 50);
    t.string('sph_l', 50);
    t.string('cyl_r', 50);
    t.string('cyl_l', 50);
    t.string('add_r', 50);
    t.string('add_l', 50);
  });
};

/**
 * @param { import("knex").Knex } knex
 */
exports.down = async function (knex) {
  await knex.schema.alterTable('transfer_stock_detail', (t) => {
    t.dropColumns('sph_r', 'sph_l', 'cyl_r', 'cyl_l', 'add_r', 'add_l');
  });
};
