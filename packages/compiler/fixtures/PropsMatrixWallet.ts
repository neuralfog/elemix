export class PropsMatrixWallet {
    #balance: number;

    constructor(balance: number) {
        this.#balance = balance;
    }

    balance(): number {
        return this.#balance;
    }
}
