import { boardOn } from './daily.ts';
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

export function validateChallengeCode(code: string, currentDate: string): { valid: boolean; message?: string } {
  const parsed = parseChallengeCode(code);
  
  if (!parsed) {
    return { 
      valid: false, 
      message: 'Invalid challenge code format. Please check the code and try again.' 
    };
  }
  
  // Check if this is a valid board for today
  const todayMap = boardOn(currentDate);
  
  if (parsed.boardId !== todayMap.id) {
    return { 
      valid: false, 
      message: 'This challenge is for a different map. Please check the code or try again later.' 
    };
  }
  
  // Check revision
  if (parsed.revision !== todayMap.revision) {
    return { 
      valid: false, 
      message: 'This challenge is for an outdated version of this map. Please ask your friend to generate a new code.' 
    };
  }
  
  // Check if the closed street is valid
  if (!todayMap.options[parsed.closedStreet]) {
    return { 
      valid: false, 
      message: 'The barricade in this challenge is no longer active. Please ask your friend to create a new challenge.' 
    };
  }
  
  return { valid: true };
}