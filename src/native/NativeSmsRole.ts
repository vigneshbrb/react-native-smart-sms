import type {TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

export interface Spec extends TurboModule {
  isDefaultSmsApp(): boolean;
  /** Shows the system "default SMS app" role prompt. Resolves true when granted. */
  requestDefaultSmsApp(): Promise<boolean>;
  openDefaultAppsSettings(): void;
  openAppNotificationSettings(): void;
  openAppSettings(): void;
  isAutofillEnabled(): boolean;
  openAutofillSettings(): void;
  notificationsEnabled(): boolean;
  /** Resolved Material You palette, e.g. {system_accent1_600: '#3F5F90'}. Empty below Android 12. */
  getSystemColors(): Object;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NativeSmsRole');
