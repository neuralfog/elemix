import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './LeakLeaf';

// #component
export class LeakComponentApp extends Component {
    template = (): Template => tpl`
        <leak-leaf></leak-leaf>
        <leak-leaf></leak-leaf>
        <leak-leaf></leak-leaf>
    `;
}
