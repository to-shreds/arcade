import { ensure, number, string, truth } from './values.mjs';

export const colors = ['cyan', 'green', 'amber', 'red', 'blue', 'purple', 'pink', 'white'];
export const shapes = ['circle', 'square', 'triangle', 'diamond'];
export const images = ['rover', 'rocket', 'star'];
const common = { x: 0, y: 0, size: 100, rotation: 0, visible: true, color: 'cyan' };
export const objectTypes = {
  button: { text: 'Press' },
  switch: { on: false },
  light: { on: false },
  text: { text: '' },
  number: { value: 0 },
  counter: { value: 0 },
  timer: { duration: 0 },
  slider: { min: 0, max: 10, value: 0 },
  progress: { min: 0, max: 100, value: 0 },
  character: { image: 'rover' },
  shape: { shape: 'circle' },
  image: { image: 'star' }
};
export const objectLabels = {
  button: 'Button',
  switch: 'Switch',
  light: 'Light',
  text: 'Text display',
  number: 'Number display',
  counter: 'Counter',
  timer: 'Timer',
  slider: 'Slider',
  progress: 'Progress bar',
  character: 'Character',
  shape: 'Shape',
  image: 'Image'
};
export function defaultProps(type, slot = 0) {
  ensure(Object.hasOwn(objectTypes, type), 'Unknown playground object.');
  return { ...common, ...objectTypes[type], x: slot % 4, y: Math.floor(slot / 4) % 12 };
}
export function properties(type) {
  return [...Object.keys(defaultProps(type)), ...(type === 'timer' ? ['elapsed', 'running'] : [])];
}
export function propertyValue(key, value) {
  if (key === 'color' || key === 'shape' || key === 'image') {
    const choices = { color: colors, shape: shapes, image: images }[key];
    ensure(choices.includes(value), 'Choose a listed ' + key + '.');
    return value;
  }
  if (key === 'text') return string(value);
  if (['on', 'visible', 'running'].includes(key)) return truth(value);
  number(value);
  if (key === 'x' || key === 'y')
    ensure(
      Number.isInteger(value) && value >= 0 && value < (key === 'x' ? 4 : 12),
      'Use a grid position within the playground.'
    );
  if (key === 'size') ensure(value >= 50 && value <= 150, 'Size must be between 50 and 150 percent.');
  if (key === 'duration') ensure(value >= 0 && value <= 86400, 'Timer length must be from 0 to 86,400 seconds.');
  return value;
}
export function validProps(type, props) {
  const defaults = defaultProps(type);
  ensure(
    Object.keys(props).length === Object.keys(defaults).length,
    'A playground property is missing or unknown.'
  );
  for (const key of Object.keys(defaults)) {
    ensure(Object.hasOwn(props, key), 'Missing ' + key + '.');
    propertyValue(key, props[key]);
  }
  if (type === 'slider' || type === 'progress')
    ensure(
      props.min < props.max && props.value >= props.min && props.value <= props.max,
      'Choose a range and a value inside it.'
    );
}
export function gridPosition(key, n) {
  return Math.max(0, Math.min(key === 'x' ? 3 : 11, Math.round(number(n))));
}
