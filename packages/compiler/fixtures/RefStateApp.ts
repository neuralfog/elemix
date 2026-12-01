import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Ref, Template } from '@neuralfog/elemix/types';

type State = {
    field: Ref<HTMLInputElement | undefined>;
    width: number;
    same: string;
};

// #component
export class RefStateApp extends Component {
    // #state
    state: State = { field: ref<HTMLInputElement>(), width: 0, same: '' };

    focusField = (): void => {
        this.state.field.value?.focus();
    };

    measure = (): void => {
        this.state.width = this.state.field.value?.offsetWidth ?? 0;
    };

    compare = (): void => {
        const live = (this.shadowRoot ?? this).querySelector('.field');
        this.state.same = String(this.state.field.value === live);
    };

    template = (): Template => tpl`
        <input class="field" type="text" :ref=${this.state.field} />
        <button class="focus" @click=${this.focusField}>Focus</button>
        <button class="measure" @click=${this.measure}>Measure</button>
        <button class="compare" @click=${this.compare}>Compare</button>
        <div class="width">${this.state.width}</div>
        <div class="same">${this.state.same}</div>
    `;
}
