// Address rules that need more than one query, each run in one transaction:
//   - at most 5 addresses per user
//   - the first address becomes the default automatically
//   - isDefault: true clears the old default
//   - deleting the default makes the most recently created remaining address the default
//   - a user always keeps a default, so isDefault: false on the current default changes nothing

import { MAX_ADDRESSES_PER_USER } from "../config/businessRules.js";
import { ApiError } from "../utils/ApiError.js";

function addressNotFound() {
  return new ApiError(404, "NOT_FOUND", "Address not found.");
}

export function createAddressService({ db, addressesRepo }) {
  const create = db.transaction((userId, fields) => {
    if (addressesRepo.count(userId) >= MAX_ADDRESSES_PER_USER) {
      throw new ApiError(
        409,
        "ADDRESS_LIMIT",
        `You can save at most ${MAX_ADDRESSES_PER_USER} addresses. Delete one first.`,
      );
    }

    const isFirst = addressesRepo.count(userId) === 0;
    const address = addressesRepo.insert(userId, fields);
    if (isFirst || fields.isDefault) {
      addressesRepo.makeDefault(userId, address.id);
    }
    return addressesRepo.findOwned(userId, address.id);
  });

  const replace = db.transaction((userId, id, fields) => {
    if (!addressesRepo.findOwned(userId, id)) {
      throw addressNotFound();
    }
    addressesRepo.update(userId, id, fields);
    if (fields.isDefault) {
      addressesRepo.makeDefault(userId, id);
    }
    return addressesRepo.findOwned(userId, id);
  });

  const remove = db.transaction((userId, id) => {
    const address = addressesRepo.findOwned(userId, id);
    if (!address) {
      throw addressNotFound();
    }
    addressesRepo.remove(userId, id);
    if (address.isDefault) {
      addressesRepo.makeNewestDefault(userId);
    }
  });

  return {
    list: (userId) => addressesRepo.findByUser(userId),
    create,
    replace,
    remove,
  };
}
