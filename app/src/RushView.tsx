import React, { useEffect, useState } from 'react';
import { AppState, ScrollView, Text, View } from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import { Board } from './Board';
import { Button, Metric, RouteControls, s, useBoardLayout } from './PlayUI';
import { boards } from './solo';
import {
  advanceRush, createRush, defaultRushSettings, readRushBests, reconcileRush, rushBestKey,
  rushBoard, rushKey, rushRemaining, saveRushBest, type RushBests, type RushDuration,
  type RushPace, type RushSettings, type RushState, type RushAction,
} from './rush';

function Clock({ name, seconds }: { name: string; seconds: number }) {
  const value = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return <Metric name={name} value={value} />;
}

export function Rush({ exit }: { exit: () => void }) {
  const [settings, setSettings] = useState<RushSettings>(defaultRushSettings);
  const [bests, setBests] = useState<RushBests>({});
  const [run, setRun] = useState<RushState | null>(null);
  const [now, setNow] = useState(Date.now);
  const [drawing, setDrawing] = useState(false);
  const [panning, setPanning] = useState(false);
  useEffect(() => { Storage.getItem(rushKey).then((raw) => setBests(readRushBests(raw))).catch(() => {}); }, []);
  useEffect(() => {
    if (!run || run.phase === 'done') return;
    const tick = () => { const time = Date.now(); setNow(time); setRun((value) => value && reconcileRush(value, time)); };
    const timer = setInterval(tick, 1000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') tick(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, [run?.phase]);
  useEffect(() => {
    if (run?.phase !== 'done') return;
    Storage.getItem(rushKey).then((raw) => {
      const updated = saveRushBest(readRushBests(raw), run);
      setBests(updated);
      return Storage.setItem(rushKey, JSON.stringify(updated));
    }).catch(() => {});
  }, [run?.phase]);
  function send(action: RushAction) {
    const time = Date.now(); setNow(time);
    setRun((value) => value && advanceRush(value, action, time));
  }
  function begin() { const time = Date.now(); setNow(time); setPanning(false); setRun(createRush(settings, time, time ^ Math.floor(Math.random() * 0xffffffff))); }
  const map = run ? rushBoard(run) : undefined;
  const { size } = useBoardLayout(map ?? boards[0]);
  return (
    <ScrollView scrollEnabled={!drawing && !panning} contentContainerStyle={s.scroll}>
      <View style={[s.page, { gap: 12, paddingVertical: 12 }]}>
        <View style={[s.row, { justifyContent: 'space-between' }]}><Text style={s.kicker}>DETOUR RUSH</Text><Button label="Back" onPress={exit} /></View>
        {!run ? (
          <>
            <Text style={s.title}>Pick your pace</Text>
            <Text style={s.body}>Solve maps back to back. Submit each route yourself. Every solve earns a point; a shortest route earns one more.</Text>
            <Text style={s.bold}>Run length</Text>
            <View style={s.row}>{([1, 3, 5] as RushDuration[]).map((duration) => <View key={duration} style={{ flex: 1 }}><Button label={`${duration} min${duration === 1 ? '' : 's'}${settings.duration === duration ? ' ✓' : ''}`} onPress={() => setSettings({ ...settings, duration })} /></View>)}</View>
            <Text style={s.bold}>Pace</Text>
            {(['steady', 'fast', 'sprint'] as RushPace[]).map((pace) => <Button key={pace} label={`${pace[0].toUpperCase() + pace.slice(1)}${pace === 'fast' ? ' · 45 sec/map' : pace === 'sprint' ? ' · 25 sec/map' : ' · overall clock only'}${settings.pace === pace ? ' ✓' : ''}`} onPress={() => setSettings({ ...settings, pace })} />)}
            <Text style={s.body}>Best for these settings: {bests[rushBestKey(settings)] ?? '—'} points</Text>
            <Button primary label="Start Rush" onPress={begin} />
          </>
        ) : run.phase === 'done' ? (
          <View style={[s.card, { gap: 14 }]}>
            <Text style={s.title}>Rush complete!</Text>
            <Metric name="Total points" value={run.points} />
            <Metric name="Maps solved" value={run.solved} />
            <Metric name="Perfect routes" value={run.perfect} />
            <Metric name="Skipped or timed out" value={run.skipped} />
            <Text style={s.body}>Best for {run.settings.duration} min · {run.settings.pace}: {Math.max(bests[rushBestKey(run.settings)] ?? 0, run.points)} points</Text>
            <Button primary label="Play Again" onPress={begin} />
            <Button label="Change Settings" onPress={() => setRun(null)} />
          </View>
        ) : map && (
          <>
            <View style={[s.row, s.card]}>
              <Clock name="Run remaining" seconds={run.phase === 'countdown' ? run.settings.duration * 60 : rushRemaining(run.runDeadline, now)} />
              <Metric name="Maps solved" value={run.solved} />
              {run.mapDeadline !== undefined && <Clock name="This map" seconds={rushRemaining(run.mapDeadline, now)} />}
            </View>
            <Text style={s.body}>Map {run.index + 1} of {run.order.length} · {map.rows}×{map.columns} · {run.points} points</Text>
            {run.phase === 'countdown' ? (
              <>
                <Text accessibilityLiveRegion="polite" style={s.title}>Ready? {rushRemaining(run.countdownUntil, now)}</Text>
                <Board size={size} network={map} route={run.route} houses={map.houses} closed={map.closed} />
              </>
            ) : run.phase === 'ack' ? (
              <>
                <Text accessibilityLiveRegion="polite" style={s.title}>{run.feedback}</Text>
                <Text style={s.body}>Next map coming up…</Text>
                <Board size={size} network={map} route={run.route} houses={map.houses} closed={map.closed} />
              </>
            ) : (
              <>
                <Text accessibilityLiveRegion="polite" style={s.body}>{run.feedback || 'Visit every house and return to ◆. Shortest routes earn a bonus point.'}</Text>
                <RouteControls
                  key={map.id}
                  map={map} route={run.route} send={send} stat="Points" value={run.points}
                  panning={panning} setPanning={setPanning} setDrawing={setDrawing}
                />
                <Button label="Skip Map" onPress={() => send('skip')} />
              </>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
