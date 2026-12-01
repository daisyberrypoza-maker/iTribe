import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Image, Pressable, FlatList, StyleSheet, ActivityIndicator, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Play, Pause, Plus, Shuffle, Search, Bookmark, BookmarkCheck } from 'lucide-react-native';
import { api } from '../api';
import { mediaUrl } from '../config';
import { useAppStore } from '../store';
import { logError, toast } from '../lib/toast';

const TABS = [['featured', 'For You'], ['trending', 'Trending'], ['saved', 'Saved'], ['original', 'Original Audio']];
const PAGE_SIZE = 30;

// IDs can overlap between the local library and Audius; include the provider in identity checks.
const trackKey = (item) => `${String(item?.source || 'local')}:${String(item?.id ?? '')}`;

function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
function shuffled(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function MusicPicker({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const selectedId = route.params?.selectedId || null;
  const selectedSource = route.params?.selectedSource || null;
  const onSelect = route.params?.onSelect;
  const music = useAppStore((state) => state.music);
  const setMusic = useAppStore((state) => state.setMusic);
  const [busy, setBusy] = useState(false);
  const [paging, setPaging] = useState(false);
  const listRef = useRef(null);
  const tab = music?.tab || 'featured';
  const query = music?.query || '';
  // Version the Saved cache so existing persisted bookmark-only lists are refreshed.
  const listKey = `${tab}::${query.trim().toLowerCase()}${tab === 'saved' ? '::originals-v1' : ''}`;
  const cache = music?.lists?.[listKey] || { items: [], nextOffset: 0, hasMore: true, loaded: false, source: 'local' };
  const items = cache.items || [];
  const activeTrack = music?.activeTrack;
  const savedItems = music?.savedItems || [];
  const visibleItems = tab === 'saved' && !cache.loaded ? savedItems : items;

  useEffect(() => {
    if (listRef.current && music?.scrollOffset > 0) {
      requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: music.scrollOffset, animated: false }));
    }
  }, []);

  async function fetchPage(activeTab, search, offset, sourceHint) {
    const q = String(search || '').trim();
    if (activeTab === 'saved') {
      // Saved combines bookmarked sounds with this user's own created originals.
      // The API applies the authenticated user's ownership scope to original=1.
      const originals = await api(`/v1/audio/search?original=1&offset=0&limit=${PAGE_SIZE}`);
      const combined = [...savedItems, ...(originals.items || [])];
      const unique = [];
      const seen = new Set();
      combined.forEach((item) => {
        const normalized = { ...item, source: item.source || 'local' };
        const key = trackKey(normalized);
        if (seen.has(key)) return;
        seen.add(key);
        unique.push(normalized);
      });
      return { items: unique, nextOffset: 0, hasMore: false, source: 'saved' };
    }
    if (activeTab === 'trending') {
      if (q) {
        const result = await api(`/v1/audio/audius/search?q=${encodeURIComponent(q)}&offset=${offset}&limit=${PAGE_SIZE}`);
        return { ...result, source: 'audius' };
      }
      if (sourceHint !== 'audius') {
        const network = await api(`/v1/audio/network-trending?offset=${offset}&limit=${PAGE_SIZE}`);
        if ((network.items || []).length) return { ...network, source: 'network' };
        // Followed-user sounds are exhausted; switch to the general Audius feed from its first page.
        const general = await api(`/v1/audio/audius/trending?offset=0&limit=${PAGE_SIZE}`);
        return { ...general, source: 'audius' };
      }
      const general = await api(`/v1/audio/audius/trending?offset=${offset}&limit=${PAGE_SIZE}`);
      return { ...general, source: 'audius' };
    }
    const params = new URLSearchParams({ q, offset: String(offset), limit: String(PAGE_SIZE) });
    if (activeTab === 'original') params.set('original', '1');
    return { ...(await api(`/v1/audio/search?${params.toString()}`)), source: 'local' };
  }

  useEffect(() => {
    if (cache.loaded) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const data = await fetchPage(tab, query, 0);
        if (!active) return;
        const nextItems = (data.items || []).map((item) => ({ ...item, source: item.source || data.source }));
        const latest = useAppStore.getState().music;
        setMusic({ lists: { ...latest.lists, [listKey]: {
          items: nextItems, nextOffset: data.nextOffset ?? nextItems.length,
          hasMore: Boolean(data.hasMore), source: data.source, loaded: true,
        } } });
      } catch (error) {
        if (active) { logError(error); toast('Music could not be loaded'); }
      } finally { if (active) setBusy(false); }
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [listKey, cache.loaded, tab, query, setMusic]);

  async function loadMore() {
    const latest = useAppStore.getState().music;
    const current = latest.lists?.[listKey] || cache;
    if (paging || busy || !current.hasMore || tab === 'saved') return;
    setPaging(true);
    try {
      const data = await fetchPage(tab, query, current.nextOffset || 0, current.source);
      const more = (data.items || []).map((item) => ({ ...item, source: item.source || data.source }));
      const seen = new Set((current.items || []).map(trackKey));
      const uniqueMore = more.filter((item) => {
        const key = trackKey(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const updated = {
        ...current,
        items: [...(current.items || []), ...uniqueMore],
        nextOffset: data.nextOffset ?? ((current.nextOffset || 0) + more.length),
        hasMore: Boolean(data.hasMore),
        source: data.source || current.source,
        loaded: true,
      };
      setMusic({ lists: { ...useAppStore.getState().music.lists, [listKey]: updated } });
    } catch (error) { logError(error); }
    finally { setPaging(false); }
  }

  async function togglePreview(item) {
    const current = useAppStore.getState().music;
    const sameTrack = trackKey(current.activeTrack) === trackKey(item);
    if (sameTrack && current.playing) {
      setMusic({ playing: false });
      return;
    }
    if (sameTrack && current.playbackUrls?.length) {
      setMusic({ playing: true });
      return;
    }
    // This action starts directly from the user's tap. Native playback is handled by the
    // persistent React Native Video instance mounted above the navigation tree.
    try {
      let urls;
      if (item.source === 'audius') {
        const result = await api(`/v1/audio/audius/${encodeURIComponent(item.id)}/stream`);
        urls = result.urls?.length ? result.urls : (result.url ? [result.url] : []);
      } else {
        urls = [mediaUrl(item.mediaUrl)];
      }
      if (!urls.length || !urls[0]) throw new Error('No playable stream URL');
      setMusic({ activeTrack: item, playbackUrls: urls, playbackIndex: 0, playing: true });
    } catch (error) {
      logError(error);
      setMusic({ playing: false });
      toast('This sound could not be played');
    }
  }

  function toggleSave(item) {
    const current = useAppStore.getState().music?.savedItems || [];
    const exists = current.some((entry) => trackKey(entry) === trackKey(item));
    const savedItems = exists
      ? current.filter((entry) => trackKey(entry) !== trackKey(item))
      : [{ ...item }, ...current];
    setMusic({ savedItems });
  }

  function choose(item) {
    if (onSelect) onSelect(item);
    navigation.goBack();
  }

  function renderRow({ item }) {
    const selected = String(selectedId) === String(item.id) && (!selectedSource || selectedSource === item.source);
    const saved = savedItems.some((entry) => trackKey(entry) === trackKey(item));
    const playing = trackKey(activeTrack) === trackKey(item) && Boolean(music?.playing);
    return (
      <View style={[styles.row, selected && styles.rowOn]}>
        <Pressable style={styles.art} onPress={() => togglePreview(item)} accessibilityRole="button" accessibilityLabel={playing ? `Pause ${item.title}` : `Play ${item.title}`}>
          {item.artwork ? <Image source={{ uri: item.artwork }} style={styles.artImg} /> : <View style={styles.artEmpty} />}
          <View style={styles.badge}>{playing ? <Pause size={14} color="#fff" /> : <Play size={14} color="#fff" />}</View>
        </Pressable>
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.meta} numberOfLines={1}>{[item.artist, item.duration ? formatDuration(item.duration) : null].filter(Boolean).join(' · ')}</Text>
        </View>
        <Pressable style={styles.save} onPress={() => toggleSave(item)} accessibilityRole="button" accessibilityState={{ selected: saved }} accessibilityLabel={saved ? `Remove ${item.title} from saved sounds` : `Save ${item.title}`}>
          {saved ? <BookmarkCheck size={22} color="#111" /> : <Bookmark size={22} color="#111" />}
        </Pressable>
        {selected ? (
          <Pressable style={styles.addPill} onPress={() => choose(item)} accessibilityRole="button" accessibilityLabel={`Add ${item.title} to story`}>
            <Plus size={16} color="#111" /><Text style={styles.addPillText}>Add to story</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.add} onPress={() => choose(item)} accessibilityRole="button" accessibilityLabel={`Use ${item.title} for your story`}>
            <Plus size={20} color="#111" />
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.back} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Close sound picker">
          <ArrowLeft size={26} color="#111" />
        </Pressable>
        <Text style={styles.heading}>Music for you</Text>
      </View>
      <Text style={styles.lead}>Share what’s <Text style={styles.gradient}>on repeat</Text> to your story</Text>
      <View style={styles.search}>
        <Search size={18} color="#6b7280" />
        <TextInput value={query} onChangeText={(value) => setMusic({ query: value })} placeholder="Search songs and artists" placeholderTextColor="#a5aab2" style={styles.searchInput} />
      </View>
      <View style={styles.tabs}>
        {TABS.map(([key, label]) => (
          <Pressable key={key} style={[styles.tab, tab === key && styles.tabOn]} onPress={() => setMusic({ tab: key, query: '' })} accessibilityRole="tab" accessibilityState={{ selected: tab === key }}>
            <Text style={[styles.tabText, tab === key && styles.tabTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {busy && !visibleItems.length ? <ActivityIndicator style={styles.loading} color="#111" /> : (
        <FlatList
          ref={listRef}
          data={visibleItems}
          keyExtractor={trackKey}
          renderItem={renderRow}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          onScroll={(event) => setMusic({ scrollOffset: event.nativeEvent.contentOffset.y })}
          scrollEventThrottle={250}
          ListEmptyComponent={<Text style={styles.empty}>{tab === 'saved' ? 'No saved sounds yet.' : 'No sounds found.'}</Text>}
          ListFooterComponent={paging ? <ActivityIndicator color="#111" /> : null}
        />
      )}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable
          style={[styles.shuffle, visibleItems.length < 2 && styles.dim]}
          onPress={() => {
            if (tab === 'saved') setMusic({ savedItems: shuffled(savedItems) });
            else setMusic({ lists: { ...useAppStore.getState().music.lists, [listKey]: { ...cache, items: shuffled(visibleItems) } } });
          }}
          disabled={visibleItems.length < 2}
          accessibilityRole="button"
          accessibilityLabel="Shuffle sounds"
        >
          <Shuffle size={20} color="#111" /><Text style={styles.shuffleText}>Shuffle</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#fff' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 4 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  heading: { color: '#111', fontSize: 18, fontWeight: '600' },
  lead: { color: '#111', fontSize: 24, lineHeight: 30, fontWeight: '500', textAlign: 'center', marginVertical: 22, paddingHorizontal: 24 },
  gradient: { color: '#ff3b5c' },
  search: { height: 44, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14, borderRadius: 14, backgroundColor: '#f1f1f1', flexDirection: 'row', alignItems: 'center', gap: 10 },
  searchInput: { flex: 1, color: '#111', fontSize: 15 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  tab: { height: 32, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: '#d6d9de', justifyContent: 'center' },
  tabOn: { backgroundColor: '#f1f1f1', borderColor: '#d6d9de' },
  tabText: { color: '#6b7280', fontSize: 14, fontWeight: '500' },
  tabTextOn: { color: '#111' },
  loading: { marginTop: 32 },
  list: { paddingBottom: 120 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 8, minHeight: 80 },
  rowOn: { backgroundColor: 'rgba(0,0,0,0.03)' },
  art: { width: 56, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: '#e5e7eb' },
  artImg: { width: '100%', height: '100%' },
  artEmpty: { flex: 1, backgroundColor: '#e5e7eb' },
  badge: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.28)' },
  info: { flex: 1, minWidth: 0 },
  save: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { color: '#111', fontSize: 16, fontWeight: '600' },
  meta: { color: '#6b7280', fontSize: 14, marginTop: 4 },
  add: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#9aa0a6', alignItems: 'center', justifyContent: 'center' },
  addPill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: '#f1f1f1' },
  addPillText: { color: '#111', fontSize: 14, fontWeight: '600' },
  empty: { color: '#6b7280', fontSize: 15, textAlign: 'center', padding: 32 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingVertical: 14, backgroundColor: 'rgba(255,255,255,0.96)' },
  shuffle: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23, borderWidth: 1, borderColor: '#d6d9de', backgroundColor: '#f1f1f1' },
  shuffleText: { color: '#111', fontSize: 15, fontWeight: '600' },
  dim: { opacity: 0.5 },
});
