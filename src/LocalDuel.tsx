import React, { useReducer } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import {
  canSubmit,
  currentIntersection,
  DEPOT,
  streetCount,
  start,
  update,
  winner,
  sourcePlayer,
  canClose,
  type Scores,
  visitedHouses,
} from './game';
import { Board, C, describe } from './Board';

function Score({ scores, round }: { scores: Scores; round: number }) {
  const best = winner(scores);
  return (
    <View style={duel.card}>
      <Text style={styles.eyebrow}>
        ROUND {round} · {best ? 'Player ' + best + ' wins' : 'Tie'}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        {scores.map((r, i) => (
          <Text key={i} style={[duel.score, best === i + 1 && duel.best]}>
            P{i + 1} · {streetCount(r)} streets
          </Text>
        ))}
      </View>
    </View>
  );
}

function Game() {
  const [state, send] = useReducer(update, start());
  const { stage, rounds, first, closed, preview } = state;
  const finished = stage === 'complete';
  const solo = stage === 'solo' || finished;
  const choosing = stage === 'choose';
  const results = stage === 'results';
  const scores = rounds[rounds.length - 1];
  const source = scores ? sourcePlayer(scores) : 1;
  const route = choosing || results ? scores[source - 1] : state.route;
  const action = (label: string, onPress: () => void, disabled = false, secondary = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={[secondary ? duel.link : styles.primary, disabled && styles.disabledPrimary]}
    >
      <Text style={secondary ? styles.secondaryText : styles.primaryText}>{label}</Text>
    </Pressable>
  );
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const available = height - insets.top - insets.bottom;
  const compact = available < Math.min(width - 48, 390) + 500;
  const size = Math.max(choosing ? 264 : 240, Math.min(width - 48, 390, available - (compact ? 314 : 500)));
  const visited = visitedHouses(route);
  const reset = () => send(finished ? 'solo' : 'reset');
  const board = (
    <Board
      size={size}
      route={route}
      closed={closed ? [closed] : []}
      preview={preview}
      onMove={choosing || results ? undefined : (i) => send({ move: i })}
      onSelect={choosing ? (edge) => send({ select: edge }) : undefined}
    />
  );
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <ScrollView
        key={stage + rounds.length}
        contentContainerStyle={[styles.content, compact && short.content]}
        bounces={false}
      >
        <View style={[styles.header, compact && !finished && short.header, { minHeight: 48 }]}>
          <View style={styles.brandMark}>
            <Text style={styles.brandIcon}>↗</Text>
          </View>
          <Text style={styles.brand}>BEAT THE DETOUR</Text>
          {solo ? (
            action('Start Duel', () => send('duel'), false, true)
          ) : (
            <Text style={styles.solo}>
              {results
                ? 'DUEL RESULTS'
                : choosing
                  ? 'ROUND 1'
                  : 'ROUND ' + (rounds.length + 1) + '  ·  P' + (first ? 2 : 1)}
            </Text>
          )}
        </View>
        {stage === 'pass' ? (
          <View style={styles.result}>
            <Text style={styles.eyebrow}>ROUND {rounds.length + 1} · TURN SAVED</Text>
            <Text style={styles.title}>Pass to Player 2</Text>
            <Text style={duel.copy}>Hand over the phone. Scores stay hidden until both players finish.</Text>
            {action('Start Player 2', () => send('ready'))}
          </View>
        ) : choosing ? (
          <>
            <Score scores={scores} round={1} />
            <Text style={styles.title}>Close a street</Text>
            <Text style={duel.copy}>
              {winner(scores)
                ? 'Player ' + (3 - source) + ', tap + on Player ' + source + '’s winning route.'
                : 'Tie rule: Player 2 chooses a street on Player 1’s route. Tap + to preview.'}
            </Text>
            {board}
            <Text accessibilityLiveRegion="polite" style={duel.copy}>
              {preview
                ? canClose(preview)
                  ? 'Close ' + describe(preview) + ' for both players?'
                  : 'A house would be unreachable. Pick another street.'
                : 'One street will close for both players in Round 2.'}
            </Text>
            {action('Confirm Closure', () => send('confirm'), !preview || !canClose(preview))}
          </>
        ) : results ? (
          <>
            {rounds.map((scores, i) => (
              <Score key={i} scores={scores} round={i + 1} />
            ))}
            <Text style={styles.eyebrow}>
              {winner(scores) ? 'REMATCH WINNER' : 'REMATCH TIE'} · PLAYER {source} ROUTE
            </Text>
            {board}
            <View style={{ height: 12 }} />
            {action('New Duel', () => send('duel'))}
            {action('Back to Solo', () => send('solo'), false, true)}
          </>
        ) : finished ? (
          <View style={styles.result}>
            <View style={styles.resultIcon}>
              <Text style={styles.resultIconText}>✓</Text>
            </View>
            <Text style={styles.eyebrow}>ALL DELIVERIES COMPLETE</Text>
            <Text style={styles.title}>Nice route!</Text>
            <Text style={styles.description}>You visited every house and made it back to the depot.</Text>
            <View style={styles.resultCard}>
              <Text style={styles.resultNumber}>{streetCount(route)}</Text>
              <Text style={styles.resultLabel}>STREETS TRAVELED</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={reset} style={styles.primary}>
              <Text style={styles.primaryText}>Play Again →</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {!solo ? (
              <Text style={[short.goal, { fontWeight: '700' }]}>
                Player {first ? 2 : 1} ·{' '}
                {closed ? 'Avoid the closed street' : 'Visit all 3 houses and return'} · Fewest streets wins
              </Text>
            ) : compact ? (
              <Text style={short.goal}>Visit all 3 houses and return to the depot.</Text>
            ) : (
              <View style={styles.intro}>
                <Text style={styles.eyebrow}>YOUR DELIVERY CHALLENGE</Text>
                <Text style={styles.title}>Make the rounds.</Text>
                <Text style={styles.description}>
                  Visit all 3 houses, then find your way back to the depot.
                </Text>
              </View>
            )}
            <View style={[styles.stats, compact && short.stats]}>
              <View style={styles.stat}>
                <Text style={styles.statNumber}>{streetCount(route)}</Text>
                <Text style={styles.statLabel}>STREETS</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.stat}>
                <Text style={styles.statNumber}>
                  {visited.length}
                  <Text style={styles.statTotal}> / 3</Text>
                </Text>
                <Text style={styles.statLabel}>HOUSES VISITED</Text>
              </View>
              <View style={styles.statsBadge}>
                <Text style={styles.statsBadgeText}>↗</Text>
              </View>
            </View>
            {board}
            <Text style={[styles.hint, compact && short.hint]}>TAP AN ADJACENT INTERSECTION TO MOVE</Text>
            <View style={[styles.actions, compact && short.actions]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: route.length === 1 }}
                disabled={route.length === 1}
                onPress={() => send('undo')}
                style={[styles.secondary, route.length === 1 && styles.disabledSecondary]}
              >
                <Text style={styles.secondaryText}>↶ Undo</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={reset} style={styles.secondary}>
                <Text style={styles.secondaryText}>↻ Reset</Text>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSubmit(route) }}
              disabled={!canSubmit(route)}
              onPress={() => send('submit')}
              style={[styles.primary, compact && short.primary, !canSubmit(route) && styles.disabledPrimary]}
            >
              <Text style={styles.primaryText}>Submit Route →</Text>
            </Pressable>
            <Text style={[styles.footer, compact && short.footer]}>
              {visited.length < 3
                ? 'Every street counts—even the ones you travel twice.'
                : currentIntersection(route) !== DEPOT
                  ? 'All houses visited! Head back to the depot.'
                  : 'Back at the depot. Your route is ready!'}
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Game />
    </SafeAreaProvider>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.cream },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 22, alignItems: 'center' },
  header: { width: '100%', maxWidth: 450, height: 55, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 27,
    height: 27,
    borderRadius: 9,
    backgroundColor: C.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandIcon: { color: 'white', fontWeight: '900', fontSize: 19 },
  brand: { color: C.ink, fontWeight: '900', fontSize: 12, letterSpacing: 1.2, flex: 1 },
  solo: { color: C.muted, fontWeight: '800', fontSize: 9, letterSpacing: 1 },
  intro: { width: '100%', maxWidth: 450, marginTop: 17, marginBottom: 20 },
  eyebrow: { color: C.teal, fontSize: 10, fontWeight: '900', letterSpacing: 1.6, marginBottom: 7 },
  title: { color: C.ink, fontSize: 32, letterSpacing: -1, fontWeight: '800' },
  description: { color: '#64776C', fontSize: 15, lineHeight: 22, marginTop: 6, maxWidth: 310 },
  stats: {
    width: '100%',
    maxWidth: 450,
    backgroundColor: C.white,
    borderRadius: 17,
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  stat: { flex: 1 },
  statNumber: { fontSize: 25, fontWeight: '800', color: C.ink },
  statTotal: { color: '#9BAB9F', fontSize: 17 },
  statLabel: { color: C.muted, fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 2 },
  divider: { width: 1, height: 35, backgroundColor: '#E7EBDF', marginRight: 18 },
  statsBadge: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: '#E2F0E8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsBadgeText: { color: C.teal, fontSize: 23, fontWeight: '800' },
  hint: {
    color: C.muted,
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '800',
    marginVertical: 14,
    textAlign: 'center',
  },
  actions: { width: '100%', maxWidth: 450, flexDirection: 'row', gap: 10, marginBottom: 10 },
  secondary: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CDD8C9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledSecondary: { opacity: 0.4 },
  secondaryText: { color: C.ink, fontSize: 14, fontWeight: '800' },
  primary: {
    width: '100%',
    maxWidth: 450,
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: C.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledPrimary: { backgroundColor: '#AABEB1' },
  primaryText: { color: 'white', fontSize: 15, fontWeight: '800' },
  footer: { color: C.muted, fontSize: 12, marginTop: 12, textAlign: 'center' },
  result: {
    flex: 1,
    width: '100%',
    maxWidth: 450,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  resultIcon: {
    width: 76,
    height: 76,
    borderRadius: 26,
    backgroundColor: '#DFEEE2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  resultIconText: { color: C.teal, fontSize: 40, fontWeight: '800' },
  resultCard: {
    width: '100%',
    alignItems: 'center',
    padding: 30,
    backgroundColor: C.white,
    borderRadius: 20,
    marginVertical: 30,
  },
  resultNumber: { color: C.ink, fontSize: 52, fontWeight: '800' },
  resultLabel: { color: C.muted, fontSize: 10, letterSpacing: 1.3, fontWeight: '800' },
});

const short = StyleSheet.create({
  content: { paddingBottom: 4 },
  header: { height: 36 },
  goal: { color: C.ink, fontSize: 13, lineHeight: 17, textAlign: 'center', marginBottom: 6 },
  stats: { paddingVertical: 4, marginBottom: 6, paddingHorizontal: 12 },
  hint: { marginVertical: 5, letterSpacing: 0.5 },
  actions: { marginBottom: 5 },
  primary: { minHeight: 48 },
  footer: { marginTop: 4 },
});

const duel = StyleSheet.create({
  link: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10 },
  card: {
    width: '100%',
    maxWidth: 450,
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  score: { flex: 1, fontSize: 15, color: C.ink, fontWeight: '600' },
  best: { fontWeight: '900', color: C.teal },
  copy: {
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 20,
    color: C.ink,
    marginVertical: 14,
    maxWidth: 350,
  },
});
