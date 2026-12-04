import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

type Data = { siteVersion: string };

// #component
export class LatePropShell extends Component<unknown, Data> {
    template = (): Template => tpl`
        <late-prop-nav :version=${this.viewData.siteVersion} />
        <main id="main">
            <late-prop-layout>
                <slot></slot>
            </late-prop-layout>
        </main>
        <late-prop-footer />
    `;
}
