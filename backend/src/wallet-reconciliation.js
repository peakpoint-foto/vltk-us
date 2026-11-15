// Read-only totals. Positive character deltas include player transfers and are
// NOT called money creation. Detailed faucet attribution remains a pilot gate.
export async function reconcileWallets(db) {
  // One statement is a single D1 read snapshot, including while players mutate.
  const rows = (await db.prepare(`WITH currencies(currency) AS (VALUES('gold'),('xu'))
    SELECT currency,
      (SELECT CAST(SUM(delta) AS TEXT) FROM wallet_journal j WHERE j.currency=c.currency) AS observed,
      (SELECT CAST(SUM(coalesce(json_extract(data,'$.'||c.currency),0)) AS TEXT) FROM characters) AS current,
      (SELECT COUNT(*) FROM wallet_journal WHERE kind != 'baseline' AND source='unclassified') AS unknown
    FROM currencies c`).all()).results;
  return {
    sourceAttribution: 'incomplete', unclassifiedMovements: rows[0].unknown,
    currencies: ['gold','xu'].map(currency => {
      const row=rows.find(r=>r.currency===currency);
      const observed = BigInt(row.observed || '0');
      const current = BigInt(row.current || '0');
      return {currency,observed:observed.toString(),current:current.toString(),drift:(current-observed).toString()};
    }),
  };
}
