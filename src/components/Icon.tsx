import { View } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

/** Line icons drawn from the design (never text characters). */
export type IconName =
  | 'pen'
  | 'marker'
  | 'eraser'
  | 'lasso'
  | 'doubt'
  | 'keyboard'
  | 'undo'
  | 'close'
  | 'back'
  | 'arrow'
  | 'chevron'
  | 'settings'
  | 'book'
  | 'cards'
  | 'search'
  | 'audio'
  | 'regenerate'
  | 'lock'
  | 'sparkle'
  | 'plus'
  | 'play'
  | 'pause'
  | 'check'
  | 'later'
  | 'redraw'
  | 'print'
  | 'inbox'
  | 'offline'
  | 'sync';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 20, color = colors.ink, strokeWidth = 1.3 }: Props) {
  const p = { fill: 'none', stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const body = (() => {
    switch (name) {
      case 'pen':
        return <Path d="M4 20l4-1 11-11-3-3L5 16l-1 4z" {...p} />;
      case 'marker':
        return <Path d="M9 15l-3 3h5l1-1M9 15l8-8 3 3-8 8zM4 21h16" {...p} />;
      case 'eraser':
        return <Path d="M8 20h12M5 15l9-9 5 5-9 9H8z" {...p} />;
      case 'lasso':
        return <Ellipse cx={12} cy={10} rx={8} ry={6} {...p} strokeDasharray="3 2" />;
      case 'doubt':
        return (
          <>
            <Circle cx={12} cy={12} r={9} {...p} />
            <Path d="M9.6 9.4a2.5 2.5 0 014.8.9c0 1.7-2.4 2.1-2.4 3.7M12 17.2v.1" {...p} />
          </>
        );
      case 'keyboard':
        return (
          <>
            <Rect x={3} y={6} width={18} height={12} rx={2} {...p} />
            <Path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" {...p} />
          </>
        );
      case 'undo':
        return <Path d="M9 7L4 12l5 5M4 12h11a5 5 0 010 10h-3" {...p} />;
      case 'close':
        return <Path d="M6 6l12 12M18 6L6 18" {...p} />;
      case 'back':
        return <Path d="M15 5l-7 7 7 7" {...p} />;
      case 'arrow':
        return <Path d="M5 12h14M13 6l6 6-6 6" {...p} />;
      case 'chevron':
        return <Path d="M9 6l6 6-6 6" {...p} />;
      case 'settings':
        return (
          <>
            {/* Cog: eight teeth around a ring. */}
            <Path d="M10.19 5.24 L10.58 2.51 L13.42 2.51 L13.81 5.24 L15.50 5.94 L17.71 4.28 L19.72 6.29 L18.06 8.50 L18.76 10.19 L21.49 10.58 L21.49 13.42 L18.76 13.81 L18.06 15.50 L19.72 17.71 L17.71 19.72 L15.50 18.06 L13.81 18.76 L13.42 21.49 L10.58 21.49 L10.19 18.76 L8.50 18.06 L6.29 19.72 L4.28 17.71 L5.94 15.50 L5.24 13.81 L2.51 13.42 L2.51 10.58 L5.24 10.19 L5.94 8.50 L4.28 6.29 L6.29 4.28 L8.50 5.94 Z" {...p} />
            <Circle cx={12} cy={12} r={3} {...p} />
          </>
        );
      case 'book':
        return <Path d="M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z" {...p} />;
      case 'cards':
        return (
          <>
            <Rect x={5} y={4} width={12} height={16} rx={2} {...p} />
            <Path d="M19 7v12a2 2 0 01-2 2H8" {...p} />
          </>
        );
      case 'search':
        return (
          <>
            <Circle cx={11} cy={11} r={6} {...p} />
            <Path d="M20 20l-4.5-4.5" {...p} />
          </>
        );
      case 'audio':
        return <Path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" {...p} />;
      case 'regenerate':
        return <Path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7" {...p} />;
      case 'lock':
        return (
          <>
            <Rect x={5} y={11} width={14} height={9} rx={2} {...p} />
            <Path d="M8 11V8a4 4 0 018 0v3" {...p} />
          </>
        );
      case 'sparkle':
        return <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" {...p} />;
      case 'plus':
        return <Path d="M12 5v14M5 12h14" {...p} />;
      case 'play':
        return <Path d="M8 5l11 7-11 7z" {...p} />;
      case 'pause':
        return <Path d="M8 5v14M16 5v14" {...p} />;
      case 'check':
        return <Path d="M5 12l5 5 9-10" {...p} />;
      case 'later':
        return (
          <>
            <Circle cx={12} cy={12} r={9} {...p} />
            <Path d="M12 7v5l3 2" {...p} />
          </>
        );
      case 'redraw':
        return <Path d="M4 20l4-1 9-9-3-3-9 9-1 4zM14 7l3 3M18 20h3" {...p} />;
      case 'print':
        return <Path d="M7 9V4h10v5M7 17H5a1 1 0 01-1-1v-6a1 1 0 011-1h14a1 1 0 011 1v6a1 1 0 01-1 1h-2M7 14h10v6H7z" {...p} />;
      case 'inbox':
        return <Path d="M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5" {...p} />;
      case 'offline':
        return <Path d="M3 3l18 18M8.5 16.5a5 5 0 017 0M5 13a10 10 0 015.2-2.8M19 13a10 10 0 00-2.3-1.6M2 9.5a15 15 0 014.5-2.8M22 9.5A15 15 0 0011 5.1M12 20h.01" {...p} />;
      case 'sync':
        return <Path d="M20 11a8 8 0 00-14.6-4.5M4 4v4h4M4 13a8 8 0 0014.6 4.5M20 20v-4h-4" {...p} />;
    }
  })();
  return (
    // Hidden from screen readers on the wrapping View: react-native-web turns these into aria-hidden,
    // whereas on an Svg they would reach the DOM as unknown attributes.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {body}
      </Svg>
    </View>
  );
}
