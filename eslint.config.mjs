import {defineConfig,globalIgnores} from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';
export default defineConfig([
 ...nextVitals,
 ...nextTs,
 firebaseRulesPlugin.configs['flat/recommended'],
 {
  rules:{
   '@typescript-eslint/no-explicit-any':'off',
   'react-hooks/purity':'off'
  }
 },
 globalIgnores(['.next/**','node_modules/**','coverage/**','next-env.d.ts','dist/**/*'])
]);
