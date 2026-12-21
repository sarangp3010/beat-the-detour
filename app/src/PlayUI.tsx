import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MapView } from './MapView';
import { C } from './Board';
import { type Route, streetCount, currentIntersection } from './game';
import type { MapData } from './solo';
import { findHint, type Hint } from './hint';
import { inspect, rejection } from './rules';

export function Button({
  label,
  onPress,
  disabled = false,
  primary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, primary && s.primary, (disabled || pressed) && { opacity: 0.48 }]}
    >
      <Text style={[s.bold, primary && { color: C.white }]}>{label}</Text>
    </Pressable>
  );
}
export function Metric({
  name,
  value,
  inline = false,
}: {
  name: string;
  value: number | string;
  inline?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={name + ': ' + value}
      style={
        inline
          ? { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 }
          : { flex: 1, alignItems: 'center' }
      }
    >
      <Text style={s.number}>{value}</Text>
      <Text style={[s.caption, inline && { flexShrink: 1 }]}>{name}</Text>
    </View>
  );
}
export const s = StyleSheet.create({
  scroll: { alignItems: 'center', flexGrow: 1, paddingHorizontal: 16, paddingBottom: 8 },
  page: { width: '100%', maxWidth: 420, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  result: { flex: 1, justifyContent: 'center', gap: 16 },
  card: { backgroundColor: C.white, padding: 16, borderRadius: 18, minHeight: 58 },
  button: {
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: '#B5C9BF',
    borderRadius: 14,
  },
  primary: { backgroundColor: C.teal, borderColor: C.teal },
  title: { fontSize: 29, fontWeight: '900', color: C.ink },
  bold: { fontWeight: '800', fontSize: 16, color: C.ink },
  body: { fontSize: 17, lineHeight: 22, color: C.ink },
  kicker: { fontSize: 13, letterSpacing: 1, fontWeight: '900', color: C.teal },
  number: { fontSize: 23, fontWeight: '800', color: C.ink },
  caption: { fontSize: 14, color: C.ink, fontWeight: '600' },
});

export function useBoardLayout(map: MapData) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = height - insets.top - insets.bottom;
  const compact = available < 780;
  const base = Math.min(width - 32, 410, available - (compact ? 320 : 375));
  const size = Math.max(
    226,
    base - (base < 58 + 62 * (Math.max(map.rows, map.columns) - 1) ? (compact ? 54 : 60) : 0),
  );
  return { size, compact };
}
type Props = {
  map: MapData;
  route: Route;
  send: (a: 'undo' | 'reset' | 'submit' | { move: number }) => void;
  branchStep?: number;
  hints?: boolean;
  first?: boolean;
  stat: string;
  value: number | string;
  panning: boolean;
  setDrawing: (active: boolean) => void;
  setPanning: (p: boolean) => void;
};
// Invite a decision before the first tap without revealing the solution.
const openingQuestions: Record<string, string> = {
  'solo-002': 'Can you visit all 3 houses in one trip back to ◆?',
  'solo-003': 'Which house would you visit first? Remember to return to ◆.',
  'solo-004': 'Which house could you visit on the way home to ◆?',
  'solo-005': 'Can you spot 3 houses in a row? Finish at ◆.',
  'solo-006': 'Which houses would you save for the trip back to ◆?',
  'solo-007': 'Look for a shortcut across the map. Finish at ◆.',
  'solo-008': 'You can use a street again. Visit every house and return to ◆.',
  'solo-009': 'Can you link both groups of houses in one trip back to ◆?',
  'solo-010': 'Plan a trip to all 6 houses. Where will you turn back toward ◆?',
};

export function RouteControls({
  hints,
  map,
  route,
  send,
  branchStep = 0,
  first = false,
  stat,
  value,
  panning,
  setDrawing,
  setPanning,
}: Props) {
  const { size, compact } = useBoardLayout(map);
  const count = streetCount(route);
  const [analysis, setAnalysis] = useState<{ route: Route; map: MapData; result: Hint }>();
  const [requested, request] = useState(false);
  const result = analysis?.route === route && analysis.map === map ? analysis.result : undefined;
  const [provedDead, setProvedDead] = useState<Route>();
  const blocked = provedDead === route;
  const progress = inspect(map, route)!;
  const ready = progress.complete;
  const check = !ready && !result && (count > 0 || requested);
  useEffect(() => {
    if (!check) return;
    const search = findHint(map, route, () => setProvedDead(route));
    function run() {
      const deadline = performance.now() + 5;
      do {
        const step = search.next();
        if (step.done) {
          setAnalysis({ route, map, result: step.value });
          return;
        }
      } while (performance.now() < deadline);
      timer = setTimeout(run, 0);
    }
    let timer = setTimeout(run, 0);
    return () => clearTimeout(timer);
  }, [check, map, route]);
  const target =
    requested && result && 'next' in result ? (first && !count ? map.depot - 1 : result.next) : undefined;
  const highlight = target ?? (first && !count ? map.depot - 1 : undefined);
  const visited = progress.delivered.length;
  const [feedback, setFeedback] = useState('');
  function move(next: number) {
    if (blocked) return;
    request(false);
    const reason = rejection(map, route, next);
    setFeedback(reason);
    if (reason) return;
    send({ move: next });
  }
  function guide() {
    if (blocked) {
      const undo = result && 'undo' in result ? result.undo : undefined;
      return (
        'This route can’t be completed. ' +
        (undo ? `Undo ${undo} ${undo === 1 ? 'move' : 'moves'} or reset.` : 'Undo or reset.')
      );
    }
    if (panning) return 'Drag to explore. Resume play to return to your position.';
    if (feedback) return feedback;
    if (ready) return 'You’re back at ◆ with every delivery done. Tap Submit Route.';
    if (requested && !result) return 'Looking for the shortest way home…';
    if (target !== undefined) {
      const delta = target - currentIntersection(route);
      const direction = delta === 1 ? 'right' : delta === -1 ? 'left' : delta > 0 ? 'down' : 'up';
      return `Move one street ${direction}. Tap the yellow ring.`;
    }
    if (visited === map.houses.length) return 'All delivered! Go back to ◆ to submit.';
    if (highlight) return 'Tap the yellow dot or drag from ◆ to it.';
    if (!count && openingQuestions[map.id]) return openingQuestions[map.id];
    if (first && !visited) return 'Tap the next dot. Visit all 3 houses, then go back to ◆.';
    if (map.id === 'solo-051' && count) return '× means used. Take a different street home.';
    if (map.singleUse && !count) return 'Use each street once. You can visit a dot again.';
    if (count && currentIntersection(route) === map.depot)
      return 'Still delivering! Visit the unchecked houses, then return to ◆.';
    const parcel = map.parcels?.[0];
    if (parcel && !progress.picked.length)
      return currentIntersection(route) === parcel[1]
        ? 'House A needs its parcel. Collect the purple A, then come back.'
        : 'Pick up the purple A before delivering to house A.';
    if (parcel && !progress.delivered.includes(parcel[1]))
      return 'Parcel A collected. Visit house A to deliver it.';
    if (map.id === 'solo-016' && !count) return 'Follow the arrow left. The other street is your way home.';
    if (map.id === 'solo-048' && !count) return 'Try the blue bridge on the left. It closes after one trip.';
    if (map.bridges?.length)
      return progress.used.length
        ? 'Bridge closed! Find another way home or undo.'
        : 'Blue 1 is a bridge. Cross it once, then find another way back.';
    if (map.oneWay?.length) return 'Arrows mark one-way streets. Move only in the direction shown.';
    if (first) return '✓ means delivered. Visit the other houses, then return to ◆.';
    return map.closed.length
      ? 'Visit every house and return to ◆. Go around the stripes.'
      : 'Visit every house and return to ◆. Can you save a street?';
  }

  return (
    <>
      <Text accessibilityLiveRegion="polite" style={[s.body, { minHeight: 44 }]}>
        {guide()}
      </Text>
      <View style={[s.row, s.card, { paddingVertical: compact ? 4 : 10 }]}>
        <Metric name="Streets" value={count} />
        <Metric name="Houses" value={visited + ' / ' + map.houses.length} />
        <Metric name={stat} value={value} />
      </View>
      {!!(map.singleUse || map.oneWay?.length || map.parcels?.length || map.bridges?.length) && (
        <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: '700', color: C.ink }}>
          {[
            map.singleUse ? '× Used · No repeats' : '',
            map.oneWay?.length ? '→ One way' : '',
            map.parcels?.length ? (progress.picked.length ? 'A ✓ Collected' : 'A Parcel first') : '',
            map.bridges?.length ? (progress.used.length ? '× Bridge closed' : '1 One crossing') : '',
          ]
            .filter(Boolean)
            .join('   ·   ')}
        </Text>
      )}
      <MapView
        map={map}
        size={
          size - (map.singleUse || map.oneWay?.length || map.parcels?.length || map.bridges?.length ? 24 : 0)
        }
        route={route}
        highlight={highlight}
        onMove={move}
        onPan={setPanning}
        blocked={blocked}
        onDrawing={setDrawing}
        onTrace={({ moves, feedback }) => {
          if (blocked || (!moves.length && !feedback)) return;
          request(false);
          setFeedback(feedback);
          for (const move of moves) send({ move });
        }}
      />
      <View style={s.row}>
        {(['undo', 'reset'] as const).map((a) => (
          <View key={a} style={{ flex: 1 }}>
            <Button
              label={a === 'undo' ? 'Undo' : 'Reset'}
              disabled={(panning && !blocked) || count <= branchStep}
              onPress={() => {
                request(false);
                setFeedback('');
                send(a);
              }}
            />
          </View>
        ))}
        {hints && (
          <View style={{ flex: 1 }}>
            <Button
              label="Hint"
              disabled={panning || ready || blocked || (requested && !result)}
              onPress={() => {
                setFeedback('');
                request(true);
              }}
            />
          </View>
        )}
      </View>
      <Button
        primary
        label="Submit Route"
        disabled={panning || !ready}
        onPress={() => {
          setFeedback('');
          send('submit');
        }}
      />
    </>
  );
}
