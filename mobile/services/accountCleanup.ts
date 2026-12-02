import AsyncStorage from '@react-native-async-storage/async-storage';

import { disableBiometricLogin } from '@/services/biometricAuth';

const LOCAL_KEYS = [
  'almanar_income',
  'almanar_purchases',
  'almanar_wages',
  'almanar_withdrawals',
  'almanar_templates',
  'almanar_settings',
  'almanar_bio_enabled',
  'almanar_pin_migrated',
  'almanar_pin',
];

export async function clearLocalAccountData(): Promise<void> {
  await disableBiometricLogin();
  await AsyncStorage.multiRemove(LOCAL_KEYS);
}
