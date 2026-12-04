import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #document
export class LatePropDocument extends Component {
    template = (): Template => tpl`
        <html lang="en">
            <head>
                <meta charset="UTF-8" />
                <title>Late prop</title>
            </head>
            <body>
                <slot></slot>
            </body>
        </html>
    `;
}
