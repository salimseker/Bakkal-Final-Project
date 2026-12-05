// All SQL for the categories table. Maps rows to the Category object of the API contract.

const UNIQUE_VIOLATION = "SQLITE_CONSTRAINT_UNIQUE";

// productCount counts active products only; categories without any still show up (count 0).
const SELECT_WITH_COUNT = `
  SELECT c.id, c.name, c.slug, c.icon, COUNT(p.id) AS product_count
  FROM categories c
  LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1`;

function toCategory(row) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    productCount: row.product_count,
  };
}

export function createCategoriesRepo(db) {
  const selectAll = db.prepare(`${SELECT_WITH_COUNT} GROUP BY c.id ORDER BY c.id`);
  const selectById = db.prepare(`${SELECT_WITH_COUNT} WHERE c.id = ? GROUP BY c.id`);
  const insertCategory = db.prepare("INSERT INTO categories (name, slug, icon) VALUES (?, ?, ?)");
  const updateCategory = db.prepare("UPDATE categories SET name = ?, slug = ?, icon = ? WHERE id = ?");
  const deleteCategory = db.prepare("DELETE FROM categories WHERE id = ?");
  const selectAnyProduct = db.prepare("SELECT 1 FROM products WHERE category_id = ? LIMIT 1");

  function findById(id) {
    const row = selectById.get(id);
    return row ? toCategory(row) : null;
  }

  // Runs a write; a duplicate name or slug gives null.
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
    findAll() {
      return selectAll.all().map(toCategory);
    },

    findById,

    /** Inserts a category. Returns it, or null when the name or slug already exists. */
    create({ name, slug, icon }) {
      return runUnique(() => findById(Number(insertCategory.run(name, slug, icon).lastInsertRowid)));
    },

    /** Replaces name, slug and icon. Returns the category, or null on a duplicate. */
    update(id, { name, slug, icon }) {
      return runUnique(() => {
        updateCategory.run(name, slug, icon, id);
        return findById(id);
      });
    },

    /** True when any product, active or hidden, still belongs to the category. */
    hasProducts(id) {
      return selectAnyProduct.get(id) !== undefined;
    },

    remove(id) {
      deleteCategory.run(id);
    },
  };
}
