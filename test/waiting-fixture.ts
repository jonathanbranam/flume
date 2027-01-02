// The daemon uses a look at the requests again for 1 second (r-3817).

/** Waits until the daemon's last look at the requests is too old to be used again. */
export const resultIsOld = () => new Promise((done) => setTimeout(done, 1050));
