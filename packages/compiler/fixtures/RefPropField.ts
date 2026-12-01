import { Component, tpl } from '@neuralfog/elemix';
import type { Ref, Template } from '@neuralfog/elemix/types';

type Props = {
    input: Ref<HTMLInputElement | undefined>;
    box: Ref<string>;
};

// #component
export class RefPropField extends Component<Props> {
    write = (): void => {
        this.props.box.value = 'from child';
    };

    template = (): Template => tpl`
        <input class="field" type="text" :ref=${this.props.input} />
        <button class="write" @click=${this.write}>Write box</button>
    `;
}
