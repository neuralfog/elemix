import { Component, tpl } from '@neuralfog/elemix';
import '@neuralfog/elemix/navigation/NavLink';
import type { Template } from '@neuralfog/elemix/types';

type Data = { label?: string };

// #document
export class VdNavDocument extends Component<unknown, Data> {
    template = (): Template => tpl`
        <html lang="en">
            <head>
                <meta charset="utf-8" />
                <title>${this.view.data?.label ?? 'VD'}</title>
            </head>
            <body>
                <nav>
                    <nav-link route="/vd-nav-a">
                        <a id="to-a" href="/vd-nav-a">A</a>
                    </nav-link>
                    <nav-link route="/vd-nav-b">
                        <a id="to-b" href="/vd-nav-b">B</a>
                    </nav-link>
                </nav>
                <slot></slot>
            </body>
        </html>
    `;
}
