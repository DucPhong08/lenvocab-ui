import { Text, View } from 'react-native';
import { ChoiceChip } from '@/components/Chrome';
import { useStyles } from '../styles/styles';

/** Một hàng lựa chọn, như giọng và tốc độ đọc. `onChange` chỉ chạy khi chọn giá trị khác. */
export function PreferenceChoices<T extends string | number>({
  label,
  hint,
  values,
  selected,
  format = String, // cách hiện giá trị, ví dụ 1 thành "1x"
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  values: T[];
  selected: T;
  format?: (val: T) => string;
  disabled: boolean;
  onChange: (val: T) => void;
}) {
  const { styles } = useStyles();
  return (
    <View style={styles.menuItem}>
      <View style={styles.fill}>
        <Text style={styles.menuText}>{label}</Text>
        {!!hint && <Text style={styles.menuHint}>{hint}</Text>}
        <View style={styles.speedOptions}>
          {values.map(val => (
            <ChoiceChip
              key={val}
              label={format(val)}
              description={`${label}: ${format(val)}`}
              selected={selected === val}
              disabled={disabled}
              onPress={() => selected !== val && onChange(val)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
