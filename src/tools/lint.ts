// Tool: ts_lint.suggest
import { Linter } from 'eslint';
import * as tsESLintPlugin from '@typescript-eslint/eslint-plugin';

const recommendedRules = {
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/consistent-type-imports': 'warn',
};
const strictRules = {
  ...recommendedRules,
  // Add more strict rules here if needed
};

export const lintTool = {
  name: 'ts_lint.suggest',
  description: 'Suggest TypeScript lint issues using typescript-eslint.',
  inputSchema: {
    type: 'object',
    properties: {
      code: { type: 'string' },
      preset: { type: 'string', enum: ['recommended', 'strict'], default: 'recommended' },
    },
    required: ['code'],
  },
  outputSchema: {
    type: 'object',
    properties: {
      issues: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            ruleId: { type: 'string' },
            message: { type: 'string' },
            line: { type: 'number' },
            column: { type: 'number' },
          },
          required: ['ruleId', 'message', 'line', 'column'],
        },
      },
    },
    required: ['issues'],
  },
  async execute({ code, preset = 'recommended' }: { code: string; preset?: 'recommended' | 'strict' }) {
    const linter = new Linter();
    const rules = preset === 'strict' ? strictRules : recommendedRules;
    linter.defineRules(tsESLintPlugin.rules);
    const config = {
      parserOptions: { ecmaVersion: 2022, sourceType: 'module' },
      rules,
    };
    const results = linter.verify(code, config);
    return {
      issues: results.map((r) => ({
        ruleId: r.ruleId || '',
        message: r.message,
        line: r.line || 0,
        column: r.column || 0,
      })),
    };
  },
};
