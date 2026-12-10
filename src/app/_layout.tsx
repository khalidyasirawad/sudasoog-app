import { useFonts } from 'expo-font';
import { DarkTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { LocaleProvider } from '@/i18n/locale-context';
import { initializeRTL } from '@/lib/i18n';
import { theme } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [theme.fonts.latin.regular]: require('../../assets/fonts/Montserrat-Regular.ttf'),
    [theme.fonts.latin.bold]: require('../../assets/fonts/Montserrat-Bold.ttf'),
    [theme.fonts.arabic.regular]: require('../../assets/fonts/Cairo-Regular.ttf'),
    [theme.fonts.arabic.bold]: require('../../assets/fonts/Cairo-Bold.ttf'),
  });

  useEffect(() => {
    void initializeRTL();
  }, []);

  useEffect(() => {
    if (!fontsLoaded && !fontError) {
      return;
    }

    if (fontError) {
      console.error('Failed to load custom fonts; continuing with system fonts.', fontError);
    }

    void SplashScreen.hideAsync();
  }, [fontError, fontsLoaded]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <LocaleProvider>
      <ThemeProvider value={DarkTheme}>
        <AnimatedSplashOverlay />
        <AppTabs />
      </ThemeProvider>
    </LocaleProvider>
  );
}
