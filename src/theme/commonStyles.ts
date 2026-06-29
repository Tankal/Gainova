import { StyleSheet } from 'react-native';
import { lightColors } from './colors';

type AppColors = typeof lightColors;

export function createCommonStyles(colors: AppColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      paddingHorizontal: 16,
      paddingTop: 10,
      gap: 14,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 10,
    },
    collapsibleCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      overflow: 'hidden',
      marginBottom: 12,
    },
    collapsibleHeader: {
      padding: 16,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    collapsibleTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },
    collapsibleContent: {
      paddingHorizontal: 12,
      paddingBottom: 12,
      gap: 10,
    },
    cardTitle: {
      fontSize: 18,
      fontWeight: '900',
      color: colors.text,
    },
    cardSubtext: {
      color: colors.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    label: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 2,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      backgroundColor: colors.inputBg,
      color: colors.text,
      padding: 12,
      borderRadius: 14,
      minHeight: 48,
    },
    noteInput: {
      minHeight: 90,
      textAlignVertical: 'top',
    },
    helperText: {
      color: colors.textSoft,
      fontSize: 13,
      lineHeight: 18,
    },
    formSection: {
      gap: 14,
    },
    row: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'center',
    },
    formRow: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'flex-start',
    },
    fieldBlock: {
      flex: 1,
      gap: 6,
    },
    buttonRow: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'center',
      marginTop: 4,
    },
    inlineOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    infoField: {
      borderWidth: 1,
      borderColor: colors.cardBorder,
      backgroundColor: colors.background,
      color: colors.text,
      paddingHorizontal: 12,
      paddingVertical: 13,
      borderRadius: 14,
      minHeight: 48,
      justifyContent: 'center',
    },
    wrapRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    flexOne: {
      flex: 1,
    },
    buttonWrap: {
      marginTop: 6,
    },
    emptyText: {
      color: colors.textMuted,
      fontSize: 14,
    },

    // 🍽️ Öğün öğesi kartı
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
    position: 'relative',
  },
  progressBarFill: {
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
  
  });
}
