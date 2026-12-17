import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Board, C } from './Board';
import { inspect, rules } from './rules';
import type { MapData } from './solo';
import type { Route } from './game';

type Props = { 
  map: MapData; 
  count: number; 
  size: number; 
  exit: () => void;
  comparison?: readonly [previous: Route, current: Route];
  onPracticeStart?: (routePrefix: Route) => void; // Callback when practice mode starts
  inPractice?: boolean; // Flag to indicate if we're in practice mode
  practiceRoute?: Route; // Current practice route being played
  onPracticeEnd?: (route: Route) => void; // Callback when practice ends
};

export function Replay({ map, count, size, exit, comparison, onPracticeStart, inPractice = false, practiceRoute, onPracticeEnd }: Props) {
  const [example, setExample] = useState(0);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  
  const routeToUse = comparison ? comparison[example] : map.examples[example];
  // If we're in practice mode, use the practice route instead
  const currentRoute = inPractice && practiceRoute ? practiceRoute : routeToUse;
  
  const done = step === currentRoute.length - 1;
  useEffect(() => {
    if (paused || done) return;
    const timer = setTimeout(() => setStep((i) => i + 1), step ? 480 : 850);
    return () => clearTimeout(timer);
  }, [step, example, paused, done]);
  
  function restart(next: number) {
    setStep(0);
    setExample(next);
    setPaused(false);
  }
  
  // Function to start practice at current step
  function startPractice() {
    if (onPracticeStart && !inPractice) {
      const routePrefix = currentRoute.slice(0, step + 1);
      onPracticeStart(routePrefix);
    }
  }
  
  // Function to handle returning from practice
  function returnToReplay() {
    if (onPracticeEnd && inPractice) {
      onPracticeEnd(practiceRoute || []);
    }
  }
  
  const shown = currentRoute.slice(0, step + 1);
  const status = inspect(map, shown)!;
  const full = Math.max(size, 58 + 62 * (map.columns - 1));
  const multiple = !comparison && map.examples.length > 1;
  
  // If we're in practice mode, show different UI
  if (inPractice) {
    return (
      <>
        <Text style={styles.title}>Practice</Text>
        <Text style={styles.text}>
          Total: {practiceRoute ? practiceRoute.length - 1 : 0} streets
        </Text>
        <View style={{ width: size, height: size, alignSelf: 'center' }} pointerEvents="none">
          <View
            style={{
              position: 'absolute',
              left: (size - full) / 2,
              top: (size - full) / 2,
              width: full,
              height: full,
              transform: [{ scale: size / full }],
            }}
          >
            <Board network={map} route={shown} houses={map.houses} closed={map.closed} size={full} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Action
            label="Back to Replay"
            action={returnToReplay}
          />
        </View>
      </>
    );
  }
  
  return (
    <>
      {comparison ? (
        <>
          <Text style={styles.title}>{example === 0 ? 'Previous Best' : 'New Best'}</Text>
          <Text style={styles.text}>
            {currentRoute.length - 1} streets · {comparison[0].length - comparison[1].length} saved
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.title}>{multiple ? 'One of the shortest routes' : 'Shortest route'}</Text>
          <Text style={styles.text}>You: {count} streets · Shortest: {map.shortest}</Text>
        </>
      )}
      <Text style={styles.text}>
        Step {step} / {currentRoute.length - 1} · {status.delivered.length} / {map.houses.length} delivered
      </Text>
      <View style={{ width: size, height: size, alignSelf: 'center' }} pointerEvents="none">
        <View
          style={{
            position: 'absolute',
            left: (size - full) / 2,
            top: (size - full) / 2,
            width: full,
            height: full,
            transform: [{ scale: size / full }],
          }}
        >
          <Board network={map} route={shown} houses={map.houses} closed={map.closed} size={full} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Action
          label={done ? 'Watch Again' : paused ? 'Play' : 'Pause'}
          action={() => (done ? restart(example) : setPaused(!paused))}
        />
        <Action label="Exit Replay" action={exit} />
      </View>
      {multiple && (
        <Action label="Another Best Route" action={() => restart((example + 1) % map.examples.length)} />
      )}
      {comparison ? (
        <Action label={example === 0 ? 'New Best' : 'Previous Best'} action={() => restart(1 - example)} />
      ) : (
        <Action label="Try a Different Turn" action={startPractice} />
      )}
    </>
  );
}

function Action({ label, action }: { label: string; action: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={action} style={styles.action}>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  text: { fontSize: 15, fontWeight: '700', color: C.ink, textAlign: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: C.ink, textAlign: 'center' },
  action: {
    flexGrow: 1,
    minHeight: 48,
    maxHeight: 52,
    justifyContent: 'center',
    backgroundColor: '#DCEBE1',
    borderRadius: 14,
  },
});
