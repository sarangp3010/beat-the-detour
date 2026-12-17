import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import { Board, C } from './Board';
import { Button, s } from './PlayUI';
import type { MapData } from './solo';
import type { Route } from './game';
import { inspect } from './rules';

// A submitted route stays on the saving screen until its exact snapshot is durable.
// Playback never dispatches moves or submissions, even on Skip or replay exit.
export function useSavedFinish(key: string, snapshot: string | null) {
  const [stored, setStored] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(false);
  useEffect(() => {
    if (snapshot === null) return;
    let active = true;
    setStored(null);
    Storage.setItem(key, snapshot).then(
      () => {
        if (active) {
          setStored(snapshot);
          setFailed(false);
        }
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [key, snapshot, retry]);
  return {
    failed,
    pending,
    saved: stored === snapshot && !failed,
    submit: () => setPending(true),
    done: () => setPending(false),
    retry: () => {
      setFailed(false);
      setRetry((n) => n + 1);
    },
  };
}

export function Finish({
  map,
  route,
  size,
  finish,
}: {
  map: MapData;
  route: Route;
  size: number;
  finish: ReturnType<typeof useSavedFinish>;
}) {
  const [reduce, setReduce] = useState<boolean | null>(null);
  const [step, setStep] = useState(0);
  const progress = useRef(new Animated.Value(0)).current;
  const done = useRef(finish.done);
  const last = route.length - 1;
  useEffect(() => {
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce, () => setReduce(true));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!finish.saved || reduce === null) return;
    if (reduce) {
      done.current();
      return;
    }
    const id = progress.addListener(({ value }) => setStep(Math.floor(value)));
    const glide = Animated.timing(progress, {
      toValue: last,
      duration: Math.min(5500, last * 245),
      easing: Easing.linear,
      useNativeDriver: true,
    });
    glide.start(({ finished }) => {
      if (finished) setStep(last);
    });
    return () => {
      progress.removeListener(id);
      glide.stop();
    };
  }, [finish.saved, reduce, last, progress]);
  useEffect(() => {
    if (step !== last) return;
    const timer = setTimeout(done.current, 550);
    return () => clearTimeout(timer);
  }, [step, last]);
  if (!finish.saved || reduce !== false)
    return (
      <View style={s.result}>
        {finish.failed ? (
          <Button label="Save failed · Retry" onPress={finish.retry} />
        ) : (
          <Text style={s.bold}>Saving your deliveries…</Text>
        )}
      </View>
    );
  const shown = route.slice(0, step + 1);
  const count = inspect(map, shown)!.delivered.length;
  const full = Math.max(size, 58 + 62 * (Math.max(map.columns, map.rows) - 1));
  const gap = (full - 58) / (Math.max(map.columns, map.rows) - 1);
  const axis = (coord: (v: number) => number) =>
    progress.interpolate({
      inputRange: route.map((_, i) => i),
      outputRange: route.map((v) => gap * coord(v)),
    });
  return (
    <View style={s.result}>
      <Text style={s.title}>Your delivery run</Text>
      <Text style={s.bold}>
        ✓ {count} of {map.houses.length} delivered
      </Text>
      <View style={{ width: size, height: size, alignSelf: 'center' }} pointerEvents="none">
        <View
          style={{
            position: 'absolute',
            left: (size - full) / 2,
            top: (size - full) / 2,
            transform: [{ scale: size / full }],
          }}
        >
          <Board size={full} network={map} route={shown} houses={map.houses} closed={map.closed} />
          <Animated.View
            style={[
              van.frame,
              {
                transform: [
                  { translateX: axis((v) => v % map.columns) },
                  { translateY: axis((v) => Math.floor(v / map.columns)) },
                ],
              },
            ]}
          >
            <View style={van.box}>
              <Text allowFontScaling={false} style={van.mark}>
                ◆
              </Text>
            </View>
            <View style={van.cab}>
              <View style={van.window} />
            </View>
            <View style={[van.wheel, { left: 4 }]} />
            <View style={[van.wheel, { left: 24 }]} />
          </Animated.View>
        </View>
      </View>
      <Button primary label="Skip" onPress={finish.done} />
    </View>
  );
}
const van = StyleSheet.create({
  frame: {
    position: 'absolute',
    left: 10,
    top: 15,
    width: 38,
    height: 28,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 5,
  },
  box: {
    width: 24,
    height: 23,
    backgroundColor: '#FFD45E',
    borderColor: C.ink,
    borderWidth: 2,
    borderRadius: 4,
    alignItems: 'center',
  },
  mark: { color: C.ink, fontSize: 13, fontWeight: '900' },
  cab: {
    width: 15,
    height: 18,
    marginLeft: -2,
    backgroundColor: '#FFD45E',
    borderColor: C.ink,
    borderWidth: 2,
    borderTopRightRadius: 9,
  },
  window: { width: 8, height: 7, backgroundColor: C.ink, borderTopRightRadius: 6, margin: 1 },
  wheel: {
    position: 'absolute',
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 3,
    borderColor: C.ink,
    backgroundColor: 'white',
  },
});
