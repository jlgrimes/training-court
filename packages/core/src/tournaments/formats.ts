// Playable formats differ between tournaments and logs. 
// Since PTCGL doesn't support alternate formats like GLC (yet), the array for log formats will always be smaller than for tournaments

export type LogFormats = 'TEF-DLR' | 'TEF-30C' | 'TEF-PBL' | 'TEF-CRI' | 'TEF-POR' | 'SVI-ASC' | 'SVI-PFL' | 'SVI-MEG' | 'SVI-WHT/BLK' | 'SVI-DRI' | 'SVI-JTG' | 'BRS-PRE' | 'BRS-SSP' | 'BRS-SCR' | 'Expanded';
export type LogFormatsTab = LogFormats | 'All';
export const logFormats: LogFormats[] = ['TEF-DLR', 'TEF-30C', 'TEF-PBL', 'TEF-CRI', 'TEF-POR', 'SVI-ASC', 'SVI-PFL', 'SVI-MEG', 'SVI-WHT/BLK', 'SVI-DRI', 'SVI-JTG', 'BRS-PRE', 'BRS-SSP', 'BRS-SCR', 'Expanded']

export type TournamentFormats = 'TEF-DLR' | 'TEF-30C' | 'TEF-PBL' | 'TEF-CRI' | 'TEF-POR' | 'SVI-ASC' | 'SVI-PFL' | 'SVI-MEG' | 'SVI-WHT/BLK' | 'SVI-DRI' | 'SVI-JTG' | 'BRS-PRE' | 'BRS-SSP' | 'BRS-SCR' | 'PTCG Pocket' | 'GLC' | 'Expanded' ;
export type TournamentFormatsTab = TournamentFormats | 'All';
export const tournamentFormats: TournamentFormats[] = ['TEF-DLR', 'TEF-30C', 'TEF-PBL', 'TEF-CRI', 'TEF-POR', 'SVI-ASC', 'SVI-PFL', 'SVI-MEG', 'SVI-WHT/BLK', 'SVI-DRI', 'SVI-JTG', 'BRS-PRE', 'BRS-SSP', 'BRS-SCR', 'PTCG Pocket', 'GLC', 'Expanded']

/**
 * The Standard rotation PTCG Live plays today. logFormats is ordered newest first, so adding the
 * next set to the front of that list moves every new-log default (web and mobile) with it.
 */
export const currentLogFormat: LogFormats = logFormats[0];

/**
 * Format for a newly imported PTCG Live log, given the player's last pick (if any).
 * PTCG Live only plays the current Standard rotation and Expanded, so a remembered 'Expanded' is
 * kept; anything else (no pick yet, the legacy 'Standard' placeholder, or a rotation that has since
 * been replaced by a newer set) becomes the current format.
 */
export function defaultLogFormat(lastPicked?: string | null): LogFormats {
  return lastPicked === 'Expanded' ? 'Expanded' : currentLogFormat;
}
