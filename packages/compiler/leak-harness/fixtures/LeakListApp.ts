import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';
import { repeat } from '@neuralfog/elemix/directives';

import './LeakRow';

type Row = { key: string; label: string };

// #component
export class LeakListApp extends Component {
    // #state
    state: { rows: Row[] } = {
        rows: [1, 2, 3, 4, 5].map((n) => ({
            key: `row-${n}`,
            label: `row ${n}`,
        })),
    };

    removeFirst = (): void => {
        this.state.rows.shift();
    };

    clear = (): void => {
        this.state.rows = [];
    };

    template = (): Template => tpl`
        <button id="remove-first" @click=${this.removeFirst}>remove first</button>
        <button id="clear" @click=${this.clear}>clear</button>
        ${repeat(
            this.state.rows,
            (row) => tpl`<leak-row id=${row.key} :row=${row}></leak-row>`,
            (row) => row.key,
        )}
    `;
}
