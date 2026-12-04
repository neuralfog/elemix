import { Component, tpl } from '@neuralfog/elemix';
import '@neuralfog/elemix/navigation/NavLink';
import type { Template } from '@neuralfog/elemix/types';

// #document
export class PropsMatrixDocument extends Component {
    template = (): Template => tpl`
        <html lang="en">
            <head>
                <meta charset="utf-8" />
                <title>Props matrix</title>
            </head>
            <body>
                <nav>
                    <nav-link route="/props-matrix-app">
                        <a id="to-matrix" href="/props-matrix-app">Matrix</a>
                    </nav-link>
                    <nav-link route="/props-matrix-home">
                        <a id="to-home" href="/props-matrix-home">Home</a>
                    </nav-link>
                </nav>
                <slot></slot>
            </body>
        </html>
    `;
}
