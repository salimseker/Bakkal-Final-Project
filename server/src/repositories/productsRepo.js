// All SQL for the products table (customer-facing, active products only).
// Maps snake_case rows to the Product object of the API contract.

const EFFECTIVE_PRICE = "COALESCE(p.discount_price, p.price)";

const FROM_ACTIVE_PRODUCTS = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.is_active = 1`;

const SELECT_PRODUCT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug
  ${FROM_ACTIVE_PRODUCTS}`;

// The sort option picks one of these fixed fragments; user text is never put into SQL.
const ORDER_BY = {
  newest: "p.created_at DESC, p.id DESC",
  price_asc: `${EFFECTIVE_PRICE} ASC, p.id ASC`,
  price_desc: `${EFFECTIVE_PRICE} DESC, p.id ASC`,
  name_asc: "p.name COLLATE NOCASE ASC, p.id ASC",
};

export function getStockStatus(stock, lowStockThreshold) {
  if (stock === 0) {
    return "out";
  }
  return stock <= lowStockThreshold ? "low" : "in_stock";
}

export function toProduct(row) {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    barcode: row.barcode,
    description: row.description,
    imageUrl: row.image_url,
    unit: row.unit,
    price: row.price,
    discountPrice: row.discount_price,
    effectivePrice: row.discount_price ?? row.price,
    stock: row.stock,
    lowStockThreshold: row.low_stock_threshold,
    stockStatus: getStockStatus(row.stock, row.low_stock_threshold),
    isActive: row.is_active === 1,
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// Escapes % and _ so a search for "50%" is a literal search, not a wildcard.
function toLikePattern(text) {
  return `%${text.toLocaleLowerCase("tr").replace(/[\\%_]/g, "\\$&")}%`;
}

function buildFilters({ category, q, onSale, inStock, minPrice, maxPrice }) {
  const conditions = [];
  const params = [];

  if (category !== undefined) {
    conditions.push("c.slug = ?");
    params.push(category);
  }
  if (q !== undefined) {
    const pattern = toLikePattern(q);
    conditions.push("(fold(p.name) LIKE ? ESCAPE '\\' OR fold(p.brand) LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }
  if (onSale) {
    conditions.push("p.discount_price IS NOT NULL");
  }
  if (inStock) {
    conditions.push("p.stock > 0");
  }
  if (minPrice !== undefined) {
    conditions.push(`${EFFECTIVE_PRICE} >= ?`);
    params.push(minPrice);
  }
  if (maxPrice !== undefined) {
    conditions.push(`${EFFECTIVE_PRICE} <= ?`);
    params.push(maxPrice);
  }

  return { where: conditions.map((condition) => ` AND ${condition}`).join(""), params };
}

export function createProductsRepo(db) {
  // SQLite's LOWER() only handles ASCII; this folds Turkish letters (İ, Ş, Ü ...) as well.
  db.function("fold", { deterministic: true }, (text) => text?.toLocaleLowerCase("tr") ?? null);

  const selectById = db.prepare(`${SELECT_PRODUCT} AND p.id = ?`);
  const selectRelated = db.prepare(`
    ${SELECT_PRODUCT} AND p.category_id = ? AND p.id != ?
    ORDER BY ${ORDER_BY.newest}
    LIMIT ?`);

  return {
    /**
     * Active products matching the filters, one page of them plus the total count.
     * @param {object} query already validated: { category, q, sort, onSale, inStock, minPrice, maxPrice, page, limit }
     */
    search(query) {
      const { where, params } = buildFilters(query);
      const offset = (query.page - 1) * query.limit;

      const { total } = db
        .prepare(`SELECT COUNT(*) AS total ${FROM_ACTIVE_PRODUCTS}${where}`)
        .get(...params);
      const rows = db
        .prepare(`${SELECT_PRODUCT}${where} ORDER BY ${ORDER_BY[query.sort]} LIMIT ? OFFSET ?`)
        .all(...params, query.limit, offset);

      return { items: rows.map(toProduct), total };
    },

    /** One active product, or null when it does not exist or is hidden. */
    findActiveById(id) {
      const row = selectById.get(id);
      return row ? toProduct(row) : null;
    },

    /** Up to `limit` other active products of the same category. */
    findRelated(product, limit) {
      return selectRelated.all(product.category.id, product.id, limit).map(toProduct);
    },
  };
}
