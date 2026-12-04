import { Component, tpl } from '@neuralfog/elemix';
import type { Template } from '@neuralfog/elemix/types';

import type { PropsMatrixWallet } from './PropsMatrixWallet';

type Props = { str: string; wallet: PropsMatrixWallet };

// #component #no-shadow
export class PropsMatrixLight extends Component<Props> {
    template = (): Template => tpl`
        <span data-case="light-text">${this.props.str}</span>
        <span data-case="private-field">${this.props.wallet.balance()}</span>
    `;
}
