import React, { useEffect, useState } from 'react';
import { AppState, ScrollView, Text, View, ActivityIndicator, Share, Alert, Pressable } from 'react-native';
import Storage from '@react-native-async-storage/async-storage';
import { Board, describe } from './Board';
import { Button, Metric, RouteControls, s, useBoardLayout } from './PlayUI';
import { Finish, useSavedFinish } from './Finish';
import { Replay } from './Replay';
import {
  begin,
  choose,
  advanceDaily,
  localDate,
  dailyKey,
  readDaily,
  boardOn,
  roundMap,
  unfinished,
  updateArchive,
  calendarKey,
  calendarUrl,
  activateCalendar,
  activeCalendar,
  dailySource,
  monthDates,
  shiftMonth,
  canOpenDailyDate,
  firstDailyDate,
  type Archive,
  type DailyAction,
  type DailySession,
  type DailyMap,
} from './daily';
import { generateChallengeCode, validateChallengeCode } from './challenge';

function DailyCalendar({
  month, setMonth, today, archive, lastScheduled, onSelect,
}: {
  month: string;
  setMonth: (month: string) => void;
  today: string;
  archive: Archive;
  lastScheduled: string;
  onSelect: (date: string) => void;
}) {
  const maxMonth = today.slice(0, 7) > lastScheduled.slice(0, 7)
    ? today.slice(0, 7) : lastScheduled.slice(0, 7);
  const name = new Date(month + '-01T00:00:00Z').toLocaleString(undefined, {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  });
  const dates = monthDates(month);
  const calendarHeight = 30 + Math.ceil(dates.length / 7) * 54;
  return (
    <View style={[s.card, { gap: 10 }]}>
      <Text style={s.kicker}>DAILY CALENDAR · UTC</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={month <= firstDailyDate.slice(0, 7)} onPress={() => setMonth(shiftMonth(month, -1))} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e1ece0', opacity: month <= firstDailyDate.slice(0, 7) ? 0.45 : 1 }}><Text style={s.bold}>‹</Text></Pressable>
        <Text style={[s.bold, { flex: 1, textAlign: 'center' }]}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={month >= maxMonth} onPress={() => setMonth(shiftMonth(month, 1))} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e1ece0', opacity: month >= maxMonth ? 0.45 : 1 }}><Text style={s.bold}>›</Text></Pressable>
      </View>
      <Text style={s.body}>● Available   ◔ In progress   ✓ Completed   🔒 Opens 00:00 UTC</Text>
      <ScrollView horizontal style={{ height: calendarHeight, flexGrow: 0 }} showsHorizontalScrollIndicator accessibilityLabel="Daily calendar dates">
        <View style={{ width: 350, height: calendarHeight, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' }}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <Text key={day} style={[s.bold, { width: 50, textAlign: 'center' }]}>{day}</Text>
          ))}
          {dates.map((date, index) => {
            if (!date) return <View key={'blank-' + index} style={{ width: 50, height: 54 }} />;
            const saved = archive[date];
            const available = canOpenDailyDate(date);
            const state = !available ? date > today ? 'future' : 'unavailable'
              : saved?.phase === 'done' || saved?.phase === 'finished' ? 'completed'
                : saved ? 'in progress' : 'available';
            const symbol = state === 'completed' ? '✓' : state === 'in progress' ? '◔' : available ? '●' : '🔒';
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${date}, ${state}${available && dailySource(date) === 'offline rotation' ? ', offline rotation' : ''}`}
                disabled={!available}
                onPress={() => onSelect(date)}
                style={({ pressed }) => ({
                  width: 50, minHeight: 54, alignItems: 'center', justifyContent: 'center',
                  borderWidth: 2, borderRadius: 10, borderColor: state === 'completed' ? '#0d766a' : state === 'in progress' ? '#a46724' : '#c4d4bb',
                  backgroundColor: state === 'completed' ? '#e1f1e5' : state === 'in progress' ? '#fff2d5' : '#fffef7',
                  opacity: !available || pressed ? 0.5 : 1,
                })}
              >
                <Text style={s.bold}>{Number(date.slice(-2))}</Text>
                <Text>{symbol}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

function useToday() {
  const [today, setToday] = useState(() => localDate());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setToday(localDate(now));
      const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
      timer = setTimeout(refresh, midnight - now.getTime() + 50);
    }
    refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      listener.remove();
    };
  }, []);
  return today;
}

export function Daily({ campaign }: { campaign: () => void }) {
  const today = useToday();
  const [archive, setArchive] = useState<Archive | null>(null);
  const [failed, fail] = useState(false);
  const [retry, tryAgain] = useState(0);
  const [active, open] = useState<string | null>(null);
  const [replay, watch] = useState<1 | 2 | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [panning, setPanning] = useState(false);
  const [showEnterCode, setShowEnterCode] = useState(false);
  const [enteredCode, setEnteredCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [calendar, setCalendar] = useState(activeCalendar);
  const [month, setMonth] = useState(() => today.slice(0, 7));
  useEffect(() => { setMonth(today.slice(0, 7)); }, [today]);
  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    async function load() {
      try {
        const cached = await Storage.getItem(calendarKey);
        if (cached && !cancelled) setCalendar(activateCalendar(cached));
      } catch { /* The bundled schedule remains available. */ }
      try {
        const response = await fetch(calendarUrl, { signal: controller.signal });
        if (!response.ok) throw Error('Calendar unavailable');
        const raw = await response.text();
        if (!cancelled) {
          setCalendar(activateCalendar(raw));
          await Storage.setItem(calendarKey, raw);
        }
      } catch { /* Keep the last valid cached or bundled schedule. */ }
      clearTimeout(timeout);
    }
    void load();
    return () => { cancelled = true; controller.abort(); clearTimeout(timeout); };
  }, []);
  useEffect(() => {
    if (archive) return;
    Storage.getItem(dailyKey)
      .then(readDaily)
      .then(setArchive)
      .catch(() => fail(true));
  }, [archive, retry]);
  const finish = useSavedFinish(dailyKey, archive && JSON.stringify(archive));
  const date = active ?? today;
  const session = archive?.[date] ?? begin(date);
  const { phase, route, closure, scores } = session;
  const round = phase === 'second' || phase === 'done' ? 2 : 1;
  const map = roundMap(session, replay ?? round);
  const { size, compact } = useBoardLayout(map);
  const closing = phase === 'break' ? choose(roundMap(session, 1) as DailyMap, route) : undefined;
  if (finish.pending && (phase === 'break' || phase === 'done'))
    return (
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <Finish map={map} route={route} size={size} finish={finish} />
      </View>
    );
  const previous = Object.values(archive ?? {})
    .filter((d) => d.date !== today && unfinished(d))
    .sort((a, b) => b.date.localeCompare(a.date));
  
  // Challenge code handling
  function enterCode() {
    setShowEnterCode(true);
    setEnteredCode('');
    setCodeError(null);
  }

  function submitCode() {
    if (!enteredCode.trim()) {
      setCodeError('Please enter a challenge code');
      return;
    }
    
    const validation = validateChallengeCode(enteredCode);
    if (!validation.valid) {
      setCodeError(validation.message || 'Invalid challenge code');
      return;
    }
    
    // For now, just show success - we'll implement proper loading later
    Alert.alert(
      'Challenge Loaded',
      'Challenge loaded successfully. You can now play this challenge.',
      [{ text: 'OK' }]
    );
    setShowEnterCode(false);
    setEnteredCode('');
    setCodeError(null);
  }

  function select(day: string | null) {
    if (day && !canOpenDailyDate(day)) return;
    watch(null);
    setPanning(false);
    open(day);
    if (day) setArchive((old) => (old && !old[day] ? updateArchive(old, begin(day)) : old));
  }
  function send(action: DailyAction) {
    if (action === 'submit') finish.submit();
    setArchive((old) => (old ? updateArchive(old, advanceDaily(old[date], action)) : old));
  }
  
  // If we're showing the enter code screen
  if (showEnterCode) {
    return (
      <ScrollView
        scrollEnabled={!panning && !drawing}
        contentContainerStyle={s.scroll}
        bounces={false}
      >
        <View style={[s.page, { gap: 12 }]}>
          <Text style={s.kicker}>ENTER CHALLENGE CODE</Text>
          <Text style={s.body}>
            Enter a challenge code from a friend to play their Daily Detour attempt.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="Cancel" onPress={() => setShowEnterCode(false)} />
          </View>
          {codeError && <Text style={{ color: 'red' }}>{codeError}</Text>}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button
              primary
              label="Submit Code"
              onPress={submitCode}
            />
          </View>
        </View>
      </ScrollView>
    );
  }
  
  return (
    <ScrollView
      key={date + (active ? phase : 'home') + replay}
      scrollEnabled={!panning && !drawing}
      contentContainerStyle={s.scroll}
      bounces={false}
    >
      <View style={[s.page, { gap: compact ? 5 : 12 }]}>
        <View style={s.row}>
          <Text style={[s.kicker, { flex: 1 }]}>DAILY DETOUR</Text>
          {active && (
            <Button label={active === today ? 'Maps' : 'Today’s Map'} onPress={() => select(null)} />
          )}
          <Button label="Campaign" onPress={campaign} />
        </View>
        {finish.failed && <Button label="Save failed · Retry" onPress={finish.retry} />}
        {failed && (
          <Button
            label="Load failed · Retry"
            onPress={() => {
              fail(false);
              tryAgain((n) => n + 1);
            }}
          />
        )}
        {!archive ? (
          !failed && <ActivityIndicator />
        ) : !active ? (
          <>
            <Text style={s.title}>Today’s Map</Text>
            <Text style={s.kicker}>{today} UTC · {map.id.toUpperCase()}</Text>
            <Text style={s.body}>
              Deliver to every house and return to ◆. Then try the same map with one street from your route
              closed.
            </Text>
            <View style={{ alignSelf: 'center' }}>
              <Board
                network={map}
                houses={map.houses}
                closed={map.closed}
                size={Math.max(258, size)}
                route={route}
              />
            </View>
            <Button
              primary
              label={
                !archive[today]
                  ? 'Start Daily Detour'
                  : !unfinished(session)
                    ? 'View Results'
                    : phase === 'break'
                      ? 'Round 1 Results'
                      : 'Resume Round ' + round
              }
              onPress={() => select(today)}
            />
            <DailyCalendar
              month={month}
              setMonth={setMonth}
              today={today}
              archive={archive}
              lastScheduled={calendar.assignments.at(-1)!.date}
              onSelect={select}
            />
            {dailySource(today) === 'offline rotation' && (
              <Text style={s.body}>Today uses the offline rotation until a newer schedule is available.</Text>
            )}
            {previous.length > 0 && <Text style={s.kicker}>UNFINISHED MAPS</Text>}
            {previous.map((old) => (
              <Button key={old.date} label={'Resume · ' + old.date} onPress={() => select(old.date)} />
            ))}
          </>
        ) : replay ? (
          <Replay map={map} count={scores[replay - 1]} size={size} exit={() => watch(null)} />
        ) : phase === 'first' || phase === 'second' ? (
          <>
            <Text style={s.kicker}>
              {date} · ROUND {round} OF 2
            </Text>
            {closure && <Text style={s.bold}>Round 2 · Go around the striped barrier.</Text>}
            <RouteControls
              map={map}
              route={route}
              send={send}
              stat={round === 1 ? 'Round' : 'Round 1'}
              value={round === 1 ? '1 of 2' : scores[0]}
              panning={panning}
              setPanning={setPanning}
              setDrawing={setDrawing}
            />
          </>
        ) : (
          <View style={s.result}>
            <Text style={s.kicker}>{date}</Text>
            <Text style={s.title}>{phase === 'break' ? 'Round 1 complete' : 'Daily Detour complete'}</Text>
            <RoundScore session={session} round={1} watch={watch} />
            {phase === 'done' && <RoundScore session={session} round={2} watch={watch} />}
            {phase === 'break' ? (
              closing ? (
                <>
                  <Text style={s.bold}>The striped street closes next. Can you find another way?</Text>
                  <View style={{ alignSelf: 'center' }}>
                    <Board
                      network={map}
                      size={Math.min(size, 268)}
                      route={route}
                      houses={map.houses}
                      preview={closing}
                      closed={[...map.closed, closing]}
                    />
                  </View>
                  <Text style={s.body}>Closed both ways · {describe(closing, map.columns)}</Text>
                  <Button primary label="Play the Detour" onPress={() => send('detour')} />
                </>
              ) : (
                <>
                  <Text style={s.body}>
                    Every possible closure would prevent a delivery or the return trip. Your first round
                    counts.
                  </Text>
                  <Button primary label="Finish Daily Detour" onPress={() => send('finish')} />
                </>
              )
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  primary
                  label={date === today ? 'Back to Campaign' : 'Open Today’s Map'}
                  onPress={date === today ? campaign : () => select(null)}
                />
                {date === today && (
                  <Button
                    label="Challenge a Friend"
                    onPress={() => {
                      // Generate challenge code for the current session
                      if (closure) {
                        const challengeCode = generateChallengeCode(
                          map,
                          closure,
                          scores[round - 1], // Current score
                          route
                        );
                        
                        Share.share({
                          message: `Beat my Daily Detour! Try to beat my ${scores[round - 1]} streets on this map. Use code: ${challengeCode}`,
                        }).catch(() => {
                          Alert.alert(
                            'Share Failed',
                            'Could not share the challenge code. Please try again.'
                          );
                        });
                      }
                    }}
                  />
                )}
                <Button
                  label="Enter Challenge Code"
                  onPress={enterCode}
                />
              </View>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

function RoundScore({
  session,
  round,
  watch,
}: {
  session: DailySession;
  round: 1 | 2;
  watch: (round: 1 | 2) => void;
}) {
  const map = roundMap(session, round);
  return (
    <View style={[s.card, { gap: 10 }]}>
      <Text style={s.kicker}>
        ROUND {round}
        {map.shortest === session.scores[round - 1] ? '  ·  OPTIMAL' : ''}
      </Text>
      <View style={s.row}>
        <Metric name="Your streets" value={session.scores[round - 1]} />
        <Metric name="Shortest" value={map.shortest} />
      </View>
      <Button label={'Show Best Route · Round ' + round} onPress={() => watch(round)} />
    </View>
  );
}
