import { recommendedTypeChecked, stylisticTypeChecked } from '@typescript-eslint/eslint-plugin';

export default [
  recommendedTypeChecked,
  stylisticTypeChecked,
  {
    rules: {
      '@typescript-eslint/consistent-type-imports': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
    },
    parserOptions: {
      project: true,
      tsconfigRootDir: import.meta.dirname,
    },
  },
];
