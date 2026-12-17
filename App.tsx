import React, { useState, useEffect, useReducer } from 'react';
import { View, Text, ScrollView, ActivityIndicator, useWindowDimensions } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Storage from '@react-native-async-storage/async-storage';
import { Button, Metric, s, RouteControls, useBoardLayout } from './src/PlayUI';
import { Daily } from './src/DailyView';
import { ChapterMap, Medal } from './src/ChapterMap';
import { hasMedal } from './src/chapters';
import { C } from './src/Board';
import { streetCount } from './src/game';
import { Finish, useSavedFinish } from './src/Finish';
import { Replay } from './src/Replay';

import {
  campaignKey as key,
  boards,
  play,
  encode,
  decode,
  continueIndex,
  type Action,
  type Session,
} from './src/solo';

// Import Route type and undoRoute function
import type { Route } from './src/game';
import { undoRoute } from './src/game';

function Game({ initial }: { initial: Session }) {
  const [state, send] = useReducer((s: Session, a: Action) => play(s, a, __DEV__), initial);
  const { index, screen, route, best } = state;
  const { width, fontScale } = useWindowDimensions();
  const large = Math.min(width - 32, 420) / fontScale < 300;
  const [drawing, setDrawing] = useState(false);
  const [panning, setPanning] = useState(false);
  const [compareMode, setCompareMode] = useState<'previous' | 'new' | null>(null); // null = no comparison, 'previous' or 'new'
  const finish = useSavedFinish(key, encode(state));
  const next = continueIndex(state);
  const map = boards[index];
  const count = streetCount(route);
  const first = index === 0;
  const { size, compact } = useBoardLayout(map);
  const [daily, setDaily] = useState(false);
  const [inPractice, setInPractice] = useState(false);
  const [practiceRoute, setPracticeRoute] = useState<Route>([]);
  const [practiceRoutePrefix, setPracticeRoutePrefix] = useState<Route>([]);
  
  if (finish.pending && screen === 'result')
    return (
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <Finish map={map} route={route} size={size} finish={finish} />
      </View>
    );
  if (daily) return <Daily campaign={() => setDaily(false)} />;
  
  // Function to start practice mode
  function startPractice(routePrefix: Route) {
    setPracticeRoutePrefix(routePrefix);
    setInPractice(true);
    // Create a new route that starts with the prefix but can be modified
    setPracticeRoute(routePrefix);
  }
  
  // Function to end practice mode and return to replay
  function endPractice(newRoute: Route) {
    setInPractice(false);
    setPracticeRoute([]);
    setPracticeRoutePrefix([]);
  }
  
  function list() {
    setPanning(false);
    send('list');
  }

  const last = index === boards.length - 1;
  return (
    <ScrollView
      scrollEnabled={!panning && !drawing}
      key={screen + index + '-' + fontScale}
      contentContainerStyle={s.scroll}
      bounces={false}
    >
      <View style={[s.page, { gap: compact ? 5 : 12 }]}>
        <View style={[s.row, large && { flexWrap: 'wrap', justifyContent: 'space-between' }]}>
          {!large && <Text style={[s.kicker, { flex: 1 }]}>CAMPAIGN</Text>}
          {screen !== 'replay' && (
            <Button
              label="Daily Detour"
              onPress={() => {
                setPanning(false);
                setDaily(true);
              }}
            />
          )}
          {(screen === 'map' || screen === 'result') && <Button label="Levels" onPress={list} />}
          {screen === 'list' && <Button label="Back" onPress={() => send('back')} />}
        </View>
        {finish.failed && <Button label="Save failed · Retry" onPress={finish.retry} />}
        {inPractice ? (
          // Practice mode - show the practice route controls
          <>
            <Text style={s.kicker}>PRACTICE MODE</Text>
            <Text style={[s.title, large && { fontSize: 22 }]}>
              Level {index + 1}
            </Text>
            <RouteControls
              hints
              map={map}
              first={first}
              route={practiceRoute}
              send={(action) => {
                if (action === 'submit') {
                  // Handle practice submission
                  endPractice(practiceRoute);
                  send('replay'); // Return to replay mode
                } else {
                  // For other actions, update the practice route
                  if (action === 'undo') {
                    setPracticeRoute(undoRoute(practiceRoute));
                  } else if (typeof action === 'object' && 'move' in action) {
                    // Add a move to the practice route
                    const newRoute = [...practiceRoute, action.move];
                    setPracticeRoute(newRoute);
                  } else {
                    send(action);
                  }
                }
              }}
              stat="Best"
              value={best[index] ?? '—'}
              panning={panning}
              setPanning={setPanning}
              setDrawing={setDrawing}
            />
          </>
        ) : screen === 'replay' ? (
          <Replay 
            map={map} 
            count={count} 
            size={size} 
            exit={() => send('exit')} 
            route={state.bestRoute}
            previousBest={state.bestRoute}
            inPractice={inPractice}
            practiceRoute={practiceRoute}
            onPracticeStart={startPractice}
            onPracticeEnd={endPractice}
          />
        ) : screen === 'list' ? (
          <ChapterMap state={state} send={send} />
        ) : screen === 'result' ? (
          <View style={large ? { gap: 14, paddingVertical: 12 } : s.result}>
            <Text style={s.kicker}>✓ LEVEL {index + 1} COMPLETE</Text>
            <Text style={[s.title, large && { fontSize: 22 }]}>
              {last && !state.campaign ? 'Campaign complete!' : 'Deliveries complete!'}
            </Text>
            {hasMedal(best, index) ? (
              <Medal matched={count === map.shortest} />
            ) : (
              <Text style={s.body}>
                {count === map.shortest
                  ? 'Perfect route!'
                  : 'Every house got a delivery and you made it home!'}
              </Text>
            )}
            <View
              style={[
                s.row,
                s.card,
                { paddingVertical: 20 },
                large && { flexDirection: 'column', alignItems: 'stretch' },
              ]}
            >
              <Metric inline={large} name="Streets" value={count} />
              {!state.campaign && <Metric inline={large} name="Personal best" value={best[index] ?? count} />}
              <Metric inline={large} name="Shortest" value={map.shortest} />
            </View>
            {state.campaign && <Text style={s.body}>Test run · Not saved</Text>}
            {/* Comparison functionality */}
            {state.bestRoute && best[index] !== undefined && best[index] !== null && best[index] < count ? (
              <Text style={[s.body, { textAlign: 'center' }]}>
                New best: {count} streets. You saved {count - best[index]}.
              </Text>
            ) : null}
            {best[index] !== undefined && state.bestRoute && !state.campaign ? (
              <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
                <Button
                  label="Compare Routes"
                  onPress={() => setCompareMode('previous')}
                />
              </View>
            ) : null}
            {compareMode ? (
              <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
                <Button
                  label={compareMode === 'previous' ? 'Previous Best' : 'New Best'}
                  onPress={() => setCompareMode(compareMode === 'previous' ? 'new' : 'previous')}
                />
                <Button
                  label="Exit Comparison"
                  onPress={() => setCompareMode(null)}
                />
              </View>
            ) : null}
            <Button
              primary
              label={last ? 'Choose Level' : 'Next Level'}
              onPress={last ? list : () => send('next')}
            />
            <Button label="Try Again" onPress={() => send('replay')} />
            <Button label="Show Best Route" onPress={() => send('show')} />
            {state.parked.length > 0 && next !== index + 1 && (
              <Button label={'Continue · Level ' + (next + 1)} onPress={() => send('continue')} />
            )}
          </View>
        ) : (
          <>
            <Text style={s.kicker}>
              LEVEL {index + 1} OF {boards.length} · {first ? 'TUTORIAL' : map.rows + ' × ' + map.columns}
            </Text>
            <RouteControls
              hints
              map={map}
              first={first}
              route={route}
              send={(action) => {
                if (action === 'submit') finish.submit();
                send(action);
              }}
              stat="Best"
              value={best[index] ?? '—'}
              panning={panning}
              setPanning={setPanning}
              setDrawing={setDrawing}
            />
          </>
        )}
      </View>
    </ScrollView>
  );
}
function Load() {
  const [data, set] = useState<Session | null>(null);
  const [failed, fail] = useState(false);
  function load() {
    fail(false);
    Storage.getItem(key)
      .then(decode)
      .then(set)
      .catch(() => fail(true));
  }
  useEffect(load, []);
  return data ? (
    <Game initial={data} />
  ) : (
    <View style={s.result}>
      {failed ? (
        <Button label="Couldn’t load progress · Retry" onPress={load} />
      ) : (
        <ActivityIndicator color={C.teal} />
      )}
    </View>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.cream }}>
        <StatusBar style="dark" />
        <Load />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
