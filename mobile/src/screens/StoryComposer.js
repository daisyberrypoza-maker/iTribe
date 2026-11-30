import React, { useEffect, useRef, useState } from 'react';
import { Alert, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import Avatar from '../components/Avatar';
import { api } from '../api';
import { useAppStore } from '../store';
import { toast, logError } from '../lib/toast';

const BACKGROUNDS = [
  { key: 'sunset', stops: ['#ffcf70', '#ff9b9b', '#a78bfa'] },
  { key: 'ocean', stops: ['#a5e8ff', '#73c8e8', '#477fae'] },
  { key: 'mint', stops: ['#baf4d2', '#75d9ba', '#3c9d91'] },
  { key: 'ember', stops: ['#ffd0a8', '#ff9c86', '#d96d79'] },
  { key: 'night', stops: ['#d8d7ff', '#aaa9ed', '#7775b5'] },
  { key: 'plain', stops: ['#fff4a8', '#e8dc68', '#a7a64c'] },
  { key: 'rose', stops: ['#ffd5e3', '#f5a8c6', '#c77eaa'] },
  { key: 'sky', stops: ['#d7f1ff', '#a6d7f4', '#78a9d0'] },
  { key: 'lime', stops: ['#e8f6a8', '#c4dc69', '#7e9b4c'] },
  { key: 'lilac', stops: ['#eadcff', '#c4a9f2', '#9279c6'] },
];

function appendMusic(form, track) {
  if (!track?.id) return;
  form.append(track.source === 'audius' ? 'audiusTrackId' : 'musicId', track.id);
}

export default function StoryComposer() {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const me = useAppStore((state) => state.user);
  const [text, setText] = useState('');
  const [backgroundIndex, setBackgroundIndex] = useState(0);
  const [track, setTrack] = useState(route.params?.storyTrack || null);
  const [voice, setVoice] = useState(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [posting, setPosting] = useState(false);
  const recorder = useRef(null);
  const recordingRef = useRef(false);
  if (!recorder.current) recorder.current = new AudioRecorderPlayer();
  const background = BACKGROUNDS[backgroundIndex];

  async function startVoice() {
    if (recordingRef.current || posting) return;
    try {
      if (Platform.OS === 'android') {
        const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
        if (result !== PermissionsAndroid.RESULTS.GRANTED) {
          toast('Allow microphone access to record a voice note');
          return;
        }
      }
      await recorder.current.startRecorder();
      recordingRef.current = true;
      setRecording(true);
      setSeconds(0);
      recorder.current.addRecordBackListener((event) => {
        const elapsed = Math.floor((event.currentPosition || 0) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 60) stopVoice();
      });
    } catch (error) {
      logError(error);
      toast('Could not start voice recording');
    }
  }

  async function stopVoice() {
    if (!recordingRef.current) return;
    try {
      const path = await recorder.current.stopRecorder();
      recorder.current.removeRecordBackListener();
      setVoice({ uri: path.startsWith('file://') ? path : `file://${path}`, name: 'story-voice.m4a', type: 'audio/mp4' });
    } catch (error) {
      logError(error);
      toast('Could not save voice recording');
    } finally {
      recordingRef.current = false;
      setRecording(false);
    }
  }

  useEffect(() => () => {
    recorder.current?.removeRecordBackListener();
    if (recordingRef.current) recorder.current?.stopRecorder().catch(() => {});
  }, []);

  async function share() {
    if (posting || (!text.trim() && !voice && !track)) return;
    setPosting(true);
    try {
      const current = await api('/v1/auth/me');
      if (!current.user?.termsAcceptedAt) {
        const accepted = await new Promise((resolve) => Alert.alert(
          'Terms of Service',
          'Review and accept the RimSocial Terms of Service before publishing your first story.',
          [{ text: 'Not now', style: 'cancel', onPress: () => resolve(false) }, { text: 'Accept', onPress: () => resolve(true) }],
          { cancelable: false, onDismiss: () => resolve(false) },
        ));
        if (!accepted) throw new Error('Accept the Terms of Service before publishing');
        await api('/v1/auth/accept-terms', { method: 'POST' });
      }
      const form = new FormData();
      form.append('text', text.trim());
      form.append('background', background.key);
      appendMusic(form, track);
      if (voice) form.append('voice', voice);
      await api('/v1/stories/composed', { method: 'POST', body: form });
      const rail = await api('/v1/stories/rail').catch(() => ({ items: [] }));
      useAppStore.getState().setStoryRail({ items: rail.items || [], updatedAt: Date.now() });
      toast('Story posted. It disappears in 24 hours.');
      navigation.navigate('Main', { screen: 'Stories' });
    } catch (error) {
      logError(error);
      toast(`Story not posted: ${error?.message || 'try again'}`);
      setPosting(false);
    }
  }

  const canShare = Boolean(text.trim() || voice || track) && !posting;
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="storyBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={background.stops[0]} />
            <Stop offset="0.52" stopColor={background.stops[1]} />
            <Stop offset="1" stopColor={background.stops[2]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#storyBg)" />
      </Svg>
      <View style={styles.top}>
        <Pressable onPress={() => navigation.goBack()} accessibilityLabel="Back" style={styles.round}><Icon name="arrow-left" size={22} color="#222" /></Pressable>
        <View style={styles.actions}>
          <Pressable onPress={() => navigation.navigate('MusicPicker', { selectedId: track?.id || null, selectedSource: track?.source || null, onSelect: setTrack })} style={styles.round} accessibilityLabel="Add story music">
            <Icon name="music" size={21} color="#222" />
            {track && <View style={styles.dot} />}
          </Pressable>
          <Pressable onPress={recording ? stopVoice : startVoice} style={[styles.round, recording && styles.recording]} accessibilityLabel={recording ? 'Stop voice recording' : 'Record voice note'}>
            <Icon name={recording ? 'square' : 'mic'} size={21} color="#222" />
          </Pressable>
          <Pressable onPress={() => setBackgroundIndex((index) => (index + 1) % BACKGROUNDS.length)} style={styles.round} accessibilityLabel="Change background">
            <View style={[styles.colorDot, { backgroundColor: background.stops[1] }]} />
          </Pressable>
        </View>
      </View>
      <View style={styles.editor}>
        <TextInput value={text} onChangeText={setText} maxLength={200} multiline placeholder="Type a status" placeholderTextColor="rgba(20,20,20,0.55)" style={styles.textInput} editable={!posting} textAlign="center" />
        {recording && <Text style={styles.voiceStatus}>Recording voice · {seconds}s / 60s</Text>}
        {voice && !recording && <Pressable onPress={() => setVoice(null)} style={styles.voiceSaved}><Icon name="mic" size={15} color="#222" /><Text style={styles.voiceSavedText}>Voice note recorded · Remove</Text></Pressable>}
        {track && <Text style={styles.trackLabel} numberOfLines={1}>♫ {track.title}</Text>}
      </View>
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 18) }]}>
        <Pressable style={styles.owner} onPress={share} disabled={!canShare}>
          <Avatar user={me || {}} size={38} />
          <Text style={styles.ownerText}>Your stories</Text>
        </Pressable>
        <Pressable style={[styles.share, !canShare && styles.disabled]} onPress={share} disabled={!canShare} accessibilityLabel="Share story">
          {posting ? <Text style={styles.posting}>…</Text> : <Icon name="arrow-right" size={25} color="#222" />}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#ffcf70' },
  top: { height: 58, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.68)', alignItems: 'center', justifyContent: 'center' },
  recording: { backgroundColor: 'rgba(255,70,90,0.75)' },
  dot: { position: 'absolute', width: 7, height: 7, borderRadius: 4, right: 7, top: 7, backgroundColor: '#f5d90a' },
  colorDot: { width: 19, height: 19, borderRadius: 10, borderWidth: 2, borderColor: '#fff' },
  editor: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  textInput: { width: '100%', minHeight: 150, maxHeight: '65%', color: '#202020', fontSize: 29, fontWeight: '700', textAlignVertical: 'center' },
  voiceStatus: { marginTop: 16, color: '#222', fontSize: 13, fontWeight: '700' },
  voiceSaved: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  voiceSavedText: { color: '#222', fontSize: 12, fontWeight: '600' },
  trackLabel: { marginTop: 12, color: '#222', fontSize: 13, fontWeight: '600' },
  bottom: { paddingHorizontal: 18, paddingTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  owner: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.7)', padding: 8, paddingRight: 16, borderRadius: 24 },
  ownerText: { color: '#222', fontSize: 14, fontWeight: '600' },
  share: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  posting: { color: '#222', fontSize: 22, fontWeight: '700' },
});
