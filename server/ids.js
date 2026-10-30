import crypto from 'node:crypto';

// A short stable id for a file or folder path: the page refers to visuals, docs, repos and changes by it.
export const fileId = (file) => crypto.createHash('md5').update(file).digest('hex').slice(0, 16);
