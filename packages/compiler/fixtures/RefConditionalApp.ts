import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type State = {
    show: boolean;
    probe: string;
};

// #component
export class RefConditionalApp extends Component {
    field = ref<HTMLInputElement>();

    // #state
    state: State = { show: true, probe: '' };

    toggle = (): void => {
        this.state.show = !this.state.show;
    };

    mark = (): void => {
        this.field.value?.setAttribute('data-marked', 'yes');
    };

    probe = (): void => {
        const el = this.field.value;
        const live = (this.shadowRoot ?? this).querySelector('.cond');
        this.state.probe = el
            ? `${el.isConnected}:${el === live}:${el.getAttribute('data-marked') ?? 'fresh'}`
            : 'none';
    };

    template = (): Template => tpl`
        <button class="toggle" @click=${this.toggle}>Toggle</button>
        <button class="mark" @click=${this.mark}>Mark</button>
        <button class="probe" @click=${this.probe}>Probe</button>
        ${this.state.show ? tpl`<input class="cond" type="text" :ref=${this.field} />` : ''}
        <div class="out">${this.state.probe}</div>
    `;
}
