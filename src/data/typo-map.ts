// src/data/typo-map.ts
export const TYPO_MAP: Record<string, string[]> = {
  // Common misspellings
  'key off': ['keyof'],
  keyoff: ['keyof'],
  inerface: ['interface'],
  inteface: ['interface'],
  interfase: ['interface'],
  interace: ['interface'],
  unknow: ['unknown'],
  narowing: ['narrowing'],
  genrics: ['generics'],
  generc: ['generic'],

  // Conceptual aliases
  'read only': ['readonly'],
  'read only array': ['ReadonlyArray'],
  'read only tuple': ['ReadonlyTuple'],
  'type guard': ['narrowing function', 'user-defined type guard'],
  optional: ['optional chaining', 'optional properties'],
  generics: ['type parameters', 'generic constraints'],
  extends: ['inheritance', 'interface extension'],
  conditional: ['conditional types', 'ternary types'],
  utility: ['utility types', 'mapped types'],
  'type script': ['typescript'],
};
