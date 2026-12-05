import { test as base, expect } from '@playwright/test';

export * from '@playwright/test';

type StrictOptions = { allowedConsole: RegExp[] };

export const test = base.extend<StrictOptions & { strictConsole: undefined }>({
    allowedConsole: [[], { option: true }],
    strictConsole: [
        async ({ page, allowedConsole }, use) => {
            const seen: string[] = [];
            page.on('pageerror', (e) => seen.push(`pageerror: ${e.message}`));
            page.on('console', (m) => {
                if (m.type() === 'error' || m.type() === 'warning')
                    seen.push(`${m.type()}: ${m.text()}`);
            });
            await use();
            const unexpected = seen.filter(
                (line) => !allowedConsole.some((allowed) => allowed.test(line)),
            );
            expect(
                unexpected,
                'unexpected console errors, warnings or page errors',
            ).toEqual([]);
        },
        { auto: true },
    ],
});
