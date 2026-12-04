import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class LatePropFooter extends Component {
    template = (): Template => tpl`
        <footer class="foot">
            <late-prop-brand :size=${30} />
        </footer>
    `;
}
