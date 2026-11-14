// Shared pure web admission limits, independent of JSON/module loaders.
export const PRIVATE_COMBAT=Object.freeze({hits:64,rate:64,burst:16,targetRate:8,targetBurst:2,targets:256,pruneMs:2000,pending:56,grantBytes:72*1024,totalBytes:4*1024*1024});
export const PRIVATE_CAST_DELIVERY_MS=2000;
