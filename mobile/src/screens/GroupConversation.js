import React, { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, TextInput, Pressable, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert, Modal, Image, FlatList } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import Video from 'react-native-video';
import { ArrowLeft, MoreHorizontal, Users, Send, Plus } from 'lucide-react-native';
import { api } from '../api';
import Avatar from '../components/Avatar';
import { useAppStore } from '../store';
import { colors } from '../theme';
import { mediaUrl } from '../config';
import { logError } from '../lib/toast';

function clock(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function labelOf(kind) {
  if (kind === 'photo') return 'Photo';
  if (kind === 'video') return 'Video';
  if (kind === 'audio') return 'Audio';
  return 'File';
}

// The small copy of a message that a reply quotes
function quoteOf(m) {
  return m ? { id: m.id, senderId: m.senderId, body: m.body || '', mediaKind: m.mediaKind || null, mediaUrl: m.mediaUrl || null } : null;
}

const VIEW_CHOICES = [
  { value: 0, label: 'Unlimited views' },
  { value: 1, label: 'View once' },
  { value: 2, label: 'View twice' },
];

export default function GroupConversation() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { groupId } = useRoute().params;
  const me = useAppStore((state) => state.user);
  const [group, setGroup] = useState(null);
  const [messages, setMessages] = useState(null);
  const [body, setBody] = useState('');
  const [muted, setMuted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuFor, setMenuFor] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [photoPick, setPhotoPick] = useState(null);
  const [preview, setPreview] = useState(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');
  const [addRecents, setAddRecents] = useState([]);
  const [addPeople, setAddPeople] = useState([]);
  const [addSelected, setAddSelected] = useState([]);
  const [adding, setAdding] = useState(false);
  // Candidates for "Add people": people I follow or follow me, or search results, minus current members
  useEffect(() => {
    if (!addOpen) return undefined;
    const memberIds = new Set((group?.members || []).map((m) => String(m.id)));
    const keep = (rows) => rows.filter((p) => String(p.id) !== String(me?.id) && !memberIds.has(String(p.id)));
    const q = addQuery.trim();
    if (!q) { setAddPeople(keep(addRecents)); return undefined; }
    let alive = true;
    const timer = setTimeout(() => {
      api(`/v1/search?q=${encodeURIComponent(q)}&type=people`)
        .then((data) => { if (alive) setAddPeople(keep(data.people || [])); })
        .catch(() => { if (alive) setAddPeople([]); });
    }, 250);
    return () => { alive = false; clearTimeout(timer); };
  }, [addOpen, addQuery, addRecents, group, me?.id]);
  const scrollRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [data, list] = await Promise.all([
          api('/v1/messages/groups/' + groupId),
          api('/v1/messages/groups'),
        ]);
        if (!alive) return;
        setGroup(data.group);
        setMessages(data.items || []);
        const current = (list.items || []).find((item) => String(item.id) === String(groupId));
        setMuted(Boolean(current?.muted));
        setError('');
      } catch (e) {
        if (alive) setError(e.message || 'Could not load this group');
      }
    };
    load();
    const timer = setInterval(load, 3500);
    return () => { alive = false; clearInterval(timer); };
  }, [groupId]);

  function scrollToEnd() {
    requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
  }

  async function sendText() {
    const value = body.trim();
    if (!value || sending) return;
    const quoted = replyTo;
    setSending(true);
    setError('');
    try {
      const result = await api('/v1/messages/groups/' + groupId + '/messages', { method: 'POST', body: { body: value, replyToId: quoted?.id || undefined } });
      setMessages((current) => [...(current || []), { ...result.message, replyTo: quoteOf(quoted) }]);
      setBody('');
      setReplyTo(null);
      scrollToEnd();
    } catch (e) {
      setError(e.message || 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  // Photo or video from the phone, with the same caption, reply and view limit as the web app
  async function uploadMedia(asset, viewLimit) {
    const video = String(asset.type || '').startsWith('video');
    const caption = body.trim();
    const quoted = replyTo;
    setSending(true);
    setError('');
    try {
      const form = new FormData();
      form.append('media', { uri: asset.uri, name: asset.fileName || `media-${Date.now()}.${video ? 'mp4' : 'jpg'}`, type: asset.type || (video ? 'video/mp4' : 'image/jpeg') });
      if (caption) form.append('body', caption);
      if (quoted) form.append('replyToId', quoted.id);
      if (!video && viewLimit) form.append('viewLimit', String(viewLimit));
      const result = await api('/v1/messages/groups/' + groupId + '/media', { method: 'POST', body: form });
      setMessages((current) => [...(current || []), { ...result.message, replyTo: quoteOf(quoted) }]);
      setBody('');
      setReplyTo(null);
      scrollToEnd();
    } catch (e) {
      setError(e.message || 'Could not send');
    } finally {
      setSending(false);
    }
  }

  async function pickAndSend() {
    const result = await launchImageLibrary({ mediaType: 'mixed', selectionLimit: 1 }).catch((e) => { logError(e); return null; });
    const asset = result?.assets?.[0];
    if (!asset?.uri) return;
    if (String(asset.type || '').startsWith('video')) return uploadMedia(asset, 0);
    setPhotoPick(asset);
  }

  // Opening a view-limited photo counts this member's view, then shows it
  async function openLimitedPhoto(item) {
    try {
      const data = await api('/v1/messages/groups/' + groupId + '/messages/' + item.id + '/view', { method: 'POST', body: {} });
      setMessages((current) => (current || []).map((row) => (String(row.id) === String(item.id) ? { ...row, viewedByMe: data.viewedByMe } : row)));
      setPreview(mediaUrl(item.mediaUrl));
    } catch (e) {
      Alert.alert('Photo', e.message || 'Could not open this photo.');
    }
  }

  async function toggleMute() {
    try {
      const result = await api('/v1/messages/groups/' + groupId + '/mute', { method: 'PUT', body: { enabled: !muted } });
      setMuted(Boolean(result.muted));
    } catch (e) { Alert.alert('iTribe', e.message || 'Could not update mute setting'); }
  }

  function leaveGroup() {
    Alert.alert('Leave group?', 'You will stop receiving messages from this group.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: async () => {
        try {
          await api('/v1/messages/groups/' + groupId, { method: 'DELETE' });
          navigation.goBack();
        } catch (e) { Alert.alert('iTribe', e.message || 'Could not leave group'); }
      } },
    ]);
  }

  function deleteForEveryone() {
    Alert.alert('Delete group for everyone?', 'This permanently deletes the group and its messages for every member.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete group', style: 'destructive', onPress: async () => {
        try {
          await api('/v1/messages/groups/' + groupId + '?scope=everyone', { method: 'DELETE' });
          navigation.goBack();
        } catch (e) { Alert.alert('iTribe', e.message || 'Could not delete group'); }
      } },
    ]);
  }

  function showOptions() { setMenuOpen(true); }

  const isCreator = String(group?.createdById) === String(me?.id);
  const personName = (person) => person?.displayName || person?.username || 'Member';

  // Any member can add people (same rule as the server); members already in the group are hidden
  async function openAdd() {
    setAddQuery('');
    setAddSelected([]);
    setAddOpen(true);
    if (!me?.username) return;
    const results = await Promise.allSettled([
      api(`/v1/users/${encodeURIComponent(me.username)}/following`),
      api(`/v1/users/${encodeURIComponent(me.username)}/followers`),
    ]);
    const byId = new Map();
    results.forEach((r) => { if (r.status === 'fulfilled') (r.value.items || []).forEach((p) => byId.set(String(p.id), p)); });
    setAddRecents([...byId.values()]);
  }

  function toggleAddSelected(person) {
    setAddSelected((current) => current.some((row) => row.id === person.id) ? current.filter((row) => row.id !== person.id) : [...current, person]);
  }

  async function addMembers() {
    if (!addSelected.length || adding) return;
    setAdding(true);
    try {
      const data = await api(`/v1/messages/groups/${group.id}/members`, { method: 'POST', body: { memberIds: addSelected.map((person) => person.id) } });
      const added = data.added || [];
      setGroup((current) => ({ ...current, members: [...(current?.members || []), ...added] }));
      setAddOpen(false);
    } catch (e) {
      Alert.alert('Could not add people', e?.message || 'Try again.');
    } finally {
      setAdding(false);
    }
  }

  // Only the creator can remove someone else (the server enforces this too)
  function removeMember(person) {
    Alert.alert('Remove from group?', `${personName(person)} will stop receiving messages from this group.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          await api(`/v1/messages/groups/${group.id}/members/${person.id}`, { method: 'DELETE' });
          setGroup((current) => ({ ...current, members: (current?.members || []).filter((m) => String(m.id) !== String(person.id)) }));
        } catch (e) { Alert.alert('Could not remove member', e?.message || 'Try again.'); }
      } },
    ]);
  }
  // Any member can change the group photo (same rule as the web group info sheet and the server)
  async function changeGroupPhoto() {
    setMenuOpen(false);
    const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 }).catch((e) => { logError(e); return null; });
    const asset = result?.assets?.[0];
    if (!asset?.uri || photoBusy) return;
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.append('media', { uri: asset.uri, name: asset.fileName || `group-${Date.now()}.jpg`, type: asset.type || 'image/jpeg' });
      const data = await api(`/v1/messages/groups/${group.id}/avatar`, { method: 'POST', body: form });
      setGroup((current) => ({ ...current, avatarUrl: data.group?.avatarUrl ?? current?.avatarUrl }));
    } catch (e) {
      Alert.alert('Could not change the group photo', e?.message || 'Try again.');
    } finally {
      setPhotoBusy(false);
    }
  }

  function openRename() {
    setMenuOpen(false);
    setRenameText(group?.name || '');
    setRenameOpen(true);
  }

  // Any member can rename the group (same rule as the web group info sheet and the server)
  async function saveRename() {
    const next = renameText.trim();
    if (!next || renaming) return;
    setRenaming(true);
    try {
      const data = await api(`/v1/messages/groups/${group.id}`, { method: 'PATCH', body: { name: next } });
      setGroup((current) => ({ ...current, name: data.group.name }));
      setRenameOpen(false);
    } catch (e) {
      Alert.alert('Could not rename the group', e?.message || 'Try again.');
    } finally {
      setRenaming(false);
    }
  }

  function runGroupAction(action) {
    setMenuOpen(false);
    if (action === 'rename') return openRename();
    if (action === 'members') return setMembersOpen(true);
    if (action === 'add') return openAdd();
    if (action === 'photo') return changeGroupPhoto();
    if (action === 'mute') return toggleMute();
    if (action === 'leave') return leaveGroup();
    if (action === 'delete') return deleteForEveryone();
  }

  function deleteMessage(message) {
    setMenuFor(null);
    Alert.alert('Delete message?', 'This removes your message for every group member.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await api('/v1/messages/groups/' + groupId + '/messages/' + message.id, { method: 'DELETE' });
          setMessages((current) => (current || []).filter((row) => String(row.id) !== String(message.id)));
        } catch (e) { Alert.alert('iTribe', e.message || 'Could not delete message'); }
      } },
    ]);
  }

  const members = group?.members || [];
  const senderName = (id) => {
    if (String(id) === String(me?.id)) return 'You';
    const person = members.find((item) => String(item.id) === String(id));
    return person?.displayName || person?.username || 'Member';
  };

  function renderMedia(message, mine) {
    const uri = mediaUrl(message.mediaUrl);
    if (!uri) return null;
    if (!mine && message.mediaKind === 'photo' && message.viewLimit > 0) {
      if ((message.viewedByMe || 0) >= message.viewLimit) return <Text style={styles.once}>Opened</Text>;
      return <Pressable onPress={() => openLimitedPhoto(message)} style={styles.onceButton} accessibilityLabel="Tap to view"><Text style={styles.onceText}>Tap to view</Text></Pressable>;
    }
    if (message.mediaKind === 'photo') return <Pressable onPress={() => setPreview(uri)}><Image source={{ uri }} style={styles.photo} resizeMode="cover" /></Pressable>;
    if (message.mediaKind === 'video') return <Video source={{ uri }} style={styles.video} controls resizeMode="contain" paused />;
    if (message.mediaKind === 'audio') return <Text style={styles.fileLabel}>Audio: {message.mediaName || 'Audio'}</Text>;
    return <Text style={styles.fileLabel}>{message.mediaName || 'File'}</Text>;
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} accessibilityLabel="Back"><ArrowLeft size={24} color={colors.text} /></Pressable>
        <View style={styles.groupIcon}><Users size={20} color={colors.text} /></View>
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={1}>{group?.name || 'Group chat'}</Text>
          <Text style={styles.subtitle}>{members.length} members</Text>
        </View>
        <Pressable onPress={showOptions} hitSlop={10} accessibilityLabel="Group options"><MoreHorizontal size={24} color={colors.text} /></Pressable>
      </View>
      <ScrollView ref={scrollRef} contentContainerStyle={styles.thread} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
        {messages === null ? <Text style={styles.empty}>Loading group…</Text> : messages.length === 0 ? <Text style={styles.empty}>This group is ready. Send the first message.</Text> : messages.map((message) => {
          const mine = String(message.senderId) === String(me?.id);
          return (
            <View key={String(message.id)} style={[styles.line, mine && styles.lineMine]}>
              {!mine && <Text style={styles.sender}>{senderName(message.senderId)}</Text>}
              <Pressable onLongPress={() => setMenuFor(message)} delayLongPress={350} style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
                {!!message.replyTo && (
                  <View style={styles.quote}>
                    <Text style={styles.quoteName}>{String(message.replyTo.senderId) === String(me?.id) ? 'You' : senderName(message.replyTo.senderId)}</Text>
                    <Text style={styles.quoteBody} numberOfLines={1}>{message.replyTo.body || labelOf(message.replyTo.mediaKind)}</Text>
                  </View>
                )}
                {!!message.replyToId && !message.replyTo && (
                  <View style={styles.quote}><Text style={styles.quoteBody}>Original message is no longer available</Text></View>
                )}
                {!!message.mediaUrl && renderMedia(message, mine)}
                {!!message.body && <Text style={[styles.message, mine && styles.messageMine]}>{message.body}</Text>}
                <Text style={[styles.time, mine && styles.timeMine]}>{clock(message.createdAt)}</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!replyTo && (
        <View style={styles.replyBar}>
          <View style={styles.replyText}>
            <Text style={styles.quoteName}>{String(replyTo.senderId) === String(me?.id) ? 'Replying to yourself' : `Replying to ${senderName(replyTo.senderId)}`}</Text>
            <Text style={styles.quoteBody} numberOfLines={1}>{replyTo.body || labelOf(replyTo.mediaKind)}</Text>
          </View>
          <Pressable onPress={() => setReplyTo(null)} accessibilityLabel="Cancel reply"><Text style={styles.replyCancel}>×</Text></Pressable>
        </View>
      )}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuOpen(false)} />
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Group options</Text>
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('rename')}><Text style={styles.menuText}>Rename group</Text></Pressable>
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('members')}><Text style={styles.menuText}>Members</Text></Pressable>
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('add')}><Text style={styles.menuText}>Add people</Text></Pressable>
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('photo')} accessibilityRole="button"><Text style={styles.menuText}>{photoBusy ? 'Uploading photo…' : 'Change group photo'}</Text></Pressable>
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('mute')}><Text style={styles.menuText}>{muted ? 'Unmute messages' : 'Mute messages'}</Text></Pressable>
            {String(group?.createdById) === String(me?.id) && <Pressable style={styles.menuOption} onPress={() => runGroupAction('delete')}><Text style={styles.menuDanger}>Delete group for everyone</Text></Pressable>}
            <Pressable style={styles.menuOption} onPress={() => runGroupAction('leave')}><Text style={styles.menuDanger}>Leave group</Text></Pressable>
            <Pressable style={styles.menuCancel} onPress={() => setMenuOpen(false)}><Text style={styles.menuText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(menuFor)} transparent animationType="fade" onRequestClose={() => setMenuFor(null)}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenuFor(null)} />
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Message options</Text>
            <Pressable style={styles.menuOption} onPress={() => { const m = menuFor; setMenuFor(null); setReplyTo(m); }}><Text style={styles.menuText}>Reply</Text></Pressable>
            {!!menuFor && String(menuFor.senderId) === String(me?.id) && (
              <Pressable style={styles.menuOption} onPress={() => deleteMessage(menuFor)}><Text style={styles.menuDanger}>Delete for everyone</Text></Pressable>
            )}
            <Pressable style={styles.menuCancel} onPress={() => setMenuFor(null)}><Text style={styles.menuText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={renameOpen} transparent animationType="fade" onRequestClose={() => setRenameOpen(false)}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRenameOpen(false)} />
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Group name</Text>
            <TextInput
              style={styles.renameInput}
              value={renameText}
              onChangeText={setRenameText}
              maxLength={80}
              autoFocus
              placeholder="Group name"
              accessibilityLabel="Group name"
              returnKeyType="done"
              onSubmitEditing={saveRename}
            />
            <Pressable style={[styles.menuOption, (!renameText.trim() || renaming) && { opacity: 0.5 }]} disabled={!renameText.trim() || renaming} onPress={saveRename} accessibilityRole="button">
              <Text style={styles.menuText}>{renaming ? 'Saving…' : 'Save'}</Text>
            </Pressable>
            <Pressable style={styles.menuCancel} onPress={() => setRenameOpen(false)}><Text style={styles.menuText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(photoPick)} transparent animationType="fade" onRequestClose={() => setPhotoPick(null)}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPhotoPick(null)} />
          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Who can view this photo?</Text>
            {VIEW_CHOICES.map((choice) => (
              <Pressable key={choice.value} style={styles.menuOption} onPress={() => { const asset = photoPick; setPhotoPick(null); uploadMedia(asset, choice.value); }}>
                <Text style={styles.menuText}>{choice.label}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.menuCancel} onPress={() => setPhotoPick(null)}><Text style={styles.menuText}>Cancel</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={Boolean(preview)} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <Pressable style={styles.previewBackdrop} onPress={() => setPreview(null)}>
          {!!preview && <Image source={{ uri: preview }} style={styles.previewImage} resizeMode="contain" />}
        </Pressable>
      </Modal>
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <Pressable onPress={pickAndSend} disabled={sending} accessibilityLabel="Send photo or video" hitSlop={8} style={styles.attach}><Plus size={24} color={colors.text} /></Pressable>
        <TextInput style={styles.input} value={body} onChangeText={setBody} placeholder="Message the group" placeholderTextColor={colors.muted} maxLength={2000} multiline />
        <Pressable onPress={sendText} disabled={!body.trim() || sending} style={[styles.send, (!body.trim() || sending) && styles.disabled]} accessibilityLabel="Send message"><Send size={20} color="#fff" /></Pressable>
      </View>
      <Modal visible={membersOpen} transparent animationType="fade" onRequestClose={() => setMembersOpen(false)}>
        <View style={styles.menuBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setMembersOpen(false)} />
          <View style={[styles.menuCard, styles.memberCard]}>
            <Text style={styles.menuTitle}>{members.length} members</Text>
            <FlatList
              data={members}
              keyExtractor={(item) => String(item.id)}
              renderItem={({ item }) => (
                <View style={styles.memberRow}>
                  <Avatar user={item} size={40} />
                  <Text style={styles.memberName} numberOfLines={1}>{personName(item)}{String(item.id) === String(group?.createdById) ? ' · Creator' : ''}</Text>
                  {isCreator && String(item.id) !== String(me?.id) && (
                    <Pressable onPress={() => removeMember(item)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove ${personName(item)}`}>
                      <Text style={styles.menuDanger}>Remove</Text>
                    </Pressable>
                  )}
                </View>
              )}
            />
            <Pressable style={styles.menuCancel} onPress={() => setMembersOpen(false)}><Text style={styles.menuText}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>
      <Modal visible={addOpen} transparent={false} animationType="slide" onRequestClose={() => setAddOpen(false)}>
        <View style={[styles.addPage, { paddingTop: insets.top + 6 }]}>
          <View style={styles.addHeader}>
            <Pressable onPress={() => setAddOpen(false)} hitSlop={10} accessibilityLabel="Cancel adding people"><Text style={styles.menuText}>Cancel</Text></Pressable>
            <Text style={styles.addTitle}>Add people</Text>
            <Pressable onPress={addMembers} disabled={!addSelected.length || adding} hitSlop={10} accessibilityRole="button" accessibilityLabel="Add selected people">
              <Text style={[styles.addDone, (!addSelected.length || adding) && styles.addDoneOff]}>{adding ? 'Adding…' : `Add${addSelected.length ? ` (${addSelected.length})` : ''}`}</Text>
            </Pressable>
          </View>
          <TextInput value={addQuery} onChangeText={setAddQuery} placeholder="Search people" placeholderTextColor="#8e8e93" autoCapitalize="none" style={styles.addSearch} />
          <FlatList
            data={addPeople}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={<Text style={styles.addEmpty}>{addQuery.trim() ? 'No matching people' : 'Follow people to add them here'}</Text>}
            renderItem={({ item }) => {
              const on = addSelected.some((row) => row.id === item.id);
              return (
                <Pressable style={styles.memberRow} onPress={() => toggleAddSelected(item)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
                  <Avatar user={item} size={40} />
                  <Text style={styles.memberName} numberOfLines={1}>{personName(item)}</Text>
                  <Text style={[styles.addMark, on && styles.addMarkOn]}>{on ? '✓' : ''}</Text>
                </Pressable>
              );
            }}
          />
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  menuBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.18)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  menuCard: { width: '100%', maxWidth: 320, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, elevation: 12 },
  menuTitle: { fontSize: 14, fontWeight: '600', color: '#777', paddingVertical: 9 },
  menuOption: { minHeight: 46, justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#eee' },
  menuText: { fontSize: 15, color: '#111', fontWeight: '500' },
  menuDanger: { fontSize: 15, color: '#d93025', fontWeight: '500' },
  renameInput: { minHeight: 44, borderWidth: StyleSheet.hairlineWidth, borderColor: '#ccc', borderRadius: 10, paddingHorizontal: 12, fontSize: 15, color: '#111', marginVertical: 8 },
  memberCard: { maxHeight: '70%' },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#eee' },
  memberName: { flex: 1, fontSize: 15, color: '#111', fontWeight: '500' },
  addPage: { flex: 1, backgroundColor: '#fff', paddingHorizontal: 16 },
  addHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  addTitle: { fontSize: 16, fontWeight: '600', color: '#111' },
  addDone: { fontSize: 15, fontWeight: '600', color: '#0095f6' },
  addDoneOff: { color: '#b2dffc' },
  addSearch: { minHeight: 42, borderWidth: StyleSheet.hairlineWidth, borderColor: '#ccc', borderRadius: 10, paddingHorizontal: 12, fontSize: 15, color: '#111', marginVertical: 10 },
  addEmpty: { textAlign: 'center', color: '#8e8e93', marginTop: 24 },
  addMark: { width: 24, textAlign: 'center', fontSize: 16, fontWeight: '700', color: 'transparent' },
  addMarkOn: { color: '#0095f6' },
  menuCancel: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#eee', marginTop: 4 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e8e8e8' },
  groupIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#f1f1f1', alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  subtitle: { fontSize: 12, color: colors.muted, marginTop: 2 },
  thread: { padding: 14, gap: 12, flexGrow: 1, justifyContent: 'flex-end' },
  empty: { textAlign: 'center', color: colors.muted, paddingVertical: 28 },
  line: { alignItems: 'flex-start', maxWidth: '88%' },
  lineMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  sender: { color: colors.muted, fontSize: 12, marginBottom: 4, marginLeft: 8 },
  bubble: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, maxWidth: '100%' },
  mine: { backgroundColor: '#3797f0', borderBottomRightRadius: 5 },
  theirs: { backgroundColor: '#efefef', borderBottomLeftRadius: 5 },
  message: { color: '#111', fontSize: 15, lineHeight: 20 },
  messageMine: { color: '#fff' },
  time: { fontSize: 10, color: '#777', alignSelf: 'flex-end', marginTop: 4 },
  timeMine: { color: 'rgba(255,255,255,.8)' },
  quote: { borderLeftWidth: 3, borderLeftColor: '#25a244', backgroundColor: 'rgba(0,0,0,0.06)', borderRadius: 8, paddingVertical: 4, paddingHorizontal: 8, marginBottom: 6 },
  quoteName: { fontSize: 12, fontWeight: '700', color: '#262626' },
  quoteBody: { fontSize: 13, color: '#262626', opacity: 0.85 },
  replyBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#dbdbdb', backgroundColor: '#fafafa' },
  replyText: { flex: 1, minWidth: 0 },
  replyCancel: { fontSize: 22, color: colors.muted, paddingHorizontal: 8 },
  photo: { width: 220, height: 220, borderRadius: 14, marginBottom: 4 },
  video: { width: 220, height: 200, borderRadius: 14, marginBottom: 4, backgroundColor: '#111' },
  fileLabel: { color: '#111', fontSize: 14, marginBottom: 4 },
  once: { fontSize: 14, color: '#777', fontStyle: 'italic' },
  onceButton: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#6a4cff' },
  onceText: { color: '#fff', fontWeight: '600' },
  previewBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  previewImage: { width: '100%', height: '100%' },
  error: { color: '#d93025', paddingHorizontal: 14, paddingVertical: 6, fontSize: 13 },
  attach: { paddingBottom: 10 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#eee' },
  input: { flex: 1, minHeight: 42, maxHeight: 120, borderWidth: 1, borderColor: '#dbdbdb', borderRadius: 21, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#111' },
  send: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#3797f0', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
