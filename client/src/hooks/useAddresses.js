// The customer's saved addresses for the account page and checkout.
//   const { addresses, error, isLoading, reload, create, update, remove, makeDefault } = useAddresses();
// Every change is sent to the server and the list is then loaded again,
// because the server decides the order and the default (API.md §4).
// The change functions throw ApiError, so forms can show the reason.

import { useCallback } from "react";
import {
  createAddress,
  deleteAddress,
  listAddresses,
  updateAddress,
} from "../api/account.js";
import { useApi } from "./useApi.js";

export function useAddresses() {
  const { data, error, isLoading, reload } = useApi((signal) => listAddresses({ signal }), []);

  const create = useCallback(
    async (fields) => {
      const created = await createAddress(fields);
      reload();
      return created;
    },
    [reload],
  );

  const update = useCallback(
    async (id, fields) => {
      const updated = await updateAddress(id, fields);
      reload();
      return updated;
    },
    [reload],
  );

  const remove = useCallback(
    async (id) => {
      await deleteAddress(id);
      reload();
    },
    [reload],
  );

  const makeDefault = useCallback(
    (address) => {
      const { title, city, district, fullAddress } = address;
      return update(address.id, { title, city, district, fullAddress, isDefault: true });
    },
    [update],
  );

  return { addresses: data ?? [], hasLoaded: data !== null, error, isLoading, reload, create, update, remove, makeDefault };
}
