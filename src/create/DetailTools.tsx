import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  dimensions,
  faceted,
  zones,
  type Design,
  type Dimension,
  type Patch,
  type Zone,
} from '../design';
import { colors } from '../pets';
import { limit } from './analyze';
import { Choice } from './PhotoSetup';

function Step({
  label,
  value,
  change,
  min = -1,
  max = 1,
  step = 0.25,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const button = (sign: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={(sign === 1 ? 'Increase ' : 'Decrease ') + label}
      disabled={sign === 1 ? value >= max : value <= min}
      style={({ pressed }) => [s.button, pressed && { opacity: 0.55 }]}
      onPress={() => change(limit(Math.round((value + sign * step) * 100) / 100, min, max))}
    >
      <Text style={s.label}>{sign === 1 ? '＋' : '−'}</Text>
    </Pressable>
  );
  return (
    <View style={s.row}>
      <Text style={[s.label, { flex: 1 }]}>{label}</Text>
      {button(-1)}
      <Text style={[s.label, { width: 55, textAlign: 'center' }]}>{Math.round(value * 100)}%</Text>
      {button(1)}
    </View>
  );
}

type Props = { design: Design; change: (d: Design) => void };
export function Shape({ design, change }: Props) {
  const { form } = design;
  return (
    <>
      <Text style={s.note}>
        Choose leg height in Looks. Adjust each feature relative to that body.
      </Text>
      {(Object.keys(dimensions) as Dimension[]).map((key) => (
        <Step
          key={key}
          label={dimensions[key]}
          value={form[key]}
          change={(v) => change({ ...design, form: { ...form, [key]: v } })}
        />
      ))}
      <Choice label="Reset shape" press={() => change({ ...design, form: faceted().form })} />
    </>
  );
}

const props = { x: 'Across', y: 'Down', rx: 'Width', ry: 'Height' } as const;
export function Patches({ design, change, turn }: Props & { turn: (zone: Zone) => void }) {
  const { paint } = design;
  const [zone, setZone] = useState<Zone>('Face');
  const [selected, setSelected] = useState(0);
  const patches = paint.patches.filter((p) => p.zone === zone);
  const patch = patches[selected];
  function replace(next: Patch[]) {
    change({ ...design, paint: { ...paint, patches: next } });
  }
  function adjust(edit: Partial<Patch>) {
    replace(paint.patches.map((p) => (p === patch ? { ...p, ...edit } : p)));
  }
  return (
    <>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {zones.map((z) => (
          <Choice
            key={z}
            label={z}
            active={z === zone}
            press={() => {
              turn(z);
              setZone(z);
              setSelected(0);
            }}
          />
        ))}
      </View>
      <View style={[s.row, { flexWrap: 'wrap' }]}>
        {patches.map((p, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={'Patch ' + (i + 1)}
            aria-selected={i === selected}
            style={[
              s.button,
              { borderColor: i === selected ? '#176149' : 'transparent', borderWidth: 2 },
            ]}
            onPress={() => setSelected(i)}
          >
            <View style={[s.color, { backgroundColor: '#' + p.color }]} />
          </Pressable>
        ))}
        <Choice
          label="Add patch"
          disabled={paint.patches.length >= 24}
          press={() => {
            replace([
              ...paint.patches,
              {
                zone,
                x: 0.5,
                y: 0.42,
                rx: 0.18,
                ry: 0.16,
                color: paint.marks && paint.marks !== paint.coat ? paint.marks : '754538',
              },
            ]);
            setSelected(patches.length);
          }}
        />
        {patch && (
          <Choice
            label="Remove"
            press={() => {
              replace(paint.patches.filter((p) => p !== patch));
              setSelected(Math.max(0, selected - 1));
            }}
          />
        )}
      </View>
      {paint.patches.length >= 24 && (
        <Text style={s.note}>Remove a patch to add another. Each coat holds up to 24.</Text>
      )}
      {patch ? (
        <>
          <View style={[s.row, { gap: 0 }]}>
            {Object.entries(colors).map(([name, hex]) => (
              <Pressable
                key={name}
                style={{ flex: 1, minHeight: 38, justifyContent: 'center', alignItems: 'center' }}
                accessibilityRole="button"
                accessibilityLabel={'Patch ' + name}
                aria-selected={patch.color === hex}
                onPress={() => adjust({ color: hex })}
              >
                <View
                  style={[
                    s.color,
                    { backgroundColor: '#' + hex },
                    patch.color === hex && { borderWidth: 3, borderColor: '#176149' },
                  ]}
                />
              </Pressable>
            ))}
          </View>
          {(Object.keys(props) as (keyof typeof props)[]).map((k) => (
            <Step
              key={k}
              label={props[k]}
              value={patch[k]}
              change={(v) => adjust({ [k]: v })}
              min={k.startsWith('r') ? 0.03 : 0}
              max={k.startsWith('r') ? 0.6 : 1}
              step={0.05}
            />
          ))}
        </>
      ) : (
        <Text style={s.note}>
          Choose a view to turn your pet. Left and right are your pet’s sides. Drag the preview to
          check the edges.
        </Text>
      )}
    </>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontFamily: 'Bold', color: '#164338', fontSize: 15 },
  note: { fontFamily: 'Medium', color: '#597469', fontSize: 14, lineHeight: 20 },
  button: {
    width: 42,
    height: 40,
    borderRadius: 17,
    backgroundColor: '#eaf3e9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  color: { width: 26, height: 26, borderRadius: 14, borderWidth: 1, borderColor: '#00000022' },
});
