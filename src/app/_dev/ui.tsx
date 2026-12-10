// Remove this route before the production build (Step 27.x).
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, type ButtonVariant } from '@/components/ui/Button';
import { t } from '@/lib/i18n';
import { theme } from '@/lib/theme';

const variants: ButtonVariant[] = ['primary', 'secondary', 'ghost'];
const states = [
  { key: 'dev.ui.state.default', disabled: false, loading: false },
  { key: 'dev.ui.state.disabled', disabled: true, loading: false },
  { key: 'dev.ui.state.loading', disabled: false, loading: true },
] as const;

export default function ButtonShowcaseScreen() {
  if (!__DEV__) return null;

  return (
    <ScrollView contentContainerStyle={styles.container} style={styles.screen}>
      <Text style={styles.heading}>{t('dev.ui.title')}</Text>
      {variants.map((variant) => (
        <View key={variant} style={styles.section}>
          <Text style={styles.sectionTitle}>{t(`dev.ui.variant.${variant}`)}</Text>
          {states.map((state) => (
            <Button
              key={state.key}
              title={t(state.key)}
              variant={variant}
              disabled={state.disabled}
              loading={state.loading}
              onPress={() => {}}
            />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  container: {
    padding: theme.spacing[4],
    gap: theme.spacing[4],
  },
  heading: {
    color: theme.colors.textPrimary,
    fontFamily: theme.fonts.arabic.bold,
    fontSize: theme.spacing[4],
  },
  section: {
    gap: theme.spacing[3],
  },
  sectionTitle: {
    color: theme.colors.textSecondary,
    fontFamily: theme.fonts.arabic.bold,
    fontSize: theme.spacing[3],
  },
});
