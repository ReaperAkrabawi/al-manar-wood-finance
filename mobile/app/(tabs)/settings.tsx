import React, { useEffect, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, Share, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as FileSystem from 'expo-file-system/legacy';
import * as Haptics from 'expo-haptics';
import * as Sharing from 'expo-sharing';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WorkspaceSwitcherTrigger } from '@/components/WorkspaceSwitcherChip';
import { ColorSwatchPicker } from '@/components/ui/ColorSwatchPicker';
import { Card } from '@/components/ui/Card';
import { HeroGradient } from '@/components/ui/HeroGradient';
import { PrimaryButton } from '@/components/ui/PrimaryButton';
import { SecondaryButton } from '@/components/ui/SecondaryButton';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SettingsDivider, SettingsRow } from '@/components/ui/SettingsRow';
import { useAuth } from '@/context/AuthContext';
import { useSettings } from '@/context/SettingsContext';
import { useFinance } from '@/context/FinanceContext';
import { useWorkspace } from '@/context/WorkspaceContext';
import { useToast } from '@/context/ToastContext';
import { useColors } from '@/hooks/useColors';
import { useTranslation } from '@/hooks/useTranslation';
import { buildFinanceCsv } from '@/services/csvExport';
import {
  authenticate,
  disableBiometricLogin,
  hasStoredCredentials,
  isBiometricHardwareAvailable,
  setBiometricEnabledFlag,
} from '@/services/biometricAuth';
import type { AppLanguage, ThemeMode } from '@/types';
import { formatJoinWorkspaceError } from '@/utils/workspaceErrors';

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const {
    settings, updateSettings, biometricEnabled, refreshBiometricEnabled, unlockBiometric, language,
    resetTheme, themeMode, setThemeMode,
    transactionNotifications, setTransactionNotifications,
  } = useSettings();
  const { signOut, deleteAccount, user, isConfigured } = useAuth();
  const { income, purchases, wages, withdrawals } = useFinance();
  const {
    workspace, role, memberCount, members, userWorkspaces,
    createInvite, joinWorkspace, createWorkspace,
    renameWorkspace, leaveWorkspace, removeMember,
  } = useWorkspace();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const topPad = Platform.OS === 'web' ? insets.top + 67 : insets.top;

  const [goalInput, setGoalInput] = useState(settings.incomeGoal?.toString() ?? '');
  const [thresholdInput, setThresholdInput] = useState(settings.lowBalanceThreshold?.toString() ?? '');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioToggling, setBioToggling] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [createWsName, setCreateWsName] = useState('');
  const [createWsLoading, setCreateWsLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [renameInput, setRenameInput] = useState('');
  const [renameLoading, setRenameLoading] = useState(false);
  const [leaveLoading, setLeaveLoading] = useState(false);

  useEffect(() => {
    setRenameInput(workspace?.name ?? '');
  }, [workspace?.name]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    isBiometricHardwareAvailable().then(setBioAvailable);
  }, []);

  useEffect(() => {
    setGoalInput(settings.incomeGoal?.toString() ?? '');
    setThresholdInput(settings.lowBalanceThreshold?.toString() ?? '');
  }, [settings]);

  async function saveGoal() {
    const val = parseFloat(goalInput);
    if (!isNaN(val) && val > 0) {
      await updateSettings({ incomeGoal: val });
      showToast(t('toasts.goalSaved'));
    } else if (goalInput === '') {
      await updateSettings({ incomeGoal: undefined });
      showToast(t('toasts.goalCleared'));
    }
  }

  async function saveThreshold() {
    const val = parseFloat(thresholdInput);
    if (!isNaN(val) && val >= 0) {
      await updateSettings({ lowBalanceThreshold: val });
      showToast(t('toasts.thresholdSaved'));
    } else if (thresholdInput === '') {
      await updateSettings({ lowBalanceThreshold: undefined });
      showToast(t('toasts.thresholdCleared'));
    }
  }

  async function handleBiometricToggle(enabled: boolean) {
    if (Platform.OS === 'web' || bioToggling) return;
    setBioToggling(true);
    try {
      if (enabled) {
        if (!bioAvailable) {
          showToast(t('biometric.unavailable'), 'error');
          return;
        }
        const ok = await authenticate(t('biometric.unlockReason'));
        if (!ok) return;
        const hasCreds = await hasStoredCredentials();
        if (!hasCreds) {
          showToast(t('biometric.setupRequired'), 'error');
          return;
        }
        await setBiometricEnabledFlag(true);
        await refreshBiometricEnabled();
        unlockBiometric();
        showToast(t('biometric.enabled'));
      } else {
        await disableBiometricLogin();
        await refreshBiometricEnabled();
        showToast(t('biometric.disabled'));
      }
    } finally {
      setBioToggling(false);
    }
  }

  async function setLanguage(language: AppLanguage) {
    if (settings.language === language) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await updateSettings({ language });
    showToast(t('toasts.languageChanged'));
    if (Platform.OS !== 'web') {
      showToast(t('toasts.restartForRtl'), 'info');
    }
  }

  async function handleCreateInvite() {
    setInviteLoading(true);
    try {
      const code = await createInvite();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('workspace.inviteCreated'));
      await Share.share({ message: t('workspace.inviteShareMessage', { code }) });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t('workspace.inviteFailed'), 'error');
    } finally {
      setInviteLoading(false);
    }
  }

  async function handleCopyInviteCode() {
    const code = workspace?.inviteCode ?? (inviteLoading ? null : await createInvite().catch(() => null));
    if (!code) return;
    await Clipboard.setStringAsync(code);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    showToast(t('workspace.codeCopied'));
  }

  async function handleExportCsv() {
    if (exportLoading) return;
    setExportLoading(true);
    try {
      const csv = buildFinanceCsv({ income, purchases, wages, withdrawals }, language);
      const uri = `${FileSystem.cacheDirectory}almanar-export-${Date.now()}.csv`;
      await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
      }
      showToast(t('export.csvSuccess'));
    } catch {
      showToast(t('export.csvFailed'), 'error');
    } finally {
      setExportLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/(auth)/login' as Href);
  }

  async function handleJoinAnother() {
    if (joinCode.trim().length < 6) {
      showToast(t('workspace.invalidCode'), 'error');
      return;
    }
    setJoinLoading(true);
    try {
      await joinWorkspace(joinCode.trim());
      setJoinCode('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('workspace.joined'));
    } catch (err: unknown) {
      showToast(formatJoinWorkspaceError(err, t), 'error');
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleCreateAnotherWorkspace() {
    setCreateWsLoading(true);
    try {
      await createWorkspace(createWsName.trim() || t('workspace.defaultName'));
      setCreateWsName('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('workspace.created'));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : t('workspace.createFailed'), 'error');
    } finally {
      setCreateWsLoading(false);
    }
  }

  function handleDeleteAccount() {
    setDeleteConfirmEmail('');
    setDeletePassword('');
    setDeleteModalOpen(true);
  }

  async function confirmDeleteAccount() {
    if (!user?.email) return;
    if (deleteConfirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      showToast(t('settings.deleteAccountEmailMismatch'), 'error');
      return;
    }
    if (!deletePassword) {
      showToast(t('auth.fillAllFields'), 'error');
      return;
    }
    setDeleteLoading(true);
    try {
      await deleteAccount(deletePassword);
      setDeleteModalOpen(false);
      showToast(t('settings.deleteAccountSuccess'));
      router.replace('/(auth)/login' as Href);
    } catch {
      showToast(t('settings.deleteAccountFailed'), 'error');
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleThemeMode(mode: ThemeMode) {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await setThemeMode(mode);
    } catch {
      showToast(t('settings.themeChangeFailed'), 'error');
    }
  }

  async function handleRenameWorkspace() {
    if (!renameInput.trim()) {
      showToast(t('workspace.renameRequired'), 'error');
      return;
    }
    setRenameLoading(true);
    try {
      await renameWorkspace(renameInput);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(t('workspace.renamed'));
    } catch {
      showToast(t('workspace.renameFailed'), 'error');
    } finally {
      setRenameLoading(false);
    }
  }

  function handleLeaveWorkspace() {
    Alert.alert(t('workspace.leaveTitle'), t('workspace.leaveConfirm'), [
      { text: t('delete.cancel'), style: 'cancel' },
      {
        text: t('workspace.leave'),
        style: 'destructive',
        onPress: async () => {
          setLeaveLoading(true);
          try {
            const needsJoin = await leaveWorkspace();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            showToast(t('workspace.left'));
            if (needsJoin) {
              router.replace('/join-workspace' as Href);
            }
          } catch (err: unknown) {
            const msg = err instanceof Error && err.message === 'SOLE_OWNER'
              ? t('workspace.cannotLeaveSoleOwner')
              : t('workspace.leaveFailed');
            showToast(msg, 'error');
          } finally {
            setLeaveLoading(false);
          }
        },
      },
    ]);
  }

  function handleRemoveMember(memberUid: string, label: string) {
    Alert.alert(t('workspace.removeMemberTitle'), t('workspace.removeMemberConfirm', { name: label }), [
      { text: t('delete.cancel'), style: 'cancel' },
      {
        text: t('workspace.removeMember'),
        style: 'destructive',
        onPress: async () => {
          try {
            await removeMember(memberUid);
            showToast(t('workspace.memberRemoved'));
          } catch {
            showToast(t('workspace.removeMemberFailed'), 'error');
          }
        },
      },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.background }}
        contentContainerStyle={{ paddingBottom: insets.bottom + (Platform.OS === 'web' ? 120 : 100) }}
        showsVerticalScrollIndicator={false}
      >
        <HeroGradient paddingTop={topPad + 8}>
          <Text style={styles.heroTitle}>{t('settings.title')}</Text>
          {isConfigured && workspace?.name ? (
            <Text style={styles.heroSub}>{workspace.name}</Text>
          ) : null}
        </HeroGradient>

        <View style={styles.body}>
        {isConfigured ? (
        <>
        <Card style={styles.section}>
          <SectionHeader title={t('workspace.management')} />
          {role === 'owner' ? (
            <>
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>{t('workspace.rename')}</Text>
              <TextInput
                style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                value={renameInput}
                onChangeText={setRenameInput}
                placeholder={t('workspace.namePlaceholder')}
                placeholderTextColor={colors.mutedForeground}
              />
              <SecondaryButton
                label={t('workspace.saveName')}
                onPress={handleRenameWorkspace}
                disabled={renameLoading}
                icon={<Feather name="edit-2" size={16} color={colors.primary} />}
                style={{ marginTop: 8, opacity: renameLoading ? 0.7 : 1 }}
              />
              <SettingsDivider />
            </>
          ) : (
            <SettingsRow
              icon="briefcase"
              iconBg={colors.incomeLight}
              iconColor={colors.income}
              title={workspace?.name ?? t('workspace.defaultName')}
              subtitle={`${t('workspace.roleMember')} · ${t('workspace.memberCount', { count: memberCount })}`}
            />
          )}
          {userWorkspaces.length > 1 && (
            <WorkspaceSwitcherTrigger>
              {({ open }) => (
                <>
                  <SettingsDivider />
                  <TouchableOpacity onPress={open} activeOpacity={0.8}>
                    <SettingsRow
                      icon="layers"
                      iconBg={colors.secondary}
                      iconColor={colors.primary}
                      title={t('workspace.switch')}
                      subtitle={`${workspace?.name ?? t('workspace.defaultName')} · ${t('workspace.count', { count: userWorkspaces.length })}`}
                      trailing={<Feather name={language === 'ar' ? 'chevron-left' : 'chevron-right'} size={18} color={colors.mutedForeground} />}
                    />
                  </TouchableOpacity>
                </>
              )}
            </WorkspaceSwitcherTrigger>
          )}
          <SettingsDivider />
          <SecondaryButton
            label={t('workspace.leave')}
            onPress={handleLeaveWorkspace}
            disabled={leaveLoading}
            icon={<Feather name="log-out" size={16} color={colors.destructive} />}
            style={{ marginTop: 4, borderColor: colors.destructive + '40', opacity: leaveLoading ? 0.7 : 1 }}
          />
        </Card>

        <Card style={styles.section}>
          <SectionHeader title={t('workspace.joinAnother')} subtitle={t('workspace.joinAnotherSub')} />
          <TextInput
            style={[styles.input, styles.codeInputSmall, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
            value={joinCode}
            onChangeText={v => setJoinCode(v.toUpperCase())}
            placeholder="ABC123"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="characters"
            maxLength={6}
          />
          <PrimaryButton
            label={t('workspace.join')}
            variant="income"
            onPress={handleJoinAnother}
            loading={joinLoading}
            disabled={joinLoading}
            style={{ marginTop: 8 }}
          />
          <SettingsDivider />
          <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>{t('workspace.createAnother')}</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
            value={createWsName}
            onChangeText={setCreateWsName}
            placeholder={t('workspace.namePlaceholder')}
            placeholderTextColor={colors.mutedForeground}
          />
          <SecondaryButton
            label={t('workspace.create')}
            onPress={handleCreateAnotherWorkspace}
            disabled={createWsLoading}
            icon={<Feather name="plus-circle" size={16} color={colors.primary} />}
            style={{ marginTop: 8, opacity: createWsLoading ? 0.7 : 1 }}
          />
        </Card>

        {role === 'owner' && (
        <Card style={styles.section}>
          <SectionHeader title={t('workspace.members')} />
          {workspace?.inviteCode ? (
            <>
              <Text style={[styles.inviteCode, { color: colors.foreground }]}>{workspace.inviteCode}</Text>
              <Text style={[styles.rowSub, { color: colors.mutedForeground, textAlign: 'center' }]}>
                {t('workspace.permanentCode')}
              </Text>
            </>
          ) : null}
          <SecondaryButton
            label={t('workspace.copyCode')}
            onPress={handleCopyInviteCode}
            icon={<Feather name="copy" size={16} color={colors.primary} />}
            style={{ marginTop: 8 }}
          />
          <PrimaryButton
            label={t('workspace.generateInvite')}
            variant="income"
            onPress={handleCreateInvite}
            loading={inviteLoading}
            disabled={inviteLoading}
            style={{ marginTop: 8 }}
          />
          {members.length > 0 && members.map(m => (
            <View key={m.uid} style={styles.memberRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {m.email ?? m.uid.slice(0, 8)}
                </Text>
                <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>
                  {m.role === 'owner' ? t('workspace.roleOwner') : t('workspace.roleMember')}
                </Text>
              </View>
              {role === 'owner' && m.uid !== user?.uid ? (
                <TouchableOpacity
                  onPress={() => handleRemoveMember(m.uid, m.email ?? m.uid.slice(0, 8))}
                  hitSlop={8}
                  style={[styles.removeMemberBtn, { backgroundColor: colors.destructive + '18' }]}
                >
                  <Feather name="user-x" size={16} color={colors.destructive} />
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </Card>
        )}

        <Card style={styles.section}>
          <SectionHeader title={t('settings.account')} />
          <SecondaryButton
            label={t('export.csv')}
            onPress={handleExportCsv}
            disabled={exportLoading}
            icon={<Feather name="download" size={16} color={colors.primary} />}
            style={{ opacity: exportLoading ? 0.7 : 1 }}
          />
          <SecondaryButton
            label={t('auth.signOut')}
            onPress={handleSignOut}
            icon={<Feather name="log-out" size={16} color={colors.destructive} />}
            style={{ marginTop: 8, borderColor: colors.destructive + '40' }}
          />
          <SettingsDivider />
          <SettingsRow
            icon="user-x"
            iconBg={colors.destructive + '18'}
            iconColor={colors.destructive}
            title={t('settings.deleteAccount')}
            subtitle={t('settings.deleteAccountSub')}
          />
          <SecondaryButton
            label={t('settings.deleteAccount')}
            onPress={handleDeleteAccount}
            disabled={deleteLoading}
            icon={<Feather name="trash-2" size={16} color={colors.destructive} />}
            style={{ marginTop: 8, borderColor: colors.destructive + '40', opacity: deleteLoading ? 0.7 : 1 }}
          />
        </Card>
        </>
        ) : null}

        <Card style={styles.section}>
          <SectionHeader title={t('settings.goalsAlerts')} />

          <SettingsRow
            icon="target"
            iconBg={colors.incomeLight}
            iconColor={colors.income}
            title={t('settings.monthlyIncomeGoal')}
            subtitle={t('settings.monthlyIncomeGoalSub')}
            trailing={(
              <TextInput
                style={[styles.inputSmall, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                value={goalInput}
                onChangeText={setGoalInput}
                onBlur={saveGoal}
                keyboardType="numeric"
                placeholder="500"
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="done"
                onSubmitEditing={saveGoal}
              />
            )}
          />

          <SettingsDivider />

          <SettingsRow
            icon="alert-triangle"
            iconBg={colors.destructive + '18'}
            iconColor={colors.destructive}
            title={t('settings.lowBalanceAlert')}
            subtitle={t('settings.lowBalanceAlertSub')}
            trailing={(
              <TextInput
                style={[styles.inputSmall, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
                value={thresholdInput}
                onChangeText={setThresholdInput}
                onBlur={saveThreshold}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                returnKeyType="done"
                onSubmitEditing={saveThreshold}
              />
            )}
          />
        </Card>

        <Card style={styles.section}>
          <SectionHeader title={t('settings.language')} subtitle={t('settings.languageSub')} />
          <View style={styles.optionRow}>
            {(['en', 'ar'] as AppLanguage[]).map(lang => (
              <TouchableOpacity
                key={lang}
                onPress={() => setLanguage(lang)}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: (settings.language ?? 'en') === lang ? colors.primary : colors.secondary,
                    borderColor: (settings.language ?? 'en') === lang ? colors.primary : colors.border,
                  },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[styles.optionBtnText, { color: (settings.language ?? 'en') === lang ? colors.primaryForeground : colors.foreground }]}>
                  {lang === 'en' ? t('settings.english') : t('settings.arabic')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Card>

        <Card style={styles.section}>
          <SectionHeader title={t('settings.appearance')} />
          <Text style={[styles.rowSub, { color: colors.mutedForeground, marginBottom: 12 }]}>
            {t('settings.themeSub')}
          </Text>
          <SegmentedControl
            options={[
              { value: 'light' as ThemeMode, label: t('settings.lightMode') },
              { value: 'dark' as ThemeMode, label: t('settings.darkMode') },
              { value: 'system' as ThemeMode, label: t('settings.systemMode') },
            ]}
            value={themeMode}
            onChange={handleThemeMode}
          />

          <SettingsRow
            icon="droplet"
            iconBg={colors.secondary}
            iconColor={colors.primary}
            title={t('settings.backgroundColor')}
            subtitle={t('settings.backgroundColorSub')}
            style={{ marginTop: 16 }}
          />
          <ColorSwatchPicker />

          <SecondaryButton
            label={t('settings.resetTheme')}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              void resetTheme();
            }}
            style={{ marginTop: 12 }}
            icon={<Feather name="rotate-ccw" size={16} color={colors.foreground} />}
          />
        </Card>

        {Platform.OS !== 'web' && (
        <Card style={styles.section}>
          <SectionHeader title={t('settings.notifications')} />
          <SettingsRow
            icon="bell"
            iconBg={colors.purchasesLight}
            iconColor={colors.purchases}
            title={t('settings.transactionNotifications')}
            subtitle={t('settings.transactionNotificationsSub')}
            trailing={(
              <Switch
                value={transactionNotifications}
                onValueChange={enabled => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  void setTransactionNotifications(enabled);
                }}
                trackColor={{ false: colors.border, true: colors.income + '80' }}
                thumbColor={transactionNotifications ? colors.income : colors.mutedForeground}
              />
            )}
          />
        </Card>
        )}

        {Platform.OS !== 'web' && (
        <Card style={styles.section}>
          <SectionHeader title={t('settings.biometricSecurity')} />
          <SettingsRow
            icon="smartphone"
            iconBg={colors.incomeLight}
            iconColor={colors.income}
            title={biometricEnabled ? t('settings.biometricEnabled') : t('settings.biometricDisabled')}
            subtitle={t('settings.biometricSub')}
            trailing={(
              <Switch
                value={biometricEnabled}
                onValueChange={handleBiometricToggle}
                disabled={bioToggling || !bioAvailable}
                trackColor={{ false: colors.border, true: colors.income + '80' }}
                thumbColor={biometricEnabled ? colors.income : colors.mutedForeground}
              />
            )}
          />
        </Card>
        )}

        <Card style={styles.section}>
          <SectionHeader title={t('settings.about')} />
          <SettingsRow
            icon="box"
            iconBg={colors.secondary}
            iconColor={colors.primary}
            title={t('settings.appName')}
            subtitle={t('settings.appVersion')}
          />
        </Card>
        </View>
      </ScrollView>

      <Modal visible={deleteModalOpen} transparent animationType="fade" onRequestClose={() => setDeleteModalOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>{t('settings.deleteAccountConfirmTitle')}</Text>
            <Text style={[styles.rowSub, { color: colors.mutedForeground }]}>{t('settings.deleteAccountConfirmBody')}</Text>
            <TextInput
              style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
              value={deleteConfirmEmail}
              onChangeText={setDeleteConfirmEmail}
              placeholder={t('auth.email')}
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.secondary }]}
              value={deletePassword}
              onChangeText={setDeletePassword}
              placeholder={t('settings.deleteAccountPassword')}
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry
              autoCapitalize="none"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={() => setDeleteModalOpen(false)}
                style={[styles.secondaryBtn, { borderColor: colors.border, flex: 1 }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.foreground }]}>{t('delete.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDeleteAccount}
                disabled={deleteLoading}
                style={[styles.dangerBtn, { borderColor: colors.destructive + '40', flex: 1, opacity: deleteLoading ? 0.7 : 1 }]}
              >
                <Text style={[styles.dangerBtnText, { color: colors.destructive }]}>{t('settings.deleteAccount')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
  },
  heroTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    color: 'rgba(255,255,255,0.75)',
    marginTop: 4,
  },
  section: {
    gap: 12,
    marginBottom: 0,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: { flex: 1 },
  rowTitle: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  rowSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 1,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  optionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  optionBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  inputWrap: { width: 80 },
  inputSmall: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    textAlign: 'right',
  },
  divider: { height: 1 },
  fieldLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  primaryBtn: {
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  dangerBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  appLogo: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  appVersion: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  inviteCode: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 6,
    textAlign: 'center',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    gap: 8,
  },
  removeMemberBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workspaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  activeBadge: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  codeInputSmall: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 4,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
