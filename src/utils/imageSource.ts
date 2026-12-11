import { ImageSourcePropType, Platform } from 'react-native';

const DEVICE_LOCAL_URI_REGEX = /^(file|content|ph|assets-library):\/\//i;

export function isPortableImageUri(uri: string): boolean {
  const trimmed = uri.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

/**
 * Safely normalizes any image input (require() number, URI string, { uri } object,
 * or accidentally double-wrapped { uri: { uri: string } }) into a valid React Native
 * ImageSourcePropType so Android RCTImageView never crashes with
 * "Value for uri cannot be cast from ReadableNativeMap to String".
 */
export function resolveImageSource(
  input: unknown,
  fallback?: ImageSourcePropType
): ImageSourcePropType | undefined {
  let current: unknown = input;
  let depth = 0;

  while (current !== null && current !== undefined && depth < 5) {
    if (typeof current === 'number' && Number.isFinite(current)) {
      return current;
    }

    if (typeof current === 'string') {
      const trimmed = current.trim();
      if (trimmed.length > 0) {
        // Web browsers cannot load Android/iOS device-local paths (file://, content://, ph://)
        if (Platform.OS === 'web' && DEVICE_LOCAL_URI_REGEX.test(trimmed)) {
          return fallback;
        }
        return { uri: trimmed };
      }
      return fallback;
    }

    if (typeof current === 'object' && 'uri' in (current as Record<string, unknown>)) {
      current = (current as Record<string, unknown>).uri;
      depth += 1;
      continue;
    }

    break;
  }

  return fallback;
}

/**
 * Safely extracts a non-empty string URI from a string or (possibly nested) { uri } object.
 * Returns null for numeric require() assets, empty strings, or invalid objects.
 */
export function extractImageUriString(input: unknown): string | null {
  const resolved = resolveImageSource(input);
  if (resolved && typeof resolved === 'object' && 'uri' in resolved) {
    const uri = (resolved as { uri?: unknown }).uri;
    if (typeof uri === 'string' && uri.trim().length > 0) {
      return uri.trim();
    }
  }
  return null;
}
