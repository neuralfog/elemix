import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { elemix } from '@neuralfog/elemix-vite';
import { defineConfig } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const release = resolve(here, '..', 'target', 'release', 'elemix-compiler');
const debug = resolve(here, '..', 'target', 'debug', 'elemix-compiler');
const bin = existsSync(release) ? release : debug;

const apps = [
    'LeakComponentApp',
    'LeakStateApp',
    'LeakStoreApp',
    'LeakEffectApp',
    'LeakPropsApp',
    'LeakListApp',
    'LeakConditionalApp',
];
const tag = (name: string): string =>
    name.replace(/[A-Z]/g, (c, i) => (i ? '-' : '') + c.toLowerCase());

export default defineConfig({
    plugins: [elemix({ bin })],
    build: {
        outDir: join(here, 'sharp', 'csr'),
        emptyOutDir: true,
        target: 'esnext',
        rollupOptions: {
            input: Object.fromEntries(
                apps.map((name) => [
                    tag(name),
                    join(here, 'fixtures', `${name}.ts`),
                ]),
            ),
            output: {
                entryFileNames: '[name]-[hash].js',
                chunkFileNames: '[name]-[hash].js',
                format: 'es',
            },
        },
    },
});
