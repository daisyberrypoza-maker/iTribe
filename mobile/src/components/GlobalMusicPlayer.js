import React, { useEffect, useRef } from 'react';
import Video from 'react-native-video';
import { useAppStore } from '../store';
import { logError, toast } from '../lib/toast';

// Mounted beside NavigationContainer for the lifetime of the native app. The player is
// intentionally independent of MusicPicker so closing or navigating away never stops audio.
export default function GlobalMusicPlayer() {
  const music = useAppStore((state) => state.music);
  const setMusic = useAppStore((state) => state.setMusic);
  const uri = music?.playbackUrls?.[music?.playbackIndex || 0];
  const failedUriRef = useRef(null);

  useEffect(() => { failedUriRef.current = null; }, [uri]);

  if (!uri) return null;

  function tryNext(error, failedUri) {
    const current = useAppStore.getState().music;
    const currentUri = current?.playbackUrls?.[current?.playbackIndex || 0];
    if (!failedUri || currentUri !== failedUri || failedUriRef.current === failedUri) return;
    failedUriRef.current = failedUri;
    logError(error);
    const nextIndex = (current.playbackIndex || 0) + 1;
    if (nextIndex < (current.playbackUrls || []).length) {
      setMusic({ playbackIndex: nextIndex, playing: true });
    } else {
      setMusic({ playing: false });
      toast('This sound could not be played');
    }
  }

  return (
    <Video
      key={uri}
      source={{ uri }}
      audioOnly
      paused={!music.playing}
      playInBackground
      playWhenInactive
      ignoreSilentSwitch="ignore"
      muted={false}
      volume={1}
      rate={1}
      onError={(error) => tryNext(error, uri)}
      onEnd={() => setMusic({ playing: false })}
      onAudioFocusChanged={({ hasAudioFocus }) => {
        // Some platforms emit this event without a boolean focus field; only pause
        // when the OS explicitly reports that audio focus was lost.
        if (hasAudioFocus === false) setMusic({ playing: false });
      }}
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
    />
  );
}
