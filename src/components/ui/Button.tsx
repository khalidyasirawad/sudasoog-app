import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { PressableProps } from 'react-native';

import { theme } from '@/lib/theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export type ButtonProps = {
  title: string;
  onPress: NonNullable<PressableProps['onPress']>;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
};

const variantStyles = {
  primary: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent,
  },
  secondary: {
    backgroundColor: 'transparent',
    borderColor: theme.colors.accent,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
} satisfies Record<ButtonVariant, { backgroundColor: string; borderColor: string }>;

const variantTextColors: Record<ButtonVariant, string> = {
  primary: theme.colors.bg,
  secondary: theme.colors.accent,
  ghost: theme.colors.textPrimary,
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
}: ButtonProps) {
  const unavailable = disabled || loading;
  const textColor = variantTextColors[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: unavailable, busy: loading }}
      disabled={unavailable}
      onPress={onPress}
      style={[
        styles.button,
        variantStyles[variant],
        disabled && styles.disabled,
      ]}>
      <View style={styles.content}>
        {loading && <ActivityIndicator color={textColor} size="small" />}
        <Text style={[styles.title, { color: textColor }]}>{title}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: theme.minTouch,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing[3],
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing[2],
  },
  title: {
    fontFamily: theme.fonts.arabic.bold,
    fontSize: theme.spacing[3],
  },
  disabled: {
    opacity: 0.4,
  },
});
