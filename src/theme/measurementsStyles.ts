import { StyleSheet } from 'react-native';
import { useAppTheme } from './AppThemeProvider';

// 📊 Ölçüm ekranı için tüm stil tanımlamaları
export function createMeasurementsStyles(colors: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    // 📈 Özet satırı (son ölçümleri gösteren üst kısım)
    statsRow: {
      flexDirection: 'row',
      gap: 10,
    },

    // 🔲 Özet grid düzeni (2 sütunlu auto-wrap grid)
    summaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },

    // 📦 Özet kutusu (kilo, göğüs, bel, omuz gibi ana ölçümler)
    summaryBox: {
      width: '48%',
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 4,
    },

    // 🏷️ Özet etiket (ölçüm adı: "Kilo", "Göğüs", vb)
    summaryLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },

    // 💪 Özet değer (örn: "82.5 kg")
    summaryValue: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '900',
    },

    // 🔄 Karşılaştırma satırı (bugün vs dün)
    compareRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 10,
    },

    // ⬅️ Karşılaştırma sol tarafı (başlık + değerler)
    compareLeft: {
      flex: 1,
      gap: 3,
    },

    // 🏷️ Karşılaştırma başlığı
    compareLabel: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
    },

    // 📊 Karşılaştırma değerleri (bugün vs dün)
    compareValues: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },

    // 🎯 Fark gösterici badge'i (yeşil/kırmızı/gri container)
    diffBadge: {
      minWidth: 64,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 999,
    },

    // ✅ Pozitif fark (iyiye giden - yeşil)
    diffPositive: {
      backgroundColor: colors.tabActive + '22',
    },

    // ❌ Negatif fark (kötüye giden - kırmızı)
    diffNegative: {
      backgroundColor: '#ef444422',
    },

    // ➖ Nötr fark (değişmemiş - gri)
    diffNeutral: {
      backgroundColor: colors.textMuted + '22',
    },

    // 🔢 Badge'deki fark metni
    diffBadgeText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '900',
    },

    // 📊 Hesaplanan ölçümler grid'i (BMI, Vücut yağ %, vb)
    calculationGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },

    // 📦 Hesaplama kutusu (BMI, vücut yağ yüzdesi, vb)
    calculationBox: {
      width: '48%',
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 5,
    },

    // 🏷️ Hesaplama etiket (örn: "BMI")
    calculationLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },

    // 💯 Hesaplama değeri (örn: "23.5")
    calculationValue: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },

    // 💡 Hesaplama ipucu (ne demek olduğu açıklaması)
    calculationHint: {
      color: colors.textMuted,
      fontSize: 12,
      lineHeight: 17,
    },
    trendMetricWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    trendMetricChip: {
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.background,
    },
    trendMetricChipActive: {
      backgroundColor: colors.card,
      borderColor: colors.text,
    },
    trendMetricChipText: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    trendMetricChipTextActive: {
      color: colors.text,
    },
    trendEmptyText: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },

    // � Geçmiş ölçümler başlığı
    pastMeasurementsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 14,
      paddingHorizontal: 16,
    },

    // �🔘 Form açılır/kapanır butonu
    formToggleButton: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 18,
      padding: 14,
      gap: 6,
    },

    // 📋 Form toggle başlığı ("YENİ ÖLÇÜM EKLE")
    formToggleTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '900',
    },

    // 💬 Form toggle açıklaması
    formToggleText: {
      color: colors.textMuted,
      fontSize: 13,
    },

    // 📝 Form wrapper (tüm input alanlarını sarmalayan container)
    formWrap: {
      marginTop: 6,
    },
    formContent: {
      gap: 14,
      paddingBottom: 4,
    },

    // 📋 Form row (input grupları için satır, row'lar arasında boşluk için)
    formRow: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'flex-start',
    },

    // 🎴 Her bir ölçüm öğesinin kartı (geçmiş ölçümler listesinde)
    itemCard: {
      backgroundColor: colors.background,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
      marginBottom: 12,
    },

    // 📅 Ölçüm öğesi başlığı (tarih bilgisi)
    itemTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '900',
    },

    // 📝 Ölçüm öğesi metin (değerler, açıklamalar)
    itemText: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    itemHeaderContent: {
      flex: 1,
      gap: 6,
    },
    itemHeaderTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    itemMetricGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 4,
    },
    itemMetricCard: {
      width: '31%',
      minWidth: 0,
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      paddingVertical: 8,
      paddingHorizontal: 8,
      gap: 3,
    },
    itemMetricLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    itemMetricValue: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },
    itemDetailsSection: {
      gap: 6,
    },
    itemExpandedContent: {
      marginHorizontal: 4,
      marginTop: -14,
      paddingTop: 0,
    },

    // 📊 Ölçüm öğesi metrik metni (karşılaştırma farkları)
    itemMetricText: {
      color: colors.text,
      fontSize: 12,
      lineHeight: 17,
      fontWeight: '700',
    },

    // 📌 Ölçüm öğesi notu (kullanıcı tarafından eklenen açıklama)
    itemNote: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 18,
    },
    itemNoteCard: {
      backgroundColor: colors.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: 12,
    },
  });
}
