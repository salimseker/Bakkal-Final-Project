// All SQL for the addresses table. Every query is limited to one user, so another user's
// address can never be read or changed. Maps rows to the Address object of the API contract.

function toAddress(row) {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    district: row.district,
    fullAddress: row.full_address,
    isDefault: row.is_default === 1,
  };
}

export function createAddressesRepo(db) {
  const selectByUser = db.prepare(
    "SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, created_at DESC, id DESC",
  );
  const selectOwned = db.prepare("SELECT * FROM addresses WHERE id = ? AND user_id = ?");
  const countByUser = db.prepare("SELECT COUNT(*) AS total FROM addresses WHERE user_id = ?");
  const insertAddress = db.prepare(
    `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
     VALUES (?, ?, ?, ?, ?, 0)`,
  );
  const updateFields = db.prepare(
    `UPDATE addresses SET title = ?, city = ?, district = ?, full_address = ?
     WHERE id = ? AND user_id = ?`,
  );
  const clearDefault = db.prepare("UPDATE addresses SET is_default = 0 WHERE user_id = ?");
  const setDefault = db.prepare("UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?");
  const deleteAddress = db.prepare("DELETE FROM addresses WHERE id = ? AND user_id = ?");
  const selectNewest = db.prepare(
    "SELECT id FROM addresses WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 1",
  );

  function findOwned(userId, id) {
    const row = selectOwned.get(id, userId);
    return row ? toAddress(row) : null;
  }

  return {
    findByUser(userId) {
      return selectByUser.all(userId).map(toAddress);
    },

    findOwned,

    count(userId) {
      return countByUser.get(userId).total;
    },

    /** Inserts a non-default address and returns it. */
    insert(userId, { title, city, district, fullAddress }) {
      const { lastInsertRowid } = insertAddress.run(userId, title, city, district, fullAddress);
      return findOwned(userId, Number(lastInsertRowid));
    },

    update(userId, id, { title, city, district, fullAddress }) {
      updateFields.run(title, city, district, fullAddress, id, userId);
    },

    /** Makes one address the user's only default. */
    makeDefault(userId, id) {
      clearDefault.run(userId);
      setDefault.run(id, userId);
    },

    /** Makes the most recently created address the default (used after the default is deleted). */
    makeNewestDefault(userId) {
      const newest = selectNewest.get(userId);
      if (newest) {
        setDefault.run(newest.id, userId);
      }
    },

    remove(userId, id) {
      deleteAddress.run(id, userId);
    },
  };
}
