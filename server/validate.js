// Small hand-rolled validators: every value that reaches the database goes through here.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

function str(value, { min = 1, max = 200 } = {}) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) return null;
  return trimmed;
}

function email(value) {
  const v = str(value, { min: 5, max: 190 });
  if (!v || !EMAIL_RE.test(v)) return null;
  return v.toLowerCase();
}

// Accepts Moroccan and international numbers; keeps digits and a leading +.
function phone(value) {
  const v = str(value, { min: 8, max: 25 });
  if (!v) return null;
  const cleaned = v.replace(/[\s().-]/g, '');
  if (!/^\+?\d{8,15}$/.test(cleaned)) return null;
  return cleaned;
}

function password(value) {
  if (typeof value !== 'string') return null;
  if (value.length < 8 || value.length > 128) return null;
  if (!/[a-zA-Z]/.test(value) || !/\d/.test(value)) return null;
  return value;
}

function int(value, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function oneOf(value, allowed) {
  return allowed.includes(value) ? value : null;
}

function dateISO(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

module.exports = { str, email, phone, password, int, oneOf, dateISO };
