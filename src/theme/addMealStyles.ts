import { StyleSheet } from 'react-native';
import { useAppTheme } from './AppThemeProvider';

/**
 * 🍽️ Öğün ekleme ekranı stil tanımlamaları
 * Add-meal.tsx sayfasında kullanılan tüm StyleSheet kodları merkezi olarak burada tanımlanmıştır
 */
export function createAddMealStyles(colors: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    // 📊 Günlük özet üst satırı (Kalan Kalori, Kalan Protein)
    summaryRow: {
      flexDirection: 'row',
      gap: 12,
    },

    // 🖼️ Fotoğraf bölümü stili
    image: {
      width: '100%',
      height: 280,
      borderRadius: 18,
    },

    // 📝 Kart metni stili (açıklayıcı yazılar)
    cardText: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
    },

    // 📌 Yardımcı metin stili (formlar, ipuçları)
    helperText: {
      color: colors.textMuted,
      fontSize: 12,
      lineHeight: 17,
      marginTop: -2,
    },

    // ☑️ Checkbox kapsayıcı stili
    checkboxContainer: {
      width: 56,
    },

    // 🍽️ Öğün listesi kapsayıcı
    mealList: {
      gap: 8,
      marginTop: 12,
    },

    // 📋 Form row (input grupları için satır, row'lar arasında boşluk için)
    formRow: {
      flexDirection: 'row',
      gap: 12,
    },
    formStack: {
      gap: 14,
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      marginTop: 4,
    },

    // 📌 Bugünün öğün öğesi stili
    mealItemToday: {
      padding: 8,
      backgroundColor: colors.card,
      borderRadius: 6,
      borderLeftWidth: 3,
      borderLeftColor: colors.text,
    },

    // 📝 Öğün öğesi metni
    mealItemText: {
      color: colors.text,
      fontSize: 13,
    },

    // 💾 Kaydedilmiş öğün kartı
    savedMealCardItem: {
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
      padding: 12,
      gap: 8,
    },

    // 📌 Kaydedilmiş öğün başlığı
    savedMealCardTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },

    // 📊 Kaydedilmiş öğün meta bilgisi (makro değenleri)
    savedMealCardMeta: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },

    // 🕐 Son eklenen öğün kartı
    recentMealCardItem: {
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
      padding: 12,
      gap: 8,
    },

    // 📌 Son eklenen öğün başlığı
    recentMealCardTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },

    // 📊 Son eklenen öğün meta bilgisi
    recentMealCardMeta: {
      color: colors.textMuted,
      fontSize: 12,
    },
  });
}
