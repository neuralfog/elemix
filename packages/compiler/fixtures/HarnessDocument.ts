import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #document
export class HarnessDocument extends Component {
    template = (): Template => tpl`
        <html lang="en">
            <head>
                <meta charset="utf-8" />
            </head>
            <body>
                <slot></slot>
            </body>
        </html>
    `;
}
