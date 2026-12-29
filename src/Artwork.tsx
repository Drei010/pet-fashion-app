import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

const ink = '#164338';
const lines = {
  down: 'M5 9l7 7 7-7',
  plus: 'M12 4v16M4 12h16',
  minus: 'M4 12h16',
  camera: 'M3 6.5h4L9 4h6l2 2.5h4v14H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  sliders: 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h4m4 0h10M9 4v4m5 2v4m-7 2v4',
  Sit: 'M4 20h16M8 17v-5a4 4 0 0 1 4-4h2l2-5 3 5h2l-1 3h-3v6m-4-3v3M8 17c-5 0-6-4-4-6',
  Idle: 'M21 3C17 7 7 3 4.5 11.5A6.8 6.8 0 0 0 15 19C20 16 21 10 21 3ZM3 21L14 11',
  Walk: 'M7 3C4 3 3 8 4 11L9 12C11 7 10 3 7 3ZM4 14L8 15L7.5 17Q4 19 4 14ZM17 7C20 7 21 12 20 15L15 16C13 11 14 7 17 7ZM20 18L16 19L16.5 21Q20 23 20 18Z',
  Play: 'M12 5Q12 12 20 13Q12 14 12 22Q11 14 4 13Q11 12 12 5ZM19 2V8M16 5H22M4 3V7M2 5H6',
  reset: 'M3 5V11H9M4 10A8.5 8.5 0 1 1 5.1 17',
  close: 'M6 6L18 18M18 6L6 18',
  chart: 'M3 12H7L10 5L14 19L17 12H21',
  hanger: 'M9 6a3 3 0 1 1 3 3v2L2.7 17a1.3 1.3 0 0 0 .7 2.4h17.2a1.3 1.3 0 0 0 .7-2.4L12 11',
  right: 'M9 5l7 7-7 7',
  check: 'M5 12l4.6 4.6L19 7',
  none: 'M3 12a9 9 0 1 1 18 0 9 9 0 1 1-18 0M5.7 5.7l12.6 12.6',
};
export function Icon({
  name,
  size = 22,
  color = ink,
}: {
  name: keyof typeof lines | 'paw';
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === 'paw' ? (
        <G fill={color} rotation={-14} origin="12,12">
          <Ellipse cx={8.7} cy={5.1} rx={2.45} ry={3.2} />
          <Ellipse cx={15.2} cy={5.1} rx={2.45} ry={3.2} />
          <Ellipse cx={3.65} cy={10.5} rx={2.2} ry={2.85} />
          <Ellipse cx={20.35} cy={10.5} rx={2.2} ry={2.85} />
          <Path d="M12 10C8 10 3.5 15.7 3.5 18.3C3.5 24 9 20.6 12 20.6S20.5 24 20.5 18.3C20.5 15.7 16 10 12 10Z" />
        </G>
      ) : (
        <Path
          d={lines[name]}
          stroke={color}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
}

function Flower({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x},${y}) scale(${s})`}>
      <Path d="M0 2Q-1 5 0 12Q-7 12 -8 6Q-4 6 -1 10Q2 6 7 6Q6 12 0 12" fill="#6eaf62" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <Ellipse
          key={angle}
          cy={-4}
          cx={0}
          ry={4.1}
          rx={3.15}
          rotation={angle}
          origin="0,0"
          fill="#fffdf2"
        />
      ))}
      <Circle r={3.3} fill="#ffbc40" />
    </G>
  );
}

// A single vector backdrop stays sharp at any screen size.
export function Meadow({ width, height }: { width: number; height: number }) {
  const w = (520 * width) / Math.max(1, height);
  const cloud =
    'M0 0C-18 0 -18 -17 0 -18C4 -34 17 -36 26 -31C38 -68 88 -57 88 -24C116 -29 121 0 104 0Z';
  return (
    <Svg
      pointerEvents="none"
      width="100%"
      height="100%"
      viewBox={`0 0 ${w} 520`}
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="100%">
          <Stop stopColor="#a8e6f4" offset="0" />
          <Stop stopColor="#ebf9dc" offset="75%" />
        </LinearGradient>
        <LinearGradient id="field" x1="0" y1="0" x2="0" y2="100%">
          <Stop stopColor="#bfe997" offset="0" />
          <Stop stopColor="#e4f5b9" offset="1" />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={520} fill="url(#sky)" />
      <G fill="#fff" opacity={0.76}>
        <Path d={cloud} transform={`translate(${w * 0.1 - 84},162) scale(1.21)`} />
        <Path d={cloud} transform={`translate(${w * 0.89 - 35},125) scale(.94)`} />
        <Path d={cloud} opacity={0.64} transform={`translate(${w * 0.77},210) scale(.47)`} />
      </G>
      <Path
        d={`M0 301Q${w * 0.22} 252 ${w * 0.61} 343Q${w * 0.83} 263 ${w} 280V520H0Z`}
        fill="#92d8a4"
      />
      <Path d={`M0 339Q${w * 0.4} 262 ${w} 329V520H0Z`} fill="#a8df95" />
      <Path d={`M0 330Q${w * 0.4} 365 ${w} 313V520H0Z`} fill="url(#field)" />
      {[0.02, 0.13, 0.32, 0.72, 0.85, 0.97, 0.23, 0.91, 0.06, 0.64, 0.39, 0.52].map(
        (fraction, i) => (
          <Path
            key={i}
            fill="#84be68"
            opacity={0.62}
            transform={`translate(${fraction * w},${[370, 412, 459, 468, 398, 421, 490, 351, 474, 489, 394, 473][i]}) scale(${0.55 + (i % 3) * 0.17})`}
            d="M0 0Q-1 -6 -7 -10Q-6 -2 0 0Q3 -12 8 -13Q8 -5 0 0"
          />
        ),
      )}
      <Flower x={w * 0.1} y={372} s={0.62} />
      <Flower x={w * 0.16} y={441} s={1.17} />
      <Flower x={w * 0.1} y={454} s={0.72} />
      <Flower x={w * 0.86} y={419} />
      <Flower x={w * 0.93} y={389} s={0.56} />
      <Flower x={w * 0.79} y={445} s={0.54} />
      <G fill="#fffefa">
        <Path d={`M${w * 0.19} 198q1 9 8 10q-7 1 -8 10q-1 -9 -8 -10q7 -1 8 -10`} />
        <Path d={`M${w * 0.865} 233q1 12 10 13q-9 1 -10 13q-1 -12 -10 -13q9 -1 10 -13`} />
        <Circle cx={w * 0.89} cy={229} r={2.6} />
        <Circle cx={w * 0.155} cy={222} r={2.1} />
      </G>
    </Svg>
  );
}
