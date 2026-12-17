import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { C } from './Board';
import { Button, s } from './PlayUI';
import { chapterProgress } from './chapters';
import { boards, continueIndex, hasAttempt, type Action, type Session } from './solo';

export function Medal({ matched }: { matched: boolean }) {
  return (
    <View style={[styles.row, styles.award]} accessible>
      <Text allowFontScaling={false} style={{ fontSize: 36 }}>
        🏅
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={[s.bold, styles.gold]}>Perfect Route Medal</Text>
        <Text style={[s.body, styles.gold]}>
          {matched ? 'You matched the shortest route!' : 'Your best is still perfect.'}
        </Text>
      </View>
    </View>
  );
}

export function ChapterMap({ state, send }: { state: Session; send: (action: Action) => void }) {
  const next = continueIndex(state);
  const { width, fontScale } = useWindowDimensions();
  const room = Math.min(width - 32, 420) / fontScale;
  const columns = room >= 315 ? 3 : room >= 205 ? 2 : 1;
  const groups = chapterProgress(state.best, __DEV__);
  const medals = groups.reduce((sum, group) => sum + group.medals, 0);
  const remaining = state.best.length - medals;
  const [filter, setFilter] = useState(false);
  const [open, setOpen] = useState(() =>
    groups.map((group) => group.start <= state.index && state.index < group.end),
  );

  return (
    <>
      {next < boards.length ? (
        <Button primary label={'Continue · Level ' + (next + 1)} onPress={() => send('continue')} />
      ) : (
        <Text style={s.bold}>✓ All levels complete!</Text>
      )}
      <Text style={s.title} accessibilityRole="header">
        Chapter Map
      </Text>
      <Text style={s.body}>
        {state.best.length} of {boards.length} complete · 🏅 {medals} {medals === 1 ? 'medal' : 'medals'}
      </Text>
      {__DEV__ && <Text style={s.caption}>Dev: all levels open</Text>}
      <View style={[styles.tabs, room < 300 && { flexDirection: 'column' }]}>
        {[false, true].map((missing) => (
          <Pressable
            key={String(missing)}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === missing }}
            onPress={() => setFilter(missing)}
            style={[styles.tab, filter === missing && styles.selected]}
          >
            <Text style={[s.bold, { textAlign: 'center' }, filter === missing && { color: C.white }]}>
              {missing ? 'Medals left · ' + remaining : 'All levels'}
            </Text>
          </Pressable>
        ))}
      </View>
      {filter && (
        <Text style={s.body}>
          {remaining
            ? 'Match the street goal on a completed level to earn its medal.'
            : medals
              ? 'Every level you’ve finished has a medal!'
              : 'Finish a level to start collecting medals.'}
        </Text>
      )}
      {groups.map((group, i) => {
        const levels = group.levels.filter((level) => !filter || level.needsMedal);
        if (!levels.length) return null;
        const expanded = filter || open[i];
        const range = group.start + 1 + '–' + group.end;
        const summary = group.completed + ' of ' + group.levels.length + ' complete';
        const medalCount = group.medals + (group.medals === 1 ? ' medal' : ' medals');
        const header = (
          <>
            <Text allowFontScaling={false} style={styles.icon}>
              {group.icon}
            </Text>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.bold}>{group.name}</Text>
              <Text style={s.caption}>
                {range} · {summary}
                {group.medals > 0 ? ' · 🏅 ' + group.medals : ''}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(100 * group.completed) / group.levels.length}%` }]} />
              </View>
            </View>
            {!filter && (
              <Text allowFontScaling={false} style={styles.expand}>
                {expanded ? '−' : '+'}
              </Text>
            )}
          </>
        );
        const label = group.name + ', levels ' + range + ', ' + summary + ', ' + medalCount;
        return (
          <View key={group.start} style={styles.chapter}>
            {filter ? (
              <View accessible accessibilityRole="header" accessibilityLabel={label} style={styles.row}>
                {header}
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ expanded }}
                style={styles.row}
                onPress={() => setOpen((prev) => prev.map((v, j) => (j === i ? !v : v)))}
              >
                {header}
              </Pressable>
            )}
            {expanded && (
              <View style={styles.grid}>
                {levels.map(({ board, index, locked, completed, perfect }) => {
                  const draft = hasAttempt(state, index);
                  const best = state.best[index];
                  const status = locked
                    ? 'Locked'
                    : draft
                      ? 'Resume'
                      : best
                        ? 'Best ' + best
                        : completed
                          ? 'Complete'
                          : index > state.best.length
                            ? 'Test'
                            : 'Play';
                  const goal = filter ? 'Goal ' + board.shortest : undefined;
                  const icon = locked ? '🔒' : perfect ? '🏅' : completed ? '✓' : '▶';
                  const detail = perfect
                    ? 'Perfect Route Medal'
                    : completed
                      ? 'Completed'
                      : locked
                        ? 'Locked'
                        : 'Available';
                  return (
                    <View
                      key={board.id}
                      style={{
                        width: columns === 3 ? '33.333%' : columns === 2 ? '50%' : '100%',
                        padding: 4,
                      }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        disabled={locked}
                        accessibilityState={{ disabled: locked }}
                        accessibilityLabel={`Level ${index + 1}, ${detail}${status === detail ? '' : ', ' + status}, ${board.rows} by ${board.columns}, ${board.houses.length} houses${goal ? ', ' + goal + ' streets' : ''}`}
                        onPress={() => send({ open: index })}
                        style={({ pressed }) => [
                          styles.level,
                          locked
                            ? styles.locked
                            : perfect
                              ? styles.perfect
                              : completed
                                ? styles.complete
                                : styles.available,
                          pressed && { opacity: 0.65 },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Text
                            allowFontScaling={false}
                            style={[styles.symbol, !locked && !completed && { color: C.white }]}
                          >
                            {icon}
                          </Text>
                          <Text style={[s.number, !locked && !completed && { color: C.white }]}>
                            {index + 1}
                          </Text>
                        </View>
                        <Text
                          style={[
                            s.caption,
                            { textAlign: 'center' },
                            !locked && !completed && { color: C.white },
                          ]}
                        >
                          {status}
                        </Text>
                        {goal && <Text style={[s.caption, { textAlign: 'center' }]}>{goal}</Text>}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 13, minHeight: 64 },
  award: { backgroundColor: '#FFF0BF', borderRadius: 18, borderWidth: 1, borderColor: '#D9982C' },
  gold: { color: '#603B08' },
  tabs: { flexDirection: 'row', borderRadius: 16, padding: 4, backgroundColor: '#DFE8D7', marginBottom: 4 },
  tab: { minHeight: 48, flexGrow: 1, justifyContent: 'center', padding: 6, borderRadius: 12 },
  selected: { backgroundColor: C.ink },
  chapter: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: '#D4DED3' },
  icon: { fontSize: 26 },
  expand: { fontSize: 26, color: C.teal, fontWeight: '700' },
  track: { height: 5, borderRadius: 4, backgroundColor: '#DFE8D7', marginTop: 3 },
  fill: { height: 5, borderRadius: 4, backgroundColor: C.teal },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6, paddingBottom: 8 },
  level: {
    minHeight: 78,
    flexGrow: 1,
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  symbol: { fontSize: 20, color: C.teal, fontWeight: '900' },
  locked: { backgroundColor: '#F1F2EF', borderColor: '#D4DED3' },
  available: { backgroundColor: C.teal, borderColor: C.teal },
  complete: { backgroundColor: '#DAF0E9', borderColor: '#71AE9D' },
  perfect: { backgroundColor: '#FFF0BF', borderColor: '#D9982C' },
});
