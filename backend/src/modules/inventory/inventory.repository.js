const pool = require('../../database/db');

const createMovement = async ({
  company_id,
  product_id,
  created_by,
  type,
  quantity,
  unit_price,
  notes,
}) => {

  const client = await pool.connect();

  try {

    await client.query('BEGIN');

    // 1. crear movimiento
    const movementQuery = `
      INSERT INTO inventory_movements (
        company_id,
        product_id,
        created_by,
        type,
        quantity,
        unit_price,
        status,
        notes
      )
      VALUES ($1,$2,$3,$4,$5,$6,'APPROVED',$7)
      RETURNING *
    `;

    const movementValues = [
      company_id,
      product_id,
      created_by,
      type,
      quantity,
      unit_price,
      notes,
    ];

    const movementResult = await client.query(
      movementQuery,
      movementValues
    );

    // 2. buscar stock actual
    const stockQuery = `
      SELECT *
      FROM inventory_stock
      WHERE company_id = $1
        AND product_id = $2
      FOR UPDATE
    `;

    const stockResult = await client.query(
      stockQuery,
      [company_id, product_id]
    );

    let currentStock = 0;

    if (stockResult.rows.length > 0) {
      currentStock = Number(stockResult.rows[0].quantity);
    }

    // 3. calcular nuevo stock
    let newStock = currentStock;

    if (type === 'PURCHASE') {
        newStock += Number(quantity);
    }

    if (
        type === 'SALE' ||
        type === 'LOSS' ||
        type === 'DAMAGE'
    )    {
    newStock -= Number(quantity);
}

    if (newStock < 0) {
        throw new Error('Stock insuficiente');
}

    // 4. insertar o actualizar stock
    if (stockResult.rows.length === 0) {

      const insertStockQuery = `
        INSERT INTO inventory_stock (
          company_id,
          product_id,
          quantity
        )
        VALUES ($1,$2,$3)
      `;

      await client.query(insertStockQuery, [
        company_id,
        product_id,
        newStock,
      ]);

    } else {

      const updateStockQuery = `
        UPDATE inventory_stock
        SET quantity = $1,
            updated_at = now()
        WHERE company_id = $2
          AND product_id = $3
      `;

      await client.query(updateStockQuery, [
        newStock,
        company_id,
        product_id,
      ]);
    }

    await client.query('COMMIT');

    return movementResult.rows[0];

  } catch (error) {

    await client.query('ROLLBACK');

    throw error;

  } finally {

    client.release();

  }
};

const getStock = async () => {
  const query = `
    SELECT
      p.name,
      p.code,
      s.quantity,
      p.unit
    FROM inventory_stock s
    JOIN products p
      ON p.id = s.product_id
    ORDER BY p.name
  `;

  const result = await pool.query(query);

  return result.rows;
};

module.exports = {
  createMovement,
  getStock,
};