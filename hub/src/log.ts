const stamp = () => new Date().toISOString().slice(11, 19);

export const log = (scope: string, ...args: unknown[]) => console.log(stamp(), `[${scope}]`, ...args);
export const warn = (scope: string, ...args: unknown[]) => console.warn(stamp(), `[${scope}]`, ...args);
