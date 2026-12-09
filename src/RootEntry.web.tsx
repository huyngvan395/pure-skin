import React from 'react';
import { AdminApp } from './admin/AdminApp';

/**
 * Web-only Entry Point for PureSkin Admin Console.
 * Metro automatically resolves this file on Expo Web so native-only mobile
 * packages (e.g. expo-image-picker, mobile modals) are never bundled into Web.
 */
export default function RootEntry() {
  return <AdminApp />;
}
