const pool = require('../../database/db');

const getAllProducts = async () => {
  const query = `
    SELECT *
    FROM products
    WHERE is_active = true
    ORDER BY created_at DESC
  `;

  const result = await pool.query(query);

  return result.rows;
};

const createProduct = async ({
  company_id,
  name,
  code,
  category,
  unit,
  price,
}) => {
  const query = `
    INSERT INTO products (
      company_id,
      name,
      code,
      category,
      unit,
      price
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *
  `;

  const values = [
    company_id,
    name,
    code,
    category,
    unit,
    price,
  ];

  const result = await pool.query(query, values);

  return result.rows[0];
};

module.exports = {
  getAllProducts,
  createProduct,
};