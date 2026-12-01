import { Component, tpl } from '@neuralfog/elemix';
import { match } from '@neuralfog/elemix/directives';
import type { Template } from '@neuralfog/elemix/types';

import './ResumeIcon';

type Props = {
    kind: 'info' | 'plain';
    label: string;
};

// #component
export class ResumeBadge extends Component<Props> {
    template = (): Template => tpl`
        <span class="icon">${match(this.props.kind, {
            info: () => tpl`<resume-icon />`,
            plain: () => tpl`<em class="dot">-</em>`,
        })}</span>
        <span class="label">${this.props.label}</span>
    `;
}
