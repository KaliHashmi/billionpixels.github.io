import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Image, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ColorValue } from 'react-native';
import { useT } from '../../i18n';
import { PageWidth } from '../../ui/components';
import { colors } from '../../ui/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// The open tab is marked by a white shape behind its icon, not by colour alone: pale blue and white are hard to tell apart.
const tab = (title: string, icon: IconName) => ({
  title,
  tabBarIcon: ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <View style={{ width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? '#fff' : 'transparent' }}>
      <Ionicons name={icon} size={22} color={focused ? colors.primary : (color as string)} />
    </View>
  ),
});

export default function TabsLayout() {
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The bars at the top and bottom keep their size, as on the iPhone; everything between them grows with the text setting.
  // Room for the icon plus a full line of text: Arabic letters reach lower than Latin ones and were clipped.
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 6 : 8);
  return (
    <Tabs
      screenLayout={({ children }) => <PageWidth>{children}</PageWidth>}
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        headerTitleAllowFontScaling: false,
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: colors.onPrimary,
        tabBarStyle: { height: 60 + bottom, paddingTop: 2, paddingBottom: bottom, backgroundColor: colors.primary, borderTopWidth: 0 },
        tabBarIconStyle: { width: 52, height: 28 },
        // A fifth of the screen must hold "Accounting" in the widest phone font too: a 33rd of the width does, 320 points and up.
        // The bar's own 5 points at each side are given back to the word; on a tablet the word stands beside its icon and keeps its own margin.
        tabBarLabelStyle: { ...(width < 600 && { marginHorizontal: -5, maxWidth: '120%' as const }), fontSize: Math.min(11, width / 33), lineHeight: 16, fontWeight: '600', marginTop: 2 },
        // Like the iPhone's own tab bars, the labels keep their size when the phone's text is made larger; larger
        // labels were cut or clipped in five tabs. The screens above still grow with the text setting.
        tabBarAllowFontScaling: false,
        sceneStyle: { backgroundColor: colors.bg },
        headerRight: () => (
          <Pressable accessibilityLabel={t('My Account')} hitSlop={10} onPress={() => router.push('/account')} style={{ paddingHorizontal: 16 }}>
            <Ionicons name="person-circle-outline" size={26} color="#fff" />
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{
          ...tab(t('Dashboard'), 'speedometer-outline'),
          headerTitle: () => <Image source={require('../../../assets/header-logo.png')} accessibilityLabel={t('Hisab')} style={{ width: 64, height: 32 }} resizeMode="contain" />,
        }} />
      <Tabs.Screen name="customers" options={tab(t('Customers'), 'people-outline')} />
      <Tabs.Screen name="vendors" options={tab(t('Vendors'), 'cart-outline')} />
      <Tabs.Screen name="accounting" options={tab(t('Accounting'), 'calculator-outline')} />
      <Tabs.Screen name="reports" options={tab(t('Reporting'), 'bar-chart-outline')} />
    </Tabs>
  );
}
