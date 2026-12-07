// All SQL for the coupons table. Maps rows to the Coupon object of the API contract.

const UNIQUE_VIOLATION = "SQLITE_CONSTRAINT_UNIQUE";

function toCoupon(row) {
  return {
    id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    minOrder: row.min_order,
    expiresAt: row.expires_at,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
  };
}

// Values for INSERT / UPDATE of a full coupon (PUT replaces every field).
function toColumnValues(fields) {
  return [
    fields.code,
    fields.type,
    fields.value,
    fields.minOrder,
    fields.expiresAt,
    fields.isActive ? 1 : 0,
  ];
}

export function createCouponsRepo(db) {
  const selectAll = db.prepare("SELECT * FROM coupons ORDER BY created_at DESC, id DESC");
  const selectById = db.prepare("SELECT * FROM coupons WHERE id = ?");
  const selectByCode = db.prepare("SELECT * FROM coupons WHERE code = ?");
  const insertCoupon = db.prepare(
    `INSERT INTO coupons (code, type, value, min_order, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const replaceCoupon = db.prepare(
    `UPDATE coupons SET code = ?, type = ?, value = ?, min_order = ?, expires_at = ?, is_active = ?
     WHERE id = ?`,
  );

  function findById(id) {
    const row = selectById.get(id);
    return row ? toCoupon(row) : null;
  }

  // Runs a write; a duplicate code (the only UNIQUE column besides the id) gives null.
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
    /** Newest first. */
    findAll() {
      return selectAll.all().map(toCoupon);
    },

    findById,

    /** @param {string} code upper case */
    findByCode(code) {
      const row = selectByCode.get(code);
      return row ? toCoupon(row) : null;
    },

    /** Inserts a coupon. Returns it, or null when the code already exists. */
    create(fields) {
      return runUnique(() => findById(Number(insertCoupon.run(...toColumnValues(fields)).lastInsertRowid)));
    },

    /** Replaces every field. Returns the coupon, or null when the code is taken by another coupon. */
    replace(id, fields) {
      return runUnique(() => {
        replaceCoupon.run(...toColumnValues(fields), id);
        return findById(id);
      });
    },
  };
}
