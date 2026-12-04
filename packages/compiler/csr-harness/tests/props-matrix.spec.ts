import { expect, type Page, test } from '@playwright/test';

import {
    CASES,
    runCase,
    runChildMutation,
    runFunction,
    runRef,
    runTopology,
    TOPOLOGY,
    VIAS,
    type Via,
} from '../../ssr-harness/tests/props-matrix.cases';

const errors = (page: Page): string[] => {
    const seen: string[] = [];
    page.on('pageerror', (e) => seen.push(e.message));
    page.on('console', (m) => {
        if (m.type() === 'error' || m.type() === 'warning') seen.push(m.text());
    });
    return seen;
};

const open = async (page: Page): Promise<void> => {
    await page.goto('/view/props-matrix-app');
    await page.waitForFunction(
        () =>
            !!customElements.get('props-matrix-app') &&
            !!customElements.get('props-matrix-child'),
    );
};

test.describe('props matrix: csr', () => {
    for (const via of Object.keys(VIAS) as Via[]) {
        for (const c of CASES) {
            test(`${via} · ${c.name}`, async ({ page }) => {
                const seen = errors(page);
                await open(page);
                await runCase(page, expect, via, c);
                expect(seen).toEqual([]);
            });
        }
    }

    for (const c of TOPOLOGY) {
        test(`topology · ${c.name}`, async ({ page }) => {
            const seen = errors(page);
            await open(page);
            await runTopology(page, expect, c);
            expect(seen).toEqual([]);
        });
    }

    test('function prop called from a handler', async ({ page }) => {
        const seen = errors(page);
        await open(page);
        await runFunction(page, expect);
        expect(seen).toEqual([]);
    });

    test('child mutation of a state prop reaches the parent', async ({
        page,
    }) => {
        const seen = errors(page);
        await open(page);
        await runChildMutation(page, expect);
        expect(seen).toEqual([]);
    });

    test('ref prop binds the child element', async ({ page }) => {
        const seen = errors(page);
        await open(page);
        await runRef(page, expect);
        expect(seen).toEqual([]);
    });
});
