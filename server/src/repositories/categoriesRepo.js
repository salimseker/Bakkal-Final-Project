// All SQL for the categories table. Maps rows to the Category object of the API contract.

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
  // productCount counts active products only; categories without any still show up (count 0).
  const selectAll = db.prepare(`
    SELECT c.id, c.name, c.slug, c.icon, COUNT(p.id) AS product_count
    FROM categories c
    LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
    GROUP BY c.id
    ORDER BY c.id
  `);

  return {
    findAll() {
      return selectAll.all().map(toCategory);
    },
  };
}
