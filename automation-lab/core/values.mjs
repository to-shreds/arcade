export const limits = Object.freeze({
  bytes: 1048576,
  blocks: 2500,
  depth: 20,
  workflows: 100,
  objects: 100,
  variables: 150,
  list: 512,
  text: 4096,
  queue: 1024,
  trace: 240,
  calls: 24,
  immediate: 12000
});
export const copy = (value) => structuredClone(value);
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const kinds = ['number', 'text', 'boolean', 'list'];
export const initialValue = (type) => ({ number: 0, text: '', boolean: false, list: [] })[type];
export function ensure(ok, message) {
  if (!ok) throw new Error(message);
}
export function number(value) {
  ensure(typeof value === 'number' && Number.isFinite(value), 'This calculation needs a finite number.');
  return value;
}
export function truth(value) {
  ensure(typeof value === 'boolean', 'This condition needs true or false.');
  return value;
}
export function string(value) {
  ensure(typeof value === 'string' && value.length <= limits.text, 'Use a text value of up to 4,096 characters.');
  return value;
}
export function list(value) {
  ensure(Array.isArray(value) && value.length <= limits.list, 'Use a list of up to 512 items.');
  let size = 0;
  for (const item of value) size += typeof item === 'string' ? item.length : 16;
  ensure(size <= 32768, 'This list holds too much text. Shorten an item or remove some items.');
  return value;
}
export function scalar(value) {
  if (typeof value === 'number') return number(value);
  if (typeof value === 'boolean') return value;
  return string(value);
}
export function valueOf(type, value) {
  if (type === 'number') return number(value);
  if (type === 'text') return string(value);
  if (type === 'boolean') return truth(value);
  if (type === 'list') {
    list(value).forEach(scalar);
    return value;
  }
  throw new Error('Unknown value type.');
}
export function display(value) {
  return Array.isArray(value) ? value.join(', ') : String(value);
}
export function position(value, length) {
  ensure(Number.isInteger(value) && value >= 1 && value <= length, 'Choose a position from 1 to ' + length + '.');
  return value - 1;
}
export function randomSource(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function identifier(prefix = 'id') {
  if (typeof crypto.randomUUID === 'function') return prefix + '-' + crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return prefix + '-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
export function plain(obj) {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    [null, Object.prototype].includes(Object.getPrototypeOf(obj))
  );
}
export const own = (obj, key) => Object.hasOwn(obj, key);
