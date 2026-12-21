import { parseChallengeCode, generateChallengeCode } from '../../app/src/challenge.ts';
import { rotation, rematch } from '../../app/src/daily.ts';
import { score } from '../../app/src/solo.ts';

// Resolve the encoded ID, even when the sender and recipient play on different dates.
export function openChallenge(input: string) {
  // The native share sheet also allows copying the whole invitation.
  const code = input.trim().split('Use code: ').at(-1)!.trim();
  const parsed = parseChallengeCode(code);
  if (!parsed) throw Error('Paste the complete BMDv1 code.');
  const { boardId, revision, closedStreet, targetScore, route } = parsed;
  const base = rotation.find((b) => b.id === boardId && b.revision === revision);
  if (!base) throw Error('This board or revision is unavailable.');
  if (!base.options[closedStreet]) throw Error('The barricade does not match this board.');
  const map = rematch(base, closedStreet);
  if (
    generateChallengeCode(map, closedStreet, targetScore, route) !== code ||
    score(map, route) !== targetScore
  )
    throw Error('The route or score does not match this detour.');
  return { map, targetScore, closedStreet };
}
