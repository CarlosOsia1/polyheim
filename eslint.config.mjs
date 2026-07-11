// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * ESLint flat config compartida del monorepo Polyheim (heredada del prototipo OSIA, G3).
 * Incluye: boundaries de paquete (no importar internos @polyheim/*\/src), lint type-aware
 * (`no-floating-promises` vía projectService) y la guardia de determinismo G2
 * (Math.random prohibido en los motores compartidos cliente=servidor).
 */
export default tseslint.config(
  {
    ignores: ['**/dist/**', '**/node_modules/**', '**/.turbo/**', '**/*.d.ts'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // `any` prohibido (usar `unknown` + narrow), disciplina heredada del prototipo.
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Fronteras de paquete: se importa el ENTRYPOINT (@polyheim/<pkg>), nunca sus internos.
    // Mantiene el contrato público estable y evita acoplarse a la estructura interna.
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@polyheim/*/src/*', '@polyheim/*/dist/*'],
              message:
                'Importa desde el entrypoint del paquete (@polyheim/<pkg>), no de sus internos.',
            },
          ],
        },
      ],
    },
  },
  {
    // Lint type-aware sobre el CÓDIGO FUENTE (no configs): caza promesas sin manejar
    // (crítico en el async de red: NetClient, game-server).
    files: ['apps/**/src/**/*.{ts,tsx}', 'packages/**/src/**/*.{ts,tsx}'],
    // Los archivos de test usan el patrón fire-and-forget de node:test (`test(...)` devuelve
    // una promesa que el runner maneja); no son el async crítico que esta regla protege.
    ignores: ['**/*.test.ts', '**/*.test.tsx'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
  {
    // Determinismo (G2, doc 22 §2): cliente y servidor deben calcular bit a bit lo MISMO
    // para terreno y atmósfera. `Math.random` rompe la sincronía → PROHIBIDO.
    files: ['packages/atmosphere/**/*.{ts,tsx}', 'packages/terrain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message:
            'Math.random PROHIBIDO: el motor es determinista (cliente=servidor bit a bit, G2). Usa un PRNG sembrado (mulberry32/hash2i).',
        },
      ],
    },
  },
);
