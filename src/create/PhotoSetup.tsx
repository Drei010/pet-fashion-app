import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Ellipse, Circle, G } from 'react-native-svg';
import { Icon } from '../Artwork';
import { shapes, type Pet } from '../pets';
import { matchBreeds, type Suggestions } from './match';
import type { Viewpoint } from './outline';
import {
  analyze,
  box,
  inspect,
  limit,
  rank,
  sample,
  suggest,
  views,
  type Angle,
  type Album,
  type Shot,
  type Point,
  type Frame,
} from './analyze';
import { pick, type Source } from './media';

type CaptureAngle = Exclude<Viewpoint, 'Face'>;
const tips: Record<CaptureAngle, string> = {
  'Three-quarter': 'Stand slightly to one side. Include the whole pet from ears to paws.',
  Front: 'Face the pet. Include both ears, the chest and both front paws.',
  Right: 'Stand on your pet’s right. Their nose should point right in this picture.',
  Left: 'Stand on your pet’s left. Their nose should point left in this picture.',
  Top: 'Look down with the nose at the top. Include both edges of the back.',
  Rear: 'Optional. Frame the hindquarters and the base of the tail from behind.',
};
const ink = '#164338',
  green = '#176149';
function Guide({ angle }: { angle: Angle }) {
  const side = angle === 'Left' || angle === 'Right',
    top = angle === 'Top',
    rear = angle === 'Rear';
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 260 170"
      fill="#fffef9"
      stroke="#48806a"
      strokeWidth={3}
      strokeLinejoin="round"
    >
      <G transform={angle === 'Right' ? 'translate(260,0) scale(-1,1)' : undefined}>
        {side ? (
          <>
            <Path d="M156 77Q214 87 219 37Q235 92 169 95M74 81L76 147H98L103 104H158L167 147H189V77Q165 53 90 60Z" />
            <Path d="M48 51L42 20L68 37L91 21L87 51Q103 81 80 92L45 87L26 73L29 63L41 61Z" />
            <Circle cx={57} cy={60} r={3} fill={ink} />
          </>
        ) : (
          <>
            <Ellipse cx={130} cy={top ? 92 : 100} rx={top ? 31 : 43} ry={top ? 55 : 40} />
            {!top && <Path d="M87 101V148H110L115 122M173 101V148H150L145 122" />}
            {!rear && (
              <>
                <Path d="M95 50L95 15L116 29Q130 24 144 29L165 15V50Q177 83 130 87Q83 83 95 50Z" />
                {!top && (
                  <>
                    <Circle cx={115} cy={53} r={3} fill={ink} />
                    <Circle cx={145} cy={53} r={3} fill={ink} />
                    <Path d="M124 65L130 70L136 65Z" fill={ink} />
                  </>
                )}
              </>
            )}
            {rear && <Path d="M124 85Q114 23 151 19Q132 33 137 85" />}
            {top && <Path d="M130 148Q163 171 176 126" fill="none" />}
          </>
        )}
      </G>
    </Svg>
  );
}
export function Choice({
  label,
  press,
  active = false,
  disabled = false,
}: {
  label: string;
  press: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={active}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        s.choice,
        active && s.active,
        (disabled || pressed) && { opacity: 0.45 },
      ]}
    >
      <Text style={[s.label, active && { color: 'white' }]}>{label}</Text>
    </Pressable>
  );
}
const tools = [
  'Crop',
  'Mark region',
  'Coat color',
  'Mark color',
  'Belly line',
  'Muzzle',
  'Tail',
] as const;
type Tool = (typeof tools)[number];
const instructions: Record<Tool, string> = {
  Crop: 'Tap opposite corners around just one pet.',
  'Mark region': 'Tap opposite corners of the face, torso or back. Markings map to this box.',
  'Coat color': 'Tap the main coat, away from shadows.',
  'Mark color': 'Tap the color of a contrasting patch.',
  'Belly line': 'Tap under the belly to estimate leg height from this side.',
  Muzzle: 'Tap opposite corners around the snout, from its base to the nose.',
  Tail: 'Tap opposite corners around the whole tail, from root to tip.',
};
export function PhotoSetup({
  pet,
  detailed,
  cancel,
  apply,
}: {
  pet: Pet;
  detailed: boolean;
  cancel: () => void;
  apply: (pet: Pet, suggestions?: Suggestions) => void;
}) {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [album, setAlbum] = useState<Album>({});
  const [view, setView] = useState<CaptureAngle>(detailed ? 'Front' : 'Three-quarter');
  // The existing paint editor maps a single angled photo to the face.
  const angle = view === 'Three-quarter' ? 'Front' : view;
  const [body, setBody] = useState<Pet['shape']>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [videos, setVideos] = useState<Partial<Record<Angle, Frame[]>>>({});
  const frames = videos[angle] ?? [];
  const [previous, setPrevious] = useState<{ shot: Shot; frames: Frame[] }>();
  const [tool, setTool] = useState<Tool>('Crop');
  const [point, setPoint] = useState<Point>();
  const [confirm, setConfirm] = useState(false);
  const [preferred, setPreferred] = useState<'Right' | 'Left'>('Right');
  const [species, setSpecies] = useState<Pet['species']>();
  const shot = album[angle];
  const review = useMemo(() => shot && inspect(shot), [shot]);
  const settings = useMemo(
    () => suggest(album, pet, preferred, species),
    [album, pet, preferred, species],
  );
  const count = Object.keys(album).length;
  const side = angle === 'Left' || angle === 'Right';
  const needsBody = !detailed && !!(shot?.faceOnly || shot?.legsHidden);
  const conflict = useMemo(() => {
    const { Left, Right } = album;
    if (!Left || !Right) return false;
    const a = analyze(Left, 'Left'),
      b = analyze(Right, 'Right');
    const leftRatio = (a.rect.w * Left.frame.aspect) / a.rect.h;
    const rightRatio = (b.rect.w * Right.frame.aspect) / b.rect.h;
    return (
      !!Left.legsHidden !== !!Right.legsHidden ||
      Math.abs(a.legRatio - b.legRatio) > 0.115 ||
      Math.max(leftRatio, rightRatio) > 1.35 * Math.min(leftRatio, rightRatio)
    );
  }, [album]);
  const suggestedSpecies = views
    .map((a) => album[a]?.frame.animal)
    .find((a) => a === 'Dog' || a === 'Cat');
  const size = Math.min(width - 48, 450);
  const w = shot ? Math.min(size, height * 0.285 * shot.frame.aspect) : size;
  const h = shot ? w / shot.frame.aspect : Math.min(178, height * 0.224);
  function reset() {
    setPoint(undefined);
    setTool('Crop');
    setPrevious(undefined);
    setError('');
    setConfirm(false);
    setBody(undefined);
  }
  function update(next: Shot) {
    setAlbum({ ...album, [angle]: next });
    setConfirm(false);
  }
  function select(a: CaptureAngle) {
    reset();
    setView(a);
  }
  function relabel(label: CaptureAngle) {
    if (!shot || (label === view && !shot.faceOnly)) return;
    const a = label === 'Three-quarter' ? 'Front' : label;
    function oriented(s: Shot, target: Angle) {
      const next = { ...s, faceOnly: false, reverse: false };
      if (target === 'Left' || target === 'Right') return next;
      return { ...next, legsHidden: false, muzzle: undefined, tail: undefined, belly: undefined };
    }
    const next = { ...album, [a]: oriented(shot, a) };
    if (a !== angle) {
      if (album[a]) next[angle] = oriented(album[a], angle);
      else delete next[angle];
      setVideos({ ...videos, [a]: videos[angle], [angle]: videos[a] });
    }
    setAlbum(next);
    select(label);
  }
  function preview() {
    if (detailed || !shot || !review) return apply(settings);
    const choices = matchBreeds(
      shot,
      shot.faceOnly ? 'Face' : view,
      settings.species,
      require('../../assets/breed-outlines.json'),
      review,
    );
    apply(needsBody && body ? { ...settings, shape: body } : settings, {
      choices,
      keepShape: needsBody || shot.belly !== undefined,
      review: !!review.warning,
    });
  }
  function skip() {
    const next = { ...album };
    delete next[angle];
    setAlbum(next);
    setVideos({ ...videos, [angle]: undefined });
    select(views[(views.indexOf(angle) + 1) % views.length]);
  }
  async function capture(source: Source) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const input = await pick(source);
      if (!input.length) {
        setError('Capture canceled or access unavailable. Your other views are safe.');
        return;
      }
      const best = rank(input)[0].frame;
      reset();
      if (shot) setPrevious({ shot, frames });
      setVideos({ ...videos, [angle]: input.length > 1 ? input : undefined });
      update({ frame: best });
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to open this view. Try importing a local file.',
      );
    } finally {
      setBusy(false);
    }
  }
  function tapImage(e: GestureResponderEvent) {
    // Native presses are image-relative. Web sends a DOM click instead.
    const event = e.nativeEvent;
    const x = event.locationX ?? (event as unknown as MouseEvent).offsetX;
    const y = event.locationY ?? (event as unknown as MouseEvent).offsetY;
    if (Number.isFinite(x) && Number.isFinite(y)) mark({ x: limit(x / w), y: limit(y / h) });
  }
  function mark(p: Point) {
    if (!shot) return;
    if (tool === 'Crop' || tool === 'Mark region' || tool === 'Muzzle' || tool === 'Tail') {
      if (!point) {
        setPoint(p);
        return;
      }
      const rect = box(point, p);
      setPoint(undefined);
      const field = (
        { Crop: 'crop', 'Mark region': 'region', Muzzle: 'muzzle', Tail: 'tail' } as const
      )[tool];
      if (Math.min(rect.w, rect.h) < (field === 'crop' || field === 'region' ? 0.1 : 0.025)) {
        setError('Choose a larger area. Tap two opposite corners.');
        return;
      }
      if (field === 'crop') {
        const { frame, faceOnly, reverse, legsHidden } = shot;
        update({ frame, faceOnly, reverse, legsHidden, crop: rect });
      } else update({ ...shot, [field]: rect });
    } else if (tool === 'Belly line') update({ ...shot, belly: p.y });
    else update({ ...shot, [tool === 'Coat color' ? 'coat' : 'marks']: sample(shot.frame, p) });
    setError('');
  }
  const sourceButtons = (
    <View style={s.row}>
      {(['photo', 'video', 'import'] as const).map((source, i) => (
        <Choice
          key={source}
          label={['Camera', 'Film 10s', 'Import'][i]}
          disabled={busy}
          press={() => capture(source)}
          active={source === 'import'}
        />
      ))}
    </View>
  );
  return (
    <Modal visible animationType="slide" onRequestClose={cancel}>
      <View style={[s.screen, { paddingTop: safe.top + 12, paddingBottom: safe.bottom + 8 }]}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={s.title}>{detailed ? 'Detailed Create' : 'Quick Create'}</Text>
          <Pressable
            accessibilityLabel="Close capture"
            accessibilityRole="button"
            onPress={cancel}
            style={{ padding: 9 }}
          >
            <Icon name="close" />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={s.stack} showsVerticalScrollIndicator={false}>
          <Text style={s.copy}>
            {detailed
              ? 'Keep the same standing pose and distance. Move around your pet. Left and right are from your pet’s perspective.'
              : 'Use one full-body three-quarter photo or a short video. Include ears, paws and tail. For a portrait, choose Face only.'}
          </Text>
          <Text style={s.copy}>
            One dog or cat, no clothes, even light and a plain background. Avoid wide-angle zoom.
            Everything stays on this device.
          </Text>
          {detailed && (
            <View style={s.row}>
              {views.map((a) => (
                <Choice
                  key={a}
                  disabled={busy}
                  press={() => select(a)}
                  label={(album[a] ? '✓ ' : '') + a}
                  active={angle === a}
                />
              ))}
            </View>
          )}
          <View style={s.canvas}>
            {shot ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Review image"
                style={{ width: w, height: h }}
                onPress={tapImage}
              >
                <Image
                  pointerEvents="none"
                  source={{ uri: shot.frame.uri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="stretch"
                />
                {[shot.crop, shot.region, shot.muzzle, shot.tail].map(
                  (b, i) =>
                    b && (
                      <View
                        pointerEvents="none"
                        key={i}
                        style={{
                          position: 'absolute',
                          left: w * b.x,
                          top: h * b.y,
                          width: w * b.w,
                          height: h * b.h,
                          borderColor: ['white', '#ffd462', '#60fff6', '#ff9bb3'][i],
                          borderWidth: 2,
                        }}
                      />
                    ),
                )}
                {point && (
                  <View
                    pointerEvents="none"
                    style={[s.point, { left: point.x * w - 6, top: point.y * h - 6 }]}
                  />
                )}
                {shot.belly !== undefined && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      height: 2,
                      top: shot.belly * h,
                      backgroundColor: '#ffbc54',
                    }}
                  />
                )}
              </Pressable>
            ) : (
              <View style={{ width: w, height: h }}>
                <Guide angle={angle} />
              </View>
            )}
            {busy && (
              <ActivityIndicator size="large" style={StyleSheet.absoluteFill} color={green} />
            )}
          </View>
          <Text style={s.strong}>
            {shot?.faceOnly ? 'Crop around the face and both ears.' : tips[view]}
          </Text>
          {sourceButtons}
          {previous && (
            <Choice
              label="Undo retake"
              press={() => {
                update(previous.shot);
                setVideos({ ...videos, [angle]: previous.frames });
                reset();
              }}
            />
          )}
          {busy && <Text style={s.copy}>Checking local media…</Text>}
          {!!error && (
            <Text accessibilityRole="alert" style={s.warning}>
              {error}
            </Text>
          )}
          {frames.length > 1 && (
            <>
              <Text style={s.strong}>Best visible frame selected · tap to change</Text>
              <View style={s.row}>
                {frames.map((frame, i) => (
                  <Pressable
                    key={i}
                    accessibilityLabel={'Frame ' + (i + 1)}
                    accessibilityRole="button"
                    aria-selected={frame === shot?.frame}
                    onPress={() => {
                      setPoint(undefined);
                      update({ frame });
                    }}
                    style={[s.frame, frame === shot?.frame && { borderColor: green }]}
                  >
                    <Image source={{ uri: frame.uri }} style={StyleSheet.absoluteFill} />
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {shot && (
            <>
              {!!review?.warning && (
                <Text style={s.warning}>
                  {review.warning} Retake with Camera, import another file or use manual setup.
                </Text>
              )}
              <Text style={s.strong}>
                {detailed ? 'Photo angle · tap to relabel or swap' : 'Which view is this?'}
              </Text>
              <View style={s.row}>
                {!detailed && (
                  <Choice
                    label="Three-quarter"
                    press={() => relabel('Three-quarter')}
                    active={view === 'Three-quarter' && !shot.faceOnly}
                  />
                )}
                {views.map((a) => (
                  <Choice
                    key={a}
                    press={() => relabel(a)}
                    label={a}
                    active={view === a && !shot.faceOnly}
                  />
                ))}
              </View>
              <View style={s.row}>
                {angle === 'Front' && (
                  <Choice
                    label="Face only"
                    active={shot.faceOnly}
                    press={() => {
                      setBody(undefined);
                      update({ ...shot, faceOnly: !shot.faceOnly });
                    }}
                  />
                )}
                {side && (
                  <Choice
                    label="Reverse profile"
                    active={shot.reverse}
                    press={() => update({ ...shot, reverse: !shot.reverse })}
                  />
                )}
                {side && (
                  <Choice
                    label="Legs hidden"
                    active={shot.legsHidden}
                    press={() => {
                      setBody(undefined);
                      update({ ...shot, legsHidden: !shot.legsHidden });
                    }}
                  />
                )}
                <Choice
                  label="Reset marks"
                  press={() => {
                    update({ frame: shot.frame });
                    setPoint(undefined);
                  }}
                />
              </View>
              <View style={s.row}>
                {tools
                  .filter((t) => !['Muzzle', 'Tail', 'Belly line'].includes(t) || side)
                  .map((t) => (
                    <Choice
                      key={t}
                      label={t}
                      active={t === tool}
                      press={() => {
                        setTool(t);
                        setPoint(undefined);
                      }}
                    />
                  ))}
              </View>
              <Text style={s.copy}>
                {point ? 'Now tap the opposite corner.' : instructions[tool]}
              </Text>
              {(shot.coat || shot.marks) && (
                <View style={s.row}>
                  {[shot.coat, shot.marks].map(
                    (c, i) =>
                      c && (
                        <View key={i} style={[s.row, { flex: 0 }]}>
                          <View
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              backgroundColor: '#' + c,
                            }}
                          />
                          <Text style={s.label}>{i ? 'Marks' : 'Coat'}</Text>
                        </View>
                      ),
                  )}
                </View>
              )}
            </>
          )}
          {detailed && (
            <View style={s.row}>
              <Choice disabled={busy} label={shot ? 'Remove view' : 'Skip view'} press={skip} />
              {shot && (
                <Choice
                  disabled={busy}
                  label="Keep & next"
                  press={() => select(views[(views.indexOf(angle) + 1) % views.length])}
                />
              )}
            </View>
          )}
          {conflict && (
            <>
              <Text style={s.warning}>
                The side poses disagree. Choose the better standing profile for the body estimate.
              </Text>
              <View style={s.row}>
                {(['Left', 'Right'] as const).map((a) => (
                  <Choice
                    key={a}
                    label={'Use ' + a}
                    active={preferred === a}
                    press={() => {
                      setPreferred(a);
                      setConfirm(false);
                    }}
                  />
                ))}
              </View>
            </>
          )}
          {count > 0 && (
            <>
              <Text style={s.strong}>
                {count} {count === 1 ? 'view' : 'views'} ·{' '}
                {needsBody
                  ? (body ?? 'Choose body') + ' · '
                  : (detailed || shot?.belly !== undefined) && settings.shape + ' · '}
                {settings.design.paint.patches.length}{' '}
                {settings.design.paint.patches.length === 1 ? 'patch' : 'patches'}
              </Text>
              <Text style={s.copy}>
                {suggestedSpecies
                  ? 'Check the suggested species.'
                  : 'Species unverified. Select the dog or cat you photographed.'}{' '}
                Shape and markings are editable estimates. Unseen areas keep defaults.
              </Text>
              <View style={s.row}>
                {(['Dog', 'Cat'] as const).map((a) => (
                  <Choice
                    label={a}
                    key={a}
                    press={() => setSpecies(a)}
                    active={(species ?? suggestedSpecies) === a}
                  />
                ))}
              </View>
              {needsBody && (
                <>
                  <Text style={s.strong}>Which body fits your pet?</Text>
                  <View style={s.row}>
                    {shapes.map((shape) => (
                      <Choice
                        key={shape}
                        label={shape}
                        active={body === shape}
                        press={() => setBody(shape)}
                      />
                    ))}
                  </View>
                </>
              )}
              {!detailed && (
                <Text style={s.copy}>
                  {review?.single
                    ? 'Compare three similar designs in the 3D preview. You can keep your photo colors and change any detail.'
                    : 'No single outline found. Crop around one pet or choose a design manually in the preview.'}
                </Text>
              )}
              <Choice
                label="One pet · angles confirmed"
                active={confirm}
                press={() => setConfirm(!confirm)}
              />
            </>
          )}
        </ScrollView>
        <View style={[s.row, { justifyContent: 'space-between', paddingTop: 8 }]}>
          <Choice label="Manual setup" press={cancel} />
          <Choice
            label="Preview pet"
            active
            disabled={
              !count || !confirm || busy || (!species && !suggestedSpecies) || (needsBody && !body)
            }
            press={preview}
          />
        </View>
      </View>
    </Modal>
  );
}
const s = StyleSheet.create({
  screen: {
    backgroundColor: '#fffef9',
    flex: 1,
    paddingHorizontal: 19,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { fontSize: 24, color: ink, fontFamily: 'Black', letterSpacing: -0.5 },
  copy: { color: '#4b6a5d', fontFamily: 'Medium', fontSize: 14, lineHeight: 19 },
  strong: { color: ink, fontFamily: 'Bold', fontSize: 15 },
  warning: {
    color: '#823c22',
    backgroundColor: '#fff0da',
    fontFamily: 'Medium',
    padding: 10,
    borderRadius: 12,
  },
  choice: {
    backgroundColor: '#eaf3e9',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 11,
    borderRadius: 18,
  },
  active: { backgroundColor: green },
  label: { fontSize: 13, color: green, fontFamily: 'Bold' },
  canvas: {
    backgroundColor: '#dfefe4',
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  point: {
    position: 'absolute',
    borderRadius: 12,
    width: 13,
    height: 13,
    borderWidth: 2,
    borderColor: '#fff',
    backgroundColor: green,
  },
  frame: {
    flex: 1,
    borderRadius: 12,
    height: 60,
    borderWidth: 3,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  stack: { gap: 11, paddingTop: 8, paddingBottom: 18 },
});
