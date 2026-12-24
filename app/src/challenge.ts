import { findDailyBoard, rematch } from './daily.ts';
import { score } from './solo.ts';
import type { Route, Street } from './game.ts';
import type { MapData } from './solo.ts';

// Versioned challenge code format
// Format: "BMDv1:{boardId}:{revision}:{closedStreet}:{targetScore}:{route}"
export interface ChallengeCodeData {
  version: string;
  boardId: string;
  revision: string;
  closedStreet: Street;
  targetScore: number;
  route: Route;
}

export function generateChallengeCode(
  map: MapData,
  closedStreet: Street,
  targetScore: number,
  route: Route
): string {
  const boardId = map.id;
  const revision = map.revision;
  
  // Create a simple base64-like encoding for the route to keep it compact
  const routeString = route.join(',');
  
  return `BMDv1:${boardId}:${revision}:${closedStreet}:${targetScore}:${routeString}`;
}

export function parseChallengeCode(code: string): ChallengeCodeData | null {
  try {
    if (!code.startsWith('BMDv1:')) {
      return null;
    }
    
    const parts = code.split(':');
    if (parts.length !== 6) {
      return null;
    }
    
    const [version, boardId, revisionStr, closedStreetStr, targetScoreStr, routeStr] = parts;
    
    // Validate version
    if (version !== 'BMDv1') {
      return null;
    }
    
    const revision = revisionStr;
    if (!revision || !/^\d+-\d+$/.test(closedStreetStr)) return null;
    const closedStreet = closedStreetStr as Street;
    const targetScore = Number(targetScoreStr);
    if (!Number.isSafeInteger(targetScore) || targetScore < 1) return null;

    // Parse route
    const route = routeStr.split(',').map(Number).filter(n => !isNaN(n));
    
    return {
      version,
      boardId,
      revision,
      closedStreet,
      targetScore,
      route
    };
  } catch (error) {
    return null;
  }
}

export function validateChallengeCode(input: string): { valid: boolean; message?: string } {
  const code = input.trim().split('Use code: ').at(-1)!.trim();
  const parsed = parseChallengeCode(code);
  
  if (!parsed) {
    return { 
      valid: false, 
      message: 'Invalid challenge code format. Please check the code and try again.' 
    };
  }
  
  const base = findDailyBoard(parsed.boardId, parsed.revision);
  if (!base) {
    return { 
      valid: false, 
      message: 'This board or revision is unavailable.'
    };
  }
  if (!base.options[parsed.closedStreet]) {
    return { 
      valid: false, 
      message: 'The barricade does not match this board.'
    };
  }
  const map = rematch(base, parsed.closedStreet);
  if (generateChallengeCode(map, parsed.closedStreet, parsed.targetScore, parsed.route) !== code ||
      score(map, parsed.route) !== parsed.targetScore)
    return { valid: false, message: 'The route or score does not match this detour.' };
  
  return { valid: true };
}
