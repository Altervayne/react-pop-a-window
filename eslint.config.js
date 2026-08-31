import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'

// The react-hooks `recommended` flat config carries the React Compiler rules. A file that
// deliberately opts out of one (e.g. the drag engine's sticky-ref-during-render pattern) does
// so at the top of that file, not by loosening the shared config.
export default tseslint.config(
   { ignores: ['dist', 'node_modules', 'demo/dist'] },
   js.configs.recommended,
   ...tseslint.configs.recommended,
   reactHooks.configs.flat['recommended-latest'],
)
