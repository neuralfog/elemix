import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

// #component
export class ResumeIcon extends Component {
    template = (): Template => tpl`<b class="glyph">i</b>`;
}
