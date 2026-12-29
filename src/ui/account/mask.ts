// Its own small file, so the Welcome screen can use it without loading the account card.
/** r•••@gmail.com: the coach and anyone looking over a shoulder never see the whole address. */
export const maskEmail = (e: string) => { const at = e.indexOf('@'); return at < 1 ? '•••' : `${e[0]}•••${e.slice(at)}`; };
