import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { I18nManager } from 'react-native';

import arabic from './ar.json';

const translations: Record<string, string> = arabic;
const rtlReloadFlag = '@sudasoog/rtl-reload-requested';
let rtlInitialization: Promise<void> | undefined;

export function t(key: string): string {
  const translation = translations[key];
  if (translation !== undefined) {
    return translation;
  }

  if (__DEV__) {
    console.warn(`Missing Arabic translation: ${key}`);
  }

  return key;
}

async function initializeRTLOnce(): Promise<void> {
  const wasRTL = I18nManager.isRTL;
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);

  const reloadWasRequested = (await AsyncStorage.getItem(rtlReloadFlag)) === 'true';
  if (wasRTL || reloadWasRequested) {
    return;
  }

  await AsyncStorage.setItem(rtlReloadFlag, 'true');
  await Updates.reloadAsync();
}

export function initializeRTL(): Promise<void> {
  rtlInitialization ??= initializeRTLOnce();
  return rtlInitialization;
}
