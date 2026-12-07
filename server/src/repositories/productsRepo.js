// All SQL for the products table. Maps snake_case rows to the Product object of the API
// contract. The customer methods only see active products; the admin methods see all.

const UNIQUE_VIOLATION = "SQLITE_CONSTRAINT_UNIQUE";
const EFFECTIVE_PRICE = "COALESCE(p.discount_price, p.price)";
const NOW = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

const SELECT_PRODUCT = `
  SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM products p
  JOIN categories c ON c.id = p.category_id`;

const FROM_ACTIVE_PRODUCTS = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  WHERE p.is_active = 1`;

const SELECT_ACTIVE_PRODUCT = `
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

// Lower-cases for searching. Turkish rules turn İ into i and Ş into ş; the dotless ı is then
// treated as i, so typing "WHITE" in capitals still finds "White Bread".
function foldText(text) {
  return text.toLocaleLowerCase("tr").replaceAll("ı", "i");
}

// Escapes % and _ so a search for "50%" is a literal search, not a wildcard.
function toLikePattern(text) {
  return `%${foldText(text).replace(/[\\%_]/g, "\\$&")}%`;
}

const SEARCH_CONDITION = "(fold(p.name) LIKE ? ESCAPE '\\' OR fold(p.brand) LIKE ? ESCAPE '\\')";

function buildCustomerFilters({ category, q, onSale, inStock, minPrice, maxPrice }) {
  const conditions = [];
  const params = [];

  if (category !== undefined) {
    conditions.push("c.slug = ?");
    params.push(category);
  }
  if (q !== undefined) {
    conditions.push(SEARCH_CONDITION);
    params.push(toLikePattern(q), toLikePattern(q));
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

// stock: "all" | "low" | "out", active: "all" | true | false (already validated)
function buildAdminFilters({ q, category, stock, active }) {
  const conditions = [];
  const params = [];

  if (q !== undefined) {
    conditions.push(SEARCH_CONDITION);
    params.push(toLikePattern(q), toLikePattern(q));
  }
  if (category !== undefined) {
    conditions.push("p.category_id = ?");
    params.push(category);
  }
  if (stock === "low") {
    conditions.push("p.stock <= p.low_stock_threshold");
  }
  if (stock === "out") {
    conditions.push("p.stock = 0");
  }
  if (active !== "all") {
    conditions.push("p.is_active = ?");
    params.push(active ? 1 : 0);
  }

  return {
    where: conditions.length > 0 ? ` WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

// Values for the INSERT / UPDATE of a full product (PUT replaces every field).
function toColumnValues(fields) {
  return [
    fields.categoryId,
    fields.barcode,
    fields.name,
    fields.brand,
    fields.description,
    fields.imageUrl,
    fields.unit,
    fields.price,
    fields.discountPrice,
    fields.stock,
    fields.lowStockThreshold,
    fields.isActive ? 1 : 0,
  ];
}

export function createProductsRepo(db) {
  // SQLite's LOWER() only handles ASCII; this also folds Turkish letters (İ, Ş, Ü ...).
  db.function("fold", { deterministic: true }, (text) => (text === null ? null : foldText(text)));

  const selectActiveById = db.prepare(`${SELECT_ACTIVE_PRODUCT} AND p.id = ?`);
  const selectById = db.prepare(`${SELECT_PRODUCT} WHERE p.id = ?`);
  const selectRelated = db.prepare(`
    ${SELECT_ACTIVE_PRODUCT} AND p.category_id = ? AND p.id != ?
    ORDER BY ${ORDER_BY.newest}
    LIMIT ?`);
  const insertProduct = db.prepare(`
    INSERT INTO products (category_id, barcode, name, brand, description, image_url, unit,
                          price, discount_price, stock, low_stock_threshold, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  const replaceProduct = db.prepare(`
    UPDATE products
    SET category_id = ?, barcode = ?, name = ?, brand = ?, description = ?, image_url = ?,
        unit = ?, price = ?, discount_price = ?, stock = ?, low_stock_threshold = ?,
        is_active = ?, updated_at = ${NOW}
    WHERE id = ?`);
  const patchProduct = db.prepare(`
    UPDATE products
    SET stock = COALESCE(?, stock), is_active = COALESCE(?, is_active), updated_at = ${NOW}
    WHERE id = ?`);
  // Only succeeds while the stock is still enough, so it can never go below 0.
  const decreaseStockRow = db.prepare(`
    UPDATE products SET stock = stock - ?, updated_at = ${NOW}
    WHERE id = ? AND stock >= ?`);
  const increaseStockRow = db.prepare(`
    UPDATE products SET stock = stock + ?, updated_at = ${NOW}
    WHERE id = ?`);
  const deleteProduct = db.prepare("DELETE FROM products WHERE id = ?");
  const selectOrderItem = db.prepare("SELECT 1 FROM order_items WHERE product_id = ? LIMIT 1");

  function findById(id) {
    const row = selectById.get(id);
    return row ? toProduct(row) : null;
  }

  // Runs a write; a duplicate barcode (the only UNIQUE column besides the id) gives null.
  function runUnique(write) {
    try {
      return write();
    } catch (error) {
      if (error.code === UNIQUE_VIOLATION) {
        return null;
      }
      throw error;
    }
  }

  return {
    /**
     * Active products matching the filters, one page of them plus the total count.
     * @param {object} query already validated: { category, q, sort, onSale, inStock, minPrice, maxPrice, page, limit }
     */
    search(query) {
      const { where, params } = buildCustomerFilters(query);
      const offset = (query.page - 1) * query.limit;

      const { total } = db
        .prepare(`SELECT COUNT(*) AS total ${FROM_ACTIVE_PRODUCTS}${where}`)
        .get(...params);
      const rows = db
        .prepare(`${SELECT_ACTIVE_PRODUCT}${where} ORDER BY ${ORDER_BY[query.sort]} LIMIT ? OFFSET ?`)
        .all(...params, query.limit, offset);

      return { items: rows.map(toProduct), total };
    },

    /** One active product, or null when it does not exist or is hidden. */
    findActiveById(id) {
      const row = selectActiveById.get(id);
      return row ? toProduct(row) : null;
    },

    /** The active products among the given ids (missing and hidden ones are left out). */
    findActiveByIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      // One "?" per id; the ids themselves are always bound parameters.
      const placeholders = ids.map(() => "?").join(", ");
      return db
        .prepare(`${SELECT_ACTIVE_PRODUCT} AND p.id IN (${placeholders})`)
        .all(...ids)
        .map(toProduct);
    },

    /** Up to `limit` other active products of the same category. */
    findRelated(product, limit) {
      return selectRelated.all(product.category.id, product.id, limit).map(toProduct);
    },

    /** Admin list: hidden products included, newest first (lowest stock first for stock=low). */
    searchAdmin(query) {
      const { where, params } = buildAdminFilters(query);
      const offset = (query.page - 1) * query.limit;
      const orderBy = query.stock === "low" ? "p.stock ASC, p.id ASC" : ORDER_BY.newest;

      const { total } = db
        .prepare(`SELECT COUNT(*) AS total FROM products p${where}`)
        .get(...params);
      const rows = db
        .prepare(`${SELECT_PRODUCT}${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
        .all(...params, query.limit, offset);

      return { items: rows.map(toProduct), total };
    },

    /** Any product, active or hidden, or null. */
    findById,

    /** Inserts a product. Returns it, or null when the barcode is already used. */
    create(fields) {
      return runUnique(() => {
        const { lastInsertRowid } = insertProduct.run(...toColumnValues(fields));
        return findById(Number(lastInsertRowid));
      });
    },

    /** Replaces every field. Returns the product, or null when the barcode is already used. */
    replace(id, fields) {
      return runUnique(() => {
        replaceProduct.run(...toColumnValues(fields), id);
        return findById(id);
      });
    },

    /** Changes only the fields that are given (stock, isActive). */
    patch(id, { stock, isActive }) {
      const activeValue = isActive === undefined ? null : Number(isActive);
      patchProduct.run(stock ?? null, activeValue, id);
      return findById(id);
    },

    /** Takes quantity out of stock. Returns false (and changes nothing) when there is not enough. */
    decreaseStock(id, quantity) {
      return decreaseStockRow.run(quantity, id, quantity).changes === 1;
    },

    /** Puts quantity back into stock (a cancelled order). */
    increaseStock(id, quantity) {
      increaseStockRow.run(quantity, id);
    },

    hasOrders(id) {
      return selectOrderItem.get(id) !== undefined;
    },

    remove(id) {
      deleteProduct.run(id);
    },
  };
}
