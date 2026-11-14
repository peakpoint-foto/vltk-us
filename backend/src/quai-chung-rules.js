// Profiles describe available data; only this policy enables shared gameplay.
export const QC_ENABLED_ZONES = Object.freeze([319]);
export const qcZoneEnabled = zone => Number.isInteger(zone) && QC_ENABLED_ZONES.includes(zone);
