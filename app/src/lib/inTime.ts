/** The answer, or `late` when it takes longer than `ms`: a service that hangs never holds a screen. The answer itself may still come and is then ignored. */
export const inTime = <T, L>(p: Promise<T>, ms: number, late: L): Promise<T | L> =>
  new Promise((done, fail) => { const t = setTimeout(() => done(late), ms); p.then((v) => { clearTimeout(t); done(v); }, (e) => { clearTimeout(t); fail(e); }); });
