export const SYNONYMS: Record<string, string[]> = {
  readonly: ['immutable', 'const'],
  tuple: ['pair'],
  keyof: ['keys of'],
  vs: ['versus', 'compared', 'difference', 'compare'],
};

export const TOPIC_WEIGHTS: Record<string, string[]> = {
  'objects.html': ['interface', 'extends', 'class', 'type', 'alias', 'difference', 'vs', 'versus', 'compared', 'comparison'],
  'tuple-types.html': ['tuple', 'readonly', 'array'],
  'generics.html': ['generic', 'keyof', 'constraint', 'extends'],
  'modules.html': ['module', 'import', 'export'],
  'everyday-types.html': ['interface', 'type', 'alias', 'primitive', 'any', 'unknown', 'null', 'undefined', 'boolean', 'number', 'string'],
  'functions.html': ['function', 'arrow', 'callback', 'parameter', 'return'],
  'narrowing.html': ['guard', 'narrowing', 'refinement', 'typeof', 'instanceof'],
};
