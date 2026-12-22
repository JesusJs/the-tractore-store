// Local entry so main.ts can load it lazily without making `shared-catalog` a lazy-loaded library
// for the whole project (@nx/enforce-module-boundaries forbids mixing static and lazy imports).
export { showBootError } from '@the-tractor-store/shared-catalog';
