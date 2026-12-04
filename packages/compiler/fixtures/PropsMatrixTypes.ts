import type { Ref } from '@neuralfog/elemix/types';

import type { PropsMatrixWallet } from './PropsMatrixWallet';

export type MatrixProps = {
    str: string;
    num: number;
    zero: number;
    empty: string;
    flag: boolean;
    nil: string | null;
    undef?: string;
    obj: { n: number };
    box: { n: number };
    list: string[];
    at: Date;
    wallet: PropsMatrixWallet;
    fn: () => string;
    pick: 'a' | 'b';
    input?: Ref<HTMLInputElement | undefined>;
};
