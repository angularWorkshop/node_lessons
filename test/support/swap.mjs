// Подключается через --import: регистрирует хук подмены модулей (см. swap-hooks.mjs).
import { register } from 'node:module';

register('./swap-hooks.mjs', import.meta.url);
