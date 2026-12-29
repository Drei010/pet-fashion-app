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
import Svg, { Path } from 'react-native-svg';
import { Icon } from '../Artwork';
import { Thumbnail, preview } from '../Thumbnail';
import { familyBases, type ItemFamily, type PhotoItem } from '../items';
import type { DesignId } from '../wardrobe';
import { box, limit, type Point, type Shot } from './analyze';
import { suggestItems, type ItemSuggestions } from './itemMatch';
import { pick } from './media';
import { Choice } from './PhotoSetup';

type Props = {
  category: PhotoItem['category'];
  onCancel: () => void;
  onChoose: (
    category: PhotoItem['category'],
    base: DesignId,
    changes: ItemSuggestions['changes'],
    suggestions: DesignId[],
  ) => void;
};
const views = ['Front', 'Side or back', 'Detail'] as const;
const tips: Record<ItemFamily, string> = {
  Collars: 'Close the collar. Face the buckle or tag forward.',
  Dresses: 'Lay the dress flat with the neckline at the top.',
  Outfits: 'Lay the outfit flat, neckline up. Spread the straps.',
  Hats: 'Face the hat forward. Include the whole brim.',
  Glasses: 'Face the glasses forward. Keep both lenses level.',
};
type Angle = (typeof views)[number];
type Photo = Shot & { turns: number };

// The preview URI stays upright. Rotate both analysis grids and the user's crop with the display.
function rotate({ frame, turns, crop }: Photo): Photo {
  const turn = (grid: number[]) =>
    grid.map((_, i) => grid[(63 - (i % 64)) * 64 + Math.floor(i / 64)]);
  return {
    turns: (turns + 1) % 4,
    frame: {
      ...frame,
      aspect: 1 / frame.aspect,
      pixels: turn(frame.pixels),
      mask: frame.mask && turn(frame.mask),
    },
    crop: crop && { x: 1 - crop.y - crop.h, y: crop.x, w: crop.h, h: crop.w },
  };
}

function Guide({ family }: { family: ItemFamily }) {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 260 165"
      fill="none"
      stroke="#4f816b"
      strokeWidth={3}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <Path d="M27 40V19H48M212 19H233V40M27 125V146H48M212 146H233V125" stroke="#92bda4" />
      {family === 'Collars' && (
        <>
          <Path fill="#bde3d3" d="M49 68C49 26 211 26 211 68L211 91C211 54 49 54 49 91Z" />
          <Path fill="#fffef9" d="M49 68C49 99 211 99 211 68V91C211 123 49 123 49 91Z" />
          <Path d="M115 88H145V115H115ZM130 115V123" />
          <Path fill="#ffd477" d="M130 121a10 10 0 1 1 0 20a10 10 0 1 1 0-20" />
        </>
      )}
      {family === 'Dresses' && (
        <>
          <Path
            fill="#fffef9"
            d="M99 18H114Q130 48 146 18H161Q148 39 163 50L153 71L192 135Q130 156 68 135L107 71L97 50Q112 39 99 18Z"
          />
          <Path d="M107 71H153M116 72L95 134M144 72L165 134M130 72V138" />
          <Path fill="#ffd477" d="M130 71L113 62V80L147 62V80Z" />
        </>
      )}
      {family === 'Outfits' && (
        <>
          <Path
            fill="#fffef9"
            d="M105 22L62 48L81 80L95 71V141H165V71L179 80L198 48L155 22Q130 51 105 22Z"
          />
          <Path fill="#bde3d3" d="M105 22Q130 50 155 22L163 27Q130 67 97 27Z" />
          <Path d="M69 45L88 76M191 45L172 76M95 131H165" />
          <Path fill="#ffd477" d="M132 70H155V89L143 95L132 89Z" />
        </>
      )}
      {family === 'Hats' && (
        <>
          <Path fill="#fffef9" d="M75 99Q75 28 130 28Q185 28 185 99Z" />
          <Path fill="#ffd477" d="M76 81H184V100H76Z" />
          <Path fill="#bde3d3" d="M77 96H183L210 111C218 137 42 137 50 111Z" />
          <Path d="M64 110Q130 127 196 110" />
        </>
      )}
      {family === 'Glasses' && (
        <>
          <Path
            fill="#fffef9"
            d="M43 58H217V72L210 78C207 125 153 125 144 83Q130 72 116 83C107 125 53 125 50 78L43 72Z"
          />
          <Path
            fill="#bde3d3"
            d="M59 67H109C106 118 60 115 59 67ZM151 67H201C200 115 154 118 151 67Z"
          />
          <Path d="M73 85L81 77M165 85L173 77" stroke="#fffef9" />
        </>
      )}
    </Svg>
  );
}

export function ItemCapture({ category: initial, onCancel, onChoose }: Props) {
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [family, setFamily] = useState<ItemFamily>(initial === 'Outfits' ? 'Dresses' : initial);
  const [view, setView] = useState<Angle>('Front');
  const [album, setAlbum] = useState<Partial<Record<Angle, Photo>>>({});
  const [manual, setManual] = useState(false);
  const [point, setPoint] = useState<Point>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const category = family === 'Dresses' ? 'Outfits' : family;
  const shot = album[view];
  const result = useMemo(
    () => album.Front && suggestItems(family, album.Front, album.Detail, album['Side or back']),
    [album, family],
  );
  const options: readonly DesignId[] = manual ? familyBases(family) : (result?.choices ?? []);
  const w = shot ? Math.min(width - 40, 514, height * 0.24 * shot.frame.aspect) : width - 40;
  const h = shot ? w / shot.frame.aspect : Math.min(195, height * 0.24);

  function reset() {
    setPoint(undefined);
    setError('');
  }
  function update(next?: Photo) {
    reset();
    setAlbum({ ...album, [view]: next });
  }
  async function capture(source: 'photo' | 'import') {
    if (busy) return;
    reset();
    setBusy(true);
    try {
      const frames = await pick(source);
      if (!frames.length) return;
      if (frames.length > 1) return setError('Choose a still photo of one item.');
      const [frame] = frames;
      if (
        !Number.isFinite(frame.aspect) ||
        frame.aspect <= 0 ||
        frame.pixels?.length !== 4096 ||
        !frame.uri
      )
        return setError('Couldn’t read this photo. Try another file stored on this device.');
      update({ frame, turns: 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Choose a local photo or browse all designs.');
    } finally {
      setBusy(false);
    }
  }
  function cropImage({ nativeEvent: e }: GestureResponderEvent) {
    const x = e.locationX ?? (e as unknown as MouseEvent).offsetX;
    const y = e.locationY ?? (e as unknown as MouseEvent).offsetY;
    if (!shot || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const p = { x: limit(x / w), y: limit(y / h) };
    setError('');
    if (!point) return setPoint(p);
    const crop = box(point, p);
    if (Math.min(crop.w, crop.h) < 0.1) {
      setPoint(undefined);
      return setError('Choose a larger area. Leave a little space around the item.');
    }
    update({ ...shot, crop });
  }
  function toggleManual() {
    reset();
    setManual(!manual);
  }
  const close = manual ? toggleManual : onCancel;
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <View style={[s.screen, { paddingTop: safe.top + 8, paddingBottom: safe.bottom + 8 }]}>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Text style={s.title}>{manual ? 'Choose a design' : 'From photo'}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close item capture"
            style={s.close}
            onPress={onCancel}
          >
            <Icon name="close" />
          </Pressable>
        </View>
        <View style={s.row}>
          {(Object.keys(tips) as ItemFamily[]).map((name) => (
            <Choice
              key={name}
              label={name}
              active={family === name}
              disabled={busy}
              press={() => {
                reset();
                setFamily(name);
              }}
            />
          ))}
        </View>
        <ScrollView key={manual ? family : 'capture'} contentContainerStyle={s.stack}>
          {manual ? (
            <Text style={s.copy}>
              {result?.changes.colors ? 'Keep your sampled colors. ' : ''}
              Choose a shape to fit and customize on your pet.
            </Text>
          ) : (
            <>
              {!shot && (
                <Text style={s.copy}>
                  Photograph one item in even light on a plain, contrasting surface. Only the front
                  is required.
                </Text>
              )}
              <View style={s.row}>
                {views.map((angle) => (
                  <Pressable
                    key={angle}
                    accessibilityRole="button"
                    accessibilityLabel={angle}
                    aria-selected={angle === view}
                    disabled={busy}
                    style={[s.tab, view === angle && s.active]}
                    onPress={() => {
                      reset();
                      setView(angle);
                    }}
                  >
                    {album[angle] && <Icon name="check" size={16} />}
                    <Text style={s.caption}>{angle}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.heading}>
                {view === 'Detail'
                  ? 'Optional · Show a close-up of the trim or hardware.'
                  : view === 'Side or back'
                    ? 'Optional · Include the full item from another angle.'
                    : tips[family]}
              </Text>
              <View style={[s.canvas, { height: h }]}>
                {shot ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Review item image"
                    disabled={busy}
                    style={{ width: w, height: h }}
                    onPress={cropImage}
                  >
                    <Image
                      pointerEvents="none"
                      source={{ uri: shot.frame.uri }}
                      resizeMode="stretch"
                      style={{
                        position: 'absolute',
                        width: shot.turns % 2 ? h : w,
                        height: shot.turns % 2 ? w : h,
                        left: shot.turns % 2 ? (w - h) / 2 : 0,
                        top: shot.turns % 2 ? (h - w) / 2 : 0,
                        transform: [{ rotate: shot.turns * 90 + 'deg' }],
                      }}
                    />
                    {shot.crop && (
                      <View
                        pointerEvents="none"
                        style={[
                          s.crop,
                          {
                            left: w * shot.crop.x,
                            top: h * shot.crop.y,
                            width: w * shot.crop.w,
                            height: h * shot.crop.h,
                          },
                        ]}
                      />
                    )}
                    {point && (
                      <View
                        pointerEvents="none"
                        style={[s.point, { left: w * point.x - 6, top: h * point.y - 6 }]}
                      />
                    )}
                  </Pressable>
                ) : (
                  <Guide family={family} />
                )}
                {busy && (
                  <ActivityIndicator size="large" color="#176149" style={StyleSheet.absoluteFill} />
                )}
              </View>
              {shot && (
                <Text style={s.copy}>
                  {point
                    ? 'Now tap the opposite corner.'
                    : 'To crop, tap two opposite corners around the item.'}
                </Text>
              )}
              <View style={s.row}>
                <Choice
                  label={shot ? 'Retake' : 'Camera'}
                  press={() => capture('photo')}
                  disabled={busy}
                />
                <Choice label="Import" press={() => capture('import')} disabled={busy} active />
                {shot && (
                  <Choice label="Rotate" press={() => update(rotate(shot))} disabled={busy} />
                )}
                {shot && <Choice label="Remove view" press={() => update()} disabled={busy} />}
                {shot && (point || shot.crop) && (
                  <Choice
                    label="Reset crop"
                    press={() => update({ ...shot, crop: undefined })}
                    disabled={busy}
                  />
                )}
              </View>
              {!!error && (
                <Text accessibilityRole="alert" style={s.warning}>
                  {error}
                </Text>
              )}
              {!!result?.warning && (
                <Text accessibilityRole="alert" style={s.warning}>
                  {result.warning}
                </Text>
              )}
              {(!album.Front || !options.length) && (
                <Text style={s.copy}>
                  Choose a supported shape in All designs. Toys, leashes and shoes can’t be fitted.
                </Text>
              )}
              {!album.Front && view !== 'Front' && (
                <Choice
                  label="Add front photo"
                  disabled={busy}
                  press={() => {
                    reset();
                    setView('Front');
                  }}
                />
              )}
            </>
          )}
          {result?.changes.colors && (
            <View style={s.row}>
              <Text style={s.caption}>Suggested colors</Text>
              {result.changes.colors.map((hex, i) => (
                <View key={i} style={[s.swatch, { backgroundColor: '#' + hex }]} />
              ))}
            </View>
          )}
          {!manual && options.length > 0 && (
            <Text style={s.heading}>Similar shapes · choose one to try on</Text>
          )}
          {options.length > 0 && (
            <View style={s.grid}>
              {options.map((id) => {
                const piece = preview(id);
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={(manual ? 'Choose ' : 'Try ') + piece.name}
                    disabled={busy || !!point}
                    onPress={() =>
                      onChoose(category, id, result?.changes ?? {}, result?.choices ?? [])
                    }
                    style={({ pressed }) => [
                      s.item,
                      (busy || point || pressed) && { opacity: 0.5 },
                    ]}
                  >
                    <View style={[s.tile, { backgroundColor: piece.color }]}>
                      <Thumbnail piece={piece} />
                    </View>
                    <Text style={s.caption}>{piece.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
        <View style={s.footer}>
          <Text style={[s.copy, { flex: 1 }]}>
            Photos stay on this device. Only the design is saved.
          </Text>
          <Choice
            label={manual ? 'Back to photos' : 'All designs'}
            disabled={busy}
            press={toggleManual}
          />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#fffef9',
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 19,
    gap: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#164338', fontSize: 24, fontFamily: 'Black', letterSpacing: -0.5 },
  stack: { gap: 10, paddingVertical: 6 },
  copy: { color: '#4b6a5d', fontFamily: 'Medium', fontSize: 14, lineHeight: 19 },
  heading: { color: '#164338', fontFamily: 'Bold', fontSize: 15 },
  tab: {
    flexGrow: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderColor: '#e3ebe3',
    gap: 3,
  },
  active: { borderColor: '#228562' },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: '#16433825' },
  caption: { color: '#164338', fontFamily: 'Bold', fontSize: 13, textAlign: 'center' },
  canvas: {
    backgroundColor: '#dfefe4',
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
  },
  crop: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#188060',
    backgroundColor: '#8bffe929',
  },
  point: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'white',
    backgroundColor: '#176149',
    width: 13,
    height: 13,
    borderRadius: 7,
  },
  warning: {
    color: '#823c22',
    backgroundColor: '#fff0da',
    fontFamily: 'Medium',
    padding: 10,
    borderRadius: 12,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: '2%', rowGap: 12 },
  item: { width: '32%', alignItems: 'center', gap: 5 },
  tile: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: 1,
    borderColor: '#e3ebe3',
    paddingTop: 10,
  },
});
