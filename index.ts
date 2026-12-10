import { I18nManager } from 'react-native';
import { registerRootComponent } from 'expo';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { handleRemoteMessage } from './src/messaging';
import App from './App';

// הממשק בנוי ידנית מימין לשמאל, אז מונעים היפוך אוטומטי כפול
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);

// חייב להירשם לפני שהאפליקציה עולה – רץ גם כשהאפליקציה סגורה
setBackgroundMessageHandler(getMessaging(), async (msg) => {
  await handleRemoteMessage(msg);
});

registerRootComponent(App);
