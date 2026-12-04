import { Component, ref, tpl } from '@neuralfog/elemix';
import { match, repeat, when } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import type { MatrixProps } from './PropsMatrixTypes';

type State = { called: string };

// #component
export class PropsMatrixChild extends Component<MatrixProps> {
    seen = '';

    fallback = ref<HTMLInputElement>();

    // #state
    state: State = { called: '' };

    // #before-mount
    capture(): void {
        this.seen = this.props.str;
    }

    call = (): void => {
        this.state.called = this.props.fn();
    };

    bump = (): void => {
        this.props.box.n++;
    };

    template = (): Template => tpl`
        <span data-case="string-text">${this.props.str}</span>
        <span data-case="string-attr" title=${this.props.str}></span>
        <span data-case="number-text">${this.props.num}</span>
        <span data-case="zero-when">${when(
            this.props.zero,
            tpl`<b>on</b>`,
            tpl`<i>off</i>`,
        )}</span>
        <span data-case="empty-when">${when(
            this.props.empty,
            tpl`<b>on</b>`,
            tpl`<i>off</i>`,
        )}</span>
        <span data-case="false-when">${when(
            this.props.flag,
            tpl`<b>on</b>`,
            tpl`<i>off</i>`,
        )}</span>
        <span data-case="null-text">${this.props.nil ?? 'none'}</span>
        <span data-case="undefined-when">${when(
            this.props.undef,
            tpl`<b>${this.props.undef}</b>`,
            tpl`<i>none</i>`,
        )}</span>
        <span data-case="object-text">${this.props.obj.n}</span>
        <span data-case="state-text">${this.props.box.n}</span>
        <ul data-case="array-repeat">
            ${repeat(this.props.list, (item) => tpl`<li>${item}</li>`)}
        </ul>
        <span data-case="date-text">${this.props.at.getTime()}</span>
        <span data-case="function-handler">${this.state.called}</span>
        <span data-case="match-pick">${match(this.props.pick, {
            a: tpl`<b>A</b>`,
            b: tpl`<b>B</b>`,
        })}</span>
        <span data-case="lifecycle">${this.seen}</span>
        <input data-case="ref" :ref=${this.props.input ?? this.fallback} />
        <button data-act="call" @click=${this.call}>call</button>
        <button data-act="bump" @click=${this.bump}>bump</button>
    `;
}
