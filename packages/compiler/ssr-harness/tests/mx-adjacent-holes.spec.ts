import type { Locator } from '@playwright/test';
import { expect, test } from './strict';

type Model = {
    on: boolean;
    off: boolean;
    t: string;
    u: string;
    e: string;
    long: string;
    items: string[];
    mode: 'a' | 'b';
};

const rows = (m: Model): string[] => {
    const w = m.on ? 'W' : '';
    const offW = m.off ? 'W' : '';
    const v = m.off ? 'V' : '';
    const list = m.items.join('');
    return [
        m.t + w,
        w + m.t,
        w + v,
        m.t + offW + m.u,
        (m.on ? 'W' : 'E') + m.t,
        w + m.t,
        m.t + offW,
        w + list + m.t,
        `[${offW}${m.t}]`,
        (m.mode === 'a' ? 'MA' : 'MB') + m.t,
        m.t + m.u,
        w + list,
        list + m.t,
        m.t + w,
        `${m.t}${w}x${m.u}`,
        `${m.e}x${m.t}`,
        m.e + w + m.t,
        m.long + offW + m.u,
        m.t + w + v,
    ];
};

const flip = (m: Model, key: 'on' | 'off'): void => {
    m[key] = !m[key];
};

const steps: [string, (m: Model) => void][] = [
    ['toggle-on', (m) => flip(m, 'on')],
    ['toggle-off', (m) => flip(m, 'off')],
    [
        'set-t',
        (m) => {
            m.t = m.t === 'T' ? 'T2' : 'T';
        },
    ],
    [
        'fill-e',
        (m) => {
            m.e = m.e === '' ? 'E' : '';
        },
    ],
    ['toggle-on', (m) => flip(m, 'on')],
    ['toggle-off', (m) => flip(m, 'off')],
    [
        'empty-t',
        (m) => {
            m.t = '';
        },
    ],
    ['toggle-on', (m) => flip(m, 'on')],
    ['toggle-off', (m) => flip(m, 'off')],
    [
        'set-t',
        (m) => {
            m.t = m.t === 'T' ? 'T2' : 'T';
        },
    ],
    [
        'fill-e',
        (m) => {
            m.e = m.e === '' ? 'E' : '';
        },
    ],
    [
        'add-item',
        (m) => {
            m.items.push(String(m.items.length + 1));
        },
    ],
    [
        'flip-mode',
        (m) => {
            m.mode = m.mode === 'a' ? 'b' : 'a';
        },
    ],
    ['toggle-on', (m) => flip(m, 'on')],
    [
        'set-t',
        (m) => {
            m.t = m.t === 'T' ? 'T2' : 'T';
        },
    ],
    [
        'flip-mode',
        (m) => {
            m.mode = m.mode === 'a' ? 'b' : 'a';
        },
    ],
    ['toggle-on', (m) => flip(m, 'on')],
    ['toggle-off', (m) => flip(m, 'off')],
];

const rowText = (app: Locator, row: number): Promise<string> =>
    app
        .locator(`.r${row}`)
        .evaluate((host) =>
            (host.shadowRoot?.textContent ?? '').replace(/\s+/g, ''),
        );

const check = async (app: Locator, m: Model, step: string): Promise<void> => {
    const want = rows(m);
    for (let i = 0; i < want.length; i++) {
        await expect
            .poll(() => rowText(app, i + 1), {
                message: `row r${i + 1} after ${step}`,
                timeout: 2000,
            })
            .toBe(want[i]);
    }
};

const walk = async (app: Locator): Promise<void> => {
    const m: Model = {
        on: true,
        off: false,
        t: 'T',
        u: 'U',
        e: '',
        long: 'LLL',
        items: ['1'],
        mode: 'a',
    };
    await check(app, m, 'load');
    for (const [id, apply] of steps) {
        await app.locator(`#${id}`).click();
        apply(m);
        await check(app, m, id);
    }
};

test('MxAdjacentHoles: holes with no gap between them survive hydration', async ({
    page,
}) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/mx-adjacent-holes');
    await page.waitForFunction(
        () => !!customElements.get('mx-adjacent-holes'),
        undefined,
        { timeout: 10_000 },
    );
    await walk(page.locator('mx-adjacent-holes'));
    expect(errors).toEqual([]);
});
