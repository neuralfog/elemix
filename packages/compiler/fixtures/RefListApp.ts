import { Component, ref, tpl } from '@neuralfog/elemix';
import { repeat } from '@neuralfog/elemix/directives';
import type { Ref, Template } from '@neuralfog/elemix/types';

type Item = {
    id: string;
    label: string;
};

type State = {
    items: Item[];
    probe: string;
};

// #component
export class RefListApp extends Component {
    rows: Record<string, Ref<HTMLLIElement | undefined>> = {
        a: ref<HTMLLIElement>(),
        b: ref<HTMLLIElement>(),
        c: ref<HTMLLIElement>(),
        d: ref<HTMLLIElement>(),
    };

    // #state
    state: State = {
        items: [
            { id: 'a', label: 'Alpha' },
            { id: 'b', label: 'Beta' },
            { id: 'c', label: 'Gamma' },
        ],
        probe: '',
    };

    reverse = (): void => {
        this.state.items = [...this.state.items].reverse();
    };

    add = (): void => {
        this.state.items = [...this.state.items, { id: 'd', label: 'Delta' }];
    };

    removeFirst = (): void => {
        this.state.items = this.state.items.slice(1);
    };

    probe = (): void => {
        const live = [...(this.shadowRoot ?? this).querySelectorAll('li')];
        this.state.probe = Object.entries(this.rows)
            .map(([id, r]) => {
                const el = r.value;
                if (!el) return `${id}=none`;
                const at = live.indexOf(el);
                return `${id}=${el.textContent}@${at}:${el.isConnected}`;
            })
            .join(' ');
    };

    template = (): Template => tpl`
        <ul>
            ${repeat(
                this.state.items,
                (item) => tpl`<li :ref=${this.rows[item.id]}>${item.label}</li>`,
                (item) => item.id,
            )}
        </ul>
        <button class="reverse" @click=${this.reverse}>Reverse</button>
        <button class="add" @click=${this.add}>Add</button>
        <button class="remove" @click=${this.removeFirst}>Remove first</button>
        <button class="probe" @click=${this.probe}>Probe</button>
        <div class="out">${this.state.probe}</div>
    `;
}
