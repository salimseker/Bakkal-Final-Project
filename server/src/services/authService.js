// Business logic of authentication: registering, logging in, profile and password.
// Passwords are only ever handled here, hashed with bcrypt; they are never logged or returned.

import bcrypt from "bcryptjs";
import { ApiError } from "../utils/ApiError.js";

const DUMMY_PASSWORD = "not-a-real-password";

export function createAuthService({ usersRepo, bcryptCost }) {
  // Used when the email is unknown, so a login with an unknown email takes about as long
  // as one with a wrong password and does not reveal which emails are registered.
  let dummyHash = null;
  async function getDummyHash() {
    dummyHash ??= await bcrypt.hash(DUMMY_PASSWORD, bcryptCost);
    return dummyHash;
  }

  async function register({ name, email, phone, password }) {
    const passwordHash = await bcrypt.hash(password, bcryptCost);
    const user = usersRepo.create({ name, email, phone, passwordHash });
    if (!user) {
      throw new ApiError(409, "EMAIL_TAKEN", "This email address is already registered.");
    }
    return user;
  }

  async function login({ email, password }) {
    const record = usersRepo.findCredentialsByEmail(email);
    const hashToCheck = record?.passwordHash ?? (await getDummyHash());
    const isPasswordCorrect = await bcrypt.compare(password, hashToCheck);

    // Same error for an unknown email and a wrong password.
    if (!record || !isPasswordCorrect) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }
    return record.user;
  }

  function updateProfile(userId, changes) {
    return usersRepo.updateProfile(userId, changes);
  }

  async function changePassword(userId, { currentPassword, newPassword }) {
    const storedHash = usersRepo.findPasswordHashById(userId);
    const isCurrentCorrect = storedHash && (await bcrypt.compare(currentPassword, storedHash));
    if (!isCurrentCorrect) {
      throw new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid.", [
        { field: "currentPassword", message: "Current password is incorrect." },
      ]);
    }
    usersRepo.updatePasswordHash(userId, await bcrypt.hash(newPassword, bcryptCost));
  }

  return { register, login, updateProfile, changePassword };
}
