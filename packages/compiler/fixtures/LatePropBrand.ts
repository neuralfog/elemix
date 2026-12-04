import { Component, tpl } from '@neuralfog/elemix';
import { when } from '@neuralfog/elemix/directives';
import '@neuralfog/elemix/navigation/NavLink';
import type { Template } from '@neuralfog/elemix/types';

type Props = {
    version?: string;
    size?: number;
};

// #component
export class LatePropBrand extends Component<Props> {
    template = (): Template => tpl`
        <nav-link route="/">
            <a
                class="brand"
                href="/"
                aria-label="home"
                style=${`--brand-logo: ${this.props.size ?? 38}px`}
            >
                <span class="word">elemix</span> ${when(
                    this.props.version,
                    tpl`<span class="ver">v${this.props.version}</span>`,
                )}
            </a>
        </nav-link>
    `;
}
