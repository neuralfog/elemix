import { Component, ref, tpl } from '@neuralfog/elemix';
import type { Ref, Template } from '@neuralfog/elemix/types';

import './RefPropField';

type Props = {
    input: Ref<HTMLInputElement | undefined>;
};

// #component
export class RefForwardMiddle extends Component<Props> {
    box = ref('middle');

    template = (): Template => tpl`
        <ref-prop-field :input=${this.props.input} :box=${this.box} />
    `;
}
