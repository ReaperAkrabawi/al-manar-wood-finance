import { Feather } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { resolvePhotoUri } from '@/utils/photoUri';

interface FormPhotoCardProps {
  photo?: string;
  onCamera: () => void;
  onGallery: () => void;
  onRemove?: () => void;
}

export function FormPhotoCard({ photo, onCamera, onGallery, onRemove }: FormPhotoCardProps) {
  const colors = useColors();
  const { t } = useTranslation();

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text style={[styles.title, { color: colors.foreground }]}>{t('common.photo')}</Text>
      {photo ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri: resolvePhotoUri(photo)! }} style={styles.preview} />
          {onRemove && (
            <TouchableOpacity onPress={onRemove} style={styles.removeBtn}>
              <Feather name="x" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      ) : null}
      <View style={styles.btnRow}>
        <TouchableOpacity
          onPress={onCamera}
          style={[styles.btn, { backgroundColor: colors.secondary }]}
          activeOpacity={0.8}
        >
          <Feather name="camera" size={18} color={colors.primary} />
          <Text style={[styles.btnText, { color: colors.foreground }]}>{t('common.camera')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={onGallery}
          style={[styles.btn, { backgroundColor: colors.secondary }]}
          activeOpacity={0.8}
        >
          <Feather name="image" size={18} color={colors.primary} />
          <Text style={[styles.btnText, { color: colors.foreground }]}>{t('common.gallery')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    width: '100%',
    borderRadius: 24,
    padding: 16,
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 12,
  },
  previewWrap: {
    marginBottom: 12,
    alignItems: 'center',
  },
  preview: {
    width: '100%',
    height: 160,
    borderRadius: 16,
  },
  removeBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 16,
  },
  btnText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
