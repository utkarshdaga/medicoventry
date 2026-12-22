// How the app talks to its backend. The desktop app uses the real server.
// The web demo build (vite --mode demo) swaps this file for
// src/demo/transport.js, which runs the same backend inside the browser.

export const IS_DEMO = false;
export const transport = (url, opts) => fetch(url, opts);
export const ready = async () => {};
export const resetDemo = () => {};
