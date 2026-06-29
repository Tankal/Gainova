import { StyleSheet } from 'react-native';
import { useAppTheme } from './AppThemeProvider';

/**
 * 🍽️ Öğünler listesi ekranı stil tanımlamaları
 * meals.tsx sayfasında kullanılan tüm StyleSheet kodları merkezi olarak burada tanımlanmıştır
 */
export function createMealsStyles(colors: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    // 📭 Boş state metni
    emptyText: {
      color: colors.textMuted,
      fontSize: 15,
    },

    // 📅 Gün başlığı ana text
    dayHeaderText: {
      flex: 1,
    },

    // 📝 Gün alt metni (tarih bilgisi)
    daySub: {
      color: colors.textMuted,
      fontSize: 14,
      marginTop: 4,
    },

    // 📊 Gün makro toplam metni
    dayMeta: {
      color: colors.textMuted,
      fontSize: 13,
      marginTop: 4,
    },

    // 🍽️ Öğün kartı
    mealCard: {
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
    },

    // 🎯 Öğün kartı başlığı (tıklanabilir bölüm)
    mealHeader: {
      padding: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    // 📌 Öğün adı
    mealTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
    },

    // 📊 Öğün makro bilgisi (protein, karb, yağ ...)
    mealMeta: {
      color: colors.textMuted,
      fontSize: 13,
      marginTop: 4,
      lineHeight: 18,
    },

    // 📋 Öğün detayları bölümü (açılır)
    mealDetails: {
      paddingHorizontal: 14,
      paddingBottom: 14,
      gap: 10,
    },

    // 👁️ Makro detay satırı (Kalori: 500, Protein: 30g vb.)
    detailRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },

    // 📝 Detay satırı label'ı (Kalori, Protein vs.)
    detailLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },

    // 📊 Detay satırı değeri (500, 30g vs.)
    detailValue: {
      flex: 1,
      textAlign: 'right',
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },

    // 📝 Öğün notu (açılmış detaylar içinde)
    mealNote: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
    },

    // 🖼️ Öğün fotoğrafı
    mealImage: {
      width: '100%',
      height: 190,
      borderRadius: 14,
    },
  });
}
