// Story creation for React Native (bare RN 0.75, no Expo).
// Screen 1: text story composer (random background, music card, tool rail, "Your Story" pill).
// Screen 2: photo/video story editor (same frame and rail, media fills the frame).
// Screen 3: "Add to Story" gallery (black, Recents + Select multiple, All/Photos/Videos, 3-column grid).
// Tokens: docs/design/story-create/TOKENS.md. Sizes are in dp; the 640 dp frame scales down on short screens.
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import Video from 'react-native-video';

export type StoryGradient = { key: string; colors: [string, string, string] };
export const STORY_GRADIENTS: StoryGradient[] = [
  { key: 'sunset', colors: ['#FFCF70', '#FF9B9B', '#A78BFA'] },
  { key: 'ocean', colors: ['#A5E8FF', '#73C8E8', '#477FAE'] },
  { key: 'mint', colors: ['#BAF4D2', '#75D9BA', '#3C9D91'] },
  { key: 'peach', colors: ['#FFD0A8', '#FF9C86', '#D96D79'] },
  { key: 'lavender', colors: ['#D8D7FF', '#AAA9ED', '#7775B5'] },
  { key: 'lemon', colors: ['#FFF4A8', '#E8DC68', '#A7A64C'] },
  { key: 'rose', colors: ['#FFD5E3', '#F5A8C6', '#C77EAA'] },
  { key: 'sky', colors: ['#D7F1FF', '#A6D7F4', '#78A9D0'] },
  { key: 'lime', colors: ['#E8F6A8', '#C4DC69', '#7E9B4C'] },
  { key: 'lilac', colors: ['#EADCFF', '#C4A9F2', '#9279C6'] },
];

export type MusicTrack = { title: string; artist: string; artwork?: string };
export type StoryUser = { username?: string; displayName?: string };
export type GalleryItem = { id: string; uri: string; type: 'photo' | 'video' };

// Frame geometry: 360 dp wide reference. Frame is full width; height is 640 dp, capped by the screen.
function useFrame() {
  const { width, height } = useWindowDimensions();
  const frameHeight = Math.min(640, Math.max(320, height - 50 - 16 - 44 - 16 - 34));
  const scale = frameHeight / 640;
  return { width, height, frameHeight, scale };
}

function randomGradient(): StoryGradient {
  return STORY_GRADIENTS[Math.floor(Math.random() * STORY_GRADIENTS.length)];
}

// Background gradient drawn with react-native-svg (no extra gradient dependency).
function FrameBackground({ gradient, width, height }: { gradient: StoryGradient; width: number; height: number }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={gradient.colors[0]} />
          <Stop offset="0.5" stopColor={gradient.colors[1]} />
          <Stop offset="1" stopColor={gradient.colors[2]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width={width} height={height} fill="url(#bg)" />
    </Svg>
  );
}

// Tool glyphs (24-unit viewBox, white stroke), matching the web rail.
function Glyph({ name, size = 26 }: { name: 'gear' | 'sticker' | 'effects' | 'instagram' | 'music' | 'chevron' | 'back' | 'close' | 'mic' | 'camera'; size?: number }) {
  const common = { fill: 'none', stroke: '#FFFFFF', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'gear':
      return <Svg width={size} height={size} viewBox="0 0 26 26"><Path d="M23.40 13.00 L23.35 14.02 L21.73 14.74 L21.52 15.58 L22.61 16.98 L22.17 17.90 L20.40 17.94 L19.88 18.65 L20.35 20.35 L19.60 21.04 L17.94 20.40 L17.20 20.85 L16.98 22.61 L16.02 22.95 L14.74 21.73 L13.87 21.86 L13.00 23.40 L11.98 23.35 L11.26 21.73 L10.42 21.52 L9.02 22.61 L8.10 22.17 L8.06 20.40 L7.35 19.88 L5.65 20.35 L4.96 19.60 L5.60 17.94 L5.15 17.20 L3.39 16.98 L3.05 16.02 L4.27 14.74 L4.14 13.87 L2.60 13.00 L2.65 11.98 L4.27 11.26 L4.48 10.42 L3.39 9.02 L3.83 8.10 L5.60 8.06 L6.12 7.35 L5.65 5.65 L6.40 4.96 L8.06 5.60 L8.80 5.15 L9.02 3.39 L9.98 3.05 L11.26 4.27 L12.13 4.14 L13.00 2.60 L14.02 2.65 L14.74 4.27 L15.58 4.48 L16.98 3.39 L17.90 3.83 L17.94 5.60 L18.65 6.12 L20.35 5.65 L21.04 6.40 L20.40 8.06 L20.85 8.80 L22.61 9.02 L22.95 9.98 L21.73 11.26 L21.86 12.13 Z" {...common} /><Circle cx="13" cy="13" r="3.6" {...common} /></Svg>;
    case 'sticker':
      return <Svg width={size} height={size} viewBox="0 0 26 26"><Path d="M4 3h14l4 4v12a4 4 0 0 1-4 4H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" {...common} /><Path d="M8.5 15.5a4.5 4.5 0 0 0 5 0" {...common} /></Svg>;
    case 'effects':
      return <Svg width={size} height={size} viewBox="0 0 26 26"><Circle cx="13" cy="8.5" r="5" {...common} /><Circle cx="8.5" cy="16.5" r="5" {...common} /><Circle cx="17.5" cy="16.5" r="5" {...common} /></Svg>;
    case 'instagram':
      return <Svg width={size} height={size} viewBox="0 0 26 26"><Rect x="3" y="3" width="20" height="20" rx="6" {...common} /><Circle cx="13" cy="13" r="4.4" {...common} /></Svg>;
    case 'music':
      return <Svg width={size} height={size} viewBox="0 0 26 26"><Path d="M10 20.5V6l11-2.5v14" {...common} /><Circle cx="6.8" cy="20.5" r="3.3" {...common} /><Circle cx="17.8" cy="17.5" r="3.3" {...common} /></Svg>;
    case 'chevron':
      return <Svg width={size} height={size * 0.54} viewBox="0 0 26 14"><Path d="M3 2l10 10L23 2" fill="none" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
    case 'back':
      return <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
    case 'close':
      return <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M6 6l12 12M18 6L6 18" fill="none" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" /></Svg>;
    case 'mic':
      return <Svg width={24} height={24} viewBox="0 0 24 24"><Rect x="9" y="3" width="6" height="11" rx="3" {...common} /><Path d="M5 11a7 7 0 0 0 14 0M12 18v3" {...common} /></Svg>;
    case 'camera':
      return <Svg width={34} height={34} viewBox="0 0 24 24"><Path d="M4 7h3l2-3h6l2 3h3v12H4z" {...common} /><Circle cx="12" cy="13" r="3.5" {...common} /></Svg>;
    default:
      return null;
  }
}

// Right-hand rail: centre x 331.5 of the frame; item tops measured from the frame top (dp, 360 wide).
function ToolRail({ scale, children }: { scale: number; children: React.ReactNode }) {
  return <View style={[styles.rail, { top: 0 * scale }]}>{children}</View>;
}

function RailItem({ top, scale, onPress, label, children }: { top: number; scale: number; onPress?: () => void; label: string; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.railItem, { top: top * scale }]} hitSlop={6}>
      {children}
    </Pressable>
  );
}

function RailDivider({ top, scale }: { top: number; scale: number }) {
  return <View style={[styles.railDivider, { top: top * scale }]} />;
}

// "Your Story" pill: 336 × 44 dp, radius 22, white, teal-to-blue ring avatar.
export function YourStoryPill({ user, onPress, disabled, busy }: { user?: StoryUser; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  const initial = (user?.displayName || user?.username || 'You').trim().charAt(0).toUpperCase();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Your Story"
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      style={[styles.pill, disabled && styles.pillDisabled]}
    >
      {busy ? <Text style={styles.pillLabel}>Posting…</Text> : <>
        <View style={styles.avatarRing}>
          <Svg width={32} height={32} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#14F0DC" />
                <Stop offset="1" stopColor="#0AC8FF" />
              </LinearGradient>
            </Defs>
            <Circle cx="16" cy="16" r="14.5" fill="none" stroke="url(#ring)" strokeWidth={3} />
          </Svg>
          <View style={styles.avatarCore}><Text style={styles.avatarInitial}>{initial}</Text></View>
        </View>
        <Text style={styles.pillLabel}>Your Story</Text>
      </>}
    </TouchableOpacity>
  );
}

// Screen 1: text story composer.
export function TextStoryScreen({ user, track, onBack, onShare, onAddMusic, busy = false }: {
  user?: StoryUser;
  track?: MusicTrack | null;
  onBack: () => void;
  onShare: (text: string, gradient: StoryGradient) => void;
  onAddMusic: () => void;
  busy?: boolean;
}) {
  const { width, frameHeight, scale } = useFrame();
  const [gradient, setGradient] = useState<StoryGradient>(() => randomGradient());
  const [text, setText] = useState('');
  const [railOpen, setRailOpen] = useState(true);
  const musicTop = frameHeight / 2 - 277 / 2;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.frame, { height: frameHeight, width }]}>
        <FrameBackground gradient={gradient} width={width} height={frameHeight} />
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={[styles.back, { top: 10 * scale }]} hitSlop={8}>
          <Glyph name="back" />
        </Pressable>
        {railOpen && <ToolRail scale={scale}>
          <RailItem top={25} scale={scale} label="Change background" onPress={() => setGradient(randomGradient())}><Glyph name="gear" /></RailItem>
          <RailDivider top={70} scale={scale} />
          <RailItem top={89} scale={scale} label="Add text"><Text style={styles.aa}>Aa</Text></RailItem>
          <RailItem top={142} scale={scale} label="Add music" onPress={onAddMusic}><Glyph name="sticker" /></RailItem>
          <RailItem top={194} scale={scale} label="Voice note"><Glyph name="mic" /></RailItem>
        </ToolRail>}
        <Pressable accessibilityRole="button" accessibilityLabel="Hide or show tools" onPress={() => setRailOpen((v) => !v)} style={[styles.railItem, { top: 240 * scale }]}>
          <Glyph name="chevron" />
        </Pressable>
        {track && <View style={[styles.musicCard, { top: musicTop }]}>
          {track.artwork ? <Image source={{ uri: track.artwork }} style={styles.artwork} /> : <View style={styles.artwork} />}
          <View style={styles.musicStrip}>
            <Text style={styles.musicTitle} numberOfLines={1}>{track.title}</Text>
            <Text style={styles.musicArtist} numberOfLines={1}>{track.artist.toUpperCase()}</Text>
            <View style={styles.wave}>
              {[6, 14, 18, 10, 16].map((h, i) => <View key={i} style={[styles.waveBar, { height: h }]} />)}
            </View>
          </View>
        </View>}
        <View style={styles.textArea}>
          <TextInput
            value={text}
            onChangeText={setText}
            maxLength={200}
            placeholder="Type a status"
            placeholderTextColor="rgba(255,255,255,0.75)"
            multiline
            editable={!busy}
            style={styles.storyText}
            accessibilityLabel="Story text"
          />
        </View>
      </View>
      <View style={styles.pillRow}>
        <YourStoryPill user={user} onPress={() => onShare(text.trim(), gradient)} disabled={busy || (!text.trim() && !track)} busy={busy} />
      </View>
    </SafeAreaView>
  );
}

// Screen 2: photo/video editor. Media fills the frame; same rail and pill as screen 1.
export function MediaStoryEditorScreen({ user, media, track, onBack, onPublish, busy = false }: {
  user?: StoryUser;
  media: { uri: string; type: 'photo' | 'video' };
  track?: MusicTrack | null;
  onBack: () => void;
  onPublish: () => void;
  busy?: boolean;
}) {
  const { width, frameHeight, scale } = useFrame();
  const [soundOn, setSoundOn] = useState(true);
  const [railOpen, setRailOpen] = useState(true);
  const isVideo = media.type === 'video';

  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.frame, { height: frameHeight, width }]}>
        {isVideo
          ? <Video source={{ uri: media.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" repeat muted={!soundOn} />
          : <Image source={{ uri: media.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={[styles.back, { top: 10 * scale }]} hitSlop={8}>
          <Glyph name="back" />
        </Pressable>
        {railOpen && <ToolRail scale={scale}>
          <RailItem top={25} scale={scale} label="Crop"><Glyph name="gear" /></RailItem>
          <RailDivider top={70} scale={scale} />
          <RailItem top={77} scale={scale} label="Add text"><Text style={styles.aa}>Aa</Text></RailItem>
          <RailItem top={129} scale={scale} label="Stickers"><Glyph name="sticker" /></RailItem>
          <RailItem top={149} scale={scale} label="Draw"><Glyph name="instagram" /></RailItem>
          <RailItem top={182} scale={scale} label="Add music"><Glyph name="music" /></RailItem>
          <RailItem top={234} scale={scale} label="Loop"><Glyph name="effects" /></RailItem>
          {isVideo && <RailItem top={262} scale={scale} label={soundOn ? 'Mute' : 'Turn sound on'} onPress={() => setSoundOn((v) => !v)}>
            <Text style={styles.soundText}>{soundOn ? 'On' : 'Off'}</Text>
          </RailItem>}
        </ToolRail>}
        <Pressable accessibilityRole="button" accessibilityLabel="Hide or show tools" onPress={() => setRailOpen((v) => !v)} style={[styles.railItem, { top: 284 * scale }]}>
          <Glyph name="chevron" />
        </Pressable>
        {track && <View style={styles.musicChip}>
          <Glyph name="music" size={14} />
          <Text style={styles.musicChipText} numberOfLines={1}>{track.title}</Text>
        </View>}
      </View>
      <View style={styles.pillRow}>
        <YourStoryPill user={user} onPress={onPublish} disabled={busy} busy={busy} />
      </View>
    </SafeAreaView>
  );
}

// Screen 3: "Add to Story" gallery.
export function AddToStoryGalleryScreen({ items, onClose, onCamera, onPick }: {
  items: GalleryItem[];
  onClose: () => void;
  onCamera: () => void;
  onPick: (item: GalleryItem) => void;
}) {
  const { width } = useWindowDimensions();
  const [album, setAlbum] = useState<'Recents' | 'Memories'>('Recents');
  const [tab, setTab] = useState<'All' | 'Photos' | 'Videos'>('All');
  const [selectMode, setSelectMode] = useState(false);
  const tile = width / 3;
  const shown = useMemo(() => items.filter((i) => tab === 'All' || (tab === 'Videos' ? i.type === 'video' : i.type === 'photo')), [items, tab]);
  const tabIndex = ['All', 'Photos', 'Videos'].indexOf(tab);

  return (
    <SafeAreaView style={styles.gallery}>
      <View style={styles.galHead}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={styles.galClose} hitSlop={8}><Glyph name="close" /></Pressable>
        <Text style={styles.galTitle}>Add to Story</Text>
      </View>
      <View style={styles.galRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change album" onPress={() => setAlbum((a) => (a === 'Recents' ? 'Memories' : 'Recents'))} style={styles.galSource}>
          <Text style={styles.galSourceText}>{album}</Text>
          <Text style={styles.galChevron}>⌄</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: selectMode }} onPress={() => setSelectMode((v) => !v)} style={[styles.selectPill, selectMode && styles.selectPillOn]}>
          <View style={[styles.radio, selectMode && styles.radioOn]} />
          <Text style={styles.selectText}>Select multiple</Text>
        </Pressable>
      </View>
      <View style={styles.tabs}>
        {(['All', 'Photos', 'Videos'] as const).map((name) => (
          <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: tab === name }} onPress={() => setTab(name)} style={styles.tab}>
            <Text style={[styles.tabText, tab === name && styles.tabTextOn]}>{name}</Text>
          </Pressable>
        ))}
        <View style={[styles.tabUnderline, { width: width / 3 - 10, transform: [{ translateX: tabIndex * (width / 3 - 10) }] }]} />
      </View>
      <FlatList
        data={[{ id: '__camera__', uri: '', type: 'photo' as const }, ...shown]}
        keyExtractor={(item) => item.id}
        numColumns={3}
        renderItem={({ item }) => item.id === '__camera__'
          ? <Pressable accessibilityRole="button" accessibilityLabel="Open camera" onPress={onCamera} style={[styles.tile, styles.tileCamera, { width: tile, height: tile * 1.75 }]}><Glyph name="camera" /></Pressable>
          : <Pressable accessibilityRole="button" accessibilityLabel="Select this media" onPress={() => onPick(item)} style={{ width: tile, height: tile * 1.75 }}>
              <Image source={{ uri: item.uri }} style={styles.tileImage} />
            </Pressable>}
        contentContainerStyle={styles.gridContent}
      />
    </SafeAreaView>
  );
}

const SHADOW = Platform.select({
  ios: { shadowColor: '#000000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  android: { elevation: 3 },
  default: {},
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000000' },
  frame: { alignSelf: 'stretch', borderRadius: 20, overflow: 'hidden', marginTop: 50, backgroundColor: '#000000' },
  back: { position: 'absolute', left: 3, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rail: { position: 'absolute', right: 0, width: 63, height: '100%' },
  railItem: { position: 'absolute', left: 0, width: 63, height: 26, alignItems: 'center', justifyContent: 'center' },
  railDivider: { position: 'absolute', left: 21.5, width: 20, height: 1.5, backgroundColor: '#FFFFFF', borderRadius: 1 },
  aa: { color: '#FFFFFF', fontSize: 28, fontWeight: '700', letterSpacing: -0.5, lineHeight: 28 },
  soundText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  musicCard: { position: 'absolute', left: (360 - 216) / 2, width: 216, borderRadius: 12, overflow: 'hidden' },
  artwork: { width: 216, height: 216, backgroundColor: '#222222' },
  musicStrip: { height: 61.5, backgroundColor: 'rgba(0,0,0,0.45)' },
  musicTitle: { position: 'absolute', left: 29, top: 12, right: 44, color: '#FFFFFF', fontSize: 15, lineHeight: 18, fontWeight: '700' },
  musicArtist: { position: 'absolute', left: 18, top: 33, right: 44, color: 'rgba(255,255,255,0.92)', fontSize: 12, lineHeight: 14, fontWeight: '500' },
  wave: { position: 'absolute', right: 19, top: 21.5, width: 18, height: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  waveBar: { width: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.75)' },
  textArea: { position: 'absolute', left: 24, right: 24, top: 110, bottom: 300, justifyContent: 'flex-end' },
  storyText: { color: '#FFFFFF', fontSize: 30, fontWeight: '700', textAlign: 'center', padding: 0 },
  musicChip: { position: 'absolute', left: 12, top: 58, maxWidth: '60%', height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)', flexDirection: 'row', alignItems: 'center', gap: 6 },
  musicChipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  pillRow: { marginTop: 16, marginHorizontal: 12, paddingBottom: 16 },
  pill: { height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, ...SHADOW },
  pillDisabled: { opacity: 0.5 },
  pillLabel: { color: '#111111', fontSize: 17, fontWeight: '600' },
  avatarRing: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  avatarCore: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#0B4F8F', alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  gallery: { flex: 1, backgroundColor: '#000000' },
  galHead: { height: 44, marginTop: 42, alignItems: 'center', justifyContent: 'center' },
  galClose: { position: 'absolute', left: 12, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  galTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  galRow: { marginTop: 10, marginHorizontal: 16, height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  galSource: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  galSourceText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  galChevron: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  selectPill: { height: 32, minWidth: 153, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#262626', flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectPillOn: { backgroundColor: '#262626' },
  radio: { width: 15, height: 15, borderRadius: 8, borderWidth: 1.5, borderColor: '#8A8A8A' },
  radioOn: { backgroundColor: '#0095F6', borderColor: '#0095F6' },
  selectText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  tabs: { marginTop: 8, marginHorizontal: 15, height: 40, flexDirection: 'row' },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabText: { color: '#8C8C8C', fontSize: 17, fontWeight: '600' },
  tabTextOn: { color: '#FFFFFF' },
  tabUnderline: { position: 'absolute', left: 5, bottom: 0, height: 2, backgroundColor: '#FFFFFF' },
  gridContent: { backgroundColor: '#000000' },
  tile: { backgroundColor: '#111111', alignItems: 'center', justifyContent: 'center' },
  tileCamera: { backgroundColor: '#111111' },
  tileImage: { width: '100%', height: '100%', backgroundColor: '#1C1C1C' },
});
