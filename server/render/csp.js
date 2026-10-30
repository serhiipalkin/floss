// Highlighting in file views: highlight.js from a pinned CDN with SRI; inline scripts are allowed by their CSP hashes.
// One file from the Files block, for the floating panel: images as they are, Markdown rendered as Docs are, other text as source
// with line numbers; binary or very large files get a note instead. root must be the repo or a workflow's folder.
// Source is highlighted in the page by highlight.js (its common bundle, from a CDN, pinned), allowed by the CSP only for that file and
// the one inline call (by its hash); files over 512 KB, or of a kind it doesn't know, stay plain.
import crypto from 'node:crypto';

export const HLJS = 'https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.12.0/highlight.min.js';
export const HLJS_SRI = 'sha384-wjfDDhOPPdjtva8vWBhWeVprSpmxisEu5aYT3q1JyACqXpdKpo3PWZTMVq24MBix';
export const HL_RUN = 'hljs.highlightAll()', HL_RUN_HASH = `sha256-${crypto.createHash('sha256').update(HL_RUN).digest('base64')}`;
