import { createLucideIcon } from 'lucide-react';

/** Frasco de perfume, con el mismo trazo que los demás íconos. */
export const IconoPerfume = createLucideIcon('perfume', [
  ['rect', { x: '5', y: '10', width: '14', height: '12', rx: '3', key: 'frasco' }],
  ['path', { d: 'M9.5 10V7h5v3', key: 'cuello' }],
  ['rect', { x: '8.5', y: '2', width: '7', height: '5', rx: '1', key: 'tapa' }],
  ['path', { d: 'M5 15.5c2.3-1.5 4.7-1.5 7 0s4.7 1.5 7 0', key: 'liquido' }],
]);
