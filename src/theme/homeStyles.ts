import { StyleSheet } from 'react-native';

// HOME SCREEN (INDEX) - Tüm stil tanımlamaları
export function createHomeStyles(colors: any) {
  return StyleSheet.create({
    // Hero Section - Başlık alanı
    hero: {
      backgroundColor: colors.hero,
      borderRadius: 24,
      padding: 20,
      gap: 6,
    },
    heroEyebrow: {
      color: colors.heroMuted,
      fontSize: 12,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 1,
    },
    heroTitle: {
      color: colors.heroText,
      fontSize: 28,
      fontWeight: '900',
    },
    heroSubtitle: {
      color: colors.heroMuted,
      fontSize: 14,
      lineHeight: 20,
    },

    // Split Row Layout - İki kolon layout
    splitRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 12,
      marginBottom: 12,
    },
    splitCard: {
      flexGrow: 1,
      flexBasis: '48%',
      minWidth: '48%',
    },

        // Günlük özet - sade tablo görünümü
    summarySimpleTable: {
    gap: 10,
    paddingTop: 2,
    },
    summarySimpleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
    marginBottom: 2,
    },
    summarySimpleHeaderText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    },
    summarySimpleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    },
    summarySimpleLabelCol: {
    flex: 1.1,
    },
    summarySimpleValueCol: {
    flex: 1,
    textAlign: 'center',
    },
    summarySimpleStatusCol: {
    flex: 1.2,
    textAlign: 'right',
    },
    summarySimpleLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    },
    summarySimpleValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    },
    summarySimpleStatus: {
    fontSize: 13,
    fontWeight: '800',
    },
    summaryMissingText: {
    color: colors.warning,
    },
    summaryExcessText: {
    color: colors.danger ?? '#EF4444',
    },
    summaryGoodText: {
    color: colors.success,
    },


    // Success Card - Başarı mesajları
    successCard: {
      borderRadius: 16,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
    },
    successTitle: {
      color: '#fff',
      fontSize: 16,
      fontWeight: '900',
      marginBottom: 4,
    },
    successSubtitle: {
      color: '#f0f8f0',
      fontSize: 13,
      marginBottom: 6,
    },
    successWarning: {
      color: '#e8f8e8',
      fontSize: 12,
      fontWeight: '700',
    },
    successText: {
      color: '#e8f8e8',
      fontSize: 12,
    },

    // Warning Card - Uyarı mesajları
    warningCard: {
      borderRadius: 16,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
    },
    warningTitle: {
      fontSize: 15,
      fontWeight: '900',
      marginBottom: 4,
    },
    warningSubtitle: {
      fontSize: 12,
      marginBottom: 6,
    },
    warningText: {
      fontSize: 12,
      fontWeight: '700',
    },

    // Progress Bar - Kalori ilerleme çubuğu
    progressContainer: {
      alignItems: 'center',
      paddingVertical: 8,
    },
    progressBarContainer: {
      flexDirection: 'row',
      height: 32,
      width: '100%',
      backgroundColor: '#FFFFFF',
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 2,
      borderColor: colors.cardBorder,
    },
    progressBarFill: {
      height: '100%',
    },
    progressBarOverFill: {
      height: '100%',
    },
    progressMarker: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 1,
      backgroundColor: colors.cardBorder,
      zIndex: 1,
    },
    progressText: {
      fontSize: 16,
      fontWeight: '800',
      textAlign: 'center',
      marginTop: 12,
    },

    // Weekly Progress - Haftalık ilerleme grafikleri
    weeklyContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    },
    weeklyDay: {
    alignItems: 'center',
    flex: 1,
    },
    weeklyBarContainer: {
    width: 20,
    height: 80,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.cardBorder,
    justifyContent: 'flex-end',
    marginBottom: 4,
    },
    weeklyBarFill: {
    width: '100%',
    },
    weeklyBarGreen: {
    backgroundColor: colors.success,
    },
    weeklyBarOrange: {
    backgroundColor: colors.warning,
    },
    weeklyBarRed: {
    backgroundColor: colors.danger ?? '#d32f2f',
    },
    weeklyDayLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    },
    weeklyDayValue: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 2,
    },
    weeklySummaryText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    },

    // Complete Card - AI öğün tamamlama kartı
    completeCard: {
      backgroundColor: colors.card,
      borderRadius: 22,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 14,
    },
    completeHeader: {
      gap: 4,
    },
    completeEyebrow: {
      color: colors.tabActive,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1,
    },
    completeTitle: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '900',
    },
    completeSubtitle: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    completeStatsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    completeStatBox: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 4,
    },
    completeStatValue: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '900',
    },
    completeStatLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    completeButton: {
      backgroundColor: colors.chipActiveBg,
      borderRadius: 16,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    completeButtonText: {
      color: colors.chipActiveText,
      fontSize: 15,
      fontWeight: '900',
    },
  });
}
