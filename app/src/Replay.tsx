import React, { useEffect, useReducer, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Board, C } from './Board';
import { inspect } from './rules';
import { branch, practiceMove, type Practice } from './practice';
import { Button, RouteControls, s } from './PlayUI';
import type { MapData } from './solo';
import type { Route } from './game';

type Props = {
  map: MapData;
  count: number;
  size: number;
  exit: () => void;
  comparison?: readonly [previous: Route, current: Route];
  practice?: {
    best?: number | null;
    panning: boolean;
    setPanning: (value: boolean) => void;
    setDrawing: (value: boolean) => void;
    tryFromStart: () => void;
  };
};

export function Replay({ map, count, size, exit, comparison, practice }: Props) {
  const [attempt, setAttempt] = useState<Practice>();
  const [example, setExample] = useState(0);
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  const currentRoute = comparison ? comparison[example] : map.examples[example];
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

  function startPractice() {
    setPaused(true);
    setAttempt(branch(map, currentRoute, step));
  }

  if (attempt && practice) {
    return (
      <PracticeView
        map={map}
        initial={attempt}
        controls={practice}
        back={() => {
          setStep(attempt.prefix.length - 1);
          setAttempt(undefined);
        }}
      />
    );
  }

  const shown = currentRoute.slice(0, step + 1);
  const status = inspect(map, shown)!;
  const full = Math.max(size, 58 + 62 * (map.columns - 1));
  const multiple = !comparison && map.examples.length > 1;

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
          <Text style={styles.text}>
            You: {count} streets · Shortest: {map.shortest}
          </Text>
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
      {comparison && (
        <Action label={example === 0 ? 'New Best' : 'Previous Best'} action={() => restart(1 - example)} />
      )}
      {practice && <Action label="Try a Different Turn" action={startPractice} />}
      {practice && (paused || done) && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {step > 0 && (
            <Action
              label="Previous Step"
              action={() => {
                setPaused(true);
                setStep(step - 1);
              }}
            />
          )}
          {!done && <Action label="Next Step" action={() => setStep(step + 1)} />}
        </View>
      )}
    </>
  );
}

function PracticeView({
  map,
  initial,
  controls,
  back,
}: {
  map: MapData;
  initial: Practice;
  controls: NonNullable<Props['practice']>;
  back: () => void;
}) {
  const [state, send] = useReducer(practiceMove, initial);
  const { panning, setPanning, setDrawing, best, tryFromStart } = controls;
  const start = state.prefix.length - 1;
  function leave(action: () => void) {
    setPanning(false);
    setDrawing(false);
    action();
  }
  return (
    <>
      <Text style={s.title}>Practice</Text>
      {state.total === undefined ? (
        <>
          <Text style={s.caption}>From step {start} · Reset returns here. Progress won’t change.</Text>
          <RouteControls
            hints
            map={map}
            route={state.route}
            send={send}
            branchStep={start}
            stat="Best"
            value={best ?? '—'}
            panning={panning}
            setPanning={setPanning}
            setDrawing={setDrawing}
          />
        </>
      ) : (
        <View style={[s.card, { gap: 8 }]}>
          <Text style={s.title}>{state.total} streets total</Text>
          <Text style={s.body}>Practice complete! Your progress is unchanged.</Text>
          {best != null && <Text style={s.bold}>Personal best: {best}</Text>}
        </View>
      )}
      <Button primary label="Back to Replay" onPress={() => leave(back)} />
      <Button label="Try From Start" onPress={() => leave(tryFromStart)} />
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
