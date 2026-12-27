const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HAS_LETTER_REGEX = /\p{L}/u;
const HAS_ALNUM_REGEX = /[\p{L}\p{N}]/u;

const parsePositiveInt = (value) => {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const parseOptionalInt = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isInteger(num) ? num : NaN;
};

const trimOrNull = (value) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const isValidDateString = (value) => {
  if (typeof value !== "string" || !DATE_REGEX.test(value.trim())) return false;
  const trimmed = value.trim();
  const date = new Date(`${trimmed}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === trimmed;
};

const getTodayLocalString = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (err) {
    return false;
  }
};

module.exports = {
  HAS_LETTER_REGEX,
  HAS_ALNUM_REGEX,
  parsePositiveInt,
  parseOptionalInt,
  trimOrNull,
  isValidDateString,
  getTodayLocalString,
  isValidHttpUrl
};
