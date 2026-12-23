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
  if (typeof value !== "string") return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const date = new Date(value.trim());
  return !Number.isNaN(date.getTime());
};

module.exports = {
  parsePositiveInt,
  parseOptionalInt,
  trimOrNull,
  isValidDateString
};
