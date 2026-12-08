// Client-side check of the category form. Same limits as the server (API.md:
// category name 2–40); the server still has the final word.

export const CATEGORY_NAME_MIN_LENGTH = 2;
export const CATEGORY_NAME_MAX_LENGTH = 40;
export const CATEGORY_ICON_MAX_LENGTH = 16;

/** Returns { field: message } for the fields that are wrong; {} when all is fine. */
export function validateCategory({ name, icon }) {
  const nameLength = name.trim().length;
  const isNameValid = nameLength >= CATEGORY_NAME_MIN_LENGTH && nameLength <= CATEGORY_NAME_MAX_LENGTH;
  const isIconValid = icon.trim().length <= CATEGORY_ICON_MAX_LENGTH;

  return {
    ...(isNameValid
      ? {}
      : { name: `Name must be ${CATEGORY_NAME_MIN_LENGTH}–${CATEGORY_NAME_MAX_LENGTH} characters.` }),
    ...(isIconValid ? {} : { icon: `Icon must be at most ${CATEGORY_ICON_MAX_LENGTH} characters.` }),
  };
}
