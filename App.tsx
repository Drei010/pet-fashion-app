import { useFonts } from 'expo-font';
import { Component, memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Meadow } from './src/Artwork';
import { Viewer, clearModel, isSoftwareRenderer, type Clip } from './src/scene/Viewer';
import { FrameMeter, type Run } from './src/scene/metrics';
import { useOrbit } from './src/scene/useOrbit';

const ink = '#164338';
const white = '#fffef9';
const Landscape = memo(Meadow);
const Pet = memo(Viewer);

function Surface({ children, gpu }: { children: ReactNode; gpu: string }) {
  const { scale } = useWindowDimensions();
  // Expo GL uses native display density. Size only the GL layer, keeping the
  // controls at full resolution even when an emulator is drawing on the CPU.
  if (Platform.OS === 'web') return children;
  const ratio = Math.min(1, (isSoftwareRenderer(gpu) ? 1 : 1.75) / scale);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: `${ratio * 100}%`,
          height: `${ratio * 100}%`,
          transform: [{ scale: 1 / ratio }],
        }}
      >
        {children}
      </View>
    </View>
  );
}

class RenderBoundary extends Component<{ children: ReactNode; onFail: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Home() {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 710;
  const desktop = width >= 700;
  const [stage, setStage] = useState({ width, height });
  const [hat, setHat] = useState(true);
  const [mode, setMode] = useState<Clip>('Idle');
  const last = useRef<Clip>('Idle');
  const play = useCallback(() => setMode('Play'), []);
  const played = useCallback(() => setMode(last.current), []);
  const orbit = useOrbit(play);
  const [active, setActive] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [gpu, setGpu] = useState('');
  const [showStats, setShowStats] = useState(false);
  const meter = useRef(new FrameMeter()).current;
  const [fps, setFps] = useState(0);
  const [run, setRun] = useState<Run>();
  const [interrupted, setInterrupted] = useState(false);
  const details = useRef({ calls: 0, triangles: 0 });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setActive(state === 'active');
      if (state !== 'active') {
        if (meter.running) {
          setInterrupted(true);
          setRun(undefined);
        }
        meter.reset();
        setFps(0);
      }
    });
    return () => sub.remove();
  }, [meter]);

  useEffect(() => {
    if (gpu || !active || failed) return;
    const timer = setTimeout(() => setSlow(true), 15000);
    return () => clearTimeout(timer);
  }, [gpu, active, failed, attempt]);

  const frame = useCallback(
    (calls: number, triangles: number) => {
      const sample = meter.tick(performance.now());
      if (!sample) return;
      details.current = { calls, triangles };
      setFps(sample.fps);
      if (sample.run) {
        setRun(sample.run);
        if (!meter.running) setShowStats(true);
      }
    },
    [meter],
  );

  const test = () => {
    if (meter.running) meter.reset();
    else meter.start();
    setInterrupted(false);
    setRun(undefined);
    setShowStats(false);
  };

  return (
    <View style={[s.app, desktop && { backgroundColor: '#e4f5b9' }]}>
      <StatusBar barStyle="dark-content" />
      <View style={s.stage} onLayout={(e) => setStage(e.nativeEvent.layout)}>
        <View style={[StyleSheet.absoluteFill, { bottom: -32 }]}>
          <Landscape width={stage.width} height={stage.height + 32} />
        </View>
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              top: safe.top + 44,
              bottom: compact ? 14 : 32,
            },
          ]}
        >
          <Surface gpu={gpu}>
            {!failed && (
              <RenderBoundary key={attempt} onFail={() => setFailed(true)}>
                <Pet
                  active={active}
                  hat={hat}
                  mode={mode}
                  onPlayed={played}
                  onFrame={frame}
                  onReady={setGpu}
                  view={orbit.view}
                />
              </RenderBoundary>
            )}
          </Surface>
        </View>
        <View ref={orbit.surface} testID="orbit" style={s.touch} {...orbit.handlers} />
        <View style={[s.row, s.header, { top: safe.top + (compact ? 10 : 18) }]}>
          <View style={s.inline}>
            <Icon name="paw" size={32} />
            <Text style={s.logo}>FurBihis</Text>
          </View>
          <Pressable
            disabled={!gpu || failed}
            onPress={() => setShowStats(true)}
            accessibilityRole="button"
            accessibilityLabel="Performance"
            testID="performance"
            style={s.badge}
          >
            <Icon name="chart" size={18} color="#20775f" />
            <Text style={s.small}>
              {meter.running ? (run?.seconds ?? 0) + 's / 60s' : (fps || '–') + ' FPS'}
            </Text>
          </Pressable>
        </View>
        {!gpu && !failed && <ActivityIndicator style={s.loader} size="large" color={ink} />}
        {failed || (slow && !gpu) ? (
          <View style={s.error} testID="load-error">
            <Text style={s.heading}>{failed ? 'Mochi couldn’t load' : 'Still getting ready'}</Text>
            <Text style={s.body}>
              {failed
                ? 'Check for free space and try again. If the problem continues, restart the app.'
                : 'The 3D view is taking longer than usual. You can wait or try again.'}
            </Text>
            <Pressable
              style={s.primary}
              accessibilityRole="button"
              onPress={() => {
                clearModel();
                setGpu('');
                setFailed(false);
                setSlow(false);
                setAttempt((n) => n + 1);
                meter.reset();
                setFps(0);
                setRun(undefined);
              }}
            >
              <Text style={s.light}>Try again</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset view"
            style={s.reset}
            onPress={orbit.reset}
          >
            <Icon name="reset" size={23} />
          </Pressable>
        )}
      </View>
      <View
        style={[
          s.panel,
          desktop && s.desktop,
          {
            paddingBottom: desktop ? 22 : Math.max(safe.bottom + 8, compact ? 14 : 24),
            paddingTop: compact ? 15 : 23,
          },
        ]}
      >
        <View style={s.row}>
          <View>
            <Text style={s.title}>Mochi</Text>
            <Text style={s.body}>Welsh Corgi</Text>
          </View>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Bucket hat"
            aria-checked={hat}
            onPress={() => setHat((v) => !v)}
            style={[s.hat, !hat && s.off]}
          >
            <Icon name="hat" size={25} />
            <Text style={s.label}>Hat</Text>
            <View style={[s.track, !hat && { backgroundColor: '#adbab5' }]}>
              <View style={[s.knob, hat && { alignSelf: 'flex-end' }]} />
            </View>
          </Pressable>
        </View>
        <View style={[s.actions, { marginVertical: compact ? 14 : 22 }]}>
          {(['Idle', 'Walk', 'Play'] as const).map((name) => (
            <Pressable
              key={name}
              disabled={failed}
              accessibilityRole="button"
              accessibilityLabel={name}
              aria-selected={mode === name}
              onPress={() => {
                if (name !== 'Play') last.current = name;
                setMode(name);
              }}
              style={({ pressed }) => [
                s.action,
                mode === name && s.selected,
                pressed && { opacity: 0.74 },
              ]}
            >
              <Icon name={name} color={mode === name ? white : ink} size={20} />
              <Text style={[s.label, mode === name && s.light]}>{name}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.hint}>
          Drag to rotate · {desktop && Platform.OS === 'web' ? 'Scroll' : 'Pinch'} to zoom · Tap to
          play
        </Text>
      </View>
      <Modal
        visible={showStats}
        transparent
        animationType="fade"
        onRequestClose={() => setShowStats(false)}
      >
        <View style={s.dimmer}>
          <View style={s.stats}>
            <View style={s.row}>
              <Text style={s.heading}>Performance</Text>
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                accessibilityLabel="Close"
                onPress={() => setShowStats(false)}
              >
                <Icon name="close" />
              </Pressable>
            </View>
            <Text style={s.body}>
              {Platform.OS} {Platform.Version} · {__DEV__ ? 'Development' : 'Release'}
              {'\n'}
              {gpu}
            </Text>
            <Text style={s.label}>
              {fps} FPS · {details.current.calls} draws · {details.current.triangles} triangles
            </Text>
            {run && (
              <Text testID="summary" style={s.body}>
                {run.seconds}s · {run.fps} FPS average · {run.lowest} lowest{'\n'}95th percentile
                frame time {run.p95.toFixed(1)} ms
              </Text>
            )}
            {interrupted && (
              <Text style={s.body}>Test interrupted. Keep the app open for the full minute.</Text>
            )}
            <Text style={s.body}>
              Measures the 3D render loop. Walk, rotate, zoom and tap Mochi while the timer runs.
            </Text>
            <Pressable style={s.primary} accessibilityRole="button" onPress={test}>
              <Text style={s.light}>{meter.running ? 'Stop test' : 'Start 60-second test'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function App() {
  const [loaded, error] = useFonts({
    Black: require('@expo-google-fonts/nunito/900Black/Nunito_900Black.ttf'),
    Bold: require('@expo-google-fonts/nunito/800ExtraBold/Nunito_800ExtraBold.ttf'),
    Medium: require('@expo-google-fonts/nunito/700Bold/Nunito_700Bold.ttf'),
  });
  if (!loaded && !error) return <ActivityIndicator style={s.app} color={ink} />;
  return (
    <SafeAreaProvider>
      <Home />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#c6eeef' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { position: 'absolute', left: '5%', right: '5%' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  logo: { fontFamily: 'Black', fontSize: 28, letterSpacing: -1.3, color: ink },
  badge: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 12,
    height: 38,
    alignItems: 'center',
    borderRadius: 24,
    backgroundColor: '#ffffffc9',
  },
  small: { fontSize: 14, fontFamily: 'Bold', color: ink, fontVariant: ['tabular-nums'] },
  reset: {
    position: 'absolute',
    right: '5%',
    bottom: 20,
    width: 46,
    height: 46,
    backgroundColor: '#fffffff0',
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  touch: { ...StyleSheet.absoluteFill },
  loader: { position: 'absolute' },
  panel: {
    backgroundColor: white,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: '6%',
  },
  desktop: {
    width: 520,
    paddingHorizontal: 28,
    borderRadius: 32,
    alignSelf: 'center',
    marginBottom: 26,
  },
  title: { fontFamily: 'Black', fontSize: 34, letterSpacing: -1.1, lineHeight: 39, color: ink },
  body: { fontFamily: 'Medium', fontSize: 16, lineHeight: 23, color: '#597469' },
  hat: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff2d7',
    gap: 7,
    paddingHorizontal: 13,
    height: 48,
    borderRadius: 24,
  },
  off: { backgroundColor: '#f0f3ee' },
  track: { width: 36, height: 22, backgroundColor: '#248160', borderRadius: 24, padding: 3 },
  knob: { height: 16, width: 16, borderRadius: 9, backgroundColor: 'white' },
  label: { fontFamily: 'Bold', fontSize: 16, color: ink },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    backgroundColor: '#eaf3e9',
    borderRadius: 19,
    height: 57,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: '#176149' },
  light: { fontFamily: 'Bold', fontSize: 16, color: white },
  hint: { fontFamily: 'Medium', color: '#567067', textAlign: 'center', fontSize: 13 },
  dimmer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#092b2477' },
  stats: {
    backgroundColor: white,
    padding: 24,
    width: '90%',
    maxWidth: 410,
    borderRadius: 30,
    gap: 16,
  },
  heading: { fontSize: 23, fontFamily: 'Black', color: ink },
  primary: { backgroundColor: '#176149', padding: 15, borderRadius: 18, alignItems: 'center' },
  error: {
    backgroundColor: white,
    padding: 19,
    width: '85%',
    maxWidth: 360,
    borderRadius: 28,
    gap: 12,
  },
});
