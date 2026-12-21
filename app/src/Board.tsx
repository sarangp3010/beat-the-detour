import { inspect, type Roads } from './rules';
import React from 'react';
import { View, Pressable, Text, StyleSheet } from 'react-native';
import {
  type Route,
  type Street,
  HOUSES,
  original,
  type Network,
  street,
  endpoints,
  traveled,
  currentIntersection,
  visitedHouses,
} from './game';
export const C = {
  cream: '#F8F5E9',
  ink: '#203E38',
  muted: '#6C8074',
  teal: '#167E75',
  block: '#C9D8BF',
  road: '#E8E8D9',
  white: '#FFFEF7',
  orange: '#B65018',
};

function location(i: number, columns: number) {
  return 'row ' + (Math.floor(i / columns) + 1) + ', column ' + ((i % columns) + 1);
}
export function describe(edge: Street, columns = original.columns) {
  return endpoints(edge)
    .map((i) => location(i, columns))
    .join(' to ');
}

type Props = {
  size: number;
  network?: Network & Partial<Roads>;
  route: Route;
  houses?: readonly number[];
  closed?: readonly Street[];
  highlight?: number;
  onMove?: (i: number) => void;
  onSelect?: (edge: Street) => void;
  preview?: Street;
};
export function Board({
  size,
  network = original,
  route,
  houses = HOUSES,
  closed = [],
  highlight,
  onMove,
  onSelect,
  preview,
}: Props) {
  const choosing = !!onSelect;
  const { rows, columns, streets, depot: home } = network;
  const pad = 29;
  const step = (size - pad * 2) / (Math.max(rows, columns) - 1);
  const point = (index: number) => ({
    x: pad + (index % columns) * step,
    y: pad + Math.floor(index / columns) * step,
  });
  const state = network.houses ? inspect(network as Roads, route) : null;
  const visited = state?.delivered ?? visitedHouses(route, houses);
  const [parcel, recipient] = network.parcels?.[0] ?? [];
  const collected = state?.picked.includes(parcel);
  const spent = state?.spent ?? new Set<Street>();
  const signs = [
    ...Array.from(spent, (edge) => {
      const [a, b] = endpoints(edge);
      return {
        a,
        b,
        mark: '×',
        label: 'Used street, closed both ways ' + describe(edge, columns),
        color: C.teal,
      };
    }),
    ...(network.oneWay ?? [])
      .filter(([a, b]) => !spent.has(street(a, b)))
      .map(([a, b]) => ({
        a,
        b,
        mark: b === a + 1 ? '→' : b === a - 1 ? '←' : b > a ? '↓' : '↑',
        label: 'One way from ' + location(a, columns) + ' to ' + location(b, columns),
        color: C.ink,
      })),
    ...(network.bridges ?? []).map((edge) => {
      const [a, b] = endpoints(edge),
        used = state?.used.includes(edge);
      return {
        a,
        b,
        mark: used ? '×' : '1',
        label: (used ? 'Spent bridge, closed both ways ' : 'One-use bridge ') + describe(edge, columns),
        color: used ? '#B44823' : '#2457A2',
      };
    }),
  ];
  const edges = streets.map(endpoints);
  const connected = network.singleUse ? new Set(edges.flat()) : null;
  const segment = (a: number, b: number, color: string, thickness: number, key: string) => {
    const p = point(a),
      q = point(b);
    return (
      <View
        key={key}
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: Math.min(p.x, q.x) - (p.x === q.x ? thickness / 2 : 0),
          top: Math.min(p.y, q.y) - (p.y === q.y ? thickness / 2 : 0),
          width: p.x === q.x ? thickness : Math.abs(q.x - p.x),
          height: p.y === q.y ? thickness : Math.abs(q.y - p.y),
          backgroundColor: color,
          borderRadius: thickness / 2,
        }}
      />
    );
  };
  return (
    <View style={styles.boardFrame}>
      <View
        style={[styles.board, { width: 2 * pad + (columns - 1) * step, height: 2 * pad + (rows - 1) * step }]}
      >
        {Array.from({ length: (rows - 1) * (columns - 1) }, (_, i) => (
          <View
            key={`block${i}`}
            style={{
              position: 'absolute',
              left: pad + (i % (columns - 1)) * step + 10,
              top: pad + Math.floor(i / (columns - 1)) * step + 10,
              width: step - 20,
              height: step - 20,
              borderRadius: 10,
              backgroundColor: C.block,
            }}
          />
        ))}
        {edges.map(([a, b]) => segment(a, b, network.singleUse ? '#FFFFFF' : C.road, 12, `street${a}-${b}`))}
        {route
          .slice(1)
          .map((b, i) =>
            segment(
              route[i],
              b,
              street(route[i], b) === preview ? '#B44823' : C.teal,
              choosing ? 12 : 7,
              `route${i}`,
            ),
          )}
        {Array.from({ length: rows * columns }, (_, i) => {
          if (connected && !connected.has(i)) return null;
          const p = point(i),
            packageHere = i === parcel && !collected,
            matching = i === recipient,
            house = houses.some((h) => h === i),
            isVisited = visited.includes(i),
            depot = i === home,
            current = currentIntersection(route) === i;
          return (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityHint={
                closed.includes(street(currentIntersection(route), i))
                  ? 'Street closed in both directions'
                  : highlight === i
                    ? 'Suggested next stop'
                    : undefined
              }
              accessibilityLabel={`${depot ? 'Depot' : packageHere ? 'Parcel A' : matching ? 'House A' + (isVisited ? ', visited' : '') : house ? `House${isVisited ? ', visited' : ''}` : 'Intersection'}, row ${Math.floor(i / columns) + 1}, column ${(i % columns) + 1}${current ? ', current position' : ''}`}
              disabled={!onMove}
              accessible={!!onMove}
              onPress={() => onMove?.(i)}
              style={[styles.target, highlight === i && styles.focus, { left: p.x - 24, top: p.y - 24 }]}
            >
              <View
                style={[
                  styles.node,
                  highlight === i && { borderColor: C.ink, backgroundColor: C.ink },
                  (house || depot || packageHere) && styles.landmark,
                  house && styles.house,
                  (packageHere || matching) && { backgroundColor: '#6946A0' },
                  packageHere && { borderRadius: 5 },
                  depot && styles.depot,
                  current && styles.current,
                  current &&
                    !house &&
                    !packageHere &&
                    !depot && { width: 22, height: 22, backgroundColor: C.teal, borderColor: C.white },
                ]}
              >
                {packageHere ? (
                  <Text style={styles.depotText}>A</Text>
                ) : house ? (
                  <Text style={styles.landmarkText}>⌂</Text>
                ) : depot ? (
                  <Text style={styles.depotText}>◆</Text>
                ) : null}
              </View>
              {matching && (
                <View
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: 19,
                    height: 19,
                    backgroundColor: '#6946A0',
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: 'white',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={styles.checkText}>A</Text>
                </View>
              )}
              {house && isVisited && (
                <View style={styles.check}>
                  <Text style={styles.checkText}>✓</Text>
                </View>
              )}
            </Pressable>
          );
        })}
        {signs.map(({ a, b, mark, label, color }) => {
          const p = point(a),
            q = point(b);
          return (
            <View
              key={street(a, b)}
              pointerEvents="none"
              accessible
              accessibilityLabel={label}
              style={{
                position: 'absolute',
                left: (p.x + q.x) / 2 - 11,
                top: (p.y + q.y) / 2 - 11,
                width: 22,
                height: 22,
                borderRadius: 6,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: color,
              }}
            >
              <Text
                allowFontScaling={false}
                style={{ fontSize: 17, fontWeight: '900', lineHeight: 20, color: 'white' }}
              >
                {mark}
              </Text>
            </View>
          );
        })}
        {(choosing ? traveled(route) : closed).map((edge) => {
          const [p, q] = endpoints(edge).map(point);
          const selected = closed.includes(edge) || edge === preview;
          const position = { left: (p.x + q.x) / 2 - 24, top: (p.y + q.y) / 2 - 24 };
          const sign = (
            <View
              style={[
                styles.sign,
                selected && styles.closed,
                !choosing && {
                  width: 27,
                  height: 18,
                  backgroundColor: '#A92E18',
                  transform: [{ rotate: p.x === q.x ? '0deg' : '90deg' }],
                },
              ]}
            >
              {!choosing ? (
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {[0, 1, 2].map((i) => (
                    <View
                      key={i}
                      style={{
                        width: 4,
                        height: 12,
                        backgroundColor: C.white,
                        transform: [{ skewX: '-22deg' }],
                      }}
                    />
                  ))}
                </View>
              ) : (
                <Text style={styles.symbol}>{selected ? '×' : '+'}</Text>
              )}
            </View>
          );
          return choosing ? (
            <Pressable
              key={edge}
              style={[styles.target, position]}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={'Close street from ' + describe(edge, columns)}
              onPress={() => onSelect?.(edge)}
            >
              {sign}
            </Pressable>
          ) : (
            <View
              key={edge}
              accessible
              accessibilityLabel={'Street closed both ways from ' + describe(edge, columns)}
              pointerEvents="none"
              style={[styles.target, position]}
            >
              {sign}
            </View>
          );
        })}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  focus: { backgroundColor: '#FFDB76', borderRadius: 24, borderWidth: 3, borderColor: C.ink },
  boardFrame: { backgroundColor: '#DFE8D7', borderRadius: 24, padding: 0, overflow: 'hidden' },
  board: { position: 'relative' },
  target: { position: 'absolute', width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  node: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.white,
    borderWidth: 2,
    borderColor: '#597C6B',
  },
  landmark: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: C.white,
  },
  house: { backgroundColor: C.orange },
  depot: { backgroundColor: C.ink },
  current: { borderWidth: 3, borderColor: C.teal },
  landmarkText: { color: 'white', fontSize: 28, lineHeight: 31, fontWeight: '900' },
  depotText: { color: 'white', fontSize: 17 },
  check: {
    position: 'absolute',
    right: 2,
    top: 2,
    width: 20,
    height: 20,
    backgroundColor: C.teal,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: { color: 'white', fontSize: 12, fontWeight: '900', lineHeight: 13 },
  sign: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: C.teal,
    borderWidth: 2,
    borderColor: C.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closed: {
    width: 32,
    height: 26,
    borderRadius: 5,
    backgroundColor: '#B44823',
    transform: [{ rotate: '-12deg' }],
  },
  symbol: { color: 'white', fontSize: 19, lineHeight: 21, fontWeight: '900' },
});
