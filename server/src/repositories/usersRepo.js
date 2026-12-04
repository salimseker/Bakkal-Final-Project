// All SQL for the users table. Maps snake_case columns to the camelCase User object
// of the API contract. The password hash never leaves this file inside a User.

const UNIQUE_VIOLATION = "SQLITE_CONSTRAINT_UNIQUE";

function toUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    createdAt: row.created_at,
  };
}

export function createUsersRepo(db) {
  const insertUser = db.prepare(
    "INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)",
  );
  const selectById = db.prepare("SELECT * FROM users WHERE id = ?");
  const selectByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
  const updateProfileRow = db.prepare(
    "UPDATE users SET name = COALESCE(?, name), phone = COALESCE(?, phone) WHERE id = ?",
  );
  const updatePasswordRow = db.prepare("UPDATE users SET password_hash = ? WHERE id = ?");

  function findById(id) {
    const row = selectById.get(id);
    return row ? toUser(row) : null;
  }

  return {
    findById,

    /** Creates a customer. Returns null when the email is already registered. */
    create({ name, email, phone, passwordHash }) {
      try {
        const { lastInsertRowid } = insertUser.run(name, email, passwordHash, phone);
        return findById(Number(lastInsertRowid));
      } catch (error) {
        if (error.code === UNIQUE_VIOLATION) {
          return null;
        }
        throw error;
      }
    },

    /** For login: the user together with the stored hash, or null. */
    findCredentialsByEmail(email) {
      const row = selectByEmail.get(email);
      return row ? { user: toUser(row), passwordHash: row.password_hash } : null;
    },

    findPasswordHashById(id) {
      return selectById.get(id)?.password_hash ?? null;
    },

    /** Changes only the fields that are given. Returns the updated user. */
    updateProfile(id, { name, phone }) {
      updateProfileRow.run(name ?? null, phone ?? null, id);
      return findById(id);
    },

    updatePasswordHash(id, passwordHash) {
      updatePasswordRow.run(passwordHash, id);
    },
  };
}
