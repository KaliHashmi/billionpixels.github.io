import { useMemo, useState } from 'react';
import { FlatList, KeyboardTypeOptions, Modal, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addDays, isValidISODate, today } from '../domain/utils';
import { matchesSearch } from './search';
import { useT } from '../i18n';
import { Icon, IconButton, IconName, inputSide, textSide, PageWidth, releaseTapGuard, Row, SearchBar, useLargeText } from './components';
import { colors, space } from './theme';

function FieldLabel({ label, required }: { label: string; required?: boolean }) {
  return (
    <Text style={s.label}>
      {label}
      {required ? <Text style={{ color: colors.danger }}> *</Text> : null}
    </Text>
  );
}

/** What a field says to someone who cannot change it: a plain line instead of a grey box, and nothing at all when it is empty. */
function ReadOnly({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  if (value.length <= 40 && !value.includes('\n')) return <Row label={label} value={value} />;
  return (
    <View style={s.field}>
      <FieldLabel label={label} />
      <Text style={s.longValue}>{value}</Text>
    </View>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  multiline,
  keyboardType,
  required,
  editable = true,
  autoCapitalize,
  secure,
  onSubmit,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  required?: boolean;
  editable?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  /** Password entry (hidden text, no autocorrect). */
  secure?: boolean;
  /** Enter: gets the text in the box, which can be a letter ahead of `value` on a slow phone. */
  onSubmit?: (text: string) => void;
}) {
  const { rtl } = useT();
  if (!editable) return <ReadOnly label={label} value={value} />;
  return (
    <View style={s.field}>
      <FieldLabel label={label} required={required} />
      <TextInput
        aria-label={label}
        value={value}
        onChangeText={(v) => {
          releaseTapGuard();
          onChange(v);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        secureTextEntry={secure}
        autoCorrect={secure ? false : undefined}
        textContentType={secure ? 'password' : undefined}
        onSubmitEditing={(e) => onSubmit?.(e.nativeEvent.text)}
        style={[s.input, inputSide(rtl), multiline && { minHeight: 70, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

/** Numeric input that keeps the user's text while typing. */
export function NumberField({
  label,
  value,
  onChange,
  required,
  editable = true,
  compact,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  required?: boolean;
  editable?: boolean;
  compact?: boolean;
}) {
  const { rtl } = useT();
  const [text, setText] = useState(String(value ?? 0));
  const [prev, setPrev] = useState(value);
  // Follow outside changes without clobbering what the user is typing ("1." stays "1.").
  if (value !== prev) {
    setPrev(value);
    if (Number(text.replace(',', '.')) !== value) setText(String(value ?? 0));
  }
  if (!editable) return <ReadOnly label={label} value={(value ?? 0).toLocaleString('en-US', { maximumFractionDigits: 3 })} />;
  return (
    <View style={[s.field, compact && { flex: 1 }]}>
      <FieldLabel label={label} required={required} />
      <TextInput
        aria-label={label}
        value={text}
        onChangeText={(t) => {
          releaseTapGuard();
          setText(t);
          const n = Number(t.replace(',', '.'));
          if (!Number.isNaN(n)) onChange(n);
        }}
        keyboardType="decimal-pad"
        selectTextOnFocus
        style={[s.input, inputSide(rtl)]}
      />
    </View>
  );
}

/**
 * Reads like every other date in the app ("02 Dec 2026"); while typing it is YYYY-MM-DD.
 * The friendly date is drawn over the box: swapping the box's own text on a tap loses the selection, and typing would do nothing.
 * `optional`: may stay empty, and passes on what was typed even when it is no date, so saving can refuse it.
 */
export function DateField({ label, value, onChange, required, optional, editable = true }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; optional?: boolean; editable?: boolean }) {
  const { t, fmtDate, rtl } = useT();
  const large = useLargeText();
  const [text, setText] = useState(value);
  const [prev, setPrev] = useState(value);
  if (value !== prev) {
    setPrev(value);
    setText(value);
  }
  const [typing, setTyping] = useState(false);
  const isDate = isValidISODate(text);
  const friendly = !typing && isDate;
  const valid = isDate || (!!optional && !text);
  const set = (v: string) => {
    setText(v);
    if (optional || isValidISODate(v)) onChange(v);
  };
  if (!editable) return <ReadOnly label={label} value={value && fmtDate(value)} />;
  return (
    <View style={s.field}>
      <FieldLabel label={label} required={required} />
      <View style={{ flexDirection: 'row', flexWrap: large ? 'wrap' : 'nowrap', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1, minWidth: large ? '100%' : 0 }}>
          <TextInput
            aria-label={label}
            value={text}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            selectTextOnFocus
            onChangeText={(v) => {
              releaseTapGuard();
              set(v);
            }}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={colors.muted}
            style={[s.input, inputSide(rtl), friendly && { color: 'transparent' }, !valid && { borderColor: colors.danger }]}
            maxLength={10}
          />
          {friendly && (
            <View style={s.friendlyDate} pointerEvents="none" aria-hidden>
              <Text style={s.friendlyDateText}>{fmtDate(text)}</Text>
            </View>
          )}
        </View>
        <SmallIcon icon="remove" label={t('Previous day')} onPress={() => set(addDays(isDate ? text : today(), -1))} />
        <SmallIcon icon="today-outline" label={t('Today')} onPress={() => set(today())} />
        <SmallIcon icon="add" label={t('Next day')} onPress={() => set(addDays(isDate ? text : today(), 1))} />
      </View>
    </View>
  );
}

/** The boxed step buttons beside a date. The box is 34×40, so a small slop reaches 44pt without overlapping its neighbour. */
function SmallIcon({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return <IconButton icon={icon} label={label} onPress={onPress} size={18} hitSlop={6} style={s.iconBtn} />;
}

export function SwitchField({ label, value, onChange, hint, editable = true }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string; editable?: boolean }) {
  const { t } = useT();
  if (!editable) return <ReadOnly label={label} value={t(value ? 'Yes' : 'No')} />;
  return (
    <View style={[s.field, s.switchRow]}>
      <View style={{ flex: 1 }}>
        <Text style={[s.label, { marginBottom: 0 }]}>{label}</Text>
        {!!hint && <Text style={s.hint}>{hint}</Text>}
      </View>
      {Platform.OS === 'web' ? <WebSwitch value={value} onChange={onChange} label={label} /> : <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.primary, false: colors.border }} />}
    </View>
  );
}

/**
 * The browser switch of react-native-web mixes logical and physical offsets, which puts the knob
 * outside the track in Arabic on some browsers. This one lays the knob out with flexbox in a fixed
 * left-to-right track, mirrored for Arabic like the native switch.
 */
function WebSwitch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { rtl } = useT();
  const onSide = rtl ? 'flex-start' : 'flex-end';
  return (
    <Pressable
      role="switch"
      aria-label={label}
      aria-checked={value}
      onPress={() => onChange(!value)}
      hitSlop={8}
      style={[s.webTrack, { backgroundColor: value ? colors.primary : colors.border, justifyContent: value ? onSide : rtl ? 'flex-end' : 'flex-start' }]}
    >
      <View style={s.webThumb} />
    </Pressable>
  );
}

export interface Option {
  value: string;
  label: string;
  hint?: string;
}

function OptionModal({
  visible,
  title,
  options,
  selected,
  multiple,
  onClose,
  onSelect,
  allowClear,
  onCreate,
}: {
  visible: boolean;
  title: string;
  options: Option[];
  selected: string[];
  multiple?: boolean;
  onClose: () => void;
  onSelect: (values: string[]) => void;
  allowClear?: boolean;
  onCreate?: (text: string) => void;
}) {
  const { t } = useT();
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>(selected);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSel(selected);
      setQ('');
    }
  }
  const filtered = useMemo(() => options.filter((o) => matchesSearch(q, o.label, o.hint)), [q, options]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="pageSheet">
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <PageWidth>
          <View style={s.modalHeader}>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={s.modalAction}>{t('Cancel')}</Text>
            </Pressable>
            <Text style={s.modalTitle} numberOfLines={1}>
              {title}
            </Text>
            {multiple ? (
              <Pressable onPress={() => onSelect(sel)} hitSlop={10}>
                <Text style={[s.modalAction, { fontWeight: '700' }]}>{t('Done')}</Text>
              </Pressable>
            ) : allowClear ? (
              <Pressable onPress={() => onSelect([])} hitSlop={10}>
                <Text style={s.modalAction}>{t('Clear')}</Text>
              </Pressable>
            ) : (
              <View style={{ width: 50 }} />
            )}
          </View>
          <View style={{ padding: space.md }}>
            <SearchBar value={q} onChangeText={setQ} />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              onCreate && q.trim() ? (
                <Pressable style={s.option} onPress={() => onCreate(q.trim())}>
                  <Icon name="add-circle-outline" size={20} color={colors.primary} />
                  <Text style={[s.optionText, { color: colors.primary, marginStart: 8 }]}>{t('Create "{name}"', { name: q.trim() })}</Text>
                </Pressable>
              ) : undefined
            }
            renderItem={({ item }) => {
              const active = sel.includes(item.value);
              return (
                <Pressable
                  style={({ pressed }) => [s.option, pressed && { opacity: 0.6 }]}
                  onPress={() => {
                    if (multiple) setSel(active ? sel.filter((v) => v !== item.value) : [...sel, item.value]);
                    else onSelect([item.value]);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={s.optionText}>{item.label}</Text>
                    {!!item.hint && <Text style={s.hint}>{item.hint}</Text>}
                  </View>
                  {active && <Icon name="checkmark" size={20} color={colors.primary} />}
                </Pressable>
              );
            }}
          />
        </PageWidth>
      </SafeAreaView>
    </Modal>
  );
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  required,
  placeholder,
  editable = true,
  allowClear = true,
  onCreate,
}: {
  label: string;
  value?: string;
  options: Option[];
  onChange: (v: string | undefined) => void;
  required?: boolean;
  placeholder?: string;
  editable?: boolean;
  allowClear?: boolean;
  /** Quick-create a record from the search text; must return the new id. */
  onCreate?: (text: string) => string | undefined;
}) {
  const { t, rtl } = useT();
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  const shown = current?.label ?? placeholder ?? t('Select…');
  if (!editable) return <ReadOnly label={label} value={current?.label ?? ''} />;
  return (
    <View style={s.field}>
      <FieldLabel label={label} required={required} />
      {/* Named "field: value", so a screen reader says which field it is and what is chosen. */}
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`} onPress={() => setOpen(true)} style={[s.input, s.select]}>
        <Text style={[{ color: current ? colors.text : colors.muted, flex: 1, fontSize: 15 }, textSide(rtl)]} numberOfLines={1}>
          {shown}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <OptionModal
        visible={open}
        title={label}
        options={options}
        selected={value ? [value] : []}
        allowClear={allowClear && !required}
        onClose={() => setOpen(false)}
        onSelect={(v) => {
          onChange(v[0]);
          setOpen(false);
        }}
        onCreate={
          onCreate
            ? (text) => {
                const id = onCreate(text);
                if (id) onChange(id);
                setOpen(false);
              }
            : undefined
        }
      />
    </View>
  );
}

export function MultiSelectField({ label, value, options, onChange, editable = true }: { label: string; value: string[]; options: Option[]; onChange: (v: string[]) => void; editable?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const labels = options.filter((o) => value.includes(o.value)).map((o) => o.label);
  const shown = labels.length ? labels.join('، ') : t('None');
  if (!editable) return <ReadOnly label={label} value={labels.join('، ')} />;
  return (
    <View style={s.field}>
      <FieldLabel label={label} />
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${shown}`} onPress={() => setOpen(true)} style={[s.input, s.select]}>
        <Text style={{ color: labels.length ? colors.text : colors.muted, flex: 1, fontSize: 15 }} numberOfLines={2}>
          {shown}
        </Text>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <OptionModal
        visible={open}
        title={label}
        options={options}
        selected={value}
        multiple
        onClose={() => setOpen(false)}
        onSelect={(v) => {
          onChange(v);
          setOpen(false);
        }}
      />
    </View>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label?: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={s.field}>
      {label && <FieldLabel label={label} />}
      <View style={s.segmented}>
        {options.map((o) => (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.segment, o.value === value && s.segmentActive]}>
            <Text style={[s.segmentText, o.value === value && { color: '#fff', fontWeight: '700' }]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  webTrack: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', width: 44, height: 26, borderRadius: 13, paddingHorizontal: 3 },
  webThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', boxShadow: '0px 1px 3px rgba(0,0,0,0.35)' },
  field: { marginBottom: space.md },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 6 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 2 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  friendlyDate: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: space.md },
  friendlyDateText: { fontSize: 15, color: colors.text },
  longValue: { fontSize: 15, color: colors.text, lineHeight: 21 },
  select: { flexDirection: 'row', alignItems: 'center' },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  iconBtn: { width: 34, height: 40, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: '#fff',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1, textAlign: 'center' },
  modalAction: { fontSize: 16, color: colors.primary },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: 14,
    backgroundColor: '#fff',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  optionText: { fontSize: 15, color: colors.text },
  segmented: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  segment: { flex: 1, paddingVertical: 9, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.primary },
  segmentText: { fontSize: 13, color: colors.text },
});
