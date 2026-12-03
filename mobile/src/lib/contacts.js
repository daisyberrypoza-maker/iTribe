// Phone contacts for "Find friends from contacts" (mobile, bare React Native, no Expo).
// Requires the react-native-contacts package and the native permission entries
// (Android READ_CONTACTS, iOS NSContactsUsageDescription) in the native projects.
import { PermissionsAndroid, Platform } from 'react-native';
import Contacts from 'react-native-contacts';

export async function requestContactsPermission() {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS);
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
  const status = await Contacts.requestPermission();
  return status === 'authorized';
}

// Contacts with at least one phone number, sorted by name. Numbers are kept as dialable digits.
export async function loadContactPeople() {
  const all = await Contacts.getAll();
  return all
    .map((c) => ({
      id: String(c.recordID),
      name: [c.givenName, c.familyName].filter(Boolean).join(' ') || c.companyName || 'Unnamed',
      phones: (c.phoneNumbers || []).map((p) => String(p.number || '').replace(/[^\d+]/g, '')).filter(Boolean),
    }))
    .filter((c) => c.phones.length > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}
