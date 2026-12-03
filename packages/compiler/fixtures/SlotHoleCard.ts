import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    heading: string;
};

// #component
export class SlotHoleCard extends Component<Props> {
    template = (): Template => tpl`
        <section class="card">
            <h2 class="heading">${this.props.heading}</h2>
            <header class="header">
                <slot name="header"></slot>
            </header>
            <div class="body">
                <slot></slot>
            </div>
        </section>
    `;
}
