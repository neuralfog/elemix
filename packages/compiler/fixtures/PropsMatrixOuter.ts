import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import './PropsMatrixRelay';
import type { MatrixProps } from './PropsMatrixTypes';

// #component
export class PropsMatrixOuter extends Component<MatrixProps> {
    template = (): Template => tpl`
        <props-matrix-relay
            :str=${this.props.str}
            :num=${this.props.num}
            :zero=${this.props.zero}
            :empty=${this.props.empty}
            :flag=${this.props.flag}
            :nil=${this.props.nil}
            :undef=${this.props.undef}
            :obj=${this.props.obj}
            :box=${this.props.box}
            :list=${this.props.list}
            :at=${this.props.at}
            :wallet=${this.props.wallet}
            :fn=${this.props.fn}
            :pick=${this.props.pick}
        />
    `;
}
