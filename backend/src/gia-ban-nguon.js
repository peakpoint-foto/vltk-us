import SHOPS from './cua-hang-nguon.json';
// Native Sell pays GetPrice()/4, truncated, including zero-valued medicines.
export const GIA_BAN_NGUON = Object.freeze(Object.fromEntries(
  Object.values(SHOPS.shops).flatMap(shop => shop.items.map(item => [item.k, item.sellPrice]))
));
