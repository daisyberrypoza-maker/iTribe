import React, { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, Text, Image, Pressable, ScrollView, TextInput, StyleSheet, PermissionsAndroid, Platform, useWindowDimensions, Switch, Modal, PanResponder } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import Video from 'react-native-video';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import { Download } from 'lucide-react-native';
import Icon from '../components/Icon';
import { api } from '../api';
import { mediaUrl } from '../config';
import { startUpload } from '../lib/uploader';
import { toast, logError } from '../lib/toast';
import { colors } from '../theme';

const CTA_OPTIONS = ['Shop Now', 'Learn More', 'Sign Up', 'Contact Us', 'Download'];

// Permission to read the phone's photos and videos (Android 13+ uses the media permissions)
async function requestGalleryPermission() {
  if (Platform.OS !== 'android') return true;
  const perms = Platform.Version >= 33
    ? [PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES, PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
      ...(Platform.Version >= 34 && PermissionsAndroid.PERMISSIONS.READ_MEDIA_VISUAL_USER_SELECTED ? [PermissionsAndroid.PERMISSIONS.READ_MEDIA_VISUAL_USER_SELECTED] : [])]
    : [PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE];
  const result = await PermissionsAndroid.requestMultiple(perms);
  // Allow photo-only or Android 14 selected-photo access instead of requiring every permission.
  return Object.values(result).some((value) => value === PermissionsAndroid.RESULTS.GRANTED);
}

function fromAsset(asset) {
  return { uri: asset.uri, name: asset.fileName || asset.name || 'media', type: asset.type || 'image/jpeg' };
}

// Same flow as the web Upload page: gallery (Memories or Camera Roll), then the editor
// (preview, caption tool, Save, Post or My Story). Story mode comes from route.params.story.
// route.params.remix (a post id) opens the remix flow.
export default function Upload() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const route = useRoute();
  const toStory = Boolean(route.params?.story);
  const remixId = route.params?.remix || null;
  const { width } = useWindowDimensions();
  const galleryColumns = width >= 1000 ? 6 : width >= 700 ? 5 : width >= 520 ? 4 : 3;
  const tileSize = (width - (galleryColumns - 1)) / galleryColumns;
  const maxCaption = toStory ? 200 : 500;

  const [view, setView] = useState('gallery');
  const [tab, setTab] = useState('Camera Roll');
  const [recents, setRecents] = useState([]);
  const [galleryCursor, setGalleryCursor] = useState(null);
  const [galleryHasNextPage, setGalleryHasNextPage] = useState(false);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const galleryLoadingRef = useRef(false);
  const [galleryPermissionReady, setGalleryPermissionReady] = useState(false);
  const [galleryError, setGalleryError] = useState(null);
  const [memories, setMemories] = useState([]);
  const [file, setFile] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [activeFileIndex, setActiveFileIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [topic, setTopic] = useState('');
  const [aiLabel, setAiLabel] = useState(false);
  const [loopVideo, setLoopVideo] = useState(true);
  const [shareToStory, setShareToStory] = useState(false);
  const [storyMusic, setStoryMusic] = useState(null); // chosen sound for the story
  const [storyVoice, setStoryVoice] = useState(null);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const voiceRecordingRef = useRef(false);
  const recorderRef = useRef(null);
  if (!recorderRef.current) recorderRef.current = new AudioRecorderPlayer();
  const [allowRemix, setAllowRemix] = useState(false);
  const [visibility, setVisibility] = useState('public');
  const [isSponsored, setIsSponsored] = useState(false);
  const [sponsorName, setSponsorName] = useState('');
  const [sponsorDescription, setSponsorDescription] = useState('');
  const [sponsorCta, setSponsorCta] = useState('Shop Now');
  const [sponsorUrl, setSponsorUrl] = useState('');
  const [sourcePost, setSourcePost] = useState(null);
  const [mention, setMention] = useState(null);
  const [mentionSuggestions, setMentionSuggestions] = useState([]);
  const caretRef = useRef(0);
  const swipeResponder = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 60 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.7,
    onPanResponderRelease: (_, gesture) => {
      if (Math.abs(gesture.dx) < 90) return;
      navigation.navigate('Main', { screen: gesture.dx < 0 ? 'Stories' : 'Chat' });
    },
  })).current;

  const isVideo = Boolean(file && String(file.type).startsWith('video/'));
  const hasVideo = selectedFiles.some((item) => String(item.type).startsWith('video/'));
  const sponsorValid = sponsorName.trim().length > 0 && /^https?:\/\//i.test(sponsorUrl.trim());
  async function startVoiceRecording() {
    if (voiceRecording) return;
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          toast('Allow microphone access to record a voice note');
          return;
        }
      }
      await recorderRef.current.startRecorder();
      setVoiceSeconds(0);
      voiceRecordingRef.current = true;
      setVoiceRecording(true);
      recorderRef.current.addRecordBackListener((event) => {
        const elapsed = Math.floor((event.currentPosition || 0) / 1000);
        setVoiceSeconds(elapsed);
        if (elapsed >= 60) stopVoiceRecording();
      });
    } catch (error) {
      logError(error);
      toast('Could not start voice recording');
    }
  }

  async function stopVoiceRecording() {
    if (!voiceRecordingRef.current) return;
    try {
      const path = await recorderRef.current.stopRecorder();
      recorderRef.current.removeRecordBackListener();
      setStoryVoice({ uri: path.startsWith('file://') ? path : `file://${path}`, name: 'story-voice.m4a', type: 'audio/mp4' });
    } catch (error) {
      logError(error);
      toast('Could not save voice recording');
    } finally {
      voiceRecordingRef.current = false;
      setVoiceRecording(false);
    }
  }

  useEffect(() => () => {
    if (recorderRef.current) {
      recorderRef.current.removeRecordBackListener();
      if (voiceRecordingRef.current) recorderRef.current.stopRecorder().catch(() => {});
    }
  }, []);


  // Camera roll thumbnails: page through the full library instead of stopping at 90 assets.
  const loadGalleryPage = async (after = null) => {
    if (galleryLoadingRef.current || (after && !galleryHasNextPage)) return;
    galleryLoadingRef.current = true;
    setGalleryLoading(true);
    try {
      setGalleryError(null);
      const page = await CameraRoll.getPhotos({ first: 90, assetType: 'All', ...(after ? { after } : {}) });
      const next = page.edges.map((edge) => ({
        uri: edge.node.image.uri,
        name: edge.node.image.filename || 'media',
        type: edge.node.type || 'image/jpeg',
      }));
      setRecents((current) => {
        const known = new Set(current.map((item) => item.uri));
        return [...current, ...next.filter((item) => !known.has(item.uri))];
      });
      setGalleryCursor(page.page_info?.end_cursor || null);
      setGalleryHasNextPage(Boolean(page.page_info?.has_next_page));
    } catch (error) {
      setGalleryError('Could not load your photos and videos. Check access and try again.');
      logError(error);
    }
    finally {
      galleryLoadingRef.current = false;
      setGalleryLoading(false);
    }
  };

  async function openGalleryAccess() {
    setGalleryError(null);
    try {
      const granted = await requestGalleryPermission();
      if (!granted) {
        setGalleryPermissionReady(false);
        setGalleryError('Photo or video access is required to show Camera Roll. Allow access and try again.');
        return;
      }
      setGalleryPermissionReady(true);
      await loadGalleryPage();
    } catch (error) {
      setGalleryError('Could not access Camera Roll. Check your device permissions and try again.');
      logError(error);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      if (active) await openGalleryAccess();
    })();
    return () => { active = false; };
  }, []);

  // Memories: the person's own posts
  useEffect(() => {
    if (tab !== 'Memories') return undefined;
    let active = true;
    api('/v1/users/me/posts').then((d) => { if (active) setMemories(d.items || []); }).catch((e) => { if (active) logError(e); });
    return () => { active = false; };
  }, [tab]);

  // Remix: the source post must allow remixing, and the caption starts with the credit
  useEffect(() => {
    if (!remixId) { setSourcePost(null); return undefined; }
    let active = true;
    api(`/v1/posts/${encodeURIComponent(remixId)}`).then((item) => {
      if (!active) return;
      if (!item.allowRemix) { setSourcePost(null); return; }
      setSourcePost(item);
      setCaption(item.caption ? `Remix of @${item.author?.username || 'creator'}: ` : '');
    }).catch((e) => { if (active) logError(e); });
    return () => { active = false; };
  }, [remixId]);

  // People suggestions for an @mention being typed in the caption
  useEffect(() => {
    if (!mention?.query) { setMentionSuggestions([]); return undefined; }
    let active = true;
    api('/v1/search?q=' + encodeURIComponent(mention.query) + '&type=people')
      .then((result) => { if (active) setMentionSuggestions((result.people || []).slice(0, 5)); })
      .catch(() => { if (active) setMentionSuggestions([]); });
    return () => { active = false; };
  }, [mention?.query]);

  // Opened from the camera with a photo or video already taken: go straight to the editor
  useEffect(() => {
    if (route.params?.captured) choose(fromAsset(route.params.captured));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.captured]);

  function choose(item) {
    const items = (Array.isArray(item) ? item : [item]).filter(Boolean).slice(0, 10);
    if (!items.length) return;
    setSelectedFiles(items);
    setActiveFileIndex(0);
    setFile(items[0]);
    setPlaying(false);
    setView('editor');
  }

  async function openCamera() {
    const r = await launchCamera({ mediaType: 'mixed', quality: 0.9, videoQuality: 'medium' }).catch(logError);
    const asset = r?.assets?.[0];
    if (asset) choose(fromAsset(asset));
  }

  async function pickFromLibrary() {
    const r = await launchImageLibrary({ mediaType: 'mixed', selectionLimit: 10 }).catch(logError);
    const assets = (r?.assets || []).map(fromAsset);
    if (assets.length) choose(assets);
  }

  function onCaptionChange(value) {
    const next = value.slice(0, maxCaption);
    const caret = Math.min(caretRef.current, next.length);
    setCaption(next);
    const match = next.slice(0, caret).match(/(^|\s)@([a-zA-Z0-9_.]{0,30})$/);
    if (match) setMention({ start: caret - match[2].length - 1, end: caret, query: match[2] });
    else setMention(null);
  }

  function insertMention(person) {
    if (!mention) return;
    const next = caption.slice(0, mention.start) + '@' + person.username + ' ' + caption.slice(mention.end);
    setCaption(next.slice(0, maxCaption));
    setMention(null);
    setMentionSuggestions([]);
  }

  async function saveToDevice() {
    if (!file) return;
    try {
      await CameraRoll.saveAsset(file.uri, { type: isVideo ? 'video' : 'photo' });
      toast('Saved to your phone');
    } catch (e) { logError(e); }
  }

  // Post (asStory false) or My Story (asStory true): uploads in the background, then lands on Rimlight or Stories
  function canPublish(asStory) {
    if (!file) return false;
    if (remixId && !sourcePost) return false;
    if (!asStory && isSponsored && !sponsorValid) return false;
    return true;
  }

  function publish(asStory) {
    if (!canPublish(asStory)) return;
    let sponsor = null;
    if (!asStory && isSponsored) {
      sponsor = { name: sponsorName.trim(), description: sponsorDescription.trim(), cta: sponsorCta.trim() || 'Shop Now', url: sponsorUrl.trim() };
    }
    startUpload({
      toStory: asStory, file, caption: caption.trim(), topic: topic.trim(), aiLabel, allowRemix, visibility,
      sourcePostId: sourcePost?.id, sponsor, shareToStory,
      files: !asStory && selectedFiles.length > 1 ? selectedFiles : null,
      loopVideo,
      storyFiles: asStory && selectedFiles.length > 1 ? selectedFiles : null,
      music: asStory || shareToStory ? storyMusic : null, voice: asStory || shareToStory ? storyVoice : null,
    });
    setCaption(''); setTopic(''); setAiLabel(false); setLoopVideo(true); setShareToStory(false); setStoryMusic(null); setStoryVoice(null); setVoiceSeconds(0);
    setFile(null); setSelectedFiles([]); setActiveFileIndex(0); setSourcePost(null); setSheetOpen(false); setView('gallery');
    navigation.navigate('Main', { screen: asStory ? 'Stories' : 'Rimlight' });
  }

  if (view === 'gallery') {
    return (
      <View style={[styles.gallery, { paddingTop: insets.top }]} {...swipeResponder.panHandlers}>
        <View style={styles.galleryTop}>
          <Pressable onPress={() => navigation.goBack()} accessibilityLabel="Close" hitSlop={10}><Icon name="chevron-down" size={30} color={colors.text} /></Pressable>
          <Text style={styles.title}>{toStory ? 'Post To Story' : 'Post'}</Text>
          <View style={styles.galleryActions}>
            {toStory && <Pressable onPress={() => navigation.navigate('StoryComposer')} accessibilityLabel="Create text story" hitSlop={10}><Text style={styles.textStoryAction}>Aa</Text></Pressable>}
            <Pressable onPress={openCamera} accessibilityLabel="Take a photo or video" hitSlop={10}><Icon name="camera" size={26} color={colors.text} /></Pressable>
          </View>
        </View>
        <View style={styles.tabs}>
          {['Memories', 'Camera Roll'].map((name) => (
            <Pressable key={name} onPress={() => setTab(name)} accessibilityRole="tab" accessibilityState={{ selected: tab === name }}>
              <Text style={[styles.tab, tab === name && styles.tabOn]}>{name}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView
          contentContainerStyle={styles.grid}
          onScroll={({ nativeEvent }) => {
            const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
            if (tab === 'Camera Roll' && galleryHasNextPage && !galleryLoading
              && layoutMeasurement.height + contentOffset.y >= contentSize.height - 500) loadGalleryPage(galleryCursor);
          }}
          scrollEventThrottle={250}
        >
          {tab === 'Camera Roll' ? (
            <>
              <Pressable style={[styles.tile, { width: tileSize, height: tileSize }, styles.pickTile]} onPress={pickFromLibrary} accessibilityLabel="Choose from your phone">
                <Icon name="image" size={30} color={colors.text} />
              </Pressable>
              {recents.map((item) => (
                <Pressable key={item.uri} style={[styles.tile, { width: tileSize, height: tileSize }]} onPress={() => choose(item)} accessibilityLabel="Select this media">
                  {String(item.type).startsWith('video/')
                    ? <Video source={{ uri: item.uri }} style={styles.fill} resizeMode="cover" paused muted />
                    : <Image source={{ uri: item.uri }} style={styles.fill} />}
                </Pressable>
              ))}
            </>
          ) : memories.map((item) => (
            <Pressable key={item.id} style={[styles.tile, { width: tileSize, height: tileSize }]} onPress={() => navigation.navigate('PostDetail', { postId: item.id })} accessibilityLabel="Open this post">
              {item.kind === 'video'
                ? <Video source={{ uri: mediaUrl(item.mediaUrl) }} style={styles.fill} resizeMode="cover" paused muted />
                : <Image source={{ uri: mediaUrl(item.mediaUrl) }} style={styles.fill} />}
            </Pressable>
          ))}
          {tab === 'Camera Roll' && galleryLoading && <Text style={styles.galleryLoading}>Loading media…</Text>}
          {tab === 'Camera Roll' && galleryError && (
            <View style={styles.galleryStatus}>
              <Text style={styles.galleryLoading}>{galleryError}</Text>
              <Pressable style={styles.galleryRetry} onPress={() => (galleryPermissionReady && galleryCursor ? loadGalleryPage(galleryCursor) : openGalleryAccess())}>
                <Text style={styles.galleryRetryText}>Try again</Text>
              </Pressable>
            </View>
          )}
          {tab === 'Camera Roll' && galleryPermissionReady && !recents.length && !galleryLoading && !galleryError && <Text style={styles.galleryLoading}>No accessible photos or videos found.</Text>}
        </ScrollView>
      </View>
    );
  }

  const captionText = caption.trim() ? caption.trim().slice(0, 28) : 'Add a caption';
  return (
    <View style={[styles.editor, { paddingTop: insets.top }]} {...swipeResponder.panHandlers}>
      <View style={styles.editorTop}>
        <Pressable onPress={() => setView('gallery')} accessibilityLabel="Back to gallery" hitSlop={10}><Icon name="x" size={28} color="#fff" /></Pressable>
        <Pressable style={styles.captionPill} onPress={() => setSheetOpen(true)}>
          <Text style={styles.captionText} numberOfLines={1}>{captionText}</Text>
          <Icon name="plus" size={16} color="#fff" />
        </Pressable>
        <View style={styles.spacer} />
      </View>

      <View style={styles.media}>
        {file && (isVideo
          ? <Pressable style={styles.fill} onPress={() => setPlaying((p) => !p)} accessibilityLabel="Preview: tap to play or pause">
            <Video source={{ uri: file.uri }} style={styles.fill} resizeMode="cover" repeat paused={!playing} muted={!soundOn} />
          </Pressable>
          : <Image source={{ uri: file.uri }} style={styles.fill} resizeMode="cover" />)}
        <View style={styles.tools}>
          <Pressable onPress={() => setSheetOpen(true)} accessibilityLabel="Caption and options" style={styles.toolBtn}><Text style={styles.toolT}>T</Text></Pressable>
          {isVideo && (
            <Pressable onPress={() => setSoundOn((on) => !on)} accessibilityLabel={soundOn ? 'Mute' : 'Turn sound on'} style={styles.toolBtn}>
              <Icon name={soundOn ? 'volume-2' : 'volume-x'} size={26} color="#fff" />
            </Pressable>
          )}
        </View>
      </View>

      {selectedFiles.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.selectedStrip}>
          {selectedFiles.map((item, index) => (
            <Pressable
              key={item.uri}
              onPress={() => { setActiveFileIndex(index); setFile(item); setPlaying(false); }}
              accessibilityRole="button"
              accessibilityState={{ selected: activeFileIndex === index }}
              accessibilityLabel={`Preview item ${index + 1} of ${selectedFiles.length}`}
              style={[styles.selectedThumb, activeFileIndex === index && styles.selectedThumbActive]}
            >
              {String(item.type).startsWith('video/')
                ? <Video source={{ uri: item.uri }} style={styles.fill} resizeMode="cover" paused muted />
                : <Image source={{ uri: item.uri }} style={styles.fill} resizeMode="cover" />}
              <View style={styles.selectedNumber}><Text style={styles.selectedNumberText}>{index + 1}</Text></View>
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={styles.bottom}>
        <Pressable style={styles.round} onPress={saveToDevice} accessibilityLabel="Save to your phone"><Download size={24} color="#fff" /></Pressable>
        <Pressable style={[styles.pill, styles.postPill, !canPublish(false) && styles.dim]} onPress={() => publish(false)} disabled={!canPublish(false)}>
          <Text style={styles.postText}>+ Post</Text>
        </Pressable>
        <Pressable style={[styles.pill, styles.storyPill, !canPublish(true) && styles.dim]} onPress={() => publish(true)} disabled={!canPublish(true)}>
          <Text style={styles.storyText}>My Story</Text><Icon name="send" size={20} color="#000" />
        </Pressable>
      </View>

      <Modal visible={sheetOpen} transparent animationType="slide" onRequestClose={() => setSheetOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={styles.backdropTap} onPress={() => setSheetOpen(false)} accessibilityLabel="Close" />
          <View style={styles.sheet}>
            <View style={styles.sheetTop}>
              <Text style={styles.sheetTitle}>Caption and options</Text>
              <Pressable onPress={() => setSheetOpen(false)} accessibilityLabel="Done"><Text style={styles.done}>Done</Text></Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled">
              <TextInput
                style={styles.captionInput}
                placeholder="Write a caption… add #hashtags and @mentions"
                placeholderTextColor={colors.muted}
                accessibilityLabel="Caption"
                maxLength={maxCaption}
                value={caption}
                onChangeText={onCaptionChange}
                onSelectionChange={(e) => { caretRef.current = e.nativeEvent.selection.start; }}
                multiline
              />
              <Text style={styles.count}>{caption.length}/{maxCaption}</Text>
              {mention && mentionSuggestions.length > 0 && (
                <View style={styles.mentions}>
                  {mentionSuggestions.map((person) => (
                    <Pressable key={person.id} style={styles.mention} onPress={() => insertMention(person)}>
                      <View style={styles.mentionAvatar}><Text style={styles.mentionInitial}>{(person.displayName || person.username || '?').slice(0, 1).toUpperCase()}</Text></View>
                      <View style={styles.mentionText}>
                        <Text style={styles.mentionUser}>{person.username}</Text>
                        {!!person.displayName && <Text style={styles.mentionName}>{person.displayName}</Text>}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}

              <Row label="Topic">
                <TextInput style={styles.rowInput} value={topic} onChangeText={setTopic} maxLength={60} placeholder="Fashion, comedy, tech…" placeholderTextColor={colors.muted} />
              </Row>
              <Row label="Who can see this">
                <View style={styles.choice}>
                  <Pressable style={[styles.choiceBtn, visibility === 'public' && styles.choiceOn]} onPress={() => setVisibility('public')}><Text style={[styles.choiceText, visibility === 'public' && styles.choiceTextOn]}>Public</Text></Pressable>
                  <Pressable style={[styles.choiceBtn, visibility === 'private' && styles.choiceOn]} onPress={() => setVisibility('private')}><Text style={[styles.choiceText, visibility === 'private' && styles.choiceTextOn]}>Only me</Text></Pressable>
                </View>
              </Row>
              <Row label="Share to story"><Switch value={shareToStory} onValueChange={setShareToStory} /></Row>
              {(toStory || shareToStory) && <Row label="Voice note">
                <View style={styles.voiceControls}>
                  <Pressable style={[styles.voiceButton, voiceRecording && styles.voiceButtonRecording]} onPress={voiceRecording ? stopVoiceRecording : startVoiceRecording} accessibilityRole="button" accessibilityLabel={voiceRecording ? 'Stop voice recording' : 'Record a story voice note'}>
                    <Icon name={voiceRecording ? 'square' : 'mic'} size={16} color="#fff" />
                    <Text style={styles.voiceButtonText}>{voiceRecording ? `Stop ${voiceSeconds}s` : storyVoice ? 'Re-record' : 'Record voice'}</Text>
                  </Pressable>
                  {storyVoice && !voiceRecording && <Pressable onPress={() => setStoryVoice(null)} accessibilityLabel="Remove voice note"><Icon name="x" size={18} color={colors.text} /></Pressable>}
                </View>
              </Row>}
              {(toStory || shareToStory) && <Row label="Music">
                <Pressable style={styles.musicPick} onPress={() => navigation.navigate('MusicPicker', { selectedId: storyMusic?.id || null, selectedSource: storyMusic?.source || null, onSelect: setStoryMusic })} accessibilityRole="button" accessibilityLabel={storyMusic ? `Change music: ${storyMusic.title}` : 'Add music to your story'}>
                  <Text style={styles.musicPickText} numberOfLines={1}>{storyMusic ? storyMusic.title : 'Add music'}</Text>
                </Pressable>
              </Row>}
              {hasVideo && !toStory && <Row label="Loop video in feeds"><Switch value={loopVideo} onValueChange={setLoopVideo} /></Row>}
              <Row label="Allow remixing"><Switch value={allowRemix} onValueChange={setAllowRemix} /></Row>
              <Row label="AI-generated or AI-altered"><Switch value={aiLabel} onValueChange={setAiLabel} /></Row>
              {visibility === 'public' && <Row label="Paid partnership"><Switch value={isSponsored} onValueChange={setIsSponsored} /></Row>}

              {visibility === 'public' && isSponsored && (
                <View style={styles.sponsor}>
                  <Text style={styles.note}>Disclose a business or paid partner. Your post shows an Ad label.</Text>
                  <Field label="Sponsor or business name" value={sponsorName} onChangeText={setSponsorName} maxLength={100} placeholder="Business name" />
                  <Field label="Short description" value={sponsorDescription} onChangeText={setSponsorDescription} maxLength={200} placeholder="What is being promoted?" />
                  <Text style={styles.fieldLabel}>Call-to-action label</Text>
                  <View style={styles.choice}>
                    {CTA_OPTIONS.map((cta) => (
                      <Pressable key={cta} style={[styles.choiceBtn, sponsorCta === cta && styles.choiceOn]} onPress={() => setSponsorCta(cta)}>
                        <Text style={[styles.choiceText, sponsorCta === cta && styles.choiceTextOn]}>{cta}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Field label="Destination URL" value={sponsorUrl} onChangeText={setSponsorUrl} maxLength={300} placeholder="https://example.com" autoCapitalize="none" keyboardType="url" />
                </View>
              )}

              <Text style={styles.note}>{visibility === 'public' ? 'Your post is visible to everyone.' : 'Only you can see this post.'} Stories are public and disappear after 24 hours.</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Row({ label, children }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {children}
    </View>
  );
}

function Field({ label, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput style={styles.fieldInput} placeholderTextColor={colors.muted} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { flex: 1, backgroundColor: colors.bg, paddingTop: 0 },
  galleryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 56, paddingHorizontal: 12 },
  title: { fontSize: 19, fontWeight: '600', color: colors.text },
  galleryActions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  textStoryAction: { fontSize: 20, fontWeight: '800', color: colors.text },
  tabs: { flexDirection: 'row', justifyContent: 'center', gap: 36, paddingVertical: 8 },
  tab: { fontSize: 18, fontWeight: '600', color: '#9a9aa1' },
  tabOn: { color: colors.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 1 },
  tile: { backgroundColor: '#e9e9ee', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  galleryLoading: { width: '100%', padding: 18, textAlign: 'center', color: colors.muted, fontSize: 13 },
  galleryStatus: { width: '100%', alignItems: 'center', paddingBottom: 18 },
  galleryRetry: { paddingVertical: 9, paddingHorizontal: 18, borderRadius: 18, borderWidth: 1, borderColor: colors.line },
  galleryRetryText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  pickTile: { backgroundColor: colors.surface },
  fill: { width: '100%', height: '100%' },

  editor: { flex: 1, backgroundColor: '#000', paddingTop: 0 },
  editorTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, height: 52 },
  spacer: { width: 28 },
  captionPill: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '62%', height: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: 'rgba(30,30,30,0.72)' },
  captionText: { color: '#fff', fontSize: 16, fontWeight: '600', flexShrink: 1 },
  media: { flex: 1, margin: 12, marginTop: 4, borderRadius: 22, overflow: 'hidden', backgroundColor: '#111' },
  tools: { position: 'absolute', right: 10, top: 16, alignItems: 'center', gap: 18 },
  selectedStrip: { height: 62, paddingHorizontal: 12, alignItems: 'center', gap: 8 },
  selectedThumb: { width: 48, height: 48, borderRadius: 6, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  selectedThumbActive: { borderColor: '#f5d90a' },
  selectedNumber: { position: 'absolute', right: 2, top: 2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.75)', alignItems: 'center', justifyContent: 'center' },
  selectedNumberText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  toolBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  toolT: { color: '#fff', fontSize: 24, fontWeight: '700' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 24 },
  round: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#2b2b2e', alignItems: 'center', justifyContent: 'center' },
  pill: { flex: 1, height: 52, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  postPill: { backgroundColor: '#2b2b2e' },
  postText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  storyPill: { backgroundColor: '#fff' },
  storyText: { color: '#000', fontSize: 17, fontWeight: '700' },
  musicPick: { maxWidth: 180, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#1f232a' },
  voiceControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  voiceButton: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: '#555' },
  voiceButtonRecording: { backgroundColor: '#d9304f' },
  voiceButtonText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  musicPickText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  dim: { opacity: 0.6 },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  backdropTap: { flex: 1 },
  sheet: { maxHeight: '88%', backgroundColor: colors.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 28 },
  sheetTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: '600', color: colors.text },
  done: { fontSize: 16, fontWeight: '600', color: colors.text },
  captionInput: { minHeight: 90, fontSize: 16, color: colors.text, textAlignVertical: 'top', borderWidth: 1, borderColor: colors.line, borderRadius: 10, padding: 12 },
  count: { textAlign: 'right', fontSize: 13, color: '#8a8a8e', marginVertical: 8 },
  mentions: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, marginBottom: 8 },
  mention: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10 },
  mentionAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  mentionInitial: { color: colors.text, fontWeight: '600' },
  mentionText: { flex: 1 },
  mentionUser: { color: colors.text, fontWeight: '600' },
  mentionName: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eeeef0' },
  rowLabel: { fontSize: 16, color: colors.text, flexShrink: 1 },
  rowInput: { flex: 1, maxWidth: '60%', fontSize: 16, color: colors.text, textAlign: 'right', padding: 0 },
  choice: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end' },
  choiceBtn: { height: 34, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: '#d9d9de', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.text, borderColor: colors.text },
  choiceText: { fontSize: 14, color: colors.text },
  choiceTextOn: { color: '#fff' },
  sponsor: { paddingVertical: 8, gap: 10 },
  note: { fontSize: 13, color: '#8a8a8e', marginVertical: 8 },
  field: { gap: 6 },
  fieldLabel: { fontSize: 14, color: colors.muted },
  fieldInput: { borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text },
});
