import catalog from './catalog.generated.json';
import { publicCatalog, getEntry as lookup } from './schema.js';

export const wikiCatalog = publicCatalog(catalog);
export const getEntry = key => lookup(wikiCatalog,key);
