// Select a native region record's level while retaining compact web spawn positions.
export function pickRecordLevel(rows, random = Math.random) {
  const total=rows.reduce((sum,[,count])=>sum+count,0);
  let ticket=Math.floor(random()*total);
  for(const[level,count]of rows){if(ticket<count)return level;ticket-=count;}
  return rows[rows.length-1][0];
}
