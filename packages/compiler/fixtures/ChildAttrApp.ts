import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class ChildAttrApp extends Component {
    // #state
    state = { href: '/docs/next', label: 'Next' };

    template = (): Template => tpl`
        <nav-link route=${this.state.href} :label=${this.state.label}>
            <a href=${this.state.href}>${this.state.label}</a>
        </nav-link>
    `;
}
