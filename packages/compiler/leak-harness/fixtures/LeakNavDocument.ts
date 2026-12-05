import { Component, tpl } from '@neuralfog/elemix';
import '@neuralfog/elemix/navigation/NavLink';
import type { Template } from '@neuralfog/elemix/types';

// #document
export class LeakNavDocument extends Component {
    template = (): Template => tpl`
        <html lang="en">
            <head>
                <meta charset="utf-8" />
            </head>
            <body>
                <nav-link route="/nav-a">
                    <a id="to-a" href="/nav-a">A</a>
                </nav-link>
                <nav-link route="/nav-b">
                    <a id="to-b" href="/nav-b">B</a>
                </nav-link>
                <slot></slot>
            </body>
        </html>
    `;
}
