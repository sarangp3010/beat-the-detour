import { startStroke, type TraceResult } from './draw';
import type { GestureResponderEvent } from 'react-native';
import React, { useState, useMemo, useRef } from 'react';
import { PanResponder, Pressable, Text, View, StyleSheet } from 'react-native';
import { Board, C } from './Board';
import { currentIntersection, type Route } from './game';
import type { MapData } from './solo';

type Props = {
  size: number;
  map: MapData;
  route: Route;
  highlight?: number;
  blocked: boolean;
  onDrawing: (active: boolean) => void;
  onTrace: (result: TraceResult) => void;
  onMove: (i: number) => void;
  onPan: (p: boolean) => void;
};
export function MapView({ size, map, route, highlight, onMove, onPan, blocked, onDrawing, onTrace }: Props) {
  const { rows, columns } = map;
  const span = Math.max(rows, columns) - 1;
  const full = Math.max(size, 58 + span * 62);
  const [zoom, setZoom] = useState(size < 58 + span * 48);
  const [pan, setPan] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const start = useRef(offset);
  const latest = useRef(offset);
  latest.current = offset;
  const clamp = (x: number) => Math.max(size - full, Math.min(0, x));
  const active = currentIntersection(route);
  const step = (full - 58) / span;
  const follow = {
    x: clamp(size / 2 - 29 - (active % columns) * step),
    y: clamp(size / 2 - 29 - Math.floor(active / columns) * step),
  };
  const drag = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          start.current = latest.current;
        },
        onPanResponderMove: (_, g) =>
          setOffset({ x: clamp(start.current.x + g.dx), y: clamp(start.current.y + g.dy) }),
        onPanResponderTerminationRequest: () => false,
      }),
    [size, full],
  );
  function mode(value: boolean) {
    setPan(value);
    onPan(value);
    setOffset(follow);
  }
  const scale = zoom ? 1 : size / full;
  // Keep the same screen-to-grid transform until lift, even while the endpoint moves.
  const [frozen, freeze] = useState<typeof follow>();
  const pos = pan ? offset : (frozen ?? follow);
  const stroke = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    path: ReturnType<typeof startStroke>;
  } | null>(null);
  const multi = useRef(false);
  const pitch = step * scale;
  const diameter = Math.min(46, pitch);
  const cx = (zoom ? pos.x : 0) + 29 * scale + (active % columns) * pitch;
  const cy = (zoom ? pos.y : 0) + 29 * scale + Math.floor(active / columns) * pitch;
  function begin({ nativeEvent: e }: GestureResponderEvent) {
    if (blocked || e.touches.length !== 1 || pan) return;
    stroke.current = {
      left: cx,
      top: cy,
      x: e.pageX - e.locationX + diameter / 2,
      y: e.pageY - e.locationY + diameter / 2,
      path: startStroke(map, route),
    };
    freeze(follow);
    onDrawing(true);
  }
  function trace({ nativeEvent: e }: GestureResponderEvent, lifting = false) {
    const s = stroke.current;
    if (!s) return;
    if (blocked || multi.current || pan) return s.path.stop();
    // Ignore the invisible part of a zoomed street beyond the viewport.
    const dx = e.pageX - s.x,
      dy = e.pageY - s.y;
    const visible = (delta: number, origin: number) => Math.max(-origin, Math.min(size - origin, delta));
    const x = visible(dx, s.left),
      y = visible(dy, s.top);
    onTrace(s.path.trace(x / pitch, y / pitch, lifting ? 1 : e.touches.length));
    if (dx !== x || dy !== y) s.path.stop();
  }
  function end() {
    stroke.current = null;
    freeze(undefined);
    onDrawing(false);
  }
  const center = (size - full) / 2;
  return (
    <>
      <View
        onStartShouldSetResponderCapture={({ nativeEvent: e }) => {
          multi.current = e.touches.length > 1;
          if (multi.current) stroke.current?.path.stop();
          return false;
        }}
        style={{
          alignSelf: 'center',
          width: size,
          height: size,
          overflow: 'hidden',
          borderRadius: 20,
          backgroundColor: '#DFE8D7',
        }}
      >
        <View
          style={{
            position: 'absolute',
            width: full,
            height: full,
            left: zoom ? pos.x : center,
            top: zoom ? pos.y : center,
            transform: [{ scale }],
          }}
        >
          <Board
            size={full}
            network={map}
            route={route}
            highlight={highlight}
            houses={map.houses}
            closed={map.closed}
            onMove={
              pan
                ? undefined
                : (i) => {
                    if (!multi.current && !stroke.current) onMove(i);
                  }
            }
          />
        </View>
        {!pan && (
          <View
            accessible={false}
            onStartShouldSetResponder={() => !multi.current}
            onResponderGrant={begin}
            onResponderStart={({ nativeEvent: e }) => {
              if (e.touches.length > 1) stroke.current?.path.stop();
            }}
            onResponderMove={trace}
            onResponderRelease={(event) => {
              trace(event, true);
              end();
            }}
            onResponderTerminate={end}
            onResponderTerminationRequest={() => false}
            style={{
              position: 'absolute',
              width: diameter,
              height: diameter,
              left: cx - diameter / 2,
              top: cy - diameter / 2,
              borderRadius: diameter / 2,
              borderWidth: 2,
              borderColor: C.teal,
            }}
          />
        )}
        {pan && (
          <View
            {...drag.panHandlers}
            accessible
            accessibilityLabel="Drag to pan map"
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      {full > size && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Control
            label={zoom ? '− Fit map' : '+ Zoom in'}
            action={() => {
              mode(false);
              setZoom(!zoom);
            }}
          />
          {zoom && <Control label={pan ? 'Resume play' : 'Pan map'} action={() => mode(!pan)} />}
        </View>
      )}
    </>
  );
}
function Control({ label, action }: { label: string; action: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={action}
      style={{
        flex: 1,
        minHeight: 48,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 14,
        backgroundColor: '#DCEBE1',
      }}
    >
      <Text style={{ color: C.ink, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
}
