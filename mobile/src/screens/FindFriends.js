import React, { useEffect, useState } from 'react';
import { FlatList, Linking, Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { loadContactPeople, requestContactsPermission } from '../lib/contacts';

// Find friends from contacts: lists phone contacts and invites them by SMS with the iTribe invite link.
// Matching contacts to iTribe accounts needs a server-side decision (not done here).
export default function FindFriends({ inviteLink }) {
  const [status, setStatus] = useState('asking');
  const [people, setPeople] = useState([]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const granted = await requestContactsPermission();
      if (!alive) return;
      if (!granted) { setStatus('denied'); return; }
      const list = await loadContactPeople();
      if (!alive) return;
      setPeople(list);
      setStatus('ready');
    })().catch(() => { if (alive) setStatus('denied'); });
    return () => { alive = false; };
  }, []);

  function invite(person) {
    const body = encodeURIComponent(`Join me on iTribe: ${inviteLink}`);
    const to = person.phones[0];
    Linking.openURL(`sms:${to}?body=${body}`).catch(() => {});
  }

  if (status === 'asking') return <SafeAreaView style={styles.screen}><Text style={styles.note}>Loading contacts…</Text></SafeAreaView>;
  if (status === 'denied') return <SafeAreaView style={styles.screen}><Text style={styles.note}>Allow contacts access in Settings to find friends.</Text></SafeAreaView>;

  return (
    <SafeAreaView style={styles.screen}>
      <FlatList
        data={people}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.meta}>
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.phone} numberOfLines={1}>{item.phones[0]}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Invite ${item.name}`} onPress={() => invite(item)} style={styles.invite}>
              <Text style={styles.inviteText}>Invite</Text>
            </Pressable>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.note}>No contacts with phone numbers.</Text>}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  note: { padding: 16, color: '#65676B', fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  meta: { flex: 1, minWidth: 0 },
  name: { color: '#111111', fontSize: 16, fontWeight: '600' },
  phone: { color: '#65676B', fontSize: 13, marginTop: 2 },
  invite: { height: 32, paddingHorizontal: 14, borderRadius: 8, backgroundColor: '#0095F6', alignItems: 'center', justifyContent: 'center' },
  inviteText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
