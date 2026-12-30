/** Last part of a Windows or Unix path. */
export const fileNameOf = (path: string) => path.split(/[\\/]/).pop() ?? path;
