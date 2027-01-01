import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  ScrollViewProps,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useT } from '../i18n';
import { colors, radius, space } from './theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** A text box does not follow the app's Arabic by itself on an iPhone: its words would start at the left. */
export const inputSide = (rtl: boolean): TextStyle | false => rtl && { textAlign: 'right' };

/** On a phone text follows the app's direction by itself; a browser starts an English name at the left even in Arabic. */
export const textSide = (rtl: boolean): TextStyle | false => rtl && Platform.OS === 'web' && { textAlign: 'right' };

/** An icon is a picture beside the words: hidden from screen readers, which would read its font character aloud. */
export function Icon({ style, ...rest }: Omit<React.ComponentProps<typeof Ionicons>, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return (
    <View aria-hidden style={style}>
      <Ionicons {...rest} />
    </View>
  );
}

/** The phone's text size is at an accessibility setting: put side-by-side texts under each other instead of squeezing them. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= 1.5;
}

/** On a tablet or an open foldable a page keeps a readable width in the middle; stretched, a label and its amount end up far apart. */
export function PageWidth({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.screen}>
      <View style={styles.pageWidth}>{children}</View>
    </View>
  );
}

export function Screen({ children, contentStyle, ...rest }: ScrollViewProps & { children: React.ReactNode; contentStyle?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.screenContent, contentStyle]}
      keyboardShouldPersistTaps="handled"
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

// The second half of a double tap must not open something by accident: after a tap on a button, a button or line that
// has just appeared under the same finger (Confirm → Register Payment, or the next screen's lines) ignores a tap on
// the same spot for a moment. What was already on screen, and taps anywhere else, are not affected.
const GHOST_TAP_MS = 400;
const GHOST_TAP_PX = 30;
let lastPress = { at: 0, x: 0, y: 0 };

/** Typing in a field means the next tap is deliberate, not the second half of a double tap. */
export function releaseTapGuard() {
  lastPress.at = 0;
}

/** Runs `onPress` unless the tap is the second half of a double tap. Only buttons start the moment (`starts`). */
function useTapGuard(onPress: (() => void) | undefined, starts = false) {
  const [shownAt] = React.useState(() => Date.now());
  return (e: GestureResponderEvent) => {
    const at = Date.now();
    const { pageX: x = 0, pageY: y = 0 } = e.nativeEvent ?? {};
    const sameSpot = Math.abs(x - lastPress.x) < GHOST_TAP_PX && Math.abs(y - lastPress.y) < GHOST_TAP_PX;
    if (shownAt >= lastPress.at && at - lastPress.at < GHOST_TAP_MS && sameSpot) return;
    if (starts) lastPress = { at, x, y };
    onPress?.();
  };
}

/** Inside a card a heading sits at the top with room below it; between cards it needs room above. */
const InCard = React.createContext(false);

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const press = useTapGuard(onPress);
  if (onPress) {
    return (
      <Pressable onPress={press} style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        <InCard.Provider value>{children}</InCard.Provider>
      </Pressable>
    );
  }
  return (
    <View style={[styles.card, style]}>
      <InCard.Provider value>{children}</InCard.Provider>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  const { rtl } = useT();
  const inCard = React.useContext(InCard);
  return (
    <View style={[styles.sectionTitleRow, inCard ? styles.sectionTitleInCard : styles.sectionTitleBetweenCards]}>
      {/* No letter spacing in Arabic: it pulls the joined letters apart and draws them wrongly on the iPhone. */}
      <Text style={[styles.sectionTitle, !rtl && { letterSpacing: 0.5 }]}>{children}</Text>
      {right}
    </View>
  );
}

/** An amount ("-OMR 1,234,567.890") or a date keeps its full width; the label beside it takes more lines instead. */
const SHORT_VALUE = 18;

export function Row({ label, value, bold, valueStyle, onPress }: { label: string; value?: React.ReactNode; bold?: boolean; valueStyle?: StyleProp<TextStyle>; onPress?: () => void }) {
  const large = useLargeText();
  const press = useTapGuard(onPress);
  const content = (
    <View style={[styles.row, large && styles.stacked]}>
      <Text style={[styles.rowLabel, bold && styles.bold]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text style={[styles.rowValue, !large && String(value).length <= SHORT_VALUE && styles.rowValueWhole, bold && styles.bold, valueStyle, large && { textAlign: 'auto' }]}>
          {/* A phone number keeps its + in front in Arabic. */}
          {/^\+\d/.test(String(value)) ? `\u2066${value}\u2069` : value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
  return onPress ? <Pressable onPress={press}>{content}</Pressable> : content;
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function ListItem({
  title,
  number,
  subtitle,
  note,
  right,
  rightSub,
  badge,
  icon,
  onPress,
}: {
  title: string;
  /** The document's number, at the start of the line under the title. */
  number?: string;
  subtitle?: string;
  /** A third line: when it is due, what it was for. */
  note?: string;
  right?: string;
  rightSub?: string;
  badge?: React.ReactNode;
  icon?: IconName;
  onPress?: () => void;
}) {
  const large = useLargeText();
  const { rtl } = useT();
  const press = useTapGuard(onPress);
  const figures = (
    <View style={{ alignItems: large ? 'flex-start' : 'flex-end' }}>
      {!!right && <Text style={styles.listRight}>{right}</Text>}
      {!!rightSub && <Text style={styles.listSubtitle}>{rightSub}</Text>}
      {/* In its own box the badge lines up with the amount; on its own it keeps to the start of the column. */}
      {!!badge && <View>{badge}</View>}
    </View>
  );
  return (
    <Pressable onPress={onPress && press} style={({ pressed }) => [styles.listItem, pressed && onPress && styles.pressed]}>
      {icon && <Icon name={icon} size={22} color={colors.primary} style={{ marginEnd: space.md }} />}
      <View style={{ flex: 1 }}>
        {/* In a browser a title without Arabic letters (INV/2027/00001) would otherwise sit at the left in Arabic. */}
        <Text style={[styles.listTitle, textSide(rtl)]} numberOfLines={large ? undefined : 2}>
          {title}
        </Text>
        {/* The mark keeps the order right-to-left when an Arabic line starts with an English name or a number. */}
        {(!!number || !!subtitle) && (
          // Side by side where they fit, else under each other.
          <View style={styles.listLine}>
            {!!number && <Text style={styles.listSubtitle}>{number}</Text>}
            {!!subtitle && (
              <Text style={[styles.listSubtitle, { flexShrink: 1 }]} numberOfLines={large ? undefined : 6}>
                {rtl ? `\u200F${subtitle}` : subtitle}
              </Text>
            )}
          </View>
        )}
        {!!note && (
          <Text style={styles.listSubtitle} numberOfLines={large ? undefined : 3}>
            {rtl && '\u200F'}
            {note}
          </Text>
        )}
        {large && figures}
      </View>
      {!large && figures}
      {onPress && !right && !badge && <Chevron />}
    </Pressable>
  );
}

/** Menu rows inside a padded screen: one card with round corners, like the cards around it. */
export function MenuGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      {!!title && <SectionTitle>{title}</SectionTitle>}
      <View style={styles.menuGroup}>{children}</View>
    </View>
  );
}

/** A heading in the full-width menus (Customers, Accounting, Reporting). */
export function MenuHeading({ children }: { children: string }) {
  return (
    <View style={styles.menuHeading}>
      <SectionTitle>{children}</SectionTitle>
    </View>
  );
}

export function MenuItem({ icon, title, subtitle, onPress, count }: { icon: IconName; title: string; subtitle?: string; onPress: () => void; count?: number }) {
  const press = useTapGuard(onPress);
  return (
    <Pressable onPress={press} style={({ pressed }) => [styles.listItem, pressed && styles.pressed]}>
      <View style={styles.menuIcon}>
        <Icon name={icon} size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.listTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.listSubtitle}>{subtitle}</Text>}
      </View>
      {!!count && (
        <View style={styles.countPill}>
          <Text style={styles.countText}>{count}</Text>
        </View>
      )}
      <Chevron />
    </Pressable>
  );
}

/** Forward chevron that points the reading direction (mirrored in Arabic). */
function Chevron() {
  const { rtl } = useT();
  return <Icon name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />;
}

const BADGE_COLORS: Record<string, string> = {
  draft: colors.draft,
  posted: colors.accent,
  cancel: colors.danger,
  not_paid: colors.warning,
  partial: colors.info,
  in_payment: colors.primary,
  paid: colors.success,
  reversed: colors.muted,
  overdue: colors.danger,
  reconciled: colors.success,
  to_reconcile: colors.warning,
  running: colors.accent,
  closed: colors.success,
  pending: colors.warning,
  cleared: colors.success,
  bounced: colors.danger,
};

export function Badge({ label, tone }: { label: string; tone: string }) {
  const c = BADGE_COLORS[tone] ?? colors.muted;
  return (
    <View style={[styles.badge, { backgroundColor: c + '22', borderColor: c }]}>
      <Text style={[styles.badgeText, { color: c }]}>{label}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  style,
  small,
  inGrid,
  testID,
}: {
  title: string;
  onPress: () => void;
  /** `dangerQuiet`: a cancel or delete that stands apart without shouting over the main button. */
  variant?: 'primary' | 'secondary' | 'danger' | 'dangerQuiet' | 'ghost';
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  /** Set by ButtonGrid: the words start beside the icon, also when they take two lines. */
  inGrid?: boolean;
  /** Stable handle for automated tests. */
  testID?: string;
}) {
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : variant === 'secondary' || variant === 'dangerQuiet' ? '#fff' : 'transparent';
  const fg = variant === 'primary' || variant === 'danger' ? '#fff' : variant === 'dangerQuiet' ? colors.danger : colors.primary;
  const press = useTapGuard(onPress, true);
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: bg, borderColor: variant === 'ghost' ? 'transparent' : variant === 'secondary' ? colors.border : variant === 'dangerQuiet' ? colors.danger : bg },
        pressed && styles.pressed,
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 16 : 18} color={fg} />}
      {/* A long title (large text, Arabic) wraps inside the button instead of running off the screen. */}
      <Text style={[styles.buttonText, small && { fontSize: 13 }, { color: fg, flexShrink: 1, textAlign: inGrid ? 'auto' : 'center' }]}>{title}</Text>
    </Pressable>
  );
}

export function ButtonRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.buttonRow}>{children}</View>;
}

/** Shortcuts of equal rank: two to a row, the same size, icons lined up; one alone fills the row. With larger text, one to a row. */
export function ButtonGrid({ children }: { children: React.ReactNode }) {
  const large = useLargeText();
  const buttons = React.Children.toArray(children) as React.ReactElement<{ style?: StyleProp<ViewStyle>; inGrid?: boolean }>[];
  return <View style={styles.buttonRow}>{buttons.map((b) => React.cloneElement(b, { inGrid: true, style: [styles.gridButton, large && { flexBasis: '100%' }, b.props.style] }))}</View>;
}

/** A record's buttons, the same on every page: one big main button, the others in an even grid, and cancelling or deleting on its own below. */
export function RecordActions({ main, children, danger }: { main?: React.ReactNode; children: React.ReactNode; danger?: React.ReactNode }) {
  return (
    <View style={{ marginTop: space.md, gap: space.sm }}>
      {main}
      <ButtonGrid>{children}</ButtonGrid>
      {!!danger && <View style={{ marginTop: space.sm }}>{danger}</View>}
    </View>
  );
}

export function Fab({ onPress, icon = 'add' }: { onPress: () => void; icon?: IconName }) {
  const { t } = useT();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('New')} onPress={onPress} style={({ pressed }) => [styles.fab, pressed && styles.pressed]}>
      <Icon name={icon} size={28} color="#fff" />
    </Pressable>
  );
}

/**
 * A button that shows only an icon (delete a line, step a date). Screen readers announce it by `label`,
 * and the touch area reaches 44pt around a small icon without moving anything on screen.
 */
export function IconButton({ icon, label, onPress, color = colors.primary, size = 20, hitSlop, style }: { icon: IconName; label: string; onPress: () => void; color?: string; size?: number; hitSlop?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={hitSlop ?? Math.max(0, Math.ceil((44 - size) / 2))}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function EmptyState({ icon = 'document-text-outline', title, message }: { icon?: IconName; title: string; message?: string }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={48} color={colors.border} />
      <Text style={styles.emptyTitle}>{title}</Text>
      {!!message && <Text style={styles.emptyMessage}>{message}</Text>}
    </View>
  );
}

export function Loading() {
  const { t } = useT();
  return (
    <View style={[styles.empty, { flex: 1 }]}>
      {/* Named, so a screen reader says "Loading" rather than an unnamed progress bar. */}
      <ActivityIndicator color={colors.primary} size="large" accessibilityLabel={t('Loading')} />
    </View>
  );
}

export function SearchBar({ value, onChangeText, placeholder }: { value: string; onChangeText: (s: string) => void; placeholder?: string }) {
  const { t, rtl } = useT();
  return (
    <View style={styles.search}>
      <Icon name="search" size={18} color={colors.muted} />
      <TextInput
        aria-label={placeholder ?? t('Search…')}
        value={value}
        onChangeText={(v) => {
          releaseTapGuard();
          onChangeText(v);
        }}
        placeholder={placeholder ?? t('Search…')}
        placeholderTextColor={colors.muted}
        style={[styles.searchInput, inputSide(rtl)]}
        autoCorrect={false}
        clearButtonMode="while-editing"
      />
    </View>
  );
}

export function Chips<T extends string>({ options, value, onChange }: { options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: space.xs }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.chip, active && styles.chipActive]}>
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {o.label}
              {o.count !== undefined ? ` (${o.count})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Kpi({ label, value, tone, onPress }: { label: string; value: string; tone?: 'danger' | 'success' | 'default'; onPress?: () => void }) {
  const large = useLargeText();
  const { rtl } = useT();
  return (
    <Card style={[styles.kpi, large && { minWidth: '100%' }]} onPress={onPress}>
      <Text style={styles.kpiLabel} numberOfLines={2}>
        {label}
      </Text>
      {/* The phone apps shrink a long amount to fit; browsers cannot, so there it may take a second line instead of being cut. */}
      <Text
        style={[styles.kpiValue, textSide(rtl), tone === 'danger' && { color: colors.danger }, tone === 'success' && { color: colors.success }]}
        numberOfLines={Platform.OS === 'web' ? 2 : 1}
        adjustsFontSizeToFit
      >
        {Platform.OS === 'web' ? value.replace('\u00A0', ' ') : value}
      </Text>
    </Card>
  );
}

export function BarChart({ series, height = 120 }: { series: { label: string; values: { value: number; color: string }[] }[]; height?: number }) {
  const max = Math.max(1, ...series.flatMap((s) => s.values.map((v) => Math.abs(v.value))));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 20, gap: space.sm }}>
      {series.map((s) => (
        <View key={s.label} style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 2 }}>
            {s.values.map((v, i) => (
              <View key={i} style={{ width: 10, height: Math.max(2, (Math.abs(v.value) / max) * height), backgroundColor: v.color, borderRadius: 3 }} />
            ))}
          </View>
          <Text style={{ fontSize: 11, color: colors.muted, marginTop: 4 }}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.sm }}>
      {items.map((i) => (
        <View key={i.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: i.color }} />
          <Text style={{ fontSize: 12, color: colors.muted }}>{i.label}</Text>
        </View>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  pageWidth: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  screenContent: { padding: space.lg, paddingBottom: 96, gap: space.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: space.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  sectionTitleRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitleInCard: { marginTop: 2, marginBottom: space.sm },
  sectionTitleBetweenCards: { marginTop: space.sm },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', flexShrink: 1 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, gap: space.md },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  rowLabel: { color: colors.muted, fontSize: 14, flexShrink: 1 },
  rowValue: { color: colors.text, fontSize: 14, textAlign: 'right', flexShrink: 1 },
  rowValueWhole: { flexShrink: 0 },
  bold: { fontWeight: '700', color: colors.text },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: space.sm },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    // A gap, not a one-sided margin, so the amount never touches the title in Arabic (right-to-left) either.
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    backgroundColor: colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  listTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  listSubtitle: { fontSize: 13, color: colors.muted, marginTop: 2 },
  listRight: { fontSize: 15, fontWeight: '600', color: colors.text },
  listLine: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md },
  menuGroup: { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, overflow: 'hidden', backgroundColor: colors.card },
  menuHeading: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  menuIcon: { width: 36, height: 36, borderRadius: 8, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center', marginEnd: space.md },
  countPill: { backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginEnd: space.sm },
  countText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  badge: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  // A gap, not a margin on the icon: the icon touched the word in Arabic (right-to-left).
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 16, borderWidth: 1, maxWidth: '100%' },
  buttonSmall: { paddingVertical: 7, paddingHorizontal: 12 },
  buttonText: { fontSize: 15, fontWeight: '600' },
  gridButton: { flexGrow: 1, flexShrink: 1, flexBasis: '45%', minHeight: 44, justifyContent: 'flex-start', paddingHorizontal: space.sm },
  buttonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  empty: { alignItems: 'center', justifyContent: 'center', padding: 40, gap: space.sm },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: colors.text },
  emptyMessage: { fontSize: 14, color: colors.muted, textAlign: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 8,
    paddingHorizontal: space.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: space.sm,
  },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 10, fontSize: 15, color: colors.text },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.text },
  chipTextActive: { color: '#fff', fontWeight: '600' },
  kpi: { flex: 1, minWidth: '45%', padding: space.md },
  kpiLabel: { fontSize: 12, color: colors.muted },
  kpiValue: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 4 },
});
