import { useFonts } from 'expo-font';
import {
  Component,
  memo,
  useMemo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  BackHandler,
  KeyboardAvoidingView,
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
import { ItemEditor } from './src/ItemEditor';
import type { PhotoItem } from './src/items';
import { Accessories } from './src/Accessories';
import { randomUUID } from 'expo-crypto';
import { PetList, Editor } from './src/PetEditor';
import { Privacy } from './src/Privacy';
import { faceted } from './src/design';
import {
  keep,
  removeItem,
  saveItem,
  remove,
  newPet,
  template,
  type Pet as Profile,
  type Library,
} from './src/pets';
import { storage } from './src/storage';
import type { Category, DesignId } from './src/wardrobe';
import { Viewer, clearModel, isSoftwareRenderer, type Clip } from './src/scene/Viewer';
import { FrameMeter, type Run } from './src/scene/metrics';
import { useOrbit } from './src/scene/useOrbit';

const ink = '#164338';
const white = '#fffef9';
const Landscape = memo(Meadow);
const Pet = memo(Viewer);
const createPet = () => ({ ...newPet(randomUUID()), design: faceted() });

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

function openLibrary() {
  try {
    return storage.open();
  } catch {
    return null;
  }
}
function Home() {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 710;
  const desktop = width >= 700;
  const [stage, setStage] = useState({ width, height });
  const [loaded, setLoaded] = useState(openLibrary);
  const [list, setList] = useState(false);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [editing, setEditing] = useState<{
    item: PhotoItem;
    pet: Profile;
    suggestions: DesignId[];
  }>();
  const lib = loaded?.lib;
  const pet = editing?.pet ?? draft ?? lib?.pets.find((p) => p.id === lib.active);
  const items = useMemo(() => {
    const saved = lib?.items ?? [];
    return editing ? [editing.item, ...saved.filter((i) => i.id !== editing.item.id)] : saved;
  }, [lib, editing?.item]);
  const changeLibrary = (next: Library) => {
    try {
      const warning = storage.save(next);
      setLoaded({ lib: next, warning });
      return true;
    } catch (error) {
      if (lib) setLoaded({ lib, warning: (error as Error).message });
      return false;
    }
  };
  useEffect(() => {
    if (!list && !draft) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (draft) setDraft(null);
      else setList(false);
      return true;
    });
    return () => listener.remove();
  }, [list, draft]);
  const [category, setCategory] = useState<Category | null>(null);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [homeHeight, setHomeHeight] = useState(0);
  const [wardrobeHeight, setWardrobeHeight] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  const mounted = category !== null;
  const measured = homeHeight > 0 && wardrobeHeight > 0;
  useEffect(() => {
    if (!mounted || !measured) return;
    const animation = Animated.timing(progress, {
      toValue: wardrobeOpen ? 1 : 0,
      duration: 320,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start(({ finished }) => {
      if (finished && !wardrobeOpen) setCategory(null);
    });
    return () => animation.stop();
  }, [progress, mounted, measured, wardrobeOpen]);

  // The home panel reserves the same space throughout. Moving an unresized
  // GL surface avoids presenting a frame with the previous projection at a
  // new aspect ratio. Scale uniformly only if the smaller space requires it.
  const travel = Math.max(0, wardrobeHeight - homeHeight);
  const previewHeight = stage.height - safe.top - 44 - (compact ? 14 : 32);
  const motion = useMemo(() => {
    const interpolate = (from: number, to: number) =>
      progress.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
    const room = Math.max(1, previewHeight - travel);
    // Reserve the standing silhouette on short displays. On taller phones
    // the preview can translate at its original size throughout.
    const scale = Math.min(1, room / Math.max(1, Math.min(previewHeight, width * 0.84)));
    return {
      pet: {
        transform: [{ translateY: interpolate(0, -travel / 2) }, { scale: interpolate(1, scale) }],
      },
      background: { transform: [{ translateY: interpolate(0, -travel * 0.72) }] },
      reset: { transform: [{ translateY: interpolate(0, -travel) }] },
      // Cover the old controls before revealing the next set of labels.
      wardrobe: {
        opacity: progress.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 1, 1] }),
        transform: [{ translateY: interpolate(travel, 0) }],
      },
      contents: {
        opacity: progress.interpolate({ inputRange: [0, 0.39, 1], outputRange: [0, 0, 1] }),
      },
    };
  }, [progress, travel, previewHeight, width]);
  const [mode, setMode] = useState<Clip>('Idle');
  const last = useRef<Clip>('Idle');
  const play = useCallback(() => setMode('Play'), []);
  const played = useCallback(() => setMode(last.current), []);
  const orbit = useOrbit(play, !!pet);
  const { view } = orbit;
  const showCategory = useCallback(
    (next: Category | null) => {
      if (next) {
        view.yaw = next === 'Outfits' ? 1.28 : next === 'Hats' ? 0.58 : 0.28;
        view.elevation = next === 'Collars' ? 0.07 : 0.18;
      }
      if (next) setCategory(next);
      setWardrobeOpen(next !== null);
    },
    [view],
  );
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
  const [details, setDetails] = useState({ calls: 0, triangles: 0 });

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

  const hasPet = !!pet;
  useEffect(() => {
    if (!hasPet) {
      meter.reset();
      setFps(0);
      setGpu('');
      setSlow(false);
      setFailed(false);
      return;
    }
    if (gpu || !active || failed) return;
    const timer = setTimeout(() => setSlow(true), 15000);
    return () => clearTimeout(timer);
  }, [gpu, active, failed, attempt, hasPet, meter]);

  const frame = useCallback(
    (calls: number, triangles: number) => {
      const sample = meter.tick(performance.now());
      if (!sample) return;
      setDetails({ calls, triangles });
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

  if (!lib || !pet)
    return (
      <View
        style={[s.app, { justifyContent: 'center', alignItems: 'center', gap: 18, padding: 30 }]}
      >
        <Icon name="paw" size={58} />
        <Text style={s.title}>{lib ? 'My pets' : 'Can’t open saved pets'}</Text>
        <Text style={[s.body, { textAlign: 'center' }]}>
          {lib
            ? 'Create a dog or cat to start dressing up.'
            : 'Your saved data hasn’t been replaced. Check device storage and retry.'}
        </Text>
        {loaded?.warning && <Text style={s.body}>{loaded.warning}</Text>}
        <Pressable
          style={s.primary}
          accessibilityRole="button"
          onPress={() => (lib ? setDraft(createPet()) : setLoaded(openLibrary()))}
        >
          <Text style={s.light}>{lib ? 'New pet' : 'Retry'}</Text>
        </Pressable>
        <Privacy />
      </View>
    );
  const finish = () => {
    setList(false);
    setDraft(null);
    orbit.reset();
  };
  const actions = (inWardrobe: boolean) => (
    <>
      <View
        style={[
          s.actions,
          {
            marginTop: compact ? 9 : inWardrobe ? 12 : 20,
            marginBottom: inWardrobe ? 0 : compact ? 14 : 22,
          },
        ]}
      >
        {(['Idle', 'Walk', 'Sit', 'Play'] as const).map((name) => (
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
              inWardrobe && { height: compact ? 43 : 48 },
              mode === name && s.selected,
              pressed && { opacity: 0.74 },
            ]}
          >
            {width >= 355 && <Icon name={name} color={mode === name ? white : ink} size={18} />}
            <Text style={[s.label, mode === name && s.light, { fontSize: 14 }]}>{name}</Text>
          </Pressable>
        ))}
      </View>
      {!inWardrobe && (
        <Text style={s.hint}>
          Drag to rotate · {desktop && Platform.OS === 'web' ? 'Scroll' : 'Pinch'} to zoom · Tap to
          play
        </Text>
      )}
    </>
  );
  const paddingBottom = desktop ? 22 : Math.max(safe.bottom + 8, compact ? 14 : 24);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[s.app, desktop && { backgroundColor: '#e4f5b9' }]}
    >
      <StatusBar barStyle="dark-content" />
      <View style={s.stage} onLayout={(e) => setStage(e.nativeEvent.layout)}>
        <Animated.View style={[StyleSheet.absoluteFill, { bottom: -32 }, motion.background]}>
          <Landscape width={stage.width} height={stage.height + 32} />
        </Animated.View>
        <Animated.View
          testID="pet-surface"
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            motion.pet,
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
                  pet={pet}
                  items={items}
                  mode={mode}
                  onPlayed={played}
                  onFrame={frame}
                  onReady={setGpu}
                  view={view}
                />
              </RenderBoundary>
            )}
          </Surface>
        </Animated.View>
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
            <Text style={s.heading}>
              {failed ? (pet.name || 'Pet') + ' couldn’t load' : 'Still getting ready'}
            </Text>
            <Text style={s.body}>
              {failed
                ? 'Check for free space and try again. If the problem continues, restart the app.'
                : 'The 3D view is taking longer than usual. You can wait or try again.'}
            </Text>
            <Pressable
              style={s.primary}
              accessibilityRole="button"
              onPress={() => {
                clearModel(template(pet));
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
          <Animated.View style={[s.reset, motion.reset]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reset view"
              style={s.resetButton}
              onPress={orbit.reset}
            >
              <Icon name="reset" size={23} />
            </Pressable>
          </Animated.View>
        )}
      </View>
      {loaded?.warning && !editing ? (
        <View style={[s.row, { padding: 12, backgroundColor: '#fff1d2', gap: 8 }]}>
          <Text accessibilityRole="alert" style={[s.small, { flex: 1 }]}>
            {loaded.warning}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss message"
            onPress={() => setLoaded({ lib, warning: '' })}
            style={{ padding: 7 }}
          >
            <Icon name="close" size={19} />
          </Pressable>
        </View>
      ) : null}
      <View
        onLayout={(e) => setHomeHeight(e.nativeEvent.layout.height)}
        pointerEvents={wardrobeOpen ? 'none' : 'auto'}
        aria-hidden={wardrobeOpen}
        importantForAccessibility={wardrobeOpen ? 'no-hide-descendants' : 'auto'}
        style={[
          s.panel,
          desktop && s.desktop,
          { paddingBottom, paddingTop: compact ? 10 : draft || list ? 14 : 20 },
        ]}
      >
        {draft ? (
          <Editor
            key={draft.id}
            pet={draft}
            items={items}
            existing={lib.pets.some((p) => p.id === draft.id)}
            change={setDraft}
            motions={actions(true)}
            turn={(zone) => {
              if (!zone) return orbit.reset();
              view.yaw = {
                Face: 0,
                Left: Math.PI / 2,
                Right: -Math.PI / 2,
                Back: Math.PI,
                Rear: Math.PI,
              }[zone];
              view.elevation = zone === 'Back' ? 1.48 : 0.07;
            }}
            cancel={() => {
              orbit.reset();
              setDraft(null);
            }}
            save={() => {
              if (changeLibrary(keep(lib, { ...draft, name: draft.name.trim() }))) finish();
            }}
            erase={() => {
              if (changeLibrary(remove(lib, draft.id))) finish();
            }}
          />
        ) : list ? (
          <PetList
            lib={lib}
            close={() => setList(false)}
            select={(p) => {
              if (changeLibrary({ ...lib, active: p.id })) finish();
            }}
            edit={(p) => {
              orbit.reset();
              setDraft(p ?? createPet());
            }}
          />
        ) : (
          <View style={s.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="My pets"
              onPress={() => setList(true)}
              style={{ flex: 1, marginRight: 8 }}
            >
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.64} style={s.title}>
                {pet.name}
              </Text>
              <View style={s.inline}>
                <Text style={s.body}>My pets</Text>
                <Icon name="down" size={17} />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Accessories"
              onPress={() => {
                setCategory('Hats');
                setWardrobeOpen(true);
              }}
              style={s.accessories}
            >
              <Icon name="hanger" size={23} />
              <Text style={s.label}>Accessories</Text>
              <Icon name="right" size={16} />
            </Pressable>
          </View>
        )}
        {!draft && !list && actions(false)}
      </View>
      {category && !list && !draft && (
        <Animated.View
          testID="wardrobe-panel"
          pointerEvents={wardrobeOpen ? 'auto' : 'none'}
          aria-hidden={!wardrobeOpen}
          importantForAccessibility={wardrobeOpen ? 'auto' : 'no-hide-descendants'}
          onLayout={(e) => setWardrobeHeight(e.nativeEvent.layout.height)}
          style={[
            s.panel,
            s.overlay,
            desktop && s.desktop,
            { paddingBottom, paddingTop: compact ? 10 : 14 },
            motion.wardrobe,
          ]}
        >
          <Animated.View style={motion.contents}>
            {editing ? (
              <ItemEditor
                item={editing.item}
                suggestions={editing.suggestions}
                pet={pet}
                compact={compact || width < 360}
                wearers={
                  lib.pets.filter((p) => p.outfit[editing.item.category] === editing.item.id).length
                }
                warning={loaded?.warning}
                change={(item, pet) => setEditing({ ...editing, item, pet })}
                cancel={() => setEditing(undefined)}
                save={() => {
                  const item = { ...editing.item, name: editing.item.name.trim() };
                  if (changeLibrary(saveItem(lib, item, pet))) setEditing(undefined);
                }}
                erase={() => {
                  if (changeLibrary(removeItem(lib, editing.item))) setEditing(undefined);
                }}
              />
            ) : (
              <Accessories
                items={items}
                onEdit={(item, suggestions = []) => {
                  showCategory(item.category);
                  setEditing({
                    item,
                    suggestions,
                    pet: { ...pet, outfit: { ...pet.outfit, [item.category]: item.id } },
                  });
                }}
                category={category}
                onCategory={showCategory}
                pet={pet}
                onChange={(outfit) => changeLibrary(keep(lib, { ...pet, outfit }))}
                onFit={(key, fit) =>
                  changeLibrary(keep(lib, { ...pet, fits: { ...pet.fits, [key]: fit } }))
                }
                compact={compact || width < 360}
              />
            )}
            {actions(true)}
          </Animated.View>
        </Animated.View>
      )}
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
              {fps} FPS · {details.calls} draws · {details.triangles} triangles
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
              Measures the 3D render loop. Walk, rotate, zoom and tap your pet while the timer runs.
            </Text>
            <Pressable style={s.primary} accessibilityRole="button" onPress={test}>
              <Text style={s.light}>{meter.running ? 'Stop test' : 'Start 60-second test'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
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
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e4f5b9' },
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
  },
  resetButton: {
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
  overlay: { position: 'absolute', bottom: 0, width: '100%', alignSelf: 'center' },
  desktop: {
    width: 520,
    paddingHorizontal: 28,
    borderRadius: 32,
    alignSelf: 'center',
    marginBottom: 26,
  },
  title: { fontFamily: 'Black', fontSize: 34, letterSpacing: -1.1, lineHeight: 39, color: ink },
  body: { fontFamily: 'Medium', fontSize: 16, lineHeight: 23, color: '#597469' },
  accessories: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff2d7',
    gap: 7,
    paddingHorizontal: 13,
    height: 48,
    borderRadius: 24,
  },
  label: { fontFamily: 'Bold', fontSize: 16, color: ink },
  actions: { flexDirection: 'row', gap: 7 },
  action: {
    flex: 1,
    backgroundColor: '#eaf3e9',
    borderRadius: 19,
    height: 53,
    flexDirection: 'row',
    gap: 4,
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
